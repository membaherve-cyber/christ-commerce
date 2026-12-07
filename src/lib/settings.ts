import { eq } from "drizzle-orm";
import { db } from "@/db";
import { siteSettings } from "@/db/schema";
import type { Locale } from "@/i18n/config";

/** Backoffice-managed settings with code fallbacks (never break the storefront). */
export async function getSiteSetting<T>(key: string): Promise<T | null> {
  try {
    const [row] = await db.select().from(siteSettings).where(eq(siteSettings.key, key)).limit(1);
    return (row?.value as T) ?? null;
  } catch {
    return null;
  }
}

export type AnnouncementSetting = { messages: { fr: string[]; en: string[] } };

export async function getAnnouncementMessages(locale: Locale, fallback: string[]): Promise<string[]> {
  const setting = await getSiteSetting<AnnouncementSetting>("announcement");
  const messages = setting?.messages?.[locale] ?? [];
  return messages.length ? messages : fallback;
}

export async function getFooterDescription(locale: Locale, fallback: string): Promise<string> {
  const setting = await getSiteSetting<{ description: { fr: string; en: string } }>("footer");
  return setting?.description?.[locale] || fallback;
}

export async function getSocialLinks(): Promise<{ instagramUrl: string | null; facebookUrl: string | null; tiktokUrl: string | null }> {
  const setting = await getSiteSetting<{ instagramUrl?: string | null; facebookUrl?: string | null; tiktokUrl?: string | null }>("social");
  return {
    instagramUrl: setting?.instagramUrl ?? null,
    facebookUrl: setting?.facebookUrl ?? null,
    tiktokUrl: setting?.tiktokUrl ?? null,
  };
}
