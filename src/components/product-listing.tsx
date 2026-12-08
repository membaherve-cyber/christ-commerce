import Link from "next/link";
import { ChevronDownIcon } from "@/components/icons";
import { ProductCard } from "@/components/product-card";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { listProducts, type ListingFilters, type SortKey } from "@/lib/catalog";
import { cn, localePath, t } from "@/lib/format";

type Params = Record<string, string | string[] | undefined>;
const SORTS: SortKey[] = ["featured", "newest", "price-asc", "price-desc"];
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
const many = (value: string | string[] | undefined) =>
  (Array.isArray(value) ? value : value ? [value] : []).slice(0, 20).map((item) => item.slice(0, 40));
const number = (value: string | string[] | undefined) => {
  const raw = first(value);
  return raw && /^\d{1,9}$/.test(raw) ? Number(raw) : undefined;
};

export function parseListingParams(params: Params, defaultSort: SortKey) {
  const sortRaw = first(params.sort) as SortKey | undefined;
  return {
    sort: sortRaw && SORTS.includes(sortRaw) ? sortRaw : defaultSort,
    page: Math.max(1, number(params.page) ?? 1),
    filters: {
      inStock: first(params.stock) === "1",
      onSale: first(params.sale) === "1",
      min: number(params.min),
      max: number(params.max),
      sizes: many(params.size),
      lengths: many(params.length),
      colours: many(params.colour),
    },
  };
}

