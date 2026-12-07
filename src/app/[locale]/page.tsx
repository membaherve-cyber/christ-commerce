import type { Metadata } from "next";
import { HomeSections } from "@/components/home-sections";
import { asLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { getHomeSections } from "@/lib/catalog";
import { BUSINESS } from "@/lib/business";
import { alternates, serializeJsonLd } from "@/lib/seo";
import { absoluteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  return { alternates: alternates(asLocale((await params).locale), "/") };
}

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = asLocale((await params).locale);
  const sections = await getHomeSections();
  const organization = {
    "@context": "https://schema.org",
    "@type": "ClothingStore",
    name: BUSINESS.brand,
    url: absoluteUrl(`/${locale}`),
    email: BUSINESS.email,
    telephone: BUSINESS.phone,
    currenciesAccepted: BUSINESS.currency,
    address: {
      "@type": "PostalAddress",
      addressLocality: BUSINESS.city,
      addressCountry: BUSINESS.country[locale],
    },
  };
  return (
    <>
      <HomeSections sections={sections} locale={locale} dict={getDictionary(locale)} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(organization) }} />
    </>
  );
}
