"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { QuickView } from "@/components/quick-view";
import { WishlistButton } from "@/components/wishlist-button";
import { CartPlusIcon, EyeIcon } from "@/components/icons";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { addToCart } from "@/lib/cart";
import type { ProductCard as Card } from "@/lib/catalog";
import { formatPrice, localePath } from "@/lib/format";

/**
 * ShopCart-style product card: 4:5 imagery with hover swap, discount badge,
 * wishlist + quick-view actions, price with compare-at price, and Add to Cart.
 * Single-variant products add directly; multi-variant products open quick view
 * so the customer always chooses a real variant. No ratings are shown: the
 * shop has no review data yet and ratings must never be invented.
 */
export function ProductCard({
  product,
  locale,
  dict,
  sizes = "(min-width: 1280px) 16vw, (min-width: 640px) 30vw, 48vw",
}: {
  product: Card;
  locale: Locale;
  dict: Dictionary;
  sizes?: string;
}) {
  const [quickView, setQuickView] = useState(false);
  const [added, setAdded] = useState(false);
  const href = localePath(locale, `/product/${product.slug}`);

  const quickAdd = () => {
    if (!product.singleVariant || product.singleVariant.available <= 0) {
      setQuickView(true);
      return;
    }
    const result = addToCart(
      { variantId: product.singleVariant.id, productId: product.singleVariant.productId },
      1,
      product.singleVariant.available,
    );
    if (result === "added") {
      setAdded(true);
      window.setTimeout(() => setAdded(false), 2000);
    } else {
      setQuickView(true);
    }
  };

  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-white transition-shadow duration-300 hover:shadow-[0_16px_40px_rgba(16,24,40,0.10)]">
      {/* The photo opens the quick-view popup (preview, price, options, delivery);
          the title below keeps a plain link to the full page for SEO and no-JS. */}
      <a
        href={href}
        onClick={(event) => {
          event.preventDefault();
          setQuickView(true);
        }}
        className="block cursor-pointer"
        aria-label={`${product.name} — ${dict.quickview.title}`}
      >
        <div className="relative aspect-[4/5] overflow-hidden bg-sand">
          {product.image ? (
            <>
              <Image
                src={product.image.url}
                alt={product.image.alt}
                fill
                sizes={sizes}
                className={`object-cover transition-all duration-500 ease-soft motion-safe:group-hover:scale-[1.04] ${product.hoverImage ? "motion-safe:group-hover:opacity-0" : ""}`}
              />
              {product.hoverImage && (
                <Image
                  src={product.hoverImage.url}
                  alt=""
                  aria-hidden="true"
                  fill
                  sizes={sizes}
                  className="object-cover opacity-0 transition-all duration-500 ease-soft motion-safe:group-hover:scale-[1.04] motion-safe:group-hover:opacity-100"
                />
              )}
            </>
          ) : (
            <span className="flex h-full items-center justify-center font-display text-3xl text-line-strong">CC</span>
          )}
          <div className="absolute left-2.5 top-2.5 flex flex-col items-start gap-1.5">
            {product.discountPct > 0 && (
              <span className="rounded-full bg-sale px-2.5 py-1 text-[11px] font-semibold text-white">-{product.discountPct}%</span>
            )}
            {product.isNew && (
              <span className="rounded-full bg-ink px-2.5 py-1 text-[11px] font-medium uppercase tracking-[0.1em] text-white">
                {dict.product.new}
              </span>
            )}
          </div>
          {!product.inStock && (
            <span className="absolute inset-x-0 bottom-0 bg-white/90 py-2 text-center text-[11px] uppercase tracking-[0.14em] text-muted">
              {dict.product.outOfStock}
            </span>
          )}
          <span className="absolute bottom-2.5 right-2.5 hidden items-center gap-1.5 motion-safe:group-hover:inline-flex">
            <span
              role="button"
              tabIndex={0}
              aria-label={dict.quickview.title}
              onClick={(event) => {
                event.preventDefault();
                setQuickView(true);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  setQuickView(true);
                }
              }}
              className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-white/95 text-ink shadow transition-colors hover:bg-ink hover:text-white"
            >
              <EyeIcon size={17} />
            </span>
          </span>
        </div>
      </a>
      <WishlistButton productId={product.id} addLabel={dict.wishlist.add} removeLabel={dict.wishlist.remove} />
      <div className="flex flex-1 flex-col p-3.5 sm:p-4">
        <p className="text-[11px] uppercase tracking-[0.12em] text-muted">{product.categoryName}</p>
        <h3 className="mt-1 line-clamp-2 min-h-10 text-[14px] font-medium leading-snug text-ink">
          <Link href={href} className="transition-colors hover:text-gold-deep">
            {product.name}
          </Link>
        </h3>
        <p className="mt-1.5 flex flex-wrap items-baseline gap-x-2">
          {product.priceFrom && <span className="text-[12px] text-muted">{dict.product.from}</span>}
          <span className={`text-[15px] font-semibold ${product.compareAt ? "text-sale" : "text-ink"}`}>
            {formatPrice(product.price, locale)}
          </span>
          {product.compareAt && <s className="text-[12px] text-muted">{formatPrice(product.compareAt, locale)}</s>}
        </p>
        <button
          type="button"
          onClick={quickAdd}
          disabled={!product.inStock}
          className="mt-3 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-ink text-[12px] font-medium uppercase tracking-[0.12em] text-white transition-colors hover:bg-ink-soft disabled:cursor-not-allowed disabled:bg-line-strong disabled:text-white"
        >
          <CartPlusIcon size={16} />
          {added ? dict.product.added : dict.product.addToCart}
        </button>
      </div>
      {quickView && <QuickView slug={product.slug} locale={locale} dict={dict} onClose={() => setQuickView(false)} />}
    </article>
  );
}
