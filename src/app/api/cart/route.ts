import { NextResponse, type NextRequest } from "next/server";
import { asLocale } from "@/i18n/config";
import { getCartLines } from "@/lib/catalog";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** POST /api/cart { ids: uuid[], locale } → live price, stock and label for each cart line. */
export async function POST(request: NextRequest) {
  let body: { ids?: unknown; locale?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const ids = body.ids;
  if (!Array.isArray(ids) || ids.length > 50 || !ids.every((id): id is string => typeof id === "string" && UUID.test(id))) {
    return NextResponse.json({ error: "invalid_ids" }, { status: 400 });
  }
  try {
    const lines = await getCartLines(asLocale(typeof body.locale === "string" ? body.locale : null), ids);
    return NextResponse.json({ lines }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    logger.error("api.cart_failed", { error });
    return NextResponse.json({ error: "server_error" }, { status: 500 });
  }
}
