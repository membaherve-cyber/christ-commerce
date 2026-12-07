import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  blogPosts,
  brands,
  categories,
  deliveryZones,
  departments,
  homepageSections,
  productMedia,
  productReviews,
  productVariants,
  products,
  promotions,
  testimonials,
  type HomeSectionContent,
  type ProductOption,
} from "@/db/schema";
import type { Locale } from "@/i18n/config";
import { normalizeText, searchTerms } from "@/lib/search";

/* ------------------------------------------------------------------
   Pricing and stock rules (single source of truth)
   - A variant uses its own retail price when set, otherwise the product price.
   - The promotion price applies only to variants that use the product price, and only when lower.
   - Available stock = on hand − reserved.
   ------------------------------------------------------------------ */
type PriceSource = { retailPrice: number; promoPrice: number | null };
export function priceOf(product: PriceSource, variant?: { retailPrice: number | null }) {
  const base = variant?.retailPrice ?? product.retailPrice;
  const promo = variant?.retailPrice == null ? product.promoPrice : null;
  if (promo != null && promo > 0 && promo < base) return { price: promo, compareAt: base as number | null };
  return { price: base, compareAt: null as number | null };
}

export const availableOf = (variant: { stockOnHand: number; stockReserved: number }) =>
  Math.max(0, variant.stockOnHand - variant.stockReserved);

const loc = (fr: string, en: string, locale: Locale) => (locale === "en" ? en || fr : fr || en);
const bi = (value: { fr: string; en: string }, locale: Locale) => (locale === "en" ? value.en || value.fr : value.fr || value.en);

/* ------------------------------------------------------------------
   Categories
   ------------------------------------------------------------------ */
export type CategoryNode = {
  id: string;
  slug: string;
  name: string;
  imageUrl: string | null;
  parentId: string | null;
  children: CategoryNode[];
};

export async function getCategoryTree(locale: Locale): Promise<CategoryNode[]> {
  const rows = await db
    .select()
    .from(categories)
    .where(eq(categories.isActive, true))
    .orderBy(asc(categories.sortOrder), asc(categories.nameFr));
  const nodes = new Map<string, CategoryNode>();
  for (const row of rows) {
    nodes.set(row.id, {
      id: row.id,
      slug: row.slug,
      name: loc(row.nameFr, row.nameEn, locale),
      imageUrl: row.imageUrl,
      parentId: row.parentId,
      children: [],
    });
  }
  const roots: CategoryNode[] = [];
  for (const node of nodes.values()) {
    const parent = node.parentId ? nodes.get(node.parentId) : undefined;
    if (parent) parent.children.push(node);
    else if (!node.parentId) roots.push(node);
  }
  return roots;
}

export const flattenCategories = (nodes: CategoryNode[]): CategoryNode[] =>
  nodes.flatMap((node) => [node, ...flattenCategories(node.children)]);

export async function getCategoryBySlug(locale: Locale, slug: string) {
  const all = flattenCategories(await getCategoryTree(locale));
  const node = all.find((category) => category.slug === slug);
  if (!node) return null;
  const parent = node.parentId ? (all.find((category) => category.id === node.parentId) ?? null) : null;
  return { node, parent, ids: flattenCategories([node]).map((category) => category.id) };
}

/* ------------------------------------------------------------------
   Products
   ------------------------------------------------------------------ */
type ProductRow = typeof products.$inferSelect;
type VariantRow = typeof productVariants.$inferSelect;
type MediaRow = typeof productMedia.$inferSelect;
type Loaded = { product: ProductRow; variants: VariantRow[]; images: MediaRow[] };

/** Loads published products with their variants and images (three bounded queries). */
async function loadPublished(ids?: string[]): Promise<Loaded[]> {
  if (ids && ids.length === 0) return [];
  const rows = await db
    .select()
    .from(products)
    .where(ids ? and(eq(products.status, "published"), inArray(products.id, ids)) : eq(products.status, "published"))
    .orderBy(asc(products.createdAt));
  if (!rows.length) return [];
  const productIds = rows.map((row) => row.id);
  const [variants, images] = await Promise.all([
    db
      .select()
      .from(productVariants)
      .where(and(inArray(productVariants.productId, productIds), eq(productVariants.isActive, true)))
      .orderBy(asc(productVariants.sortOrder)),
    db
      .select()
      .from(productMedia)
      .where(inArray(productMedia.productId, productIds))
      .orderBy(asc(productMedia.sortOrder)),
  ]);
  return rows.map((product) => ({
    product,
    variants: variants.filter((variant) => variant.productId === product.id),
    images: images.filter((image) => image.productId === product.id),
  }));
}

