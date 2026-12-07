/**
 * Order and stock tests against the real database.
 *   npx tsx scripts/test-orders.ts
 * Creates test orders (customer name "TEST …") and removes them afterwards, restoring stock levels.
 */
import "dotenv/config";
import { and, eq, inArray, like } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { db, pool } from "../src/db";
import { deliveryZones, orderItems, orders, productVariants, returnRequests, stockMovements } from "../src/db/schema";
import { createReturnRequest, OrderError as ReturnError } from "../src/lib/orders";
import { createOrder, OrderError, transitionOrder, type CreateOrderInput } from "../src/lib/orders";

let passed = 0;
let failed = 0;
const check = (name: string, ok: boolean, detail = "") => {
  if (ok) passed += 1;
  else failed += 1;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${!ok && detail ? `  → ${detail}` : ""}`);
};

async function variantBySku(sku: string) {
  const [row] = await db.select().from(productVariants).where(eq(productVariants.sku, sku)).limit(1);
  if (!row) throw new Error(`Missing variant ${sku}. Run the sample seed first.`);
  return row;
}

async function orderInput(variantId: string, quantity: number, key = randomUUID()): Promise<CreateOrderInput> {
  const [zone] = await db.select().from(deliveryZones).where(eq(deliveryZones.slug, "douala")).limit(1);
  return {
    idempotencyKey: key,
    locale: "fr",
    items: [{ variantId, quantity }],
    customer: { name: "TEST Client", phone: "691167794", city: "Douala", zoneId: zone!.id, address: "Test address 1" },
    paymentMethod: "cash_on_delivery",
  };
}

/** Cancels open test orders (releasing their reservations), then deletes every test order and its ledger rows. */
async function removeTestOrders() {
  const testOrders = await db.select().from(orders).where(like(orders.customerName, "TEST%"));
  for (const order of testOrders) {
    if (order.status !== "cancelled" && order.status !== "dispatched" && order.status !== "delivered") {
      await transitionOrder(order.id, "cancelled").catch(() => undefined);
    }
  }
  const numbers = testOrders.map((o) => o.orderNumber);
  if (numbers.length) {
    const ids = testOrders.map((o) => o.id);
    await db.delete(returnRequests).where(inArray(returnRequests.orderId, ids));
    await db.delete(orderItems).where(inArray(orderItems.orderId, ids));
    await db.delete(orders).where(inArray(orders.id, ids));
    await db.delete(stockMovements).where(inArray(stockMovements.reference, numbers));
  }
}

/** Removes test orders and restores the stock levels recorded before the tests started. */
async function cleanup(startSnapshot: { id: string; onHand: number; reserved: number }) {
  await removeTestOrders();
  await db
    .update(productVariants)
    .set({ stockOnHand: startSnapshot.onHand, stockReserved: startSnapshot.reserved })
    .where(eq(productVariants.id, startSnapshot.id));
}

async function main() {
  await removeTestOrders(); // leftovers from earlier runs are released first
  const start = await variantBySku("CC-VET-001-02"); // Robe midi wax, size XL
  const variant = start;
  const snapshot = { id: start.id, onHand: start.stockOnHand, reserved: start.stockReserved };
  const base = { onHand: start.stockOnHand, reserved: start.stockReserved };
  const reservedNow = async () => (await variantBySku("CC-VET-001-02")).stockReserved;
  const onHandNow = async () => (await variantBySku("CC-VET-001-02")).stockOnHand;

  // 1. Creating an order reserves stock and records the ledger.
  const key1 = randomUUID();
  const first = await createOrder(await orderInput(variant.id, 2, key1));
  check("order created in status order_received", first.status === "order_received" && !first.replayed);
  check("reservation increases reserved stock by the ordered quantity", (await reservedNow()) === base.reserved + 2);
  check("order total equals subtotal when delivery fee is to be confirmed", first.deliveryFee === null && first.total === first.subtotal);
  check("subtotal is computed from database prices (18 000 × 2)", first.subtotal === 36000, `got ${first.subtotal}`);

  // 2. The same idempotency key never reserves twice.
  const replay = await createOrder(await orderInput(variant.id, 2, key1));
  check("repeated request returns the same order", replay.orderNumber === first.orderNumber && replay.replayed);
  check("repeated request does not reserve stock again", (await reservedNow()) === base.reserved + 2);

  // 3. Over-selling is rejected and leaves no trace.
  const available = start.stockOnHand - (base.reserved + 2);
  const tooMany = await createOrder(await orderInput(variant.id, available + 1)).then(
    () => null,
    (error: unknown) => error,
  );
  check("order above available stock is rejected", tooMany instanceof OrderError && tooMany.code === "out_of_stock", String(tooMany));
  check("rejected order leaves reserved stock unchanged", (await reservedNow()) === base.reserved + 2);

  // 4. Cancelling releases the reservation.
  const cancel = await transitionOrder(first.orderNumber ? (await db.select().from(orders).where(eq(orders.orderNumber, first.orderNumber)))[0]!.id : "", "cancelled");
  check("cancellation changes status", cancel.changed && cancel.status === "cancelled");
  check("cancellation releases the reservation", (await reservedNow()) === base.reserved);

  // 5. Dispatch removes stock from on-hand and reserved.
  const second = await createOrder(await orderInput(variant.id, 3));
  const secondId = (await db.select().from(orders).where(eq(orders.orderNumber, second.orderNumber)))[0]!.id;
  for (const step of ["processing", "ready_for_dispatch", "dispatched"] as const) {
    await transitionOrder(secondId, step);
  }
  check("dispatch removes the sold quantity from on-hand stock", (await onHandNow()) === base.onHand - 3, `on hand ${await onHandNow()}`);
  check("dispatch clears the reservation", (await reservedNow()) === base.reserved);

  // 6. Repeating a transition is a safe no-op.
  const again = await transitionOrder(secondId, "dispatched");
  check("repeated dispatch is a no-op", !again.changed && (await onHandNow()) === base.onHand - 3);

  // 7. Invalid transitions are refused.
  const invalid = await transitionOrder(secondId, "cancelled").then(() => null, (error: unknown) => error);
  check("cancelling a dispatched order is refused", invalid instanceof OrderError && invalid.code === "invalid_transition");

  // 8. Delivery stamps the date used for the return window.
  await transitionOrder(secondId, "delivered");
  const [delivered] = await db.select().from(orders).where(eq(orders.id, secondId));
  check("delivered order records delivery date", !!delivered?.deliveredAt);

  // 8b. Return requests: quantities cannot exceed what was bought, even across several requests.
  const [item] = await db.select().from(orderItems).where(eq(orderItems.orderId, secondId));
  const requestOne = await createReturnRequest({ orderNumber: second.orderNumber, phone: "691167794", reason: "Taille trop petite", items: [{ orderItemId: item!.id, quantity: 2 }] }).then(() => true, () => false);
  check("first return request is accepted", requestOne);
  const overReturn = await createReturnRequest({ orderNumber: second.orderNumber, phone: "691167794", reason: "Taille trop petite", items: [{ orderItemId: item!.id, quantity: 2 }] }).then(() => null, (e: unknown) => e);
  check("returning more than the quantity left is refused", overReturn instanceof ReturnError && overReturn.code === "not_returnable", String(overReturn));
  const wrongPhone = await createReturnRequest({ orderNumber: second.orderNumber, phone: "600000000", reason: "Taille trop petite", items: [{ orderItemId: item!.id, quantity: 1 }] }).then(() => null, (e: unknown) => e);
  check("return refused when the phone number does not match", wrongPhone instanceof ReturnError && wrongPhone.code === "not_found");

  // 9. Two buyers racing for the last available units: exactly one succeeds.
  const remaining = (await variantBySku("CC-VET-001-02")).stockOnHand - (await reservedNow());
  if (remaining >= 1) {
    const results = await Promise.allSettled([
      createOrder(await orderInput(variant.id, remaining)),
      createOrder(await orderInput(variant.id, remaining)),
    ]);
    const succeeded = results.filter((r) => r.status === "fulfilled").length;
    check("concurrent buyers cannot both take the last units", succeeded === 1, `${succeeded} succeeded`);
    check("concurrent reservation counted once", (await reservedNow()) === base.reserved + remaining);
  } else {
    check("concurrency test skipped (no stock left)", true);
  }

  await cleanup(snapshot);
  const after = await variantBySku("CC-VET-001-02");
  check("sample stock restored after tests", after.stockOnHand === base.onHand && after.stockReserved === base.reserved);
  console.log(`\n${passed} passed, ${failed} failed`);
  await pool.end();
  process.exit(failed ? 1 : 0);
}

main().catch(async (error: unknown) => {
  console.error(error);
  await pool.end();
  process.exit(1);
});