function query(entries: Array<[string, string | string[] | undefined]>): string {
  const search = new URLSearchParams();
  for (const [key, value] of entries) {
    if (value === undefined || value === "") continue;
    for (const item of Array.isArray(value) ? value : [value]) search.append(key, item);
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}

export async function ProductListing({
  locale,
  dict,
  title,
  description,
  eyebrow,
  basePath,
  params,
  base,
  search,
  defaultSort = "featured",
  breadcrumbs,
}: {
  locale: Locale;
  dict: Dictionary;
  title: string;
  description?: string;
  eyebrow?: string;
  basePath: string;
  params: Params;
  base?: ListingFilters;
  search?: string;
  defaultSort?: SortKey;
  breadcrumbs: Array<{ name: string; href?: string }>;
}) {
  const parsed = parseListingParams(params, defaultSort);
  const filters: ListingFilters = {
    ...base,
    ...parsed.filters,
    inStock: Boolean(base?.inStock || parsed.filters.inStock),
    onSale: Boolean(base?.onSale || parsed.filters.onSale),
    search,
  };
  const result = await listProducts(locale, filters, parsed.sort, parsed.page);
  const path = localePath(locale, basePath);
  const sortParam = parsed.sort === defaultSort ? undefined : parsed.sort;
  const state = (page?: number): string =>
    `${path}${query([
      ["q", search],
      ["stock", parsed.filters.inStock ? "1" : undefined],
      ["sale", parsed.filters.onSale ? "1" : undefined],
      ["min", parsed.filters.min?.toString()],
      ["max", parsed.filters.max?.toString()],
      ["size", parsed.filters.sizes],
      ["length", parsed.filters.lengths],
      ["colour", parsed.filters.colours],
      ["sort", sortParam],
      ["page", page && page > 1 ? String(page) : undefined],
    ])}`;
  const active = parsed.filters.sizes.length + parsed.filters.lengths.length + parsed.filters.colours.length + Number(parsed.filters.inStock) + Number(parsed.filters.onSale) + Number(parsed.filters.min != null || parsed.filters.max != null);
  const count = result.total === 1 ? dict.listing.countOne : t(dict.listing.count, { n: result.total });
  const chip = "inline-flex h-11 min-w-11 cursor-pointer items-center justify-center border border-line-strong px-3 text-[13px] transition-colors hover:border-ink peer-checked:border-ink peer-checked:bg-ink peer-checked:text-white peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-ink";
  const legend = "label mb-4 block text-ink";

  return (
    <div className="container-site pb-20 pt-6 md:pt-8">
      <nav aria-label={dict.breadcrumb} className="text-[12px] text-muted">
        <ol className="flex flex-wrap items-center gap-2">
          {breadcrumbs.map((crumb, index) => (
            <li key={`${crumb.name}-${index}`} className="flex items-center gap-2">
              {index > 0 && <span aria-hidden="true">/</span>}
              {crumb.href ? (
                <Link href={crumb.href} className="hover:text-ink">
                  {crumb.name}
                </Link>
              ) : (
                <span className="text-ink" aria-current="page">
                  {crumb.name}
                </span>
              )}
            </li>
          ))}
        </ol>
      </nav>
      <header className="mt-6 max-w-2xl">
        {eyebrow && <p className="label text-gold-deep">{eyebrow}</p>}
        <h1 className="mt-2 font-display text-4xl font-medium leading-tight text-ink md:text-5xl">{title}</h1>
        {description && <p className="mt-3 text-[15px] leading-relaxed text-muted">{description}</p>}
      </header>

      <div className="mt-8 grid gap-10 lg:grid-cols-[230px_minmax(0,1fr)] xl:gap-14">
        {/* One filter form: a sidebar on desktop, a disclosure panel on mobile. */}
        <details open className="group lg:self-start">
          <summary className="flex h-12 cursor-pointer items-center justify-between border-y border-line text-[12px] font-medium uppercase tracking-[0.16em] lg:hidden">
            {dict.listing.filters}
            {active > 0 && ` (${active})`}
            <ChevronDownIcon size={16} className="transition-transform group-open:rotate-180" />
          </summary>
          <form id="listing-filters" method="get" action={path} className="space-y-8 pt-6 lg:sticky lg:top-28 lg:pt-0">
            {search && <input type="hidden" name="q" value={search} />}
            <fieldset>
              <legend className={legend}>{dict.listing.availability}</legend>
              <div className="space-y-3">
                <label className="flex cursor-pointer items-center gap-3 text-[14px] text-ink-soft">
                  <input type="checkbox" name="stock" value="1" defaultChecked={parsed.filters.inStock} className="h-5 w-5 accent-ink" />
                  {dict.listing.inStockOnly}
                </label>
                <label className="flex cursor-pointer items-center gap-3 text-[14px] text-ink-soft">
                  <input type="checkbox" name="sale" value="1" defaultChecked={parsed.filters.onSale} className="h-5 w-5 accent-ink" />
                  {dict.listing.onSaleOnly}
                </label>
              </div>
            </fieldset>
            <fieldset>
              <legend className={legend}>{dict.listing.price}</legend>
              <div className="flex items-center gap-2">
                <input type="number" name="min" min={0} step={500} inputMode="numeric" defaultValue={parsed.filters.min} placeholder={dict.listing.min} aria-label={dict.listing.min} className="input h-11 px-3" />
                <span aria-hidden="true" className="text-muted">–</span>
                <input type="number" name="max" min={0} step={500} inputMode="numeric" defaultValue={parsed.filters.max} placeholder={dict.listing.max} aria-label={dict.listing.max} className="input h-11 px-3" />
              </div>
            </fieldset>
            {result.facets.sizes.length > 0 && (
              <fieldset>
                <legend className={legend}>{dict.listing.size}</legend>
                <div className="flex flex-wrap gap-2">
                  {result.facets.sizes.map((size) => (
                    <label key={size}>
                      <input type="checkbox" name="size" value={size} defaultChecked={parsed.filters.sizes.includes(size)} className="peer sr-only" />
                      <span className={chip}>{size}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            {result.facets.lengths.length > 0 && (
              <fieldset>
                <legend className={legend}>{dict.listing.length}</legend>
                <div className="flex flex-wrap gap-2">
                  {result.facets.lengths.map((length) => (
                    <label key={length}>
                      <input type="checkbox" name="length" value={length} defaultChecked={parsed.filters.lengths.includes(length)} className="peer sr-only" />
                      <span className={chip}>{length}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            {result.facets.colours.length > 0 && (
              <fieldset>
                <legend className={legend}>{dict.listing.colour}</legend>
                <div className="space-y-3">
                  {result.facets.colours.map((colour) => (
                    <label key={colour} className="flex cursor-pointer items-center gap-3 text-[14px] text-ink-soft">
                      <input type="checkbox" name="colour" value={colour} defaultChecked={parsed.filters.colours.includes(colour)} className="h-5 w-5 accent-ink" />
                      {colour}
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            <div className="flex gap-2">
              <button type="submit" className="btn-primary h-11 flex-1 px-4">
                {dict.listing.apply}
              </button>
              <Link href={`${path}${query(search ? [["q", search]] : [])}`} className="btn-secondary h-11 px-4">
                {dict.listing.reset}
              </Link>
            </div>
          </form>
        </details>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-4 border-y border-line py-3">
            <p className="text-[13px] text-muted" aria-live="polite">
              {count}
            </p>
            <label className="flex items-center gap-2 text-[13px]">
              <span className="text-muted">{dict.listing.sort}</span>
              <select form="listing-filters" name="sort" defaultValue={parsed.sort} className="h-11 border border-line bg-white px-2 text-[13px] focus:border-ink focus:outline-none">
                <option value="featured">{dict.listing.sortFeatured}</option>
                <option value="newest">{dict.listing.sortNewest}</option>
                <option value="price-asc">{dict.listing.sortPriceAsc}</option>
                <option value="price-desc">{dict.listing.sortPriceDesc}</option>
              </select>
            </label>
          </div>

          {result.items.length > 0 ? (
            <ul className="mt-8 grid grid-cols-2 gap-x-3 gap-y-10 md:grid-cols-3 sm:gap-x-5 xl:grid-cols-4">
              {result.items.map((product) => (
                <li key={product.id}>
                  <ProductCard product={product} locale={locale} dict={dict} />
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-10 border border-line px-6 py-14 text-center">
              <p className="mx-auto max-w-md text-[15px] leading-relaxed text-ink-soft">{active > 0 || search ? dict.listing.empty : dict.listing.emptyCatalogue}</p>
              <Link href={localePath(locale, "/shop")} className="btn-secondary mt-6">
                {dict.nav.allProducts}
              </Link>
            </div>
          )}

          {result.pageCount > 1 && (
            <nav aria-label={t(dict.listing.pageOf, { page: result.page, total: result.pageCount })} className="mt-14 flex items-center justify-center gap-4">
              {result.page > 1 && (
                <Link href={state(result.page - 1)} rel="prev" className="btn-secondary h-11 px-5">
                  {dict.listing.previous}
                </Link>
              )}
              <span className="text-[13px] text-muted">{t(dict.listing.pageOf, { page: result.page, total: result.pageCount })}</span>
              {result.page < result.pageCount && (
                <Link href={state(result.page + 1)} rel="next" className="btn-secondary h-11 px-5">
                  {dict.listing.next}
                </Link>
              )}
            </nav>
          )}
        </div>
      </div>
    </div>
  );
}
