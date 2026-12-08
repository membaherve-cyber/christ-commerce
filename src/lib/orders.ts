import { randomBytes } from "node:crypto";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  categories,
  customers,
  deliveryZones,
  orderItems,
  orders,
  productVariants,
  products,
  returnRequests,
  stockMovements,
  type OrderStatus,
} from "@/db/schema";
import { BUSINESS } from "@/lib/business";
import { availableOf, priceOf } from "@/lib/catalog";
import type { Locale } from "@/i18n/config";

/** Payment methods the storefront offers. Only cash on delivery is enabled until a provider is configured and tested. */
export const PAYMENT_METHODS = {
  cash_on_delivery: { enabled: true },
  orange_money: { enabled: false },
  mtn_momo: { enabled: false },
  bank_transfer: { enabled: false },
} as const;
export type PaymentMethod = keyof typeof PAYMENT_METHODS;

export class OrderError extends Error {
  constructor(
    public readonly code: "out_of_stock" | "invalid_cart" | "zone_not_found" | "payment_unavailable" | "not_found" | "invalid_transition" | "not_returnable",
    message: string,
    public readonly detail?: Record<string, unknown>,
  ) {
    super(message);
  }
}

/* ------------------------------------------------------------------
   State machine. Stock effects are applied inside the same transaction as the status change.
   reserve   → at order creation           (reserved +qty)
   release   → on cancellation             (reserved −qty)
   sale      → on dispatch                 (on hand −qty, reserved −qty)
   return_in → when a returned item is restocked (later, back office)
   ------------------------------------------------------------------ */
const TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  order_received: ["payment_pending", "payment_confirmed", "processing", "cancelled"],
  payment_pending: ["payment_confirmed", "cancelled"],
  payment_confirmed: ["processing", "cancelled"],
  processing: ["ready_for_dispatch", "cancelled"],
  ready_for_dispatch: ["dispatched", "cancelled"],
  dispatched: ["delivered"],
  delivered: ["returned"],
  cancelled: [],
  returned: [],
};

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

export type CreateOrderInput = {
  idempotencyKey: string;
  locale: Locale;
  /** Signed-in customer placing the order (guests omit it). */
  customerId?: string;
  items: Array<{ variantId: string; quantity: number }>;
  customer: {
    name: string;
    phone: string;
    whatsapp?: string;
    email?: string;
    city: string;
    zoneId: string;
    address: string;
    instructions?: string;
  };
  paymentMethod: PaymentMethod;
};

export type OrderSummary = {
  orderNumber: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  subtotal: number;
  deliveryFee: number | null;
  total: number;
  replayed: boolean;
};

/** Order numbers are unguessable (40 random bits), so one order cannot be found by counting. */
function newOrderNumber(): string {
  return `CC-${randomBytes(5).toString("hex").toUpperCase()}`;
}

class IdempotentReplay extends Error {}

/**
 * Creates an order and reserves stock in one transaction.
 * - Prices are read from the database, never from the client.
 * - Variant rows are locked (SELECT … FOR UPDATE) so two buyers cannot take the last unit.
 * - Repeating a request with the same idempotency key returns the original order and reserves nothing new.
 */
