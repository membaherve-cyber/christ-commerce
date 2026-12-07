import { NextResponse, type NextRequest } from "next/server";

/**
 * Locale routing (Next.js 16 "proxy"). Every storefront URL carries a locale prefix (/fr, /en).
 * Unprefixed requests redirect using: NEXT_LOCALE cookie → Accept-Language → French.
 */
const LOCALES = ["fr", "en"];

function preferredLocale(request: NextRequest): string {
  const cookie = request.cookies.get("NEXT_LOCALE")?.value;
  if (cookie && LOCALES.includes(cookie)) return cookie;
  const ranked = (request.headers.get("accept-language") ?? "")
    .split(",")
    .map((part) => {
      const [tag, quality] = part.trim().split(";q=");
      return { lang: (tag ?? "").toLowerCase().slice(0, 2), q: quality ? Number(quality) : 1 };
    })
    .filter((entry) => entry.lang && !Number.isNaN(entry.q))
    .sort((a, b) => b.q - a.q);
  return ranked.find((entry) => LOCALES.includes(entry.lang))?.lang ?? "fr";
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (LOCALES.includes(pathname.split("/")[1] ?? "")) return NextResponse.next();
  const url = request.nextUrl.clone();
  url.pathname = `/${preferredLocale(request)}${pathname === "/" ? "" : pathname}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!api|_next|images|fonts|.*\\..*).*)"],
};
