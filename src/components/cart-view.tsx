"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { WhatsAppIcon } from "@/components/icons";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { WHATSAPP_TEMPLATES, whatsappUrl } from "@/lib/business";
import { removeFromCart, setCartQty, useCart } from "@/lib/cart";
import { useHydrated } from "@/lib/hydration";
import { cn, formatPrice, localePath, t } from "@/lib/format";

type Line = {
  variantId: string;
  productId: string;
  slug: string;
  name: string;
  sku: string;
  label: string;
  image: string | null;
  unitPrice: number;
  compareAt: number | null;
  available: number;
};

/** Cart with live server prices and stock. Ordering goes through WhatsApp until checkout is built. */
export function CartView({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  const labels = dict.cart;
  const items = useCart();
  const hydrated = useHydrated();
  const [lines, setLines] = useState<Line[] | null>(null);
  const [error, setError] = useState(false);
  const idsKey = [...new Set(items.map((item) => item.variantId))].sort().join(",");

  useEffect(() => {
    if (!idsKey) return;
    const controller = new AbortController();
    fetch("/api/cart", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ids: idsKey.split(","), locale }),
      signal: controller.signal,
      cache: "no-store",
    })
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json() as Promise<{ lines: Line[] }>;
      })
      .then((payload) => {
        setError(false);
        setLines(payload.lines);
      })
      .catch((reason: unknown) => {
        if ((reason as Error).name !== "AbortError") setError(true);
      });
    return () => controller.abort();
  }, [idsKey, locale]);

  if (!hydrated) return <div className="h-48 animate-pulse bg-sand" aria-hidden="true" />;

  if (!items.length) {
    return (
      <div className="border border-line px-6 py-16 text-center">
        <p className="text-[15px] text-ink-soft">{labels.empty}</p>
        <Link href={localePath(locale, "/shop")} className="btn-primary mt-6">
          {labels.continue}
        </Link>
      </div>
    );
  }

  const byId = new Map((lines ?? []).map((line) => [line.variantId, line]));
  const rows = items.map((item) => ({ item, line: byId.get(item.variantId) ?? null }));
  const purchasable = rows
    .filter((row): row is { item: (typeof rows)[number]["item"]; line: Line } => !!row.line && row.line.available > 0)
    .map((row) => ({ line: row.line, qty: Math.min(row.item.qty, row.line.available) }));
  const subtotal = purchasable.reduce((sum, row) => sum + row.line.unitPrice * row.qty, 0);
  const count = purchasable.reduce((sum, row) => sum + row.qty, 0);
  const adjusted = purchasable.some((row) => {
    const cartQty = items.find((item) => item.variantId === row.line.variantId)?.qty ?? 0;
    return cartQty > row.qty;
  });
  const message = t(WHATSAPP_TEMPLATES.order[locale], {
    items: purchasable
      .map(({ line, qty }) => `• ${qty} × ${line.name}${line.label ? ` (${line.label})` : ""} · ${labels.sku} ${line.sku} · ${formatPrice(line.unitPrice * qty, locale)}`)
      .join("\n"),
    subtotal: formatPrice(subtotal, locale),
  });

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-16">
      <div>
        {error && (
          <p role="alert" className="mb-4 border border-sale/30 px-4 py-3 text-[13px] text-sale">
            {labels.error}
          </p>
        )}
        {adjusted && (
          <p role="status" className="mb-4 border border-line bg-sand px-4 py-3 text-[13px] text-ink-soft">
            {labels.adjusted}
          </p>
        )}
        {!lines && !error && <p className="mb-4 text-[13px] text-muted">{labels.loading}</p>}
        <ul className="divide-y divide-line border-y border-line">
          {rows.map(({ item, line }) => (
            <li key={item.variantId} className="flex gap-4 py-5 sm:gap-6">
              <div className="relative aspect-[4/5] w-24 shrink-0 overflow-hidden bg-sand sm:w-28">
                {line?.image && <Image src={line.image} alt={line.name} fill sizes="112px" className="object-cover" />}
              </div>
              <div className="flex min-w-0 flex-1 flex-col">
                {line ? (
                  <>
                    <div className="flex justify-between gap-4">
                      <div className="min-w-0">
                        <Link href={localePath(locale, `/product/${line.slug}`)} className="text-[15px] leading-snug text-ink hover:underline">
                          {line.name}
                        </Link>
                        {line.label && <p className="mt-1 text-[13px] text-muted">{line.label}</p>}
                        <p className="mt-1 text-[12px] text-muted">
                          {labels.sku} {line.sku}
                        </p>
                      </div>
                      {line.available > 0 && (
                        <p className="shrink-0 text-right text-[15px]">{formatPrice(line.unitPrice * Math.min(item.qty, line.available), locale)}</p>
                      )}
                    </div>
                    <div className="mt-auto flex items-center justify-between gap-4 pt-4">
                      {line.available > 0 ? (
                        <div className="inline-flex h-10 items-center border border-line-strong">
                          <button type="button" onClick={() => setCartQty(item.variantId, Math.max(1, Math.min(item.qty, line.available) - 1))} aria-label={labels.decrease} className="h-full w-11 hover:bg-sand">
                            −
                          </button>
                          <span className="w-8 text-center text-[14px] tabular-nums">{Math.min(item.qty, line.available)}</span>
                          <button type="button" onClick={() => setCartQty(item.variantId, Math.min(line.available, item.qty + 1))} aria-label={labels.increase} disabled={item.qty >= line.available} className="h-full w-11 hover:bg-sand disabled:text-line-strong">
                            +
                          </button>
                        </div>
                      ) : (
                        <p className="text-[13px] text-sale">{labels.unavailable}</p>
                      )}
                      <button type="button" onClick={() => removeFromCart(item.variantId)} className="text-[12px] uppercase tracking-[0.14em] text-muted hover:text-ink hover:underline">
                        {labels.remove}
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="flex flex-1 items-start justify-between gap-4">
                    <p className="text-[13px] text-muted">{lines ? labels.unavailable : labels.loading}</p>
                    <button type="button" onClick={() => removeFromCart(item.variantId)} className="text-[12px] uppercase tracking-[0.14em] text-muted hover:text-ink">
                      {labels.remove}
                    </button>
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
        <Link href={localePath(locale, "/shop")} className="link-underline mt-6 inline-block text-[12px] uppercase tracking-[0.14em]">
          {labels.continue}
        </Link>
      </div>

      <aside className="h-fit border border-line p-6 lg:sticky lg:top-32">
        <h2 className="font-display text-2xl font-medium">{labels.summary}</h2>
        <dl className="mt-6 space-y-3 text-[14px]">
          <div className="flex justify-between gap-4">
            <dt className="text-muted">
              {labels.subtotal} ({count === 1 ? labels.itemOne : t(labels.items, { n: count })})
            </dt>
            <dd>{formatPrice(subtotal, locale)}</dd>
          </div>
          <div className="flex justify-between gap-6">
            <dt className="text-muted">{labels.delivery}</dt>
            <dd className="text-right text-[13px] text-ink-soft">{labels.deliveryNote}</dd>
          </div>
          <div className="flex justify-between gap-4 border-t border-line pt-4 text-[16px]">
            <dt>{labels.total}</dt>
            <dd className="font-medium">{formatPrice(subtotal, locale)}</dd>
          </div>
        </dl>
        <Link
          href={localePath(locale, "/checkout")}
          aria-disabled={!purchasable.length}
          className={cn("btn-primary mt-6 w-full", !purchasable.length && "pointer-events-none opacity-50")}
        >
          {dict.cart_checkout}
        </Link>
        <a
          href={purchasable.length ? whatsappUrl(message) : undefined}
          aria-disabled={!purchasable.length}
          target="_blank"
          rel="noopener noreferrer"
          className={cn("btn-secondary mt-3 w-full", !purchasable.length && "pointer-events-none opacity-50")}
        >
          <WhatsAppIcon size={18} />
          {labels.orderWhatsapp}
        </a>
        <p className="mt-4 text-[12px] leading-relaxed text-muted">{labels.orderHelp}</p>
      </aside>
    </div>
  );
}
