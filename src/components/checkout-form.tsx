"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { clearCart, useCart } from "@/lib/cart";
import { useHydrated } from "@/lib/hydration";
import { cn, formatPrice, localePath, t } from "@/lib/format";

type Zone = { id: string; name: string; fee: number | null; freeThreshold: number | null; estimated: string | null };
type Line = { variantId: string; name: string; sku: string; label: string; unitPrice: number; available: number };
type Method = { id: "cash_on_delivery" | "orange_money" | "mtn_momo" | "bank_transfer"; enabled: boolean };

const METHOD_NAMES: Record<Method["id"], string> = {
  cash_on_delivery: "",
  orange_money: "Orange Money",
  mtn_momo: "MTN Mobile Money",
  bank_transfer: "",
};

/** Checkout: the browser sends what to buy; the server re-prices and checks stock before confirming. */
export type CheckoutInitial = { name: string; phone: string; email: string; city: string | null; address: string | null };

export function CheckoutForm({
  locale,
  dict,
  zones,
  methods,
  initial,
}: {
  locale: Locale;
  dict: Dictionary;
  zones: Zone[];
  methods: Method[];
  /** Signed-in customers get their details prefilled; guests start blank. */
  initial?: CheckoutInitial | null;
}) {
  const labels = dict.checkout;
  const router = useRouter();
  const items = useCart();
  const hydrated = useHydrated();
  const [lines, setLines] = useState<Line[] | null>(null);
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [form, setForm] = useState({
    name: initial?.name ?? "",
    phone: initial?.phone ?? "",
    whatsapp: "",
    email: initial?.email ?? "",
    city: initial?.city || "Douala",
    zoneId: zones[0]?.id ?? "",
    address: initial?.address ?? "",
    instructions: "",
    paymentMethod: "cash_on_delivery" as Method["id"],
  });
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
      .then((response) => (response.ok ? (response.json() as Promise<{ lines: Line[] }>) : { lines: [] }))
      .then((payload) => setLines(payload.lines))
      .catch(() => undefined);
    return () => controller.abort();
  }, [idsKey, locale]);

  const priced = useMemo(() => {
    const byId = new Map((lines ?? []).map((line) => [line.variantId, line]));
    return items
      .map((item) => {
        const line = byId.get(item.variantId);
        if (!line) return null;
        return { line, qty: Math.min(item.qty, line.available) };
      })
      .filter((row): row is { line: Line; qty: number } => !!row && row.qty > 0);
  }, [items, lines]);

  const subtotal = priced.reduce((sum, row) => sum + row.line.unitPrice * row.qty, 0);
  const zone = zones.find((candidate) => candidate.id === form.zoneId);
  const free = !!zone && zone.freeThreshold != null && subtotal >= zone.freeThreshold;
  const feeKnown = !!zone && (free || zone.fee != null);
  const fee = free ? 0 : zone?.fee ?? 0;
  const total = subtotal + (feeKnown ? fee : 0);

  const update = (key: keyof typeof form) => (event: { target: { value: string } }) => setForm((current) => ({ ...current, [key]: event.target.value }));

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setFormError(null);
    setFieldErrors({});
    const payload = {
      locale,
      idempotencyKey,
      items: items.map((item) => ({ variantId: item.variantId, quantity: item.qty })),
      customer: {
        name: form.name,
        phone: form.phone,
        whatsapp: form.whatsapp,
        email: form.email,
        city: form.city,
        zoneId: form.zoneId,
        address: form.address,
        instructions: form.instructions,
      },
      paymentMethod: form.paymentMethod,
    };
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json().catch(() => ({}))) as {
        orderNumber?: string;
        error?: string;
        fields?: Array<{ path: string; code: string }>;
        detail?: { name?: string; available?: number };
      };
      if (response.ok && data.orderNumber) {
        clearCart();
        router.push(localePath(locale, `/order/${data.orderNumber}`));
        return;
      }
      if (response.status === 429) setFormError(labels.rateLimited);
      else if (data.error === "out_of_stock") setFormError(t(labels.outOfStock, { name: data.detail?.name ?? "", available: data.detail?.available ?? 0 }));
      else if (data.error === "invalid_cart") setFormError(labels.unavailable);
      else if (data.error === "zone_not_found") setFormError(labels.zoneUnavailable);
      else if (data.error === "validation" && data.fields) {
        const errors: Record<string, string> = {};
        for (const field of data.fields) {
          const key = field.path.replace("customer.", "");
          errors[key] = field.code === "phoneInvalid" ? labels.phoneInvalid : field.path.endsWith("email") ? labels.emailInvalid : labels.required;
        }
        setFieldErrors(errors);
        setFormError(labels.invalid);
      } else setFormError(labels.error);
    } catch {
      setFormError(labels.error);
    } finally {
      setSubmitting(false);
    }
  }

  if (hydrated && !items.length) {
    return (
      <div className="border border-line px-6 py-16 text-center">
        <p className="text-[15px] text-ink-soft">{labels.empty}</p>
        <a href={localePath(locale, "/shop")} className="btn-primary mt-6">
          {dict.cart.continue}
        </a>
      </div>
    );
  }

  const field = (key: keyof typeof form, label: string, options: { type?: string; required?: boolean; optional?: boolean; autoComplete?: string; textarea?: boolean } = {}) => (
    <label className="block">
      <span className="mb-1.5 block text-[13px] text-ink-soft">
        {label}
        {options.optional && <span className="text-muted"> · {labels.optional}</span>}
      </span>
      {options.textarea ? (
        <textarea name={key} value={form[key]} onChange={update(key)} rows={3} maxLength={500} className="input min-h-24 py-3" aria-invalid={!!fieldErrors[key]} />
      ) : (
        <input
          name={key}
          type={options.type ?? "text"}
          value={form[key]}
          onChange={update(key)}
          required={options.required}
          autoComplete={options.autoComplete}
          aria-invalid={!!fieldErrors[key]}
          className={cn("input", fieldErrors[key] && "border-sale")}
        />
      )}
      {fieldErrors[key] && <span className="mt-1 block text-[12px] text-sale">{fieldErrors[key]}</span>}
    </label>
  );

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-16">
      <form onSubmit={onSubmit} noValidate className="space-y-10">
        <fieldset className="space-y-5">
          <legend className="label mb-2 text-ink">{labels.contact}</legend>
          <div className="grid gap-5 sm:grid-cols-2">
            {field("name", labels.name, { required: true, autoComplete: "name" })}
            {field("phone", labels.phone, { required: true, type: "tel", autoComplete: "tel" })}
            {field("whatsapp", labels.whatsapp, { type: "tel", optional: true })}
            {field("email", labels.email, { type: "email", optional: true, autoComplete: "email" })}
          </div>
        </fieldset>

        <fieldset className="space-y-5">
          <legend className="label mb-2 text-ink">{labels.delivery}</legend>
          <div className="grid gap-5 sm:grid-cols-2">
            {field("city", labels.city, { required: true })}
            <label className="block">
              <span className="mb-1.5 block text-[13px] text-ink-soft">{labels.zone}</span>
              <select name="zoneId" value={form.zoneId} onChange={update("zoneId")} className="input">
                {zones.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {field("address", labels.address, { required: true, autoComplete: "street-address" })}
          {field("instructions", labels.instructions, { optional: true, textarea: true })}
        </fieldset>

        <fieldset className="space-y-4">
          <legend className="label mb-2 text-ink">{labels.payment}</legend>
          {methods.map((method) => {
            const name = method.id === "cash_on_delivery" ? labels.cod : METHOD_NAMES[method.id];
            return (
              <label key={method.id} className={cn("flex cursor-pointer items-start gap-3 border p-4", form.paymentMethod === method.id ? "border-ink" : "border-line", !method.enabled && "cursor-not-allowed opacity-60")}>
                <input
                  type="radio"
                  name="payment"
                  value={method.id}
                  disabled={!method.enabled}
                  checked={form.paymentMethod === method.id}
                  onChange={() => setForm((current) => ({ ...current, paymentMethod: method.id }))}
                  className="mt-1 accent-ink"
                />
                <span>
                  <span className="block text-[15px] text-ink">{name}</span>
                  {method.id === "cash_on_delivery" ? (
                    <span className="block text-[13px] text-muted">{labels.codText}</span>
                  ) : (
                    <span className="block text-[13px] text-muted">{labels.comingSoon}</span>
                  )}
                </span>
              </label>
            );
          })}
        </fieldset>

        {!hydrated || !priced.length ? <p className="text-[13px] text-muted">{dict.cart.loading}</p> : null}
        {formError && (
          <p role="alert" className="border border-sale/30 px-4 py-3 text-[14px] text-sale">
            {formError}
          </p>
        )}

        <button type="submit" disabled={!hydrated || submitting || !priced.length} className="btn-primary w-full lg:w-auto">
          {submitting ? labels.submitting : labels.submit}
        </button>
      </form>

      <aside className="h-fit border border-line p-6 lg:sticky lg:top-32">
        <h2 className="font-display text-2xl font-medium">{labels.summary}</h2>
        <ul className="mt-5 divide-y divide-line">
          {priced.map(({ line, qty }) => (
            <li key={line.variantId} className="flex justify-between gap-4 py-3 text-[14px]">
              <span className="min-w-0">
                {line.name}
                {line.label && <span className="block text-[12px] text-muted">{line.label}</span>}
                <span className="text-[12px] text-muted">× {qty}</span>
              </span>
              <span className="shrink-0">{formatPrice(line.unitPrice * qty, locale)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-4 space-y-2 border-t border-line pt-4 text-[14px]">
          <div className="flex justify-between">
            <dt className="text-muted">{dict.cart.subtotal}</dt>
            <dd>{formatPrice(subtotal, locale)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted">{labels.fee}</dt>
            <dd className="text-right">{!zone ? labels.feeToConfirm : free ? labels.free : zone.fee == null ? labels.feeToConfirm : formatPrice(zone.fee, locale)}</dd>
          </div>
          <div className="flex justify-between border-t border-line pt-3 text-[16px]">
            <dt>{labels.total}</dt>
            <dd className="font-medium">{formatPrice(total, locale)}</dd>
          </div>
        </dl>
        {!hydrated || !priced.length ? <p className="text-[13px] text-muted">{dict.cart.loading}</p> : null}
        {zone?.estimated && <p className="mt-4 text-[12px] text-muted">{zone.estimated}</p>}
      </aside>
    </div>
  );
}
