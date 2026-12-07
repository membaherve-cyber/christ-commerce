import { NextResponse, type NextRequest } from "next/server";
import { asLocale } from "@/i18n/config";
import { getProductDetail } from "@/lib/catalog";
import { logger } from "@/lib/logger";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/** GET /api/products/[slug]?locale= — live detail for the quick-view dialog. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const client = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!rateLimit(`products:${client}`, 120, 60_000)) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  }
  const { slug } = await params;
  if (!slug || slug.length > 120) return NextResponse.json({ error: "invalid_slug" }, { status: 400 });
  try {
    const product = await getProductDetail(asLocale(request.nextUrl.searchParams.get("locale")), slug);
    if (!product) return NextResponse.json({ error: "not_found" }, { status: 404 });
    return NextResponse.json({ product }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    logger.error("api.product_failed", { error });
    return NextResponse.json({ error: "server_error" }, { status: 500 });
  }
}