export async function createOrder(input: CreateOrderInput): Promise<OrderSummary> {
  const replayed = await findByIdempotencyKey(input.idempotencyKey);
  if (replayed) return { ...replayed, replayed: true };

  if (!PAYMENT_METHODS[input.paymentMethod]?.enabled) {
    throw new OrderError("payment_unavailable", "Payment method not available", { method: input.paymentMethod });
  }

  const merged = new Map<string, number>();
  for (const item of input.items) merged.set(item.variantId, (merged.get(item.variantId) ?? 0) + item.quantity);
  if (merged.size === 0) throw new OrderError("invalid_cart", "Empty cart");

  try {
    return await db.transaction(async (tx) => {
      const [zone] = await tx.select().from(deliveryZones).where(and(eq(deliveryZones.id, input.customer.zoneId), eq(deliveryZones.isActive, true))).limit(1);
      if (!zone) throw new OrderError("zone_not_found", "Delivery zone not available");

      const variantIds = [...merged.keys()];
      const variants = await tx.select().from(productVariants).where(inArray(productVariants.id, variantIds)).for("update");
      const productRows = await tx.select().from(products).where(inArray(products.id, [...new Set(variants.map((v) => v.productId))]));
      const productById = new Map(productRows.map((p) => [p.id, p]));

      const lines = variantIds.map((variantId) => {
        const variant = variants.find((v) => v.id === variantId);
        const product = variant ? productById.get(variant.productId) : undefined;
        const quantity = merged.get(variantId) ?? 0;
        if (!variant || !product || !variant.isActive || product.status !== "published" || quantity < 1 || quantity > 99) {
          throw new OrderError("invalid_cart", "Product no longer available", { variantId });
        }
        const available = availableOf(variant);
        if (quantity > available) {
          throw new OrderError("out_of_stock", "Not enough stock", { variantId, requested: quantity, available, name: product.nameFr });
        }
        const { price } = priceOf(product, variant);
        const labelParts = Object.entries(variant.options).map(([key, value]) => `${key}: ${value}`);
        return {
          variant,
          product,
          quantity,
          unitPrice: price,
          lineTotal: price * quantity,
          label: labelParts.join(" · "),
        };
      });

      const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0);
      const deliveryFee =
        zone.freeThreshold != null && subtotal >= zone.freeThreshold ? 0 : zone.fee;
      const orderNumber = newOrderNumber();

      const inserted = await tx
        .insert(orders)
        .values({
          orderNumber,
          idempotencyKey: input.idempotencyKey,
          status: "order_received",
          paymentMethod: input.paymentMethod,
          paymentStatus: "unpaid",
          customerId: input.customerId ?? null,
          customerName: input.customer.name,
          customerPhone: input.customer.phone,
          customerWhatsapp: input.customer.whatsapp || null,
          customerEmail: input.customer.email || null,
          city: input.customer.city,
          zoneId: zone.id,
          address: input.customer.address,
          instructions: input.customer.instructions || null,
          locale: input.locale,
          subtotal,
          deliveryFee,
          total: subtotal + (deliveryFee ?? 0),
        })
        .onConflictDoNothing({ target: orders.idempotencyKey })
        .returning({ id: orders.id });
      if (!inserted.length) throw new IdempotentReplay();
      const orderId = inserted[0]!.id;

      await tx.insert(orderItems).values(
        lines.map((line) => ({
          orderId,
          variantId: line.variant.id,
          productId: line.product.id,
          sku: line.variant.sku,
          name: line.product.nameFr,
          variantLabel: line.label,
          unitPrice: line.unitPrice,
          quantity: line.quantity,
          lineTotal: line.lineTotal,
        })),
      );

      for (const line of lines) {
        await tx
          .update(productVariants)
          .set({ stockReserved: sql`${productVariants.stockReserved} + ${line.quantity}`, updatedAt: new Date() })
          .where(eq(productVariants.id, line.variant.id));
        await tx.insert(stockMovements).values({
          variantId: line.variant.id,
          type: "reserve",
          onHandDelta: 0,
          reservedDelta: line.quantity,
          reference: orderNumber,
        });
      }

      if (input.customerId) {
        await tx
          .update(customers)
          .set({ city: input.customer.city, address: input.customer.address, updatedAt: new Date() })
          .where(eq(customers.id, input.customerId));
      }

      return {
        orderNumber,
        status: "order_received" as OrderStatus,
        paymentMethod: input.paymentMethod,
        subtotal,
        deliveryFee,
        total: subtotal + (deliveryFee ?? 0),
        replayed: false,
      };
    });
  } catch (error) {
    if (error instanceof IdempotentReplay) {
      const existing = await findByIdempotencyKey(input.idempotencyKey);
      if (existing) return { ...existing, replayed: true };
    }
    throw error;
  }
}