export type ProductCard = {
  id: string;
  slug: string;
  name: string;
  /** Number of active variants (drives quick-add vs quick-view on cards). */
  variantCount: number;
  /** The single variant when a product has exactly one (safe quick-add). */
  singleVariant: { id: string; productId: string; available: number } | null;
  categoryId: string;
  categoryName: string;
  image: { url: string; alt: string } | null;
  hoverImage: { url: string; alt: string } | null;
  price: number;
  compareAt: number | null;
  discountPct: number;
  priceFrom: boolean;
  isNew: boolean;
  isBestseller: boolean;
  isFeatured: boolean;
  inStock: boolean;
  onSale: boolean;
  sizes: string[];
  lengths: string[];
  colours: string[];
  sortDate: number;
  searchable: string;
};

function toCard(entry: Loaded, locale: Locale, categoryNames: Map<string, string>): ProductCard {
  const { product, variants, images } = entry;
  const priced = variants.map((variant) => ({ ...priceOf(product, variant), available: availableOf(variant) }));
  const purchasable = priced.filter((row) => row.available > 0);
  const basis = purchasable.length ? purchasable : priced;
  const cheapest = basis.length
    ? basis.reduce((best, row) => (row.price < best.price ? row : best))
    : { ...priceOf(product), available: 0 };
  const prices = priced.map((row) => row.price);
  const name = loc(product.nameFr, product.nameEn, locale);
  const singleVariant =
    variants.length === 1
      ? { id: variants[0]!.id, productId: product.id, available: availableOf(variants[0]!) }
      : null;
  const image = images[0];
  const values = (key: string) => [...new Set(variants.map((variant) => variant.options[key]).filter(Boolean))] as string[];
  const categoryName = categoryNames.get(product.categoryId) ?? "";
  const discountPct =
    cheapest.compareAt && cheapest.compareAt > cheapest.price
      ? Math.round((1 - cheapest.price / cheapest.compareAt) * 100)
      : 0;
  return {
    id: product.id,
    slug: product.slug,
    name,
    variantCount: variants.length,
    singleVariant,
    categoryId: product.categoryId,
    categoryName,
    image: image ? { url: image.url, alt: loc(image.altFr ?? name, image.altEn ?? name, locale) } : null,
    hoverImage: images[1] ? { url: images[1].url, alt: loc(images[1].altFr ?? name, images[1].altEn ?? name, locale) } : null,
    price: cheapest.price,
    compareAt: cheapest.compareAt,
    discountPct,
    priceFrom: new Set(prices).size > 1,
    isNew: product.isNewArrival,
    isBestseller: product.isBestseller,
    isFeatured: product.isFeatured,
    inStock: basis.some((row) => row.available > 0),
    onSale: priced.some((row) => row.compareAt != null),
    sizes: values("size"),
    lengths: values("length"),
    colours: values("colour"),
    sortDate: (product.publishedAt ?? product.createdAt).getTime(),
    searchable: normalizeText(
      [
        name,
        loc(product.descriptionFr, product.descriptionEn, locale),
        product.sku,
        categoryName,
        ...variants.flatMap((v) => Object.values(v.options)),
        // Option labels in both languages, so "20 pouces" and "inches" both match.
        ...((product.options ?? []) as ProductOption[]).flatMap((option) => [
          option.label.fr,
          option.label.en,
          ...option.values.flatMap((value) => [value.label.fr, value.label.en]),
        ]),
      ].join(" "),
    ),
  };
}

async function categoryNameMap(locale: Locale): Promise<Map<string, string>> {
  const rows = await db.select().from(categories);
  return new Map(rows.map((row) => [row.id, loc(row.nameFr, row.nameEn, locale)]));
}

export type ListingFilters = {
  categoryIds?: string[];
  search?: string;
  inStock?: boolean;
  onSale?: boolean;
  newOnly?: boolean;
  bestOnly?: boolean;
  min?: number;
  max?: number;
  sizes?: string[];
  lengths?: string[];
  colours?: string[];
};
export type SortKey = "featured" | "newest" | "price-asc" | "price-desc";
export type Listing = {
  items: ProductCard[];
  total: number;
  page: number;
  pageCount: number;
  facets: { sizes: string[]; lengths: string[]; colours: string[] };
};

