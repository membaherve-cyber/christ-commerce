/**
 * Departments (Men / Women / Children / Unisex) mapped onto the existing
 * category tree. Departments are a merchandising view: no product data moves,
 * nothing is reclassified destructively. `products.department` is backfilled
 * from the product's leaf category by `departmentOfCategory()`.
 */

export type DepartmentSlug = "men" | "women" | "children" | "unisex";

export const DEPARTMENTS: Array<{
  slug: DepartmentSlug;
  name: { fr: string; en: string };
  description: { fr: string; en: string };
  image: string;
}> = [
  {
    slug: "men",
    name: { fr: "Homme", en: "Men" },
    description: { fr: "Vêtements, chaussures et montres pour homme.", en: "Clothing, shoes and watches for men." },
    image: "/images/categories/men-clothing.jpg",
  },
  {
    slug: "women",
    name: { fr: "Femme", en: "Women" },
    description: {
      fr: "Mode, perruques, bijoux et accessoires pour femme.",
      en: "Fashion, wigs, jewellery and accessories for women.",
    },
    image: "/images/categories/women-clothing.jpg",
  },
  {
    slug: "children",
    name: { fr: "Enfant", en: "Children" },
    description: { fr: "Vêtements et chaussures pour enfant.", en: "Clothing and shoes for children." },
    image: "/images/categories/kids-clothing.jpg",
  },
  {
    slug: "unisex",
    name: { fr: "Unisexe", en: "Unisex" },
    description: { fr: "Bijoux, montres et accessoires pour toutes et tous.", en: "Jewellery, watches and accessories for everyone." },
    image: "/images/categories/jewellery.jpg",
  },
];

/** Product-type families addressed by the department/category URLs. */
export const FAMILIES = {
  clothing: { slugs: ["vetements", "vetements-femme", "vetements-homme", "vetements-enfant"] },
  shoes: { slugs: ["chaussures", "chaussures-femme", "chaussures-homme", "chaussures-enfant"] },
  jewelry: { slugs: ["bijoux", "colliers", "bracelets", "boucles-d-oreilles", "bagues", "parures"] },
  wigs: {
    slugs: ["perruques", "perruques-full-lace", "perruques-front-lace", "tissages", "closures", "extensions", "produits-capillaires"],
  },
  watches: { slugs: ["montres", "montres-femme", "montres-homme", "montres-enfant"] },
  bags: { slugs: ["sacs-accessoires", "sacs-a-main", "porte-monnaie", "accessoires-mode"] },
} as const;

export type FamilySlug = keyof typeof FAMILIES;
/** `/unisex/accessories` is an alias of the bags family. */
const FAMILY_ALIASES: Record<string, FamilySlug> = { accessories: "bags" };

export function resolveFamily(value: string | undefined | null): FamilySlug | null {
  if (!value) return null;
  if (value in FAMILIES) return value as FamilySlug;
  return FAMILY_ALIASES[value] ?? null;
}

export function isDepartment(value: string | undefined | null): value is DepartmentSlug {
  return DEPARTMENTS.some((department) => department.slug === value);
}

/**
 * Backfill rule: leaf categories ending in -femme/-homme/-enfant set the
 * department; hair goes to Women (the shop's wig clientele); jewellery,
 * bags and watches without a gendered leaf stay Unisex.
 */
export function departmentOfCategory(categorySlug: string): DepartmentSlug | null {
  if (categorySlug.endsWith("-femme")) return "women";
  if (categorySlug.endsWith("-homme")) return "men";
  if (categorySlug.endsWith("-enfant")) return "children";
  if (FAMILIES.wigs.slugs.includes(categorySlug as (typeof FAMILIES.wigs.slugs)[number])) return "women";
  if (
    FAMILIES.jewelry.slugs.includes(categorySlug as (typeof FAMILIES.jewelry.slugs)[number]) ||
    FAMILIES.bags.slugs.includes(categorySlug as (typeof FAMILIES.bags.slugs)[number]) ||
    categorySlug === "montres"
  )
    return "unisex";
  return null;
}

/** Category slugs belonging to a department, optionally narrowed to a family. */
export function departmentCategorySlugs(department: DepartmentSlug, family?: FamilySlug | null): string[] {
  const familySlugs = family ? [...FAMILIES[family].slugs] : Object.values(FAMILIES).flatMap((entry) => [...entry.slugs]);
  return familySlugs.filter((slug) => {
    const mapped = departmentOfCategory(slug);
    // Parent families (vetements, chaussures, bijoux, montres, perruques,
    // sacs-accessoires) aggregate every department below them.
    if (!mapped) return !family;
    if (mapped === department) return true;
    // Gendered departments also surface unisex jewellery, bags and watches.
    if ((department === "women" || department === "men") && mapped === "unisex") return true;
    return false;
  });
}

/** Display names for product-type families (used by department/category pages). */
export const FAMILY_LABELS: Record<FamilySlug, { fr: string; en: string }> = {
  clothing: { fr: "Vêtements", en: "Clothing" },
  shoes: { fr: "Chaussures", en: "Shoes" },
  jewelry: { fr: "Bijoux", en: "Jewellery" },
  wigs: { fr: "Perruques & extensions", en: "Wigs & extensions" },
  watches: { fr: "Montres", en: "Watches" },
  bags: { fr: "Sacs & accessoires", en: "Handbags & accessories" },
};
