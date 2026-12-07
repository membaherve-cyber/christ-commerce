import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { asLocale } from "@/i18n/config";
import { createReturnRequest, OrderError, returnableItems } from "@/lib/orders";
import { logger } from "@/lib/logger";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const client = (request: NextRequest) => request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";

/** GET /api/returns?orderNumber=…&phone=…: the items a customer may return (phone must match). */
export async function GET(request: NextRequest) {
  if (!rateLimit(`returns-lookup:${client(request)}`, 20, 10 * 60_000)) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  }
  const orderNumber = request.nextUrl.searchParams.get("orderNumber")?.trim() ?? "";
  const phone = request.nextUrl.searchParams.get("phone")?.trim() ?? "";
  if (orderNumber.length < 5 || orderNumber.length > 30 || phone.length < 9 || phone.length > 30) {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }
  const result = await returnableItems(orderNumber, phone, asLocale(request.nextUrl.searchParams.get("locale")));
  if (!result) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
}

const returnSchema = z.object({
  locale: z.enum(["fr", "en"]).default("fr"),
  orderNumber: z.string().trim().min(5).max(30),
  phone: z.string().trim().min(9).max(30),
  reason: z.string().trim().min(5).max(500),
  items: z.array(z.object({ orderItemId: z.uuid(), quantity: z.number().int().min(1).max(99) })).min(1).max(50),
});

/** POST /api/returns: creates a request for review. Nothing is approved automatically. */
export async function POST(request: NextRequest) {
  if (!rateLimit(`returns:${client(request)}`, 10, 10 * 60_000)) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  }
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const parsed = returnSchema.safeParse(json);
  if (!parsed.success) return NextResponse.json({ error: "validation" }, { status: 400 });
  try {
    const created = await createReturnRequest(parsed.data);
    return NextResponse.json({ requests: created }, { status: 201 });
  } catch (error) {
    if (error instanceof OrderError) return NextResponse.json({ error: error.code }, { status: error.code === "not_found" ? 404 : 400 });
    logger.error("api.return_failed", { error });
    return NextResponse.json({ error: "server_error" }, { status: 500 });
  }
}
