/**
 * Database seeding.
 *   npx tsx scripts/seed.ts                 → categories, homepage sections (idempotent)
 *   npx tsx scripts/seed.ts --samples       → add the flagged SAMPLE catalogue (review only)
 *   npx tsx scripts/seed.ts --purge-samples → delete every sample product
 */
import "dotenv/config";
import { eq } from "drizzle-orm";
import { db, pool } from "../src/db";
import {
  categories,
  homepageSections,
  productMedia,
  productVariants,
  products,
  type HomeSectionContent,
  type ProductOption,
  type ProductSpec,
} from "../src/db/schema";
import { seedContent } from "./seed-content";

const CATEGORIES: Array<{ slug: string; fr: string; en: string; image?: string; children: Array<{ slug: string; fr: string; en: string; image?: string }> }> = [
  { slug: "vetements", fr: "Vêtements", en: "Clothing", image: "women-clothing", children: [
    { slug: "vetements-femme", fr: "Vêtements femme", en: "Women's clothing", image: "women-clothing" },
    { slug: "vetements-homme", fr: "Vêtements homme", en: "Men's clothing", image: "men-clothing" },
    { slug: "vetements-enfant", fr: "Vêtements enfant", en: "Children's clothing", image: "kids-clothing" },
  ] },
  { slug: "chaussures", fr: "Chaussures", en: "Shoes", image: "women-shoes", children: [
    { slug: "chaussures-femme", fr: "Chaussures femme", en: "Women's shoes", image: "women-shoes" },
    { slug: "chaussures-homme", fr: "Chaussures homme", en: "Men's shoes", image: "men-shoes" },
    { slug: "chaussures-enfant", fr: "Chaussures enfant", en: "Children's shoes", image: "kids-shoes" },
  ] },
  { slug: "bijoux", fr: "Bijoux", en: "Jewellery", image: "jewellery", children: [
    { slug: "colliers", fr: "Colliers", en: "Necklaces" },
    { slug: "bracelets", fr: "Bracelets", en: "Bracelets" },
    { slug: "boucles-d-oreilles", fr: "Boucles d'oreilles", en: "Earrings" },
    { slug: "bagues", fr: "Bagues", en: "Rings" },
    { slug: "parures", fr: "Parures", en: "Jewellery sets" },
  ] },
  { slug: "montres", fr: "Montres", en: "Watches", image: "watches", children: [
    { slug: "montres-femme", fr: "Montres femme", en: "Women's watches" },
    { slug: "montres-homme", fr: "Montres homme", en: "Men's watches" },
    { slug: "montres-enfant", fr: "Montres enfant", en: "Children's watches" },
  ] },
  { slug: "perruques", fr: "Perruques & extensions", en: "Wigs & hair extensions", image: "wigs", children: [
    { slug: "perruques-full-lace", fr: "Full lace", en: "Full lace" },
    { slug: "perruques-front-lace", fr: "Front lace", en: "Front lace" },
    { slug: "tissages", fr: "Tissages (bundles)", en: "Bundles" },
    { slug: "closures", fr: "Closures", en: "Closures" },
    { slug: "extensions", fr: "Extensions", en: "Hair extensions" },
    { slug: "produits-capillaires", fr: "Autres produits capillaires", en: "Other hair products" },
  ] },
  { slug: "sacs-accessoires", fr: "Sacs & accessoires", en: "Handbags & accessories", image: "bags", children: [
    { slug: "sacs-a-main", fr: "Sacs à main", en: "Handbags" },
    { slug: "porte-monnaie", fr: "Porte-monnaie", en: "Purses" },
    { slug: "accessoires-mode", fr: "Accessoires de mode", en: "Fashion accessories" },
  ] },
];

