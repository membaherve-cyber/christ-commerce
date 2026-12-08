import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import "../globals.css";
import { AnnouncementBar } from "@/components/announcement-bar";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { ServiceWorkerRegister } from "@/components/sw-register";
import { WhatsAppFloat } from "@/components/whatsapp-float";
import { BUSINESS } from "@/lib/business";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { getCategoryTree, getDepartments, hasSampleProducts } from "@/lib/catalog";
import { siteUrl } from "@/lib/site";

// Self-hosted variable fonts (no runtime requests to Google).
const sans = localFont({ src: "../../fonts/jost-latin-wght-normal.woff2", variable: "--font-jost", weight: "300 700", display: "swap" });
const display = localFont({
  src: [
    { path: "../../fonts/cormorant-latin-wght-normal.woff2", weight: "300 700", style: "normal" },
    { path: "../../fonts/cormorant-latin-wght-italic.woff2", weight: "300 700", style: "italic" },
  ],
  variable: "--font-cormorant",
  display: "swap",
});

export const dynamic = "force-dynamic";

export const viewport: Viewport = { themeColor: "#ffffff", width: "device-width", initialScale: 1 };

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale: raw } = await params;
  const locale = isLocale(raw) ? raw : "fr";
  const description =
    locale === "en"
      ? "Carefully selected clothing, shoes, jewellery, watches, wigs and handbags. Wholesale and retail in Douala, delivery across Cameroon."
      : "Vêtements, chaussures, bijoux, montres, perruques et sacs sélectionnés avec soin. Vente en gros et au détail à Douala, livraison partout au Cameroun.";
  return {
    metadataBase: new URL(siteUrl),
    title: { default: `${BUSINESS.brand} · ${locale === "en" ? "Fashion, wigs, jewellery and watches" : "Mode, perruques, bijoux et montres"}`, template: `%s | ${BUSINESS.brand}` },
    description,
    applicationName: BUSINESS.brand,
    openGraph: { type: "website", siteName: BUSINESS.brand, locale: locale === "en" ? "en_CM" : "fr_CM" },
    formatDetection: { telephone: false },
  };
}

export default async function LocaleLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  if (!isLocale(raw)) notFound();
  const locale = raw;
  const dict = getDictionary(locale);
  const [tree, departments, showNotice] = await Promise.all([
    getCategoryTree(locale),
    getDepartments(locale),
    hasSampleProducts(),
  ]);
  const categories = tree.map((node) => ({ slug: node.slug, name: node.name }));

  return (
    <html lang={locale} className={`${sans.variable} ${display.variable}`}>
      <body className="bg-surface">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:bg-ink focus:px-4 focus:py-3 focus:text-white">
          {dict.skip}
        </a>
        {showNotice && (
          <p className="bg-sand-deep px-4 py-2 text-center text-[12px] text-ink-soft">{dict.notice}</p>
        )}
        <AnnouncementBar locale={locale} dict={dict} />
        <SiteHeader locale={locale} brand={BUSINESS.brand} dict={dict} categories={categories} departments={departments} />
        <main id="main" className="min-h-[60vh]">
          {children}
        </main>
        <SiteFooter locale={locale} dict={dict} categories={categories} departments={departments} />
        <WhatsAppFloat locale={locale} dict={dict} />
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