export async function listProducts(
  locale: Locale,
  filters: ListingFilters,
  sort: SortKey = "featured",
  page = 1,
  pageSize = 24,
): Promise<Listing> {
  const [entries, names] = await Promise.all([loadPublished(), categoryNameMap(locale)]);
  const catalogue = new Set(filters.categoryIds);
  const scoped = entries
    .map((entry) => toCard(entry, locale, names))
    .filter((card) => !filters.categoryIds || catalogue.has(card.categoryId));

  // Facets reflect the category scope, so customers see what is available there.
  const uniq = (values: string[][]) => [...new Set(values.flat())];
  const facets = {
    sizes: uniq(scoped.map((card) => card.sizes)).sort(sizeCompare),
    lengths: uniq(scoped.map((card) => card.lengths)).sort((a, b) => Number.parseFloat(a) - Number.parseFloat(b)),
    colours: uniq(scoped.map((card) => card.colours)).sort((a, b) => a.localeCompare(b)),
  };

  const terms = filters.search ? searchTerms(filters.search) : [];
  let list = scoped.filter((card) => {
    if (filters.inStock && !card.inStock) return false;
    if (filters.onSale && !card.onSale) return false;
    if (filters.newOnly && !card.isNew) return false;
    if (filters.bestOnly && !card.isBestseller) return false;
    if (filters.min != null && card.price < filters.min) return false;
    if (filters.max != null && card.price > filters.max) return false;
    if (filters.sizes?.length && !filters.sizes.some((value) => card.sizes.includes(value))) return false;
    if (filters.lengths?.length && !filters.lengths.some((value) => card.lengths.includes(value))) return false;
    if (filters.colours?.length && !filters.colours.some((value) => card.colours.includes(value))) return false;
    if (terms.length && !terms.every((term) => card.searchable.includes(term))) return false;
    return true;
  });

  list = list.sort((a, b) => {
    if (sort === "price-asc") return a.price - b.price || b.sortDate - a.sortDate;
    if (sort === "price-desc") return b.price - a.price || b.sortDate - a.sortDate;
    if (sort === "newest") return b.sortDate - a.sortDate;
    return (
      Number(b.inStock) - Number(a.inStock) ||
      Number(b.isFeatured) - Number(a.isFeatured) ||
      b.sortDate - a.sortDate
    );
  });

  const total = list.length;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(Math.max(1, page), pageCount);
  return {
    items: list.slice((current - 1) * pageSize, current * pageSize),
    total,
    page: current,
    pageCount,
    facets,
  };
}

function sizeCompare(a: string, b: string): number {
  const order = ["XS", "S", "M", "L", "X", "XL", "2XL", "XXL", "3XL"];
  const na = Number(a);
  const nb = Number(b);
  if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;
  const ia = order.indexOf(a.toUpperCase());
  const ib = order.indexOf(b.toUpperCase());
  if (ia !== -1 && ib !== -1) return ia - ib;
  return a.localeCompare(b, undefined, { numeric: true });
}

export type ProductDetail = {
  id: string;
  slug: string;
  sku: string;
  name: string;
  description: string;
  categoryId: string;
  categoryName: string;
  categorySlug: string;
  options: Array<{ key: string; label: string; values: Array<{ value: string; label: string }> }>;
  variants: Array<{ id: string; sku: string; options: Record<string, string>; price: number; compareAt: number | null; available: number }>;
  images: Array<{ url: string; alt: string }>;
  specs: Array<{ label: string; value: string }>;
  wholesalePrice: number | null;
  isSample: boolean;
  priceFrom: boolean;
  price: number;
  compareAt: number | null;
  inStock: boolean;
  lowStockThreshold: number;
};

