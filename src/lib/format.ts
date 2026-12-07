import type { Locale } from "@/i18n/config";

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

/** Deterministic XAF formatting (same output on server and client). */
export function formatPrice(amount: number, locale: Locale): string {
  const separator = locale === "fr" ? "\u202F" : ",";
  return `${Math.round(amount).toString().replace(/\B(?=(\d{3})+(?!\d))/g, separator)}\u00A0FCFA`;
}

export function localePath(locale: Locale, path = "/"): string {
  if (path === "/" || path === "") return `/${locale}`;
  return `/${locale}${path.startsWith("/") ? path : `/${path}`}`;
}

/** "Only {n} left" style templates. */
export function t(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in vars ? String(vars[key]) : match));
}