const SIZES = ["X", "XL", "2XL"];
const lengthOption = (values: number[]): ProductOption => ({
  key: "length",
  label: { fr: "Longueur", en: "Length" },
  values: values.map((n) => ({ value: `${n}"`, label: { fr: `${n} pouces`, en: `${n} inches` } })),
});
const sizeOption = (values: string[] = SIZES): ProductOption => ({
  key: "size",
  label: { fr: "Taille", en: "Size" },
  values: values.map((value) => ({ value, label: { fr: value, en: value } })),
});
const spec = (fr: string, en: string, valueFr: string, valueEn = valueFr): ProductSpec => ({
  label: { fr, en },
  value: { fr: valueFr, en: valueEn },
});

type SampleProduct = {
  slug: string;
  sku: string;
  category: string;
  name: [string, string];
  description: [string, string];
  cost: number;
  price: number;
  promo?: number;
  wholesale?: number;
  featured?: boolean;
  bestseller?: boolean;
  isNew?: boolean;
  options?: ProductOption[];
  variants: Array<{ options?: Record<string, string>; stock: number; price?: number }>;
  specs?: ProductSpec[];
  daysAgo: number;
};

const SAMPLES: SampleProduct[] = [
  { slug: "perruque-full-lace-body-wave", sku: "CC-PER-001", category: "perruques-full-lace",
    name: ["Perruque full lace Body Wave", "Full lace wig, Body Wave"],
    description: ["Perruque full lace à la texture body wave souple et brillante, avec raie libre et ligne frontale naturelle.", "Full lace wig with a soft, glossy body wave texture, free parting and natural hairline."],
    cost: 42000, price: 80000, promo: 65000, wholesale: 60000, featured: true, bestseller: true, isNew: true,
    options: [lengthOption([16, 18, 20, 22])],
    variants: [{ options: { length: '16"' }, stock: 4 }, { options: { length: '18"' }, stock: 3 }, { options: { length: '20"' }, stock: 2 }, { options: { length: '22"' }, stock: 0 }],
    specs: [spec("Type de cheveux", "Hair type", "Cheveux humains", "Human hair"), spec("Texture", "Texture", "Body wave"), spec("Type de lace", "Lace type", "Full lace"), spec("Couleur", "Colour", "Noir naturel (1B)", "Natural black (1B)")],
    daysAgo: 2 },
  { slug: "tissage-deep-wave-lot-de-3", sku: "CC-PER-003", category: "tissages",
    name: ["Tissage Deep Wave, lot de 3", "Deep Wave bundles, set of 3"],
    description: ["Lot de trois tissages aux boucles profondes, pour un volume généreux.", "Set of three bundles with deep curls for generous volume."],
    cost: 28000, price: 45000, wholesale: 38000, bestseller: true,
    options: [lengthOption([16, 18, 20])],
    variants: [{ options: { length: '16"' }, stock: 6 }, { options: { length: '18"' }, stock: 4 }, { options: { length: '20"' }, stock: 3 }],
    specs: [spec("Texture", "Texture", "Deep wave"), spec("Contenu", "Contents", "3 tissages", "3 bundles")],
    daysAgo: 20 },
  { slug: "extensions-a-clips-7-pieces", sku: "CC-PER-004", category: "extensions",
    name: ["Extensions à clips, 7 pièces", "Clip-in hair extensions, 7 pieces"],
    description: ["Extensions à clips faciles à poser soi-même pour ajouter longueur et volume.", "Easy clip-in extensions to add length and volume at home."],
    cost: 18000, price: 30000, promo: 26000, wholesale: 25000,
    options: [lengthOption([18, 22])],
    variants: [{ options: { length: '18"' }, stock: 5 }, { options: { length: '22"' }, stock: 2 }],
    daysAgo: 30 },
  { slug: "robe-midi-wax", sku: "CC-VET-001", category: "vetements-femme",
    name: ["Robe midi en wax", "Wax print midi dress"],
    description: ["Robe midi cintrée en tissu wax aux motifs graphiques, pour le bureau comme pour les cérémonies.", "Fitted midi dress in graphic wax print, for the office and for ceremonies."],
    cost: 9000, price: 18000, wholesale: 14000, featured: true, isNew: true,
    options: [sizeOption()],
    variants: [{ options: { size: "X" }, stock: 4 }, { options: { size: "XL" }, stock: 6 }, { options: { size: "2XL" }, stock: 3 }],
    specs: [spec("Matière", "Material", "Coton wax", "Wax cotton"), spec("Entretien", "Care", "Lavage à 30 °C, à l'envers", "Wash at 30 °C, inside out")],
    daysAgo: 3 },
  { slug: "robe-longue-ceremonie", sku: "CC-VET-002", category: "vetements-femme",
    name: ["Robe longue de cérémonie", "Ceremony maxi dress"],
    description: ["Robe longue fluide aux finitions soignées, pour les mariages et les grandes occasions.", "Flowing maxi dress with refined finishing for weddings and special occasions."],
    cost: 15000, price: 32000, promo: 27000, wholesale: 26000,
    options: [sizeOption()],
    variants: [{ options: { size: "X" }, stock: 2 }, { options: { size: "XL" }, stock: 3 }, { options: { size: "2XL" }, stock: 0 }],
    daysAgo: 12 },
  { slug: "chemise-homme-imprimee", sku: "CC-VET-003", category: "vetements-homme",
    name: ["Chemise homme imprimée", "Men's printed shirt"],
    description: ["Chemise à motifs, coupe ajustée et col classique.", "Patterned shirt with a tailored fit and classic collar."],
    cost: 7000, price: 15000, wholesale: 11500, bestseller: true,
    options: [sizeOption()],
    variants: [{ options: { size: "X" }, stock: 5 }, { options: { size: "XL" }, stock: 5 }, { options: { size: "2XL" }, stock: 4 }],
    daysAgo: 25 },
  { slug: "ensemble-enfant-tunique", sku: "CC-VET-004", category: "vetements-enfant",
    name: ["Ensemble enfant tunique et pantalon", "Kids' tunic and trousers set"],
    description: ["Ensemble deux pièces confortable et élégant pour les fêtes.", "Comfortable two-piece set for celebrations."],
    cost: 6000, price: 13000, wholesale: 10000,
    options: [{ key: "size", label: { fr: "Âge", en: "Age" }, values: [{ value: "4A", label: { fr: "4 ans", en: "4 yrs" } }, { value: "6A", label: { fr: "6 ans", en: "6 yrs" } }, { value: "8A", label: { fr: "8 ans", en: "8 yrs" } }] }],
    variants: [{ options: { size: "4A" }, stock: 3 }, { options: { size: "6A" }, stock: 4 }, { options: { size: "8A" }, stock: 2 }],
    daysAgo: 15 },
  { slug: "escarpins-dores", sku: "CC-CHA-001", category: "chaussures-femme",
    name: ["Escarpins dorés", "Gold pumps"],
    description: ["Escarpins dorés à talon fin, la touche lumineuse de vos tenues de soirée.", "Gold pumps with a slim heel, the finishing touch for evening outfits."],
    cost: 11000, price: 24000, wholesale: 19000, featured: true, isNew: true,
    options: [sizeOption(["37", "38", "39", "40", "41"])],
    variants: [{ options: { size: "37" }, stock: 2 }, { options: { size: "38" }, stock: 3 }, { options: { size: "39" }, stock: 3 }, { options: { size: "40" }, stock: 2 }, { options: { size: "41" }, stock: 1 }],
    specs: [spec("Hauteur du talon", "Heel height", "10 cm")],
    daysAgo: 4 },
  { slug: "sandales-talon-cuir", sku: "CC-CHA-002", category: "chaussures-femme",
    name: ["Sandales à talon en cuir", "Leather heeled sandals"],
    description: ["Sandales à talon en cuir marron, brides fines et maintien confortable.", "Brown leather heeled sandals with slim straps and comfortable support."],
    cost: 10000, price: 22000, promo: 18500, wholesale: 17000,
    options: [sizeOption(["37", "38", "39", "40"])],
    variants: [{ options: { size: "37" }, stock: 2 }, { options: { size: "38" }, stock: 3 }, { options: { size: "39" }, stock: 2 }, { options: { size: "40" }, stock: 1 }],
    specs: [spec("Matière", "Material", "Cuir", "Leather")],
    daysAgo: 18 },
  { slug: "mocassins-homme-cuir", sku: "CC-CHA-003", category: "chaussures-homme",
    name: ["Mocassins homme en cuir", "Men's leather loafers"],
    description: ["Mocassins en cuir noir à détail doré, pour le bureau comme le week-end.", "Black leather loafers with a gold detail, for the office or the weekend."],
    cost: 14000, price: 30000, wholesale: 24000, bestseller: true,
    options: [sizeOption(["40", "41", "42", "43", "44", "45"])],
    variants: [{ options: { size: "40" }, stock: 2 }, { options: { size: "41" }, stock: 3 }, { options: { size: "42" }, stock: 3 }, { options: { size: "43" }, stock: 3 }, { options: { size: "44" }, stock: 2 }, { options: { size: "45" }, stock: 1 }],
    specs: [spec("Matière", "Material", "Cuir", "Leather")],
    daysAgo: 22 },
  { slug: "baskets-enfant", sku: "CC-CHA-004", category: "chaussures-enfant",
    name: ["Baskets enfant colorées", "Kids' colourful sneakers"],
    description: ["Baskets légères et colorées, faciles à enfiler pour l'école et les jeux.", "Light, colourful sneakers that slip on easily for school and play."],
    cost: 6000, price: 14000, wholesale: 11000,
    options: [sizeOption(["28", "29", "30", "31", "32", "33"])],
    variants: [{ options: { size: "28" }, stock: 2 }, { options: { size: "29" }, stock: 3 }, { options: { size: "30" }, stock: 3 }, { options: { size: "31" }, stock: 2 }, { options: { size: "32" }, stock: 2 }, { options: { size: "33" }, stock: 1 }],
    daysAgo: 35 },
  { slug: "collier-maille-doree", sku: "CC-BIJ-001", category: "colliers",
    name: ["Collier maille dorée", "Gold chain necklace"],
    description: ["Collier maille fine en acier inoxydable plaqué or, à porter seul ou superposé.", "Fine gold-plated stainless steel chain, to wear alone or layered."],
    cost: 3500, price: 9000, wholesale: 6500, bestseller: true, isNew: true,
    variants: [{ stock: 12 }],
    specs: [spec("Matière", "Material", "Acier inoxydable plaqué or", "Gold-plated stainless steel")],
    daysAgo: 6 },
  { slug: "creoles-dorees", sku: "CC-BIJ-002", category: "boucles-d-oreilles",
    name: ["Créoles dorées", "Gold hoop earrings"],
    description: ["Créoles légères au fini texturé, faciles à porter au quotidien.", "Lightweight textured hoops, easy to wear every day."],
    cost: 2500, price: 7000, promo: 5500, wholesale: 5000,
    variants: [{ stock: 15 }],
    specs: [spec("Matière", "Material", "Laiton plaqué or", "Gold-plated brass")],
    daysAgo: 28 },
  { slug: "montre-chronographe", sku: "CC-MON-001", category: "montres-homme",
    name: ["Montre homme chronographe", "Men's chronograph watch"],
    description: ["Chronographe au cadran sobre, robuste et élégant au quotidien.", "Chronograph with a clean dial, sturdy and elegant for everyday wear."],
    cost: 14000, price: 35000, promo: 29000, wholesale: 27000, bestseller: true,
    variants: [{ stock: 4 }],
    specs: [spec("Mouvement", "Movement", "Quartz"), spec("Diamètre du boîtier", "Case diameter", "42 mm")],
    daysAgo: 26 },
  { slug: "sac-croco", sku: "CC-SAC-001", category: "sacs-a-main",
    name: ["Sac à main structuré effet croco", "Structured croc-effect handbag"],
    description: ["Sac à main structuré au grain effet croco, avec anses et bandoulière amovible.", "Structured handbag with a croc-effect finish, top handles and a removable strap."],
    cost: 12000, price: 28000, wholesale: 22000, featured: true, bestseller: true,
    options: [{ key: "colour", label: { fr: "Couleur", en: "Colour" }, values: [{ value: "noir", label: { fr: "Noir", en: "Black" } }, { value: "marron", label: { fr: "Marron", en: "Brown" } }] }],
    variants: [{ options: { colour: "noir" }, stock: 5 }, { options: { colour: "marron" }, stock: 3 }],
    specs: [spec("Matière", "Material", "Similicuir effet croco", "Croc-effect faux leather")],
    daysAgo: 8 },
  { slug: "sac-bleu-nuit", sku: "CC-SAC-002", category: "sacs-a-main",
    name: ["Sac à main bleu nuit", "Midnight blue handbag"],
    description: ["Sac à main bleu nuit aux lignes épurées, assez spacieux pour le quotidien.", "Midnight blue handbag with clean lines, roomy enough for every day."],
    cost: 11000, price: 26000, promo: 21000, wholesale: 20000, isNew: true,
    variants: [{ stock: 4 }],
    specs: [spec("Matière", "Material", "Similicuir", "Faux leather")],
    daysAgo: 7 },
];

