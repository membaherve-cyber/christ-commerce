"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { formatPrice, localePath } from "@/lib/format";

type Lookup = { orderNumber: string; status: string; total: number; itemCount: number } | null;

/** Order tracking without an account: order number + the phone used at checkout. */
export function OrderTracking({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  const labels = dict.account;
  const [number, setNumber] = useState("");
  const [phone, setPhone] = useState("");
  const [result, setResult] = useState<{ found: boolean; order?: NonNullable<Lookup> } | null>(null);
  const [busy, setBusy] = useState(false);

  async function track(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      const params = new URLSearchParams({ orderNumber: number.trim(), phone: phone.trim(), locale });
      const response = await fetch(`/api/orders/lookup?${params}`, { cache: "no-store" });
      if (!response.ok) {
        setResult({ found: false });
        return;
      }
      setResult({ found: true, order: (await response.json()).order });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-line bg-white p-6 sm:p-8">
      <h2 className="font-display text-2xl font-medium text-ink">{labels.trackTitle}</h2>
      <form onSubmit={track} className="mt-5 grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <label className="block">
          <span className="mb-1.5 block text-[13px] text-ink-soft">{labels.orderNumber}</span>
          <input value={number} onChange={(event) => setNumber(event.target.value)} required maxLength={30} autoComplete="off" className="input" placeholder="CC-…" />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-[13px] text-ink-soft">{labels.phone}</span>
          <input value={phone} onChange={(event) => setPhone(event.target.value)} required type="tel" maxLength={30} autoComplete="tel" className="input" />
        </label>
        <button type="submit" disabled={busy} className="btn-primary h-11 px-6">
          {labels.track}
        </button>
      </form>
      {result && !result.found && (
        <p role="status" className="mt-4 border border-sale/30 px-4 py-3 text-[14px] text-sale">
          {labels.notFound}
        </p>
      )}
      {result?.found && result.order && (
        <div role="status" className="mt-5 border-t border-line pt-5 text-[14px]">
          <p className="flex flex-wrap justify-between gap-2">
            <span className="font-medium">{result.order.orderNumber}</span>
            <span className="text-muted">
              {labels.status}: {dict.orderStatus[result.order.status as keyof typeof dict.orderStatus] ?? result.order.status}
            </span>
          </p>
          <p className="mt-2 flex flex-wrap justify-between gap-2 text-muted">
            <span>{result.order.itemCount} article(s)</span>
            <span className="font-medium text-ink">
              {labels.total}: {formatPrice(result.order.total, locale)}
            </span>
          </p>
          <Link href={localePath(locale, `/order/${result.order.orderNumber}`)} className="link-underline mt-3 inline-block text-[12px] uppercase tracking-[0.12em]">
            {labels.viewOrder}
          </Link>
        </div>
      )}
    </div>
  );
}
