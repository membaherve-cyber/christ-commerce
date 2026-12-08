"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { locales, type Locale } from "@/i18n/config";

/** FR | EN switcher: keeps the current page and remembers the choice in a cookie. */
export function LanguageSwitcher({ locale }: { locale: Locale }) {
  const pathname = usePathname() ?? `/${locale}`;
  const hrefFor = (target: Locale) => {
    const parts = pathname.split("/");
    parts[1] = target;
    return parts.join("/") || `/${target}`;
  };
  return (
    <div role="group" aria-label="Langue / Language" className="flex items-center gap-1 text-[12px] tracking-[0.12em]">
      {locales.map((target, index) => (
        <span key={target} className="flex items-center gap-2">
          {index > 0 && (
            <span aria-hidden="true" className="text-line-strong">
              |
            </span>
          )}
          <Link
            href={hrefFor(target)}
            hrefLang={target}
            lang={target}
            aria-current={target === locale ? "true" : undefined}
            onClick={() => {
              document.cookie = `NEXT_LOCALE=${target}; path=/; max-age=31536000; samesite=lax`;
            }}
            className={`inline-flex min-h-11 min-w-11 items-center justify-center px-1.5 ${target === locale ? "font-semibold text-ink" : "text-muted transition-colors hover:text-ink"}`}
          >
            {target.toUpperCase()}
          </Link>
        </span>
      ))}
    </div>
  );
}
