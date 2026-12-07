import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductListing } from "@/components/product-listing";
import { asLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { getCategoryBySlug } from "@/lib/catalog";
import { localePath } from "@/lib/format";
import { alternates } from "@/lib/seo";

export const dynamic = "force-dynamic";

type Params = Promise<{ locale: string; category: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale: raw, category } = await params;
  const locale = asLocale(raw);
  const data = await getCategoryBySlug(locale, category);
  return data
    ? { title: data.node.name, alternates: alternates(locale, `/shop/${data.node.slug}`) }
    : { robots: { index: false } };
}

export default async function CategoryPage({ params, searchParams }: { params: Params; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { locale: raw, category } = await params;
  const locale = asLocale(raw);
  const dict = getDictionary(locale);
  const data = await getCategoryBySlug(locale, category);
  if (!data) notFound();
  const crumbs = [
    { name: dict.nav.home, href: localePath(locale) },
    { name: dict.nav.shop, href: localePath(locale, "/shop") },
    ...(data.parent ? [{ name: data.parent.name, href: localePath(locale, `/shop/${data.parent.slug}`) }] : []),
    { name: data.node.name },
  ];
  return (
    <ProductListing
      locale={locale}
      dict={dict}
      title={data.node.name}
      eyebrow={data.parent?.name}
      basePath={`/shop/${data.node.slug}`}
      params={await searchParams}
      base={{ categoryIds: data.ids }}
      breadcrumbs={crumbs}
    />
  );
}
