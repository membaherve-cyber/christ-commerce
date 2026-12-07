import { WhatsAppIcon } from "@/components/icons";
import { whatsappUrl } from "@/lib/business";
import { WHATSAPP_TEMPLATES } from "@/lib/business";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";

export function WhatsAppFloat({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  return (
    <a
      href={whatsappUrl(WHATSAPP_TEMPLATES.general[locale])}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={dict.whatsapp.label}
      className="fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-4 z-30 inline-flex h-12 items-center gap-2 rounded-full bg-ink px-3.5 text-white shadow-[0_8px_24px_rgba(0,0,0,0.18)] transition-colors hover:bg-ink-soft sm:right-6 sm:px-5"
    >
      <WhatsAppIcon size={22} />
      <span className="hidden text-[12px] font-medium uppercase tracking-[0.14em] sm:inline">{dict.whatsapp.float}</span>
    </a>
  );
}
