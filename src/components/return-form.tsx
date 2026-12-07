"use client";

import { useState, type FormEvent } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { cn, t } from "@/lib/format";

type Lookup = {
  status: string;
  windowOpen: boolean;
  days: number;
  items: Array<{ id: string; name: string; variantLabel: string; quantity: number; eligible: boolean }>;
};

/** Return request: look up the order with its phone number, select clothing items, submit for review. */
export function ReturnForm({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  const labels = dict.returns;
  const [orderNumber, setOrderNumber] = useState("");
  const [phone, setPhone] = useState("");
  const [lookup, setLookup] = useState<Lookup | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  async function check(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const params = new URLSearchParams({ orderNumber: orderNumber.trim(), phone: phone.trim(), locale });
      const response = await fetch(`/api/returns?${params}`, { cache: "no-store" });
      if (!response.ok) {
        setLookup(null);
        setMessage({ text: labels.notFound, ok: false });
        return;
      }
      const data = (await response.json()) as Lookup;
      setLookup(data);
      setSelected(new Set(data.items.filter((item) => item.eligible).map((item) => item.id)));
    } finally {
      setBusy(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!lookup) return;
    setBusy(true);
    setMessage(null);
    const items = lookup.items.filter((item) => selected.has(item.id)).map((item) => ({ orderItemId: item.id, quantity: item.quantity }));
    try {
      const response = await fetch("/api/returns", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ locale, orderNumber: orderNumber.trim(), phone: phone.trim(), reason, items }),
      });
      if (response.ok) {
        setMessage({ text: labels.success, ok: true });
        setLookup(null);
        setReason("");
      } else {
        setMessage({ text: labels.notEligible, ok: false });
      }
    } finally {
      setBusy(false);
    }
  }

  const field = "input";
  return (
    <div className="max-w-2xl space-y-10">
      <p className="text-[15px] leading-relaxed text-ink-soft">{t(labels.intro, { n: lookup?.days ?? 3 })}</p>
      <form onSubmit={check} className="grid gap-5 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1.5 block text-[13px] text-ink-soft">{labels.orderNumber}</span>
          <input value={orderNumber} onChange={(e) => setOrderNumber(e.target.value)} required maxLength={30} className={field} />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-[13px] text-ink-soft">{labels.phone}</span>
          <input value={phone} onChange={(e) => setPhone(e.target.value)} required type="tel" maxLength={30} className={field} />
        </label>
        <div className="sm:col-span-2">
          <button type="submit" disabled={busy} className="btn-secondary">
            {labels.check}
          </button>
        </div>
      </form>

      {lookup && (
        <form onSubmit={submit} className="space-y-6 border-t border-line pt-8">
          <p className="text-[13px] text-muted">
            {lookup.status === "delivered" && lookup.windowOpen ? "" : labels.notEligible}
          </p>
          <fieldset>
            <legend className="label mb-4 text-ink">{labels.items}</legend>
            <ul className="space-y-3">
              {lookup.items.map((item) => (
                <li key={item.id}>
                  <label className={cn("flex items-start gap-3 border border-line p-4 text-[14px]", !item.eligible && "opacity-50")}>
                    <input
                      type="checkbox"
                      disabled={!item.eligible}
                      checked={selected.has(item.id)}
                      onChange={(e) =>
                        setSelected((current) => {
                          const next = new Set(current);
                          if (e.target.checked) next.add(item.id);
                          else next.delete(item.id);
                          return next;
                        })
                      }
                      className="mt-1 accent-ink"
                    />
                    <span>
                      {item.name}
                      {item.variantLabel && <span className="block text-[12px] text-muted">{item.variantLabel}</span>}
                      <span className="text-[12px] text-muted">× {item.quantity}</span>
                      {!item.eligible && <span className="block text-[12px] text-muted">{labels.eligibleOnly}</span>}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </fieldset>
          <label className="block">
            <span className="mb-1.5 block text-[13px] text-ink-soft">{labels.reason}</span>
            <textarea value={reason} onChange={(e) => setReason(e.target.value)} required minLength={5} maxLength={500} rows={4} className="input min-h-24 py-3" />
          </label>
          <button type="submit" disabled={busy || selected.size === 0 || reason.trim().length < 5} className="btn-primary">
            {labels.submit}
          </button>
        </form>
      )}

      {message && (
        <p role="status" className={cn("border px-4 py-3 text-[14px]", message.ok ? "border-line text-success" : "border-sale/30 text-sale")}>
          {message.text}
        </p>
      )}
    </div>
  );
}
