import type { Metadata } from "next";
import Link from "next/link";
import { ProductListing } from "@/components/product-listing";
import { asLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { getCategoryTree } from "@/lib/catalog";
import { localePath, t } from "@/lib/format";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  return { title: getDictionary(asLocale((await params).locale)).searchPage.title, robots: { index: false, follow: true } };
}

export default async function SearchPage({ params, searchParams }: Props) {
  const locale = asLocale((await params).locale);
  const dict = getDictionary(locale);
  const query = await searchParams;
  const raw = Array.isArray(query.q) ? query.q[0] : query.q;
  const q = (raw ?? "").trim().slice(0, 100);

  if (!q) {
    const tree = await getCategoryTree(locale);
    return (
      <div className="container-site pb-20 pt-10 md:pt-14">
        <h1 className="font-display text-4xl font-medium md:text-5xl">{dict.searchPage.title}</h1>
        <p className="mt-4 text-[14px] text-muted">{dict.searchPage.noQuery}</p>
        <p className="label mt-10 text-muted">{dict.searchPage.popular}</p>
        <ul className="mt-4 flex flex-wrap gap-2">
          {tree.map((category) => (
            <li key={category.id}>
              <Link href={localePath(locale, `/shop/${category.slug}`)} className="inline-flex h-9 items-center border border-line px-4 text-[13px] hover:border-ink">
                {category.name}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <ProductListing
      locale={locale}
      dict={dict}
      title={t(dict.searchPage.resultsFor, { q })}
      basePath="/search"
      search={q}
      params={query}
      breadcrumbs={[{ name: dict.nav.home, href: localePath(locale) }, { name: dict.searchPage.title }]}
    />
  );
}
