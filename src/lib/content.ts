import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { contentPages, faqs } from "@/db/schema";
import type { Locale } from "@/i18n/config";

export async function getContentPage(locale: Locale, slug: string) {
  const [row] = await db
    .select()
    .from(contentPages)
    .where(and(eq(contentPages.slug, slug), eq(contentPages.isPublished, true)))
    .limit(1);
  if (!row) return null;
  return {
    slug: row.slug,
    title: locale === "en" ? row.titleEn : row.titleFr,
    body: locale === "en" ? row.bodyEn || row.bodyFr : row.bodyFr,
    description: (locale === "en" ? row.seoDescriptionEn : row.seoDescriptionFr) ?? null,
  };
}

export async function getFaqs(locale: Locale) {
  const rows = await db.select().from(faqs).where(eq(faqs.isPublished, true)).orderBy(asc(faqs.sortOrder));
  return rows.map((row) => ({
    id: row.id,
    question: locale === "en" ? row.questionEn : row.questionFr,
    answer: locale === "en" ? row.answerEn : row.answerFr,
  }));
}
