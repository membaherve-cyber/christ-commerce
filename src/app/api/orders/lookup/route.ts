import { NextResponse, type NextRequest } from "next/server";
import { asLocale } from "@/i18n/config";
import { getOrderByNumber, normalizePhone } from "@/lib/orders";
import { logger } from "@/lib/logger";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/**
 * GET /api/orders/lookup?orderNumber=…&phone=… — public order tracking.
 * The phone must match the order; only status-level facts are returned.
 */
export async function GET(request: NextRequest) {
  const client = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!rateLimit(`orders-lookup:${client}`, 20, 10 * 60_000)) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  }
  const orderNumber = (request.nextUrl.searchParams.get("orderNumber") ?? "").trim().toUpperCase().slice(0, 30);
  const phone = (request.nextUrl.searchParams.get("phone") ?? "").trim().slice(0, 30);
  if (orderNumber.length < 5 || phone.length < 9) {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }
  try {
    void asLocale(request.nextUrl.searchParams.get("locale"));
    const data = await getOrderByNumber(orderNumber);
    if (!data || normalizePhone(data.order.customerPhone) !== normalizePhone(phone)) {
      return NextResponse.json({ error: "not_found" }, { status: 404 });
    }
    return NextResponse.json(
      {
        order: {
          orderNumber: data.order.orderNumber,
          status: data.order.status,
          total: data.order.total,
          itemCount: data.items.reduce((sum, item) => sum + item.quantity, 0),
        },
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    logger.error("api.order_lookup_failed", { error });
    return NextResponse.json({ error: "server_error" }, { status: 500 });
  }
}