const HOME_SECTIONS: Array<{ key: string; type: string; content: HomeSectionContent }> = [
  {
    key: "hero",
    type: "hero",
    content: {
      eyebrow: { fr: "Douala · Cameroun", en: "Douala · Cameroon" },
      title: { fr: "L'élégance, sans compromis.", en: "Elegance, without compromise." },
      text: {
        fr: "Mode, perruques, bijoux et montres sélectionnés avec soin. La qualité, pas la quantité.",
        en: "Carefully selected fashion, wigs, jewellery and watches. Quality, not quantity.",
      },
      ctaLabel: { fr: "Découvrir la boutique", en: "Shop the collection" },
      ctaHref: "/shop",
      secondaryCtaLabel: { fr: "Nouveautés", en: "New arrivals" },
      secondaryCtaHref: "/new-arrivals",
      imageDesktop: "/images/hero/hero-poster.jpg",
      imageMobile: "/images/hero/hero-poster.jpg",
      imageAlt: { fr: "Femme élégante en blazer blanc avec bijoux argentés", en: "Elegant woman in a white blazer with silver jewellery" },
      videoUrl: "/videos/christ-commerce-hero.mp4",
      posterImage: "/images/hero/hero-poster.jpg",
    },
  },
  {
    key: "categories",
    type: "categories",
    content: {
      title: { fr: "Acheter par catégorie", en: "Shop by category" },
      categorySlugs: ["vetements", "chaussures", "bijoux", "montres", "perruques", "sacs-accessoires"],
    },
  },
  { key: "new_arrivals", type: "product_rail", content: { title: { fr: "Nouveautés", en: "New arrivals" }, source: "new", limit: 8, viewAllHref: "/new-arrivals" } },
  { key: "bestsellers", type: "product_rail", content: { title: { fr: "Meilleures ventes", en: "Bestsellers" }, source: "bestsellers", limit: 8, viewAllHref: "/bestsellers" } },
  {
    key: "wholesale",
    type: "wholesale",
    content: {
      eyebrow: { fr: "Revendeurs & professionnels", en: "Resellers & professionals" },
      title: { fr: "Achetez en gros", en: "Buy wholesale" },
      text: {
        fr: "Revendeuses, boutiques et salons : profitez de nos prix de gros. Les quantités minimales sont confirmées par notre équipe.",
        en: "Resellers, boutiques and salons: benefit from our wholesale prices. Minimum quantities are confirmed by our team.",
      },
    },
  },
];

