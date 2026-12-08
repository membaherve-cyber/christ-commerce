import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export type Bilingual = { fr: string; en: string };

/** A variant dimension (size, colour, length…). Only the dimensions a product really has are stored. */
export type ProductOption = {
  key: string;
  label: Bilingual;
  values: Array<{ value: string; label: Bilingual }>;
};

/** A product specification shown on the product page. */
export type ProductSpec = { label: Bilingual; value: Bilingual };

/** Content of a configurable homepage section. */
export type HomeSectionContent = {
  title?: Bilingual;
  eyebrow?: Bilingual;
  text?: Bilingual;
  ctaLabel?: Bilingual;
  ctaHref?: string;
  secondaryCtaLabel?: Bilingual;
  secondaryCtaHref?: string;
  imageDesktop?: string;
  imageMobile?: string;
  imageAlt?: Bilingual;
  categorySlugs?: string[];
  source?: "new" | "bestsellers" | "featured";
  limit?: number;
  viewAllHref?: string;
  /** Department cards (men/women/children/unisex) rendered beside category cards. */
  departmentSlugs?: string[];
  /** Hand-picked gallery images for the social gallery section. */
  galleryImages?: string[];
  /** Max items for the FAQ / blog homepage sections. */
  sectionLimit?: number;
  /** Secondary title (e.g. stats column beside testimonials). */
  statsTitle?: Bilingual;
  /** Single supporting image (e.g. wholesale section), managed from the backoffice. */
  image?: string;
  /** Hero background video URL (autoplays muted; poster images remain the fallback). */
  videoUrl?: string;
  /** Poster frame captured from the video itself, so no foreign still ever flashes. */
  posterImage?: string;
};

export const productStatusEnum = pgEnum("product_status", ["draft", "published", "archived"]);

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () => timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();

export const categories = pgTable(
  "categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    parentId: uuid("parent_id").references((): AnyPgColumn => categories.id, { onDelete: "restrict" }),
    slug: text("slug").notNull().unique(),
    nameFr: text("name_fr").notNull(),
    nameEn: text("name_en").notNull(),
    imageUrl: text("image_url"),
    sortOrder: integer("sort_order").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("categories_parent_idx").on(t.parentId)],
);

export const products = pgTable(
  "products",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    sku: text("sku").notNull().unique(),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "restrict" }),
    nameFr: text("name_fr").notNull(),
    nameEn: text("name_en").notNull(),
    descriptionFr: text("description_fr").notNull().default(""),
    descriptionEn: text("description_en").notNull().default(""),
    /** Reference cost in XAF (landed-cost accounting arrives in the accounting phase). */
    purchaseCost: integer("purchase_cost"),
    retailPrice: integer("retail_price").notNull(),
    wholesalePrice: integer("wholesale_price"),
    promoPrice: integer("promo_price"),
    status: productStatusEnum("status").notNull().default("draft"),
    isFeatured: boolean("is_featured").notNull().default(false),
    isBestseller: boolean("is_bestseller").notNull().default(false),
    isNewArrival: boolean("is_new_arrival").notNull().default(false),
    options: jsonb("options").$type<ProductOption[]>().notNull().default([]),
    specs: jsonb("specs").$type<ProductSpec[]>().notNull().default([]),
    /** Sample records are flagged so they can be purged before launch and are never indexed. */
    /** Department slug (men/women/children/unisex). Null = shown everywhere until classified. */
    department: text("department"),
    isSample: boolean("is_sample").notNull().default(false),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("products_category_idx").on(t.categoryId),
    index("products_department_idx").on(t.department),
    check(
      "products_prices_non_negative",
      sql`${t.retailPrice} >= 0 AND (${t.promoPrice} IS NULL OR ${t.promoPrice} >= 0) AND (${t.wholesalePrice} IS NULL OR ${t.wholesalePrice} >= 0)`,
    ),
  ],
);

export const productVariants = pgTable(
  "product_variants",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    sku: text("sku").notNull().unique(),
    options: jsonb("options").$type<Record<string, string>>().notNull().default({}),
    /** Null inherits the product price. */
    retailPrice: integer("retail_price"),
    stockOnHand: integer("stock_on_hand").notNull().default(0),
    /** Reserved by open orders (used by checkout in Phase 2). */
    stockReserved: integer("stock_reserved").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check(
      "product_variants_stock_valid",
      sql`${t.stockOnHand} >= 0 AND ${t.stockReserved} >= 0 AND ${t.stockReserved} <= ${t.stockOnHand}`,
    ),
  ],
);

