import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductListing } from "@/components/product-listing";
import { asLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { getDepartmentCategoryIds, getDepartments } from "@/lib/catalog";
import { FAMILY_LABELS, isDepartment, type FamilySlug } from "@/lib/departments";
import { localePath } from "@/lib/format";
import { alternates } from "@/lib/seo";

export const dynamic = "force-dynamic";

type Params = Promise<{ locale: string; department: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale: raw, department } = await params;
  const locale = asLocale(raw);
  if (!isDepartment(department)) return { robots: { index: false } };
  const dept = (await getDepartments(locale)).find((entry) => entry.slug === department);
  return {
    title: dept?.name ?? department,
    description: dept?.description || undefined,
    alternates: alternates(locale, `/${department}`),
  };
}

export default async function DepartmentPage({ params, searchParams }: { params: Params; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { locale: raw, department } = await params;
  const locale = asLocale(raw);
  if (!isDepartment(department)) notFound();
  const dict = getDictionary(locale);
  const dept = (await getDepartments(locale)).find((entry) => entry.slug === department);
  if (!dept) notFound();
  const categoryIds = await getDepartmentCategoryIds(department);
  const families = (Object.keys(FAMILY_LABELS) as FamilySlug[]).map((family) => ({
    href: `/${department}/${family}`,
    label: FAMILY_LABELS[family][locale],
  }));
  return (
    <div>
      <ProductListing
        locale={locale}
        dict={dict}
        title={dept.name}
        description={dept.description || undefined}
        basePath={`/${department}`}
        params={await searchParams}
        base={{ categoryIds }}
        breadcrumbs={[{ name: dict.nav.home, href: localePath(locale) }, { name: dept.name }]}
      />
      <nav aria-label={dict.header.shopByDepartment} className="container-site -mt-6 pb-16">
        <ul className="flex flex-wrap gap-2">
          {families.map((family) => (
            <li key={family.href}>
              <Link
                href={localePath(locale, family.href)}
                className="inline-flex h-10 items-center rounded-full border border-line-strong bg-white px-5 text-[13px] transition-colors hover:border-ink"
              >
                {family.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
