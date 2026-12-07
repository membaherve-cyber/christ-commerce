"use server";

import { headers } from "next/headers";
import { db } from "@/db";
import { newsletterSubscribers } from "@/db/schema";
import { logger } from "@/lib/logger";
import { rateLimit } from "@/lib/rate-limit";

export type NewsletterState = { status: "idle" | "success" | "invalid" | "error" | "rate_limited" };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Newsletter sign-up with server-side validation, a honeypot field and a per-client rate limit.
 * Next.js Server Actions also verify the request origin (CSRF protection).
 */
export async function subscribeToNewsletter(_previous: NewsletterState, formData: FormData): Promise<NewsletterState> {
  if (formData.get("company")) return { status: "success" }; // honeypot: pretend success for bots
  if (formData.get("consent") !== "on") return { status: "invalid" };

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const locale = formData.get("locale") === "en" ? "en" : "fr";
  if (email.length > 254 || !EMAIL.test(email)) return { status: "invalid" };

  const client = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!rateLimit(`newsletter:${client}`, 5, 10 * 60_000)) return { status: "rate_limited" };

  try {
    await db.insert(newsletterSubscribers).values({ email, locale }).onConflictDoNothing({ target: newsletterSubscribers.email });
    return { status: "success" };
  } catch (error) {
    logger.error("newsletter.subscribe_failed", { error });
    return { status: "error" };
  }
}
