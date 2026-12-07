import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductListing } from "@/components/product-listing";
import { asLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { getDepartmentCategoryIds, getDepartments } from "@/lib/catalog";
import { FAMILY_LABELS, isDepartment, resolveFamily } from "@/lib/departments";
import { localePath } from "@/lib/format";
import { alternates } from "@/lib/seo";

export const dynamic = "force-dynamic";

type Params = Promise<{ locale: string; department: string; category: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale: raw, department, category } = await params;
  const locale = asLocale(raw);
  const family = resolveFamily(category);
  if (!isDepartment(department) || !family) return { robots: { index: false } };
  const dept = (await getDepartments(locale)).find((entry) => entry.slug === department);
  return {
    title: `${FAMILY_LABELS[family][locale]} — ${dept?.name ?? department}`,
    alternates: alternates(locale, `/${department}/${category}`),
  };
}

export default async function DepartmentCategoryPage({ params, searchParams }: { params: Params; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { locale: raw, department, category } = await params;
  const locale = asLocale(raw);
  const family = resolveFamily(category);
  if (!isDepartment(department) || !family) notFound();
  const dict = getDictionary(locale);
  const dept = (await getDepartments(locale)).find((entry) => entry.slug === department);
  if (!dept) notFound();
  // Valid combinations always resolve: an empty aisle shows the empty state, never a 404.
  const categoryIds = await getDepartmentCategoryIds(department, family);
  return (
    <ProductListing
      locale={locale}
      dict={dict}
      title={FAMILY_LABELS[family][locale]}
      eyebrow={dept.name}
      basePath={`/${department}/${category}`}
      params={await searchParams}
      base={{ categoryIds }}
      breadcrumbs={[
        { name: dict.nav.home, href: localePath(locale) },
        { name: dept.name, href: localePath(locale, `/${department}`) },
        { name: FAMILY_LABELS[family][locale] },
      ]}
    />
  );
}