export const productMedia = pgTable("product_media", {
  id: uuid("id").primaryKey().defaultRandom(),
  productId: uuid("product_id")
    .notNull()
    .references(() => products.id, { onDelete: "cascade" }),
  url: text("url").notNull(),
  altFr: text("alt_fr"),
  altEn: text("alt_en"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: createdAt(),
});

/** Homepage sections are data, so management can reorder, hide and edit them without code changes. */
export const homepageSections = pgTable("homepage_sections", {
  id: uuid("id").primaryKey().defaultRandom(),
  key: text("key").notNull().unique(),
  type: text("type").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  content: jsonb("content").$type<HomeSectionContent>().notNull().default({}),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/** Editable content pages (About, Delivery, Returns, Terms, Privacy). Bilingual, publishable. */
export const contentPages = pgTable("content_pages", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  titleFr: text("title_fr").notNull(),
  titleEn: text("title_en").notNull(),
  bodyFr: text("body_fr").notNull().default(""),
  bodyEn: text("body_en").notNull().default(""),
  seoDescriptionFr: text("seo_description_fr"),
  seoDescriptionEn: text("seo_description_en"),
  isPublished: boolean("is_published").notNull().default(true),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const faqs = pgTable("faqs", {
  id: uuid("id").primaryKey().defaultRandom(),
  questionFr: text("question_fr").notNull(),
  questionEn: text("question_en").notNull(),
  answerFr: text("answer_fr").notNull(),
  answerEn: text("answer_en").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  isPublished: boolean("is_published").notNull().default(true),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/** Newsletter consent record. Only addresses that opted in are stored. */
export const newsletterSubscribers = pgTable("newsletter_subscribers", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  locale: text("locale").notNull().default("fr"),
  consentAt: timestamp("consent_at", { withTimezone: true }).notNull().defaultNow(),
  createdAt: createdAt(),
});

/* ------------------------------------------------------------------
   Phase 2: orders, delivery, stock ledger and returns
   ------------------------------------------------------------------ */
export const ORDER_STATUSES = [
  "order_received",
  "payment_pending",
  "payment_confirmed",
  "processing",
  "ready_for_dispatch",
  "dispatched",
  "delivered",
  "cancelled",
  "returned",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const orderStatusEnum = pgEnum("order_status", ORDER_STATUSES);
export const paymentMethodEnum = pgEnum("payment_method", ["cash_on_delivery", "orange_money", "mtn_momo", "bank_transfer"]);
export const paymentStatusEnum = pgEnum("payment_status", ["unpaid", "pending_confirmation", "paid", "refunded"]);
export const returnStatusEnum = pgEnum("return_status", ["requested", "approved", "rejected", "received", "completed"]);
export const stockMovementEnum = pgEnum("stock_movement_type", ["reserve", "release", "sale", "receipt", "adjustment", "return_in", "damaged"]);

/** Delivery zones and charges. A null fee means "confirmed by the team" (never invented). */
export const deliveryZones = pgTable("delivery_zones", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  nameFr: text("name_fr").notNull(),
  nameEn: text("name_en").notNull(),
  fee: integer("fee"),
  freeThreshold: integer("free_threshold"),
  estimatedFr: text("estimated_fr"),
  estimatedEn: text("estimated_en"),
  isActive: boolean("is_active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderNumber: text("order_number").notNull().unique(),
    /** Client-generated key: repeated submissions return the same order instead of reserving stock twice. */
    idempotencyKey: text("idempotency_key").notNull().unique(),
    status: orderStatusEnum("status").notNull().default("order_received"),
    paymentMethod: paymentMethodEnum("payment_method").notNull(),
    paymentStatus: paymentStatusEnum("payment_status").notNull().default("unpaid"),
    /** Registered customer, if the order was placed signed in (guests stay null). */
    customerId: uuid("customer_id").references(() => customers.id, { onDelete: "set null" }),
    customerName: text("customer_name").notNull(),
    customerPhone: text("customer_phone").notNull(),
    customerWhatsapp: text("customer_whatsapp"),
    customerEmail: text("customer_email"),
    city: text("city").notNull(),
    zoneId: uuid("zone_id")
      .notNull()
      .references(() => deliveryZones.id, { onDelete: "restrict" }),
    address: text("address").notNull(),
    instructions: text("instructions"),
    locale: text("locale").notNull().default("fr"),
    subtotal: integer("subtotal").notNull(),
    /** Null while the fee is to be confirmed by the team. */
    deliveryFee: integer("delivery_fee"),
    total: integer("total").notNull(),
    dispatchedAt: timestamp("dispatched_at", { withTimezone: true }),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("orders_status_idx").on(t.status),
    index("orders_customer_idx").on(t.customerId),
    check("orders_amounts_valid", sql`${t.subtotal} >= 0 AND ${t.total} >= 0`),
  ],
);

/** Product data is copied onto the line so history never changes when the catalogue changes. */
export const orderItems = pgTable(
  "order_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    variantId: uuid("variant_id")
      .notNull()
      .references(() => productVariants.id, { onDelete: "restrict" }),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "restrict" }),
    sku: text("sku").notNull(),
    name: text("name").notNull(),
    variantLabel: text("variant_label").notNull().default(""),
    unitPrice: integer("unit_price").notNull(),
    quantity: integer("quantity").notNull(),
    lineTotal: integer("line_total").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    index("order_items_order_idx").on(t.orderId),
    check("order_items_quantity_positive", sql`${t.quantity} > 0`),
  ],
);

/** Append-only stock ledger. On-hand and reserved balances change only through these movements. */
export const stockMovements = pgTable(
  "stock_movements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    variantId: uuid("variant_id")
      .notNull()
      .references(() => productVariants.id, { onDelete: "restrict" }),
    type: stockMovementEnum("type").notNull(),
    onHandDelta: integer("on_hand_delta").notNull().default(0),
    reservedDelta: integer("reserved_delta").notNull().default(0),
    reference: text("reference"),
    note: text("note"),
    createdAt: createdAt(),
  },
  (t) => [index("stock_movements_variant_idx").on(t.variantId)],
);

export const returnRequests = pgTable(
  "return_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    orderItemId: uuid("order_item_id")
      .notNull()
      .references(() => orderItems.id, { onDelete: "restrict" }),
    quantity: integer("quantity").notNull(),
    reason: text("reason").notNull(),
    status: returnStatusEnum("status").notNull().default("requested"),
    decisionNote: text("decision_note"),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [check("return_quantity_positive", sql`${t.quantity} > 0`)],
);

/* ------------------------------------------------------------------
   Stage 3 (ShopCart transformation): departments, settings, promotions,
   brands, testimonials, blog and reviews. All content tables seed empty
   except departments/settings/promotions — empty sections stay hidden.
   ------------------------------------------------------------------ */

/** Shop departments (Men / Women / Children / Unisex). */
export const departments = pgTable("departments", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  nameFr: text("name_fr").notNull(),
  nameEn: text("name_en").notNull(),
  descriptionFr: text("description_fr"),
  descriptionEn: text("description_en"),
  imageUrl: text("image_url"),
  sortOrder: integer("sort_order").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/** Key/value backoffice settings (announcements, footer, social). Never overwritten once set. */
export const siteSettings = pgTable("site_settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").$type<Record<string, unknown>>().notNull(),
  updatedAt: updatedAt(),
});

/**
 * Promotions for the sale banner. The countdown renders ONLY from a real
 * endsAt; a promotion without dates shows no timer (never faked).
 */
export const promotions = pgTable("promotions", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  titleFr: text("title_fr").notNull(),
  titleEn: text("title_en").notNull(),
  subtitleFr: text("subtitle_fr").notNull().default(""),
  subtitleEn: text("subtitle_en").notNull().default(""),
  ctaLabelFr: text("cta_label_fr"),
  ctaLabelEn: text("cta_label_en"),
  ctaHref: text("cta_href").notNull().default("/promotions"),
  startsAt: timestamp("starts_at", { withTimezone: true }),
  endsAt: timestamp("ends_at", { withTimezone: true }),
  isActive: boolean("is_active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/** Brand portfolio. Seeded EMPTY: no partnerships are invented. */
export const brands = pgTable("brands", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  logoUrl: text("logo_url").notNull(),
  websiteUrl: text("website_url"),
  sortOrder: integer("sort_order").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/** Customer testimonials. Unpublished by default; only verified reviews are shown. */
export const testimonials = pgTable("testimonials", {
  id: uuid("id").primaryKey().defaultRandom(),
  authorName: text("author_name").notNull(),
  city: text("city"),
  quoteFr: text("quote_fr").notNull(),
  quoteEn: text("quote_en"),
  rating: integer("rating"),
  isPublished: boolean("is_published").notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/** Blog articles. Seeded EMPTY: the section stays hidden until real posts exist. */
export const blogPosts = pgTable("blog_posts", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  titleFr: text("title_fr").notNull(),
  titleEn: text("title_en").notNull(),
  excerptFr: text("excerpt_fr").notNull().default(""),
  excerptEn: text("excerpt_en").notNull().default(""),
  bodyFr: text("body_fr").notNull().default(""),
  bodyEn: text("body_en").notNull().default(""),
  imageUrl: text("image_url"),
  isPublished: boolean("is_published").notNull().default(false),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/** Product reviews. Rendered only when approved reviews exist for the product. */
export const productReviews = pgTable("product_reviews", {
  id: uuid("id").primaryKey().defaultRandom(),
  productId: uuid("product_id")
    .notNull()
    .references(() => products.id, { onDelete: "cascade" }),
  authorName: text("author_name").notNull(),
  rating: integer("rating").notNull(),
  title: text("title"),
  body: text("body").notNull(),
  isApproved: boolean("is_approved").notNull().default(false),
  createdAt: createdAt(),
});

/* ------------------------------------------------------------------
   Customer accounts: visitors can always check out as guests; registered
   customers get prefilled checkout and an order history. Passwords are
   scrypt-hashed; sessions are opaque random tokens (sha256 stored).
   ------------------------------------------------------------------ */
export const customers = pgTable("customers", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  phone: text("phone").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  city: text("city"),
  address: text("address"),
  locale: text("locale").notNull().default("fr"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const customerSessions = pgTable(
  "customer_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("customer_sessions_customer_idx").on(t.customerId)],
);