async function seedCategories() {
  for (const [index, parent] of CATEGORIES.entries()) {
    await db
      .insert(categories)
      .values({ slug: parent.slug, nameFr: parent.fr, nameEn: parent.en, imageUrl: `/images/categories/${parent.image}.jpg`, sortOrder: (index + 1) * 10 })
      .onConflictDoNothing({ target: categories.slug });
    const [row] = await db.select({ id: categories.id }).from(categories).where(eq(categories.slug, parent.slug)).limit(1);
    if (!row) continue;
    for (const [childIndex, child] of parent.children.entries()) {
      await db
        .insert(categories)
        .values({
          parentId: row.id,
          slug: child.slug,
          nameFr: child.fr,
          nameEn: child.en,
          imageUrl: child.image ? `/images/categories/${child.image}.jpg` : null,
          sortOrder: (childIndex + 1) * 10,
        })
        .onConflictDoNothing({ target: categories.slug });
    }
  }
  console.log(`✔ categories ready (${CATEGORIES.length} families)`);
}

async function seedSections() {
  for (const [index, section] of HOME_SECTIONS.entries()) {
    await db
      .insert(homepageSections)
      .values({ ...section, sortOrder: (index + 1) * 10 })
      .onConflictDoNothing({ target: homepageSections.key });
  }
  console.log(`✔ homepage sections ready (${HOME_SECTIONS.length})`);
}

