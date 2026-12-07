import type { Metadata } from "next";
import { ProductListing } from "@/components/product-listing";
import { asLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { localePath } from "@/lib/format";
import { alternates } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const dict = getDictionary(asLocale((await params).locale));
  const locale = asLocale((await params).locale);
  return { title: dict.nav.allProducts, alternates: alternates(locale, "/shop") };
}

export default async function ShopPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const locale = asLocale((await params).locale);
  const dict = getDictionary(locale);
  return (
    <ProductListing
      locale={locale}
      dict={dict}
      title={dict.nav.allProducts}
      basePath="/shop"
      params={await searchParams}
      breadcrumbs={[{ name: dict.nav.home, href: localePath(locale) }, { name: dict.nav.shop }]}
    />
  );
}
