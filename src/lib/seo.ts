import type { Locale } from "@/i18n/config";

/** Canonical + hreflang alternates for a locale-agnostic path ("/shop"). */
export function alternates(locale: Locale, path: string) {
  const suffix = path === "/" ? "" : path;
  return {
    canonical: `/${locale}${suffix}`,
    languages: { fr: `/fr${suffix}`, en: `/en${suffix}`, "x-default": `/fr${suffix}` },
  };
}

/** Safe JSON-LD serialisation (prevents </script> injection). */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
