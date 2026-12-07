import type { MetadataRoute } from "next";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { products } from "@/db/schema";
import { locales } from "@/i18n/config";
import { flattenCategories, getCategoryTree } from "@/lib/catalog";
import { DEPARTMENTS, FAMILIES } from "@/lib/departments";
import { absoluteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

/** Bilingual sitemap with hreflang alternates. Sample products are excluded. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [tree, rows] = await Promise.all([
    getCategoryTree("fr"),
    db.select({ slug: products.slug, updatedAt: products.updatedAt }).from(products).where(and(eq(products.status, "published"), eq(products.isSample, false))),
  ]);
  const paths: Array<{ path: string; priority: number; lastModified?: Date }> = [
    { path: "", priority: 1 },
    { path: "/shop", priority: 0.9 },
    { path: "/new-arrivals", priority: 0.8 },
    { path: "/promotions", priority: 0.7 },
    { path: "/bestsellers", priority: 0.7 },
    { path: "/blog", priority: 0.5 },
    ...DEPARTMENTS.map((department) => ({ path: `/${department.slug}`, priority: 0.8 })),
    ...DEPARTMENTS.flatMap((department) =>
      Object.keys(FAMILIES).map((family) => ({ path: `/${department.slug}/${family}`, priority: 0.7 })),
    ),
    ...flattenCategories(tree).map((category) => ({ path: `/shop/${category.slug}`, priority: 0.8 })),
    ...rows.map((row) => ({ path: `/product/${row.slug}`, priority: 0.7, lastModified: row.updatedAt })),
  ];
  return paths.flatMap(({ path, priority, lastModified }) =>
    locales.map((locale) => ({
      url: absoluteUrl(`/${locale}${path}`),
      lastModified,
      priority,
      alternates: { languages: Object.fromEntries(locales.map((alt) => [alt, absoluteUrl(`/${alt}${path}`)])) },
    })),
  );
}