async function findByIdempotencyKey(key: string): Promise<OrderSummary | null> {
  const [row] = await db.select().from(orders).where(eq(orders.idempotencyKey, key)).limit(1);
  if (!row) return null;
  return {
    orderNumber: row.orderNumber,
    status: row.status,
    paymentMethod: row.paymentMethod,
    subtotal: row.subtotal,
    deliveryFee: row.deliveryFee,
    total: row.total,
    replayed: true,
  };
}

/** Moves an order to a new status, applying the stock effects of that transition atomically. */
export async function transitionOrder(orderId: string, to: OrderStatus): Promise<{ changed: boolean; status: OrderStatus }> {
  return db.transaction(async (tx) => {
    const [order] = await tx.select().from(orders).where(eq(orders.id, orderId)).for("update");
    if (!order) throw new OrderError("not_found", "Order not found");
    if (order.status === to) return { changed: false, status: order.status };
    if (!canTransition(order.status, to)) {
      throw new OrderError("invalid_transition", `Cannot move from ${order.status} to ${to}`, { from: order.status, to });
    }

    const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, orderId));
    if (to === "dispatched" || to === "cancelled") {
      for (const item of items) {
        await tx
          .update(productVariants)
          .set({
            stockReserved: sql`${productVariants.stockReserved} - ${item.quantity}`,
            ...(to === "dispatched" ? { stockOnHand: sql`${productVariants.stockOnHand} - ${item.quantity}` } : {}),
            updatedAt: new Date(),
          })
          .where(eq(productVariants.id, item.variantId));
        await tx.insert(stockMovements).values({
          variantId: item.variantId,
          type: to === "dispatched" ? "sale" : "release",
          onHandDelta: to === "dispatched" ? -item.quantity : 0,
          reservedDelta: -item.quantity,
          reference: order.orderNumber,
        });
      }
    }

    await tx
      .update(orders)
      .set({
        status: to,
        updatedAt: new Date(),
        ...(to === "dispatched" ? { dispatchedAt: new Date() } : {}),
        ...(to === "delivered" ? { deliveredAt: new Date(), paymentStatus: order.paymentMethod === "cash_on_delivery" ? "paid" : order.paymentStatus } : {}),
      })
      .where(eq(orders.id, orderId));
    return { changed: true, status: to };
  });
}

/** Orders of a signed-in customer, newest first, for the account dashboard. */
export async function getCustomerOrders(customerId: string) {
  const rows = await db
    .select({
      id: orderItems.orderId,
      orderNumber: orders.orderNumber,
      status: orders.status,
      total: orders.total,
      createdAt: orders.createdAt,
      quantity: sql<number>`sum(${orderItems.quantity})::int`,
    })
    .from(orderItems)
    .innerJoin(orders, eq(orderItems.orderId, orders.id))
    .where(eq(orders.customerId, customerId))
    .groupBy(orderItems.orderId, orders.orderNumber, orders.status, orders.total, orders.createdAt)
    .orderBy(sql`${orders.createdAt} desc`)
    .limit(50);
  return rows;
}

export async function getOrderByNumber(orderNumber: string) {
  const [order] = await db.select().from(orders).where(eq(orders.orderNumber, orderNumber)).limit(1);
  if (!order) return null;
  const [items, [zone]] = await Promise.all([
    db.select().from(orderItems).where(eq(orderItems.orderId, order.id)),
    db.select().from(deliveryZones).where(eq(deliveryZones.id, order.zoneId)).limit(1),
  ]);
  return { order, items, zone: zone ?? null };
}

export async function listDeliveryZones(locale: Locale) {
  const rows = await db.select().from(deliveryZones).where(eq(deliveryZones.isActive, true)).orderBy(deliveryZones.sortOrder);
  return rows.map((zone) => ({
    id: zone.id,
    name: locale === "en" ? zone.nameEn : zone.nameFr,
    fee: zone.fee,
    freeThreshold: zone.freeThreshold,
    estimated: (locale === "en" ? zone.estimatedEn : zone.estimatedFr) ?? null,
  }));
}

export const normalizePhone = (value: string) => value.replace(/\D/g, "").slice(-9);

/**
 * Customer return request for clothing in an unsuitable size.
 * Checks: order exists, phone matches, order delivered, within the return window, item is clothing,
 * quantity does not exceed what was bought. Requests are never approved automatically.
 */