async function seedSamples() {
  let created = 0;
  for (const sample of SAMPLES) {
    const [category] = await db.select({ id: categories.id }).from(categories).where(eq(categories.slug, sample.category)).limit(1);
    if (!category) throw new Error(`Missing category ${sample.category}. Run the base seed first.`);
    const inserted = await db.transaction(async (tx) => {
      const [row] = await tx
        .insert(products)
        .values({
          slug: sample.slug,
          sku: sample.sku,
          categoryId: category.id,
          nameFr: sample.name[0],
          nameEn: sample.name[1],
          descriptionFr: sample.description[0],
          descriptionEn: sample.description[1],
          purchaseCost: sample.cost,
          retailPrice: sample.price,
          wholesalePrice: sample.wholesale ?? null,
          promoPrice: sample.promo ?? null,
          status: "published",
          isFeatured: Boolean(sample.featured),
          isBestseller: Boolean(sample.bestseller),
          isNewArrival: Boolean(sample.isNew),
          options: sample.options ?? [],
          specs: sample.specs ?? [],
          isSample: true,
          publishedAt: new Date(Date.now() - sample.daysAgo * 86_400_000),
        })
        .onConflictDoNothing({ target: products.slug })
        .returning({ id: products.id });
      if (!row) return false;
      await tx.insert(productVariants).values(
        sample.variants.map((variant, index) => ({
          productId: row.id,
          sku: `${sample.sku}-${String(index + 1).padStart(2, "0")}`,
          options: variant.options ?? {},
          retailPrice: variant.price ?? null,
          stockOnHand: variant.stock,
          sortOrder: index,
        })),
      );
      await tx.insert(productMedia).values({
        productId: row.id,
        url: `/images/products/${sample.slug}.jpg`,
        altFr: sample.name[0],
        altEn: sample.name[1],
      });
      return true;
    });
    if (inserted) created += 1;
  }
  console.log(`✔ sample catalogue: ${created} created, ${SAMPLES.length - created} already present`);
}

async function purgeSamples() {
  const removed = await db.delete(products).where(eq(products.isSample, true)).returning({ id: products.id });
  console.log(`✔ removed ${removed.length} sample products`);
}

async function main() {
  const args = new Set(process.argv.slice(2));
  if (args.has("--purge-samples")) {
    await purgeSamples();
    return;
  }
  await seedCategories();
  await seedSections();
  await seedContent();
  if (args.has("--samples")) await seedSamples();
}

main()
  .then(() => pool.end())
  .catch(async (error: unknown) => {
    console.error(error);
    await pool.end();
    process.exit(1);
  });
