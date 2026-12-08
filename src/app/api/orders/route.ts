import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getSessionCustomer } from "@/lib/customer-auth";
import { createOrder, OrderError } from "@/lib/orders";
import { logger } from "@/lib/logger";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const isCameroonPhone = (value: string) => /^(\+?237)?[62]\d{8}$/.test(value.replace(/[\s.-]/g, ""));
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .or(z.literal(""))
    .transform((value) => value || undefined);

const orderSchema = z.object({
  locale: z.enum(["fr", "en"]).default("fr"),
  idempotencyKey: z.uuid(),
  items: z.array(z.object({ variantId: z.uuid(), quantity: z.number().int().min(1).max(99) })).min(1).max(50),
  customer: z.object({
    name: z.string().trim().min(2).max(100),
    phone: z.string().trim().refine(isCameroonPhone, { message: "phoneInvalid" }),
    whatsapp: optionalText(30),
    email: z.email().max(254).optional().or(z.literal("")).transform((value) => value || undefined),
    city: z.string().trim().min(2).max(80),
    zoneId: z.uuid(),
    address: z.string().trim().min(5).max(300),
    instructions: optionalText(500),
  }),
  paymentMethod: z.enum(["cash_on_delivery", "orange_money", "mtn_momo", "bank_transfer"]),
});

/** POST /api/orders: validates the request, re-prices from the database and reserves stock atomically. */
export async function POST(request: NextRequest) {
  const client = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!rateLimit(`orders:${client}`, 10, 10 * 60_000)) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  }
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const parsed = orderSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validation", fields: parsed.error.issues.map((issue) => ({ path: issue.path.join("."), code: issue.message })) },
      { status: 400 },
    );
  }
  try {
    // Signed-in customers get the order linked to their account; guests check out anonymously.
    const session = await getSessionCustomer().catch(() => null);
    const order = await createOrder({ ...parsed.data, customerId: session?.id });
    return NextResponse.json(order, { status: order.replayed ? 200 : 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof OrderError) {
      const status = error.code === "out_of_stock" ? 409 : 400;
      return NextResponse.json({ error: error.code, detail: error.detail ?? null }, { status });
    }
    logger.error("api.order_failed", { error });
    return NextResponse.json({ error: "server_error" }, { status: 500 });
  }
}
