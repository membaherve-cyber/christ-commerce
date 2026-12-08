import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { and, eq, gt, isNull } from "drizzle-orm";
import { cookies } from "next/headers";
import { promisify } from "node:util";
import { db } from "@/db";
import { customers, customerSessions, orders } from "@/db/schema";
import { normalizePhone } from "@/lib/orders";

const scrypt = promisify(scryptCallback);
const SESSION_COOKIE = "cc_session";
const SESSION_DAYS = 30;

export type SessionCustomer = {
  id: string;
  name: string;
  phone: string;
  email: string;
  city: string | null;
  address: string | null;
};

/** scrypt password hash (salt:derived-key, hex). No extra dependency needed. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const derived = (await scrypt(password, salt, 64)) as Buffer;
  return `${salt}:${derived.toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const derived = (await scrypt(password, salt, 64)) as Buffer;
  const expected = Buffer.from(hash, "hex");
  return derived.length === expected.length && timingSafeEqual(derived, expected);
}

function sessionCookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  };
}

/** Creates an opaque session (only the sha256 is stored) and sets the cookie. */
export async function createSession(customerId: string): Promise<void> {
  const token = randomBytes(32).toString("hex");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  await db.insert(customerSessions).values({
    customerId,
    tokenHash,
    expiresAt: new Date(Date.now() + SESSION_DAYS * 86_400_000),
  });
  (await cookies()).set(SESSION_COOKIE, token, sessionCookieOptions(SESSION_DAYS * 86_400));
}

/** The signed-in customer, or null for visitors. Sessions expire server-side. */
export async function getSessionCustomer(): Promise<SessionCustomer | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const [row] = await db
    .select({
      id: customers.id,
      name: customers.name,
      phone: customers.phone,
      email: customers.email,
      city: customers.city,
      address: customers.address,
    })
    .from(customerSessions)
    .innerJoin(customers, eq(customerSessions.customerId, customers.id))
    .where(and(eq(customerSessions.tokenHash, tokenHash), gt(customerSessions.expiresAt, new Date())))
    .limit(1);
  return row ?? null;
}

export async function destroySession(): Promise<void> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const store = await cookies();
  if (token) {
    const tokenHash = createHash("sha256").update(token).digest("hex");
    await db.delete(customerSessions).where(eq(customerSessions.tokenHash, tokenHash));
  }
  store.delete(SESSION_COOKIE);
}

/**
 * Links past guest orders (same phone number) to a newly registered or
 * signed-in customer, so their history follows them.
 */
export async function claimGuestOrders(customerId: string, phone: string): Promise<number> {
  const wanted = normalizePhone(phone);
  if (!wanted) return 0;
  const candidates = await db
    .select({ id: orders.id, phone: orders.customerPhone })
    .from(orders)
    .where(isNull(orders.customerId))
    .limit(200);
  const matching = candidates.filter((order) => normalizePhone(order.phone) === wanted);
  for (const order of matching) {
    await db.update(orders).set({ customerId }).where(eq(orders.id, order.id));
  }
  return matching.length;
}
