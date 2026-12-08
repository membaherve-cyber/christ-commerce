import { LanguageSwitcher } from "@/components/language-switcher";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { getAnnouncementMessages } from "@/lib/settings";

/**
 * Slim announcement bar (ShopCart position, honest content): real delivery /
 * returns / support messages from the backoffice, language selector and the
 * fixed XAF currency badge. No free-shipping claim — the business doesn't offer it.
 */
export async function AnnouncementBar({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  const messages = await getAnnouncementMessages(locale, dict.announcements);
  return (
    <div className="border-b border-line bg-sand text-ink">
      <div className="container-site flex min-h-11 items-center justify-between gap-4 py-1 text-[11px] tracking-[0.08em]">
        <ul className="hidden min-w-0 flex-1 items-center gap-6 md:flex" aria-label={locale === "en" ? "Store information" : "Informations boutique"}>
          {messages.slice(0, 3).map((message) => (
            <li key={message} className="truncate uppercase">
              {message}
            </li>
          ))}
        </ul>
        <p className="min-w-0 flex-1 truncate text-center uppercase md:hidden">{messages[0]}</p>
        <div className="flex shrink-0 items-center gap-3">
          <LanguageSwitcher locale={locale} />
          <span aria-hidden="true" className="text-line-strong">|</span>
          <span className="font-semibold tracking-[0.12em]" title={locale === "en" ? "Prices in CFA francs" : "Prix en francs CFA"}>
            XAF · FCFA
          </span>
        </div>
      </div>
    </div>
  );
}