export async function getProductDetail(locale: Locale, slug: string): Promise<ProductDetail | null> {
  const entries = await loadPublished();
  const entry = entries.find((item) => item.product.slug === slug);
  if (!entry) return null;
  const { product, variants, images } = entry;
  const [categoryRow] = await db.select().from(categories).where(eq(categories.id, product.categoryId)).limit(1);
  if (!categoryRow || !categoryRow.isActive) return null;

  const name = loc(product.nameFr, product.nameEn, locale);
  const card = toCard(entry, locale, new Map([[categoryRow.id, loc(categoryRow.nameFr, categoryRow.nameEn, locale)]]));
  const optionDefs = (product.options ?? []) as ProductOption[];
  const priced = variants.map((variant) => ({
    id: variant.id,
    sku: variant.sku,
    options: variant.options,
    ...priceOf(product, variant),
    available: availableOf(variant),
  }));
  return {
    id: product.id,
    slug: product.slug,
    sku: product.sku,
    name,
    description: loc(product.descriptionFr, product.descriptionEn, locale),
    categoryId: categoryRow.id,
    categoryName: loc(categoryRow.nameFr, categoryRow.nameEn, locale),
    categorySlug: categoryRow.slug,
    options: optionDefs
      .filter((option) => option.values.length)
      .map((option) => ({
        key: option.key,
        label: bi(option.label, locale),
        values: option.values.map((value) => ({ value: value.value, label: bi(value.label, locale) })),
      })),
    variants: priced,
    images: images.map((image) => ({ url: image.url, alt: loc(image.altFr ?? name, image.altEn ?? name, locale) })),
    specs: (product.specs ?? []).map((spec) => ({ label: bi(spec.label, locale), value: bi(spec.value, locale) })),
    wholesalePrice: product.wholesalePrice,
    isSample: product.isSample,
    priceFrom: card.priceFrom,
    price: card.price,
    compareAt: card.compareAt,
    inStock: card.inStock,
    lowStockThreshold: 3,
  };
}

export async function getRelatedProducts(locale: Locale, categoryId: string, excludeSlug: string, limit = 4) {
  const result = await listProducts(locale, { categoryIds: [categoryId] }, "featured", 1, limit + 1);
  return result.items.filter((item) => item.slug !== excludeSlug).slice(0, limit);
}

/** Live price and stock for cart lines. The browser never decides prices. */
export async function getCartLines(locale: Locale, variantIds: string[]) {
  const entries = await loadPublished();
  const names = await categoryNameMap(locale);
  const lines = [];
  for (const entry of entries) {
    for (const variant of entry.variants) {
      if (!variantIds.includes(variant.id)) continue;
      const name = loc(entry.product.nameFr, entry.product.nameEn, locale);
      const price = priceOf(entry.product, variant);
      const label = Object.entries(variant.options)
        .map(([key, value]) => `${key}: ${value}`)
        .join(" · ");
      lines.push({
        variantId: variant.id,
        productId: entry.product.id,
        slug: entry.product.slug,
        name,
        sku: variant.sku,
        label,
        image: entry.images[0]?.url ?? null,
        unitPrice: price.price,
        compareAt: price.compareAt,
        available: availableOf(variant),
        categoryName: names.get(entry.product.categoryId) ?? "",
      });
    }
  }
  return lines;
}

/* ------------------------------------------------------------------
   Homepage sections
   ------------------------------------------------------------------ */
export async function getHomeSections(): Promise<Array<{ key: string; type: string; content: HomeSectionContent }>> {
  return db
    .select({ key: homepageSections.key, type: homepageSections.type, content: homepageSections.content })
    .from(homepageSections)
    .where(eq(homepageSections.isActive, true))
    .orderBy(asc(homepageSections.sortOrder));
}

export async function hasSampleProducts(): Promise<boolean> {
  const rows = await db.select({ id: products.id }).from(products).where(and(eq(products.isSample, true), eq(products.status, "published"))).limit(1);
  return rows.length > 0;
}

export { bi as localizedText };

/** Product cards for specific IDs, in the requested order (wishlist). */
export async function getCardsByIds(locale: Locale, ids: string[]): Promise<ProductCard[]> {
  if (!ids.length) return [];
  const [entries, names] = await Promise.all([loadPublished(ids), categoryNameMap(locale)]);
  const order = new Map(ids.map((id, index) => [id, index]));
  return entries
    .map((entry) => toCard(entry, locale, names))
    .sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
}

/* ------------------------------------------------------------------
   Stage 3 helpers: departments, sale summary, shop statistics, reviews
   ------------------------------------------------------------------ */
import { departmentCategorySlugs, type DepartmentSlug, type FamilySlug } from "@/lib/departments";

/** Category IDs for a department, optionally narrowed to a product family. */
export async function getDepartmentCategoryIds(department: DepartmentSlug, family?: FamilySlug | null): Promise<string[]> {
  const slugs = new Set(departmentCategorySlugs(department, family));
  if (!slugs.size) return [];
  const rows = await db.select({ id: categories.id, slug: categories.slug }).from(categories).where(eq(categories.isActive, true));
  return rows.filter((row) => slugs.has(row.slug)).map((row) => row.id);
}