export async function createReturnRequest(input: {
  orderNumber: string;
  phone: string;
  reason: string;
  items: Array<{ orderItemId: string; quantity: number }>;
}) {
  const data = await getOrderByNumber(input.orderNumber);
  if (!data || normalizePhone(data.order.customerPhone) !== normalizePhone(input.phone)) {
    throw new OrderError("not_found", "Order not found for this phone number");
  }
  const { order, items } = data;
  if (order.status !== "delivered" || !order.deliveredAt) {
    throw new OrderError("not_returnable", "Returns are available once the order is delivered");
  }
  const ageDays = (Date.now() - order.deliveredAt.getTime()) / 86_400_000;
  if (ageDays > BUSINESS.returnDays) {
    throw new OrderError("not_returnable", "The return window has closed", { days: BUSINESS.returnDays });
  }

  const productRows = await db.select().from(products).where(inArray(products.id, items.map((i) => i.productId)));
  const categoryRows = await db.select().from(categories);
  const clothing = new Set(
    categoryRows
      .filter((c) => c.slug.startsWith("vetements") || categoryRows.some((p) => p.id === c.parentId && p.slug === "vetements"))
      .map((c) => c.id),
  );

  const created = [];
  for (const requested of input.items) {
    const item = items.find((i) => i.id === requested.orderItemId);
    if (!item) throw new OrderError("not_returnable", "Item not in this order");
    const product = productRows.find((p) => p.id === item.productId);
    if (!product || !clothing.has(product.categoryId)) {
      throw new OrderError("not_returnable", "Only clothing in an unsuitable size can be returned", { item: item.name });
    }
    if (requested.quantity < 1 || requested.quantity > item.quantity) {
      throw new OrderError("not_returnable", "Quantity exceeds the quantity purchased", { item: item.name });
    }
    // Quantities already requested (and not rejected) count against the quantity purchased.
    const [already] = await db
      .select({ total: sql<number>`coalesce(sum(${returnRequests.quantity}), 0)::int` })
      .from(returnRequests)
      .where(and(eq(returnRequests.orderItemId, item.id), inArray(returnRequests.status, ["requested", "approved", "received", "completed"])));
    if ((already?.total ?? 0) + requested.quantity > item.quantity) {
      throw new OrderError("not_returnable", "This quantity has already been requested for return", { item: item.name });
    }
    const [row] = await db
      .insert(returnRequests)
      .values({ orderId: order.id, orderItemId: item.id, quantity: requested.quantity, reason: input.reason })
      .returning({ id: returnRequests.id });
    created.push({ id: row!.id, item: item.name, quantity: requested.quantity });
  }
  return created;
}


/** Items the customer may return, after checking phone, delivery date, window and clothing category. */
export async function returnableItems(orderNumber: string, phone: string, locale: Locale) {
  const data = await getOrderByNumber(orderNumber);
  if (!data || normalizePhone(data.order.customerPhone) !== normalizePhone(phone)) return null;
  const { order, items } = data;
  const categoryRows = await db.select().from(categories);
  const productRows = await db.select().from(products).where(inArray(products.id, items.map((i) => i.productId)));
  const clothingIds = new Set(
    categoryRows
      .filter((c) => c.slug.startsWith("vetements") || categoryRows.some((p) => p.id === c.parentId && p.slug === "vetements"))
      .map((c) => c.id),
  );
  const windowOpen = !!order.deliveredAt && (Date.now() - order.deliveredAt.getTime()) / 86_400_000 <= BUSINESS.returnDays;
  const delivered = order.status === "delivered";
  return {
    status: order.status,
    windowOpen: delivered && windowOpen,
    days: BUSINESS.returnDays,
    items: items.map((item) => {
      const product = productRows.find((p) => p.id === item.productId);
      const clothing = !!product && clothingIds.has(product.categoryId);
      return {
        id: item.id,
        name: item.name,
        variantLabel: item.variantLabel,
        quantity: item.quantity,
        eligible: delivered && windowOpen && clothing,
        clothing,
      };
    }),
    locale,
  };
}
