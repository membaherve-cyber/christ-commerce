"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { WhatsAppIcon } from "@/components/icons";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { WHATSAPP_TEMPLATES, whatsappUrl } from "@/lib/business";
import { addToCart } from "@/lib/cart";
import type { ProductDetail } from "@/lib/catalog";
import { cn, formatPrice, localePath, t } from "@/lib/format";

/** Variant selection, live stock status, add to cart and a product-specific WhatsApp enquiry. */
export function PurchasePanel({ locale, product, dict, url }: { locale: Locale; product: ProductDetail; dict: Dictionary; url: string }) {
  const labels = dict.product;
  const router = useRouter();
  const [selected, setSelected] = useState<Record<string, string>>(() =>
    product.options.length === 0 && product.variants.length === 1 ? {} : {},
  );
  const [qty, setQty] = useState(1);
  const [message, setMessage] = useState<{ text: string; cart?: boolean } | null>(null);
  const [showErrors, setShowErrors] = useState(false);

  const variant =
    product.options.length === 0
      ? product.variants[0]
      : product.options.every((option) => selected[option.key])
        ? product.variants.find((candidate) => product.options.every((option) => candidate.options[option.key] === selected[option.key]))
        : undefined;

  const available = variant?.available ?? 0;
  const price = variant?.price ?? product.price;
  const compareAt = variant ? variant.compareAt : product.compareAt;
  const optionLabel = product.options
    .map((option) => {
      const value = option.values.find((candidate) => candidate.value === selected[option.key]);
      return value ? `${option.label} : ${value.label}` : null;
    })
    .filter(Boolean)
    .join(" · ");

  // Options that would lead to no purchasable variant are shown as sold out.
  const optionState = (key: string, value: string): "available" | "soldout" | "missing" => {
    const matches = product.variants.filter((candidate) => candidate.options[key] === value);
    if (!matches.length) return "missing";
    const compatible = matches.filter((candidate) =>
      product.options.every((option) => option.key === key || !selected[option.key] || candidate.options[option.key] === selected[option.key]),
    );
    return compatible.some((candidate) => candidate.available > 0) ? "available" : "soldout";
  };

  const stock =
    product.options.length > 0 && !variant
      ? { text: labels.selectOptions, className: "text-muted" }
      : available <= 0
        ? { text: labels.outOfStock, className: "text-sale" }
        : available <= product.lowStockThreshold
          ? { text: t(labels.lowStock, { n: available }), className: "text-gold-deep" }
          : { text: labels.inStock, className: "text-success" };

  const enquiry = whatsappUrl(
    t(WHATSAPP_TEMPLATES.product[locale], {
      product: product.name,
      variant: optionLabel ? ` (${optionLabel})` : "",
      sku: variant?.sku ?? product.sku,
      price: formatPrice(price, locale),
      url,
    }),
  );

  const onBuyNow = () => {
    if (!variant) {
      setShowErrors(true);
      return;
    }
    const result = addToCart({ variantId: variant.id, productId: product.id }, qty, variant.available);
    if (result !== "unavailable") router.push(localePath(locale, "/checkout"));
    else setMessage({ text: labels.outOfStock });
  };

  const onAdd = () => {
    if (!variant) {
      setShowErrors(true);
      return;
    }
    const result = addToCart({ variantId: variant.id, productId: product.id }, qty, variant.available);
    if (result === "added") setMessage({ text: `${labels.added} · ${product.name}`, cart: true });
    else if (result === "capped") setMessage({ text: labels.maxReached, cart: true });
    else setMessage({ text: labels.outOfStock });
  };

  return (
    <div className="mt-6">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        {!variant && product.priceFrom && <span className="text-[13px] text-muted">{labels.from}</span>}
        <span className={cn("text-[1.6rem] leading-none", compareAt ? "text-sale" : "text-ink")}>{formatPrice(price, locale)}</span>
        {compareAt && (
          <>
            <s className="text-[15px] text-muted">{formatPrice(compareAt, locale)}</s>
            <span className="bg-sale px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.12em] text-white">
              -{Math.round((1 - price / compareAt) * 100)}%
            </span>
          </>
        )}
      </div>
      {product.wholesalePrice != null && (
        <p className="mt-3 text-[13px] text-ink-soft">
          {labels.wholesale} : <span className="font-medium text-ink">{formatPrice(product.wholesalePrice, locale)}</span> · {labels.wholesaleOnRequest}
        </p>
      )}

      {product.options.map((option) => {
        const current = option.values.find((value) => value.value === selected[option.key]);
        const missing = showErrors && !selected[option.key];
        return (
          <fieldset key={option.key} className="mt-7">
            <legend className={cn("mb-3 text-[12px] font-medium uppercase tracking-[0.16em]", missing ? "text-sale" : "text-ink")}>
              {missing ? t(labels.choose, { label: option.label }) : option.label}
              {current && <span className="ml-2 font-normal normal-case tracking-normal text-muted">{current.label}</span>}
            </legend>
            <div className="flex flex-wrap gap-2">
              {option.values.map((value) => {
                const state = optionState(option.key, value.value);
                if (state === "missing") return null;
                const active = selected[option.key] === value.value;
                return (
                  <button
                    key={value.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setSelected((previous) => ({ ...previous, [option.key]: value.value }));
                      setQty(1);
                      setMessage(null);
                    }}
                    className={cn(
                      "inline-flex h-11 min-w-12 items-center justify-center border px-4 text-[14px] transition-colors",
                      active ? "border-ink bg-ink text-white" : "border-line-strong text-ink hover:border-ink",
                      state === "soldout" && !active && "text-muted line-through",
                    )}
                  >
                    {value.label}
                  </button>
                );
              })}
            </div>
          </fieldset>
        );
      })}

      <p className={cn("mt-6 min-h-5 text-[13px]", stock.className)} aria-live="polite">
        {stock.text}
      </p>

      <div className="mt-3 flex gap-3">
        <div className="inline-flex h-12 shrink-0 items-center border border-line-strong">
          <button type="button" onClick={() => setQty((value) => Math.max(1, value - 1))} disabled={!variant || qty <= 1} aria-label={labels.decrease} className="inline-flex h-full w-11 items-center justify-center hover:bg-sand disabled:text-line-strong">
            −
          </button>
          <span className="w-8 text-center text-[14px] tabular-nums" aria-live="polite">
            {qty}
          </span>
          <button type="button" onClick={() => setQty((value) => Math.min(Math.max(1, available), value + 1))} disabled={!variant || qty >= available} aria-label={labels.increase} className="inline-flex h-full w-11 items-center justify-center hover:bg-sand disabled:text-line-strong">
            +
          </button>
        </div>
        <button type="button" onClick={onAdd} disabled={!!variant && available <= 0} className="btn-primary min-w-0 flex-1 px-4">
          {variant && available <= 0 ? labels.outOfStock : labels.addToCart}
        </button>
        <button type="button" onClick={onBuyNow} disabled={!!variant && available <= 0} className="btn-secondary min-w-0 flex-1 px-4">
          {labels.buyNow}
        </button>
      </div>
      {message && (
        <p role="status" className="mt-3 text-[13px] text-ink-soft">
          {message.text}{" "}
          {message.cart && (
            <Link href={localePath(locale, "/cart")} className="font-medium underline underline-offset-4">
              {labels.viewCart}
            </Link>
          )}
        </p>
      )}
      <a href={enquiry} target="_blank" rel="noopener noreferrer" className="btn-secondary mt-3 w-full">
        <WhatsAppIcon size={18} />
        {labels.askWhatsapp}
      </a>
    </div>
  );
}
