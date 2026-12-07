import { useSyncExternalStore } from "react";

/**
 * Cart stored in the browser. Only variant IDs and quantities are kept;
 * prices and stock always come from the server (/api/cart).
 */
export type CartItem = { variantId: string; productId: string; qty: number };

const KEY = "cc_cart_v1";
const MAX_QTY = 99;
const EMPTY: CartItem[] = [];
const listeners = new Set<() => void>();
let cache: CartItem[] | null = null;

function sanitize(raw: unknown): CartItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is CartItem => !!item && typeof item.variantId === "string" && typeof item.productId === "string")
    .map((item) => ({ variantId: item.variantId, productId: item.productId, qty: Math.min(MAX_QTY, Math.max(1, Math.floor(Number(item.qty)) || 1)) }))
    .slice(0, 50);
}

function read(): CartItem[] {
  if (cache) return cache;
  try {
    const raw = window.localStorage.getItem(KEY);
    cache = raw ? sanitize(JSON.parse(raw)) : [];
  } catch {
    cache = [];
  }
  return cache;
}

function write(items: CartItem[]) {
  cache = items;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(items));
  } catch {
    /* storage unavailable: keep the in-memory cart for this page view */
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== KEY) return;
    cache = null;
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function useCart(): CartItem[] {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

export function addToCart(item: { variantId: string; productId: string }, qty: number, available: number): "added" | "capped" | "unavailable" {
  if (available <= 0) return "unavailable";
  const items = read();
  const existing = items.find((entry) => entry.variantId === item.variantId);
  const current = existing?.qty ?? 0;
  const next = Math.min(available, MAX_QTY, current + Math.max(1, qty));
  if (next <= current) return "capped";
  write(
    existing
      ? items.map((entry) => (entry.variantId === item.variantId ? { ...entry, qty: next } : entry))
      : [...items, { ...item, qty: next }],
  );
  return "added";
}

export function setCartQty(variantId: string, qty: number) {
  const safe = Math.min(MAX_QTY, Math.max(1, Math.floor(qty)));
  write(read().map((entry) => (entry.variantId === variantId ? { ...entry, qty: safe } : entry)));
}

export function removeFromCart(variantId: string) {
  write(read().filter((entry) => entry.variantId !== variantId));
}

export function clearCart() {
  write([]);
}