export async function getDepartments(locale: Locale) {
  const rows = await db.select().from(departments).where(eq(departments.isActive, true)).orderBy(asc(departments.sortOrder));
  return rows.map((row) => ({
    slug: row.slug,
    name: loc(row.nameFr, row.nameEn, locale),
    description: loc(row.descriptionFr ?? "", row.descriptionEn ?? "", locale),
    imageUrl: row.imageUrl,
  }));
}

/** Real sale figures from the live catalogue: product count and best discount. */
export async function getSaleSummary(locale: Locale): Promise<{ count: number; maxPct: number } | null> {
  const result = await listProducts(locale, { onSale: true }, "featured", 1, 500);
  if (!result.items.length) return null;
  return { count: result.total, maxPct: Math.max(...result.items.map((item) => item.discountPct)) };
}

/** Genuine shop statistics for the "Why shop with us" strip — never fabricated. */
export async function getShopStats(): Promise<{ products: number; categories: number; zones: number; onSale: number }> {
  const [productRows, categoryRows, zoneRows, saleRows] = await Promise.all([
    db.select({ id: products.id }).from(products).where(eq(products.status, "published")),
    db.select({ id: categories.id }).from(categories).where(eq(categories.isActive, true)),
    db.select({ id: deliveryZones.id }).from(deliveryZones),
    db.select({ id: products.id }).from(products).where(and(eq(products.status, "published"), sql`${products.promoPrice} IS NOT NULL`)),
  ]);
  return { products: productRows.length, categories: categoryRows.length, zones: zoneRows.length, onSale: saleRows.length };
}

export async function getActivePromotion(locale: Locale) {
  const now = new Date();
  const rows = await db
    .select()
    .from(promotions)
    .where(eq(promotions.isActive, true))
    .orderBy(asc(promotions.sortOrder));
  const current = rows.find(
    (row) =>
      (!row.startsAt || row.startsAt <= now) &&
      (!row.endsAt || row.endsAt > now),
  );
  if (!current) return null;
  return {
    id: current.id,
    title: loc(current.titleFr, current.titleEn, locale),
    subtitle: loc(current.subtitleFr, current.subtitleEn, locale),
    ctaLabel: current.ctaLabelFr || current.ctaLabelEn ? loc(current.ctaLabelFr ?? "", current.ctaLabelEn ?? "", locale) : null,
    ctaHref: current.ctaHref,
    // Countdown target comes ONLY from a real expiry date.
    endsAt: current.endsAt ? current.endsAt.toISOString() : null,
  };
}

export async function getBrands() {
  return db.select().from(brands).where(eq(brands.isActive, true)).orderBy(asc(brands.sortOrder));
}

export async function getTestimonials(locale: Locale) {
  const rows = await db.select().from(testimonials).where(eq(testimonials.isPublished, true)).orderBy(asc(testimonials.sortOrder));
  return rows.map((row) => ({
    id: row.id,
    authorName: row.authorName,
    city: row.city,
    quote: locale === "en" ? row.quoteEn || row.quoteFr : row.quoteFr,
    rating: row.rating,
  }));
}

export async function getBlogPosts(locale: Locale, limit = 3) {
  const rows = await db
    .select()
    .from(blogPosts)
    .where(eq(blogPosts.isPublished, true))
    .orderBy(asc(blogPosts.publishedAt))
    .limit(limit);
  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    title: loc(row.titleFr, row.titleEn, locale),
    excerpt: loc(row.excerptFr, row.excerptEn, locale),
    imageUrl: row.imageUrl,
    publishedAt: row.publishedAt,
  }));
}

export async function getBlogPost(locale: Locale, slug: string) {
  const [row] = await db.select().from(blogPosts).where(and(eq(blogPosts.slug, slug), eq(blogPosts.isPublished, true))).limit(1);
  if (!row) return null;
  return {
    slug: row.slug,
    title: loc(row.titleFr, row.titleEn, locale),
    excerpt: loc(row.excerptFr, row.excerptEn, locale),
    body: locale === "en" ? row.bodyEn || row.bodyFr : row.bodyFr,
    imageUrl: row.imageUrl,
    publishedAt: row.publishedAt,
  };
}

/** Approved reviews for a product. Empty → the UI shows no rating at all. */
export async function getProductReviews(productId: string) {
  return db
    .select()
    .from(productReviews)
    .where(and(eq(productReviews.productId, productId), eq(productReviews.isApproved, true)))
    .orderBy(asc(productReviews.createdAt));
}

/** Second product image for the hover effect, where a product has one. */
export function hoverImageOf(entry: { images: Array<{ url: string }> }): string | null {
  return entry.images[1]?.url ?? null;
}
