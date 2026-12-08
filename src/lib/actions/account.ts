"use server";

import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { customers } from "@/db/schema";
import { claimGuestOrders, createSession, destroySession, hashPassword, verifyPassword } from "@/lib/customer-auth";
import { logger } from "@/lib/logger";
import { rateLimit } from "@/lib/rate-limit";

export type AccountState = { status: "idle" | "invalid" | "error" | "rate_limited" | "email_taken" | "bad_credentials" };

const isCameroonPhone = (value: string) => /^(\+?237)?[62]\d{8}$/.test(value.replace(/[\s.-]/g, ""));

const emailSchema = z.string().trim().toLowerCase().max(254).email();
const passwordSchema = z.string().min(8).max(128);
const localeSchema = z.enum(["fr", "en"]).default("fr");

async function clientIp(): Promise<string> {
  return ((await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown");
}

/** Registration: validated, rate-limited, duplicate e-mails reported honestly. */
export async function registerCustomer(_previous: AccountState, formData: FormData): Promise<AccountState> {
  const parsed = z
    .object({
      name: z.string().trim().min(2).max(100),
      phone: z.string().trim().refine(isCameroonPhone),
      email: emailSchema,
      password: passwordSchema,
      locale: localeSchema,
    })
    .safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { status: "invalid" };
  if (!rateLimit(`register:${await clientIp()}`, 5, 10 * 60_000)) return { status: "rate_limited" };

  try {
    const existing = await db.select({ id: customers.id }).from(customers).where(eq(customers.email, parsed.data.email)).limit(1);
    if (existing.length) return { status: "email_taken" };
    const [customer] = await db
      .insert(customers)
      .values({
        name: parsed.data.name,
        phone: parsed.data.phone,
        email: parsed.data.email,
        passwordHash: await hashPassword(parsed.data.password),
        locale: parsed.data.locale,
      })
      .returning({ id: customers.id });
    if (!customer) return { status: "error" };
    await claimGuestOrders(customer.id, parsed.data.phone);
    await createSession(customer.id);
  } catch (error) {
    logger.error("account.register_failed", { error });
    return { status: "error" };
  }
  redirect(`/${parsed.data.locale}/account`);
}

/** Login with a generic failure message (no account enumeration). */
export async function loginCustomer(_previous: AccountState, formData: FormData): Promise<AccountState> {
  const parsed = z.object({ email: emailSchema, password: z.string().min(1).max(128), locale: localeSchema }).safeParse(
    Object.fromEntries(formData.entries()),
  );
  if (!parsed.success) return { status: "invalid" };
  if (!rateLimit(`login:${await clientIp()}`, 10, 10 * 60_000)) return { status: "rate_limited" };

  const [customer] = await db.select().from(customers).where(eq(customers.email, parsed.data.email)).limit(1);
  if (!customer || !(await verifyPassword(parsed.data.password, customer.passwordHash))) {
    return { status: "bad_credentials" };
  }
  await claimGuestOrders(customer.id, customer.phone);
  await createSession(customer.id);
  redirect(`/${parsed.data.locale}/account`);
}

export async function logoutCustomer(formData: FormData): Promise<never> {
  const locale = formData.get("locale") === "en" ? "en" : "fr";
  await destroySession();
  redirect(`/${locale}/account`);
}
