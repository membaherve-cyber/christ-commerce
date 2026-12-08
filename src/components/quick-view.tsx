"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CloseIcon, ReturnIcon, TruckIcon } from "@/components/icons";
import { ZoomLens } from "@/components/zoom-lens";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { addToCart } from "@/lib/cart";
import type { ProductDetail } from "@/lib/catalog";
import { BUSINESS } from "@/lib/business";
import { formatPrice, localePath, t } from "@/lib/format";

/**
 * Quick-view dialog: live product data from the API (never cached prices),
 * variant selection, quantity capped at live stock, then Add to Cart.
 * Multi-variant products must pass through here or the product page.
 */
export function QuickView({ slug, locale, dict, onClose }: { slug: string; locale: Locale; dict: Dictionary; onClose: () => void }) {
  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/products/${slug}?locale=${locale}`, { signal: controller.signal, cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => setProduct(data?.product ?? null))
      .catch(() => undefined);
    return () => controller.abort();
  }, [slug, locale]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  const variant = product
    ? (product.options.length === 0
        ? product.variants[0]
        : product.options.every((option) => selected[option.key])
          ? product.variants.find((candidate) => product.options.every((option) => candidate.options[option.key] === selected[option.key]))
          : undefined)
    : undefined;
  const available = variant?.available ?? 0;
  const price = variant?.price ?? product?.price ?? 0;

  const add = () => {
    if (!product || !variant || available <= 0) return;
    if (addToCart({ variantId: variant.id, productId: product.id }, qty, available) === "added") setAdded(true);
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={dict.quickview.title}>
      <button type="button" aria-label={dict.closeMenu} onClick={onClose} className="absolute inset-0 bg-ink/50" />
      <div className="relative max-h-[92svh] w-full max-w-3xl overflow-y-auto rounded-t-3xl bg-white p-5 sm:rounded-3xl sm:p-8">
        <button type="button" onClick={onClose} aria-label={dict.closeMenu} className="icon-btn absolute right-3 top-3 z-10 bg-white/90">
          <CloseIcon />
        </button>
        {!product ? (
          <div className="grid gap-6 sm:grid-cols-2" aria-hidden="true">
            <div className="aspect-[4/5] animate-pulse rounded-2xl bg-sand" />
            <div className="space-y-3 pt-4">
              <div className="h-6 w-3/4 animate-pulse rounded bg-sand" />
              <div className="h-4 w-1/3 animate-pulse rounded bg-sand" />
              <div className="h-11 w-full animate-pulse rounded-xl bg-sand" />
            </div>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 sm:gap-8">
            <div className="relative">
              {product.images[0] && (
                <ZoomLens
                  src={product.images[0].url}
                  alt={product.images[0].alt}
                  sizes="(min-width: 640px) 360px, 90vw"
                  className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-sand"
                />
              )}
              {product.compareAt && product.compareAt > price && (
                <span className="absolute left-3 top-3 rounded-full bg-sale px-2.5 py-1 text-[11px] font-semibold text-white">
                  -{Math.round((1 - price / product.compareAt) * 100)}%
                </span>
              )}
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-[0.12em] text-muted">{product.categoryName}</p>
              <h2 className="mt-1 font-display text-2xl font-medium leading-tight text-ink">{product.name}</h2>
              <p className="mt-2 flex items-baseline gap-2">
                <span className={`text-xl font-semibold ${variant?.compareAt ? "text-sale" : "text-ink"}`}>{formatPrice(price, locale)}</span>
                {variant?.compareAt && <s className="text-[14px] text-muted">{formatPrice(variant.compareAt, locale)}</s>}
              </p>
              {product.options.map((option) => (
                <fieldset key={option.key} className="mt-5">
                  <legend className="mb-2 text-[12px] font-medium uppercase tracking-[0.14em] text-ink">{option.label}</legend>
                  <div className="flex flex-wrap gap-2">
                    {option.values.map((value) => (
                      <button
                        key={value.value}
                        type="button"
                        aria-pressed={selected[option.key] === value.value}
                        onClick={() => {
                          setSelected((current) => ({ ...current, [option.key]: value.value }));
                          setQty(1);
                          setAdded(false);
                        }}
                        className={`inline-flex h-11 min-w-11 items-center justify-center rounded-lg border px-3 text-[14px] transition-colors ${selected[option.key] === value.value ? "border-ink bg-ink text-white" : "border-line-strong hover:border-ink"}`}
                      >
                        {value.label}
                      </button>
                    ))}
                  </div>
                </fieldset>
              ))}
              <div className="mt-6 flex gap-3">
                <div className="inline-flex h-12 shrink-0 items-center rounded-xl border border-line-strong">
                  <button type="button" onClick={() => setQty((v) => Math.max(1, v - 1))} disabled={qty <= 1} aria-label={dict.product.decrease} className="h-full w-10 disabled:text-line-strong">
                    −
                  </button>
                  <span className="w-8 text-center tabular-nums">{qty}</span>
                  <button type="button" onClick={() => setQty((v) => Math.min(Math.max(1, available), v + 1))} disabled={!variant || qty >= available} aria-label={dict.product.increase} className="h-full w-10 disabled:text-line-strong">
                    +
                  </button>
                </div>
                <button
                  type="button"
                  onClick={add}
                  disabled={!variant || available <= 0}
                  className="btn-primary h-12 flex-1 rounded-xl px-4"
                >
                  {added ? dict.product.added : variant && available <= 0 ? dict.product.outOfStock : dict.product.addToCart}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!variant || available <= 0) return;
                    if (addToCart({ variantId: variant.id, productId: product.id }, qty, available) !== "unavailable") {
                      onClose();
                      router.push(localePath(locale, "/cart"));
                    }
                  }}
                  disabled={!variant || available <= 0}
                  className="btn-secondary h-12 flex-1 rounded-xl px-4"
                >
                  {dict.product.buyNow}
                </button>
              </div>
              <p className="mt-3 text-[13px] font-medium text-ink" aria-live="polite">
                {!variant && product.options.length > 0
                  ? dict.product.selectOptions
                  : available <= 0
                    ? dict.product.outOfStock
                    : available <= product.lowStockThreshold
                      ? t(dict.product.lowStock, { n: available })
                      : dict.product.inStock}
              </p>
              <ul className="mt-3 space-y-1.5 text-[13px] text-ink-soft">
                <li className="flex items-center gap-2">
                  <TruckIcon size={16} className="shrink-0 text-gold-deep" />
                  {dict.product.deliveryLine}
                </li>
                <li className="flex items-center gap-2">
                  <ReturnIcon size={16} className="shrink-0 text-gold-deep" />
                  {t(dict.product.returnsLine, { n: BUSINESS.returnDays })}
                </li>
                {product.wholesalePrice != null && (
                  <li className="flex items-center gap-2">
                    <span className="font-medium text-ink">{formatPrice(product.wholesalePrice, locale)}</span>
                    <span className="text-muted">{dict.product.wholesale}</span>
                  </li>
                )}
              </ul>
              {!variant && product.options.length > 0 && <p className="mt-3 text-[13px] text-muted">{dict.quickview.selectOptions}</p>}
              <Link href={localePath(locale, `/product/${product.slug}`)} className="link-underline mt-5 inline-block text-[13px] uppercase tracking-[0.12em]">
                {dict.quickview.viewDetails}
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
