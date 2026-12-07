import type { Metadata } from "next";
import Link from "next/link";
import { WhatsAppIcon } from "@/components/icons";
import { asLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { BUSINESS, WHATSAPP_TEMPLATES, whatsappUrl } from "@/lib/business";
import { localePath } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const dict = getDictionary(asLocale((await params).locale));
  return { title: dict.contact.title };
}

export default async function ContactPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = asLocale((await params).locale);
  const dict = getDictionary(locale);
  const rows = [
    { label: dict.contact.contact, value: `${BUSINESS.contactName} · ${BUSINESS.contactRole[locale]}` },
    { label: dict.contact.phone, value: BUSINESS.phone, href: `tel:+${BUSINESS.whatsappDigits}` },
    { label: dict.contact.email, value: BUSINESS.email, href: `mailto:${BUSINESS.email}` },
    { label: dict.contact.location, value: `${BUSINESS.city}, ${BUSINESS.country[locale]}` },
  ];
  return (
    <div className="container-site pb-20 pt-6 md:pt-8">
      <nav aria-label={dict.breadcrumb} className="text-[12px] text-muted">
        <Link href={localePath(locale)} className="hover:text-ink">
          {dict.nav.home}
        </Link>{" "}
        / <span className="text-ink">{dict.contact.title}</span>
      </nav>
      <div className="mt-8 grid gap-12 lg:grid-cols-2 lg:gap-20">
        <div>
          <h1 className="font-display text-4xl font-medium md:text-5xl">{dict.contact.title}</h1>
          <p className="mt-4 max-w-md text-[15px] leading-relaxed text-ink-soft">{dict.contact.intro}</p>
          <a href={whatsappUrl(WHATSAPP_TEMPLATES.general[locale])} target="_blank" rel="noopener noreferrer" className="btn-primary mt-8">
            <WhatsAppIcon size={18} />
            {dict.contact.whatsapp}
          </a>
        </div>
        <dl className="divide-y divide-line border-y border-line">
          {rows.map((row) => (
            <div key={row.label} className="py-5">
              <dt className="label text-muted">{row.label}</dt>
              <dd className="mt-1.5 break-words text-[15px] text-ink">
                {row.href ? (
                  <a href={row.href} className="link-underline">
                    {row.value}
                  </a>
                ) : (
                  row.value
                )}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
