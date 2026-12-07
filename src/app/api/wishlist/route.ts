import { NextResponse, type NextRequest } from "next/server";
import { asLocale } from "@/i18n/config";
import { getCardsByIds } from "@/lib/catalog";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** GET /api/wishlist?ids=uuid,uuid&locale=fr → product cards for the wishlist page. */
export async function GET(request: NextRequest) {
  const ids = (request.nextUrl.searchParams.get("ids") ?? "").split(",").filter(Boolean);
  if (ids.length > 100 || !ids.every((id) => UUID.test(id))) {
    return NextResponse.json({ error: "invalid_ids" }, { status: 400 });
  }
  try {
    const products = await getCardsByIds(asLocale(request.nextUrl.searchParams.get("locale")), ids);
    return NextResponse.json({ products }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    logger.error("api.wishlist_failed", { error });
    return NextResponse.json({ error: "server_error" }, { status: 500 });
  }
}
