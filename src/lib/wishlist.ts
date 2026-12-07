import { useSyncExternalStore } from "react";

/** Wishlist kept in the browser: product IDs only. */
const KEY = "cc_wishlist_v1";
const EMPTY: string[] = [];
const listeners = new Set<() => void>();
let cache: string[] | null = null;

function read(): string[] {
  if (cache) return cache;
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    cache = Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string").slice(0, 100) : [];
  } catch {
    cache = [];
  }
  return cache;
}

function write(ids: string[]) {
  cache = ids;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(ids));
  } catch {
    /* storage unavailable */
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

export function useWishlist(): string[] {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

export function toggleWishlist(productId: string) {
  const ids = read();
  write(ids.includes(productId) ? ids.filter((id) => id !== productId) : [productId, ...ids].slice(0, 100));
}
