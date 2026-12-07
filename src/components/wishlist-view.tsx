"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ProductCard } from "@/components/product-card";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import type { ProductCard as Card } from "@/lib/catalog";
import { localePath } from "@/lib/format";
import { useWishlist } from "@/lib/wishlist";
import { useHydrated } from "@/lib/hydration";

/** Wishlist page: IDs come from the browser, product data from the server. */
export function WishlistView({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  const ids = useWishlist();
  const hydrated = useHydrated();
  const [result, setResult] = useState<{ key: string; items: Card[] } | null>(null);
  const key = ids.join(",");

  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    fetch(`/api/wishlist?ids=${key}&locale=${locale}`, { signal: controller.signal, cache: "no-store" })
      .then((response) => (response.ok ? (response.json() as Promise<{ products: Card[] }>) : { products: [] }))
      .then((data) => setResult({ key, items: data.products }))
      .catch(() => undefined);
    return () => controller.abort();
  }, [key, locale]);

  const empty = (
    <div className="border border-line px-6 py-16 text-center">
      <p className="mx-auto max-w-md text-[15px] leading-relaxed text-ink-soft">{dict.wishlist.empty}</p>
      <Link href={localePath(locale, "/shop")} className="btn-primary mt-6">
        {dict.wishlist.explore}
      </Link>
    </div>
  );

  if (!hydrated) return <div className="h-48 animate-pulse bg-sand" aria-hidden="true" />;
  if (!ids.length) return empty;
  if (!result || result.key !== key) {
    return (
      <div className="grid grid-cols-2 gap-5 md:grid-cols-4" aria-hidden="true">
        {ids.slice(0, 4).map((id) => (
          <div key={id} className="aspect-[4/5] bg-sand" />
        ))}
      </div>
    );
  }
  if (!result.items.length) return empty;
  return (
    <ul className="grid grid-cols-2 gap-x-3 gap-y-10 md:grid-cols-4 sm:gap-x-5">
      {result.items.map((product) => (
        <li key={product.id}>
          <ProductCard product={product} locale={locale} dict={dict} />
        </li>
      ))}
    </ul>
  );
}
