/**
 * Stage 3 seed: departments, site settings, the real-offers promotion and the
 * new homepage sections. Idempotent — never overwrites management content.
 *   npx tsx scripts/seed-shopcart.ts
 */
import "dotenv/config";
import { eq, sql } from "drizzle-orm";
import { db, pool } from "../src/db";
import { categories, departments, homepageSections, products, promotions, siteSettings } from "../src/db/schema";
import { DEPARTMENTS, departmentOfCategory } from "../src/lib/departments";

async function main() {
  for (const [index, department] of DEPARTMENTS.entries()) {
    await db
      .insert(departments)
      .values({
        slug: department.slug,
        nameFr: department.name.fr,
        nameEn: department.name.en,
        descriptionFr: department.description.fr,
        descriptionEn: department.description.en,
        imageUrl: department.image,
        sortOrder: (index + 1) * 10,
      })
      .onConflictDoNothing({ target: departments.slug });
  }
  console.log("✔ departments ready");

  // Backfill product departments from leaf categories (only where unset).
  const rows = await db.select({ id: products.id, slug: categories.slug }).from(products).innerJoin(categories, eq(products.categoryId, categories.id));
  let classified = 0;
  for (const row of rows) {
    const department = departmentOfCategory(row.slug);
    if (!department) continue;
    const updated = await db
      .update(products)
      .set({ department })
      .where(sql`${products.id} = ${row.id} AND ${products.department} IS NULL`)
      .returning({ id: products.id });
    classified += updated.length;
  }
  console.log(`✔ products classified into departments (${classified} updated)`);

  const settings: Array<[string, Record<string, unknown>]> = [
    [
      "announcement",
      {
        messages: {
          fr: ["Livraison partout au Cameroun", "Retours sous 3 jours pour les tailles de vêtements", "Commandez facilement sur WhatsApp"],
          en: ["Delivery across Cameroon", "3-day returns on clothing sizes", "Order easily on WhatsApp"],
        },
      },
    ],
    [
      "footer",
      {
        description: {
          fr: "Mode, beauté et accessoires sélectionnés avec soin. Vente en gros et au détail depuis Douala, livraison partout au Cameroun.",
          en: "Carefully selected fashion, beauty and accessories. Wholesale and retail from Douala, delivery across Cameroon.",
        },
      },
    ],
    ["social", { instagramUrl: null, facebookUrl: null, tiktokUrl: null }],
    ["currency", { code: "XAF", label: "FCFA" }],
  ];
  for (const [key, value] of settings) {
    await db.insert(siteSettings).values({ key, value }).onConflictDoNothing({ target: siteSettings.key });
  }
  console.log("✔ site settings ready");

  // The only promotion seeded: real on-sale products, NO expiry date, so the
  // banner renders with no countdown rather than a fabricated timer.
  await db
    .insert(promotions)
    .values({
      slug: "offres-speciales",
      titleFr: "Offres spéciales jusqu'à -30 %",
      titleEn: "Special offers up to 30% off",
      subtitleFr: "Une sélection d'articles à prix réduits, dans la limite des stocks.",
      subtitleEn: "A selection of reduced-price items, while stocks last.",
      ctaLabelFr: "Voir les offres",
      ctaLabelEn: "Shop the offers",
      ctaHref: "/promotions",
      sortOrder: 10,
    })
    .onConflictDoNothing({ target: promotions.slug });
  console.log("✔ promotions ready");

  const sections: Array<{ key: string; type: string; sortOrder: number; content: Record<string, unknown> }> = [
    {
      key: "best_sellers",
      type: "product_rail",
      sortOrder: 32,
      content: {
        title: { fr: "Meilleures ventes", en: "Bestsellers" },
        source: "bestsellers",
        limit: 12,
        viewAllHref: "/bestsellers",
      },
    },
    {
      key: "sale_banner",
      type: "sale_banner",
      sortOrder: 36,
      content: {
        eyebrow: { fr: "Offre à durée limitée", en: "Limited-time offer" },
        title: { fr: "Les offres du moment", en: "This season's offers" },
        viewAllHref: "/promotions",
      },
    },
    {
      key: "departments",
      type: "departments",
      sortOrder: 44,
      content: { title: { fr: "Acheter par univers", en: "Shop by department" } },
    },
    {
      key: "testimonials_stats",
      type: "testimonials_stats",
      sortOrder: 54,
      content: {
        title: { fr: "Ils nous font confiance", en: "What our customers say" },
        statsTitle: { fr: "Pourquoi acheter chez nous", en: "Why shop with us" },
      },
    },
    {
      key: "blog_latest",
      type: "blog_latest",
      sortOrder: 64,
      content: { title: { fr: "Dernières nouvelles", en: "Latest news" }, sectionLimit: 3, viewAllHref: "/blog" },
    },
    {
      key: "faq_section",
      type: "faq_section",
      sortOrder: 68,
      content: { title: { fr: "Questions fréquentes", en: "Frequently asked questions" }, sectionLimit: 6, viewAllHref: "/faq" },
    },
    {
      key: "trust_strip",
      type: "trust_strip",
      sortOrder: 72,
      content: {},
    },
  ];
  for (const section of sections) {
    await db
      .insert(homepageSections)
      .values({ ...section, content: section.content as never })
      .onConflictDoNothing({ target: homepageSections.key });
  }
  // Category cards gain the three collection cards (only when never customised).
  await db.execute(sql`
    UPDATE homepage_sections
    SET content = content || '{"departmentSlugs": ["women", "men", "children"]}',
        updated_at = now()
    WHERE key = 'categories' AND NOT (content ? 'departmentSlugs')`);
  // Social gallery defaults to four real catalogue images (only when never customised).
  await db.execute(sql`
    UPDATE homepage_sections
    SET content = content || '{"galleryImages": ["/images/products/perruque-full-lace-body-wave.jpg", "/images/products/collier-maille-doree.jpg", "/images/products/montre-chronographe.jpg", "/images/products/sac-croco.jpg"]}',
        updated_at = now()
    WHERE key = 'newsletter' AND NOT (content ? 'galleryImages')`);
  console.log("✔ homepage sections ready");
}

main()
  .then(() => pool.end())
  .catch(async (error: unknown) => {
    console.error(error);
    await pool.end();
    process.exit(1);
  });
