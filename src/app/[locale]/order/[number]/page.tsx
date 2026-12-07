import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { asLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { getOrderByNumber } from "@/lib/orders";
import { formatPrice, localePath, t } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string; number: string }> }): Promise<Metadata> {
  const dict = getDictionary(asLocale((await params).locale));
  return { title: dict.order.title, robots: { index: false, follow: false } };
}

export default async function OrderPage({ params }: { params: Promise<{ locale: string; number: string }> }) {
  const { locale: raw, number } = await params;
  const locale = asLocale(raw);
  const dict = getDictionary(locale);
  const data = await getOrderByNumber(number.toUpperCase().slice(0, 30));
  if (!data) notFound();
  const { order, items, zone } = data;
  const feeText = order.deliveryFee == null ? dict.checkout.feeToConfirm : order.deliveryFee === 0 ? dict.checkout.free : formatPrice(order.deliveryFee, locale);
  return (
    <div className="container-site max-w-3xl pb-20 pt-6 md:pt-8">
      <p className="label text-gold-deep">{dict.order.thanks}</p>
      <h1 className="mt-3 font-display text-4xl font-medium md:text-5xl">{dict.order.title}</h1>
      <p className="mt-4 text-[15px] text-ink-soft">{dict.order.next}</p>

      <dl className="mt-10 grid gap-5 border-y border-line py-6 text-[14px] sm:grid-cols-3">
        <div>
          <dt className="label text-muted">{dict.order.number}</dt>
          <dd className="mt-2 font-medium tracking-wide">{order.orderNumber}</dd>
        </div>
        <div>
          <dt className="label text-muted">{dict.order.status}</dt>
          <dd className="mt-2">{dict.orderStatus[order.status]}</dd>
        </div>
        <div>
          <dt className="label text-muted">{dict.order.payment}</dt>
          <dd className="mt-2">{order.paymentMethod === "cash_on_delivery" ? dict.checkout.cod : order.paymentMethod}</dd>
        </div>
      </dl>

      <section className="mt-10">
        <h2 className="label text-ink">{dict.order.items}</h2>
        <ul className="mt-4 divide-y divide-line">
          {items.map((item) => (
            <li key={item.id} className="flex justify-between gap-4 py-4 text-[14px]">
              <span>
                {item.name}
                {item.variantLabel && <span className="block text-[12px] text-muted">{item.variantLabel}</span>}
                <span className="text-[12px] text-muted">× {item.quantity}</span>
              </span>
              <span className="shrink-0">{formatPrice(item.lineTotal, locale)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-4 space-y-2 border-t border-line pt-4 text-[14px]">
          <div className="flex justify-between">
            <dt className="text-muted">{dict.order.subtotal}</dt>
            <dd>{formatPrice(order.subtotal, locale)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted">
              {dict.order.delivery}
              {zone ? ` · ${locale === "en" ? zone.nameEn : zone.nameFr}` : ""}
            </dt>
            <dd>{feeText}</dd>
          </div>
          <div className="flex justify-between border-t border-line pt-3 text-[16px]">
            <dt>{dict.order.total}</dt>
            <dd className="font-medium">{formatPrice(order.total, locale)}</dd>
          </div>
        </dl>
      </section>

      <p className="mt-10 text-[13px] text-muted">{t(dict.returns.intro, { n: 3 })}</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href={localePath(locale, "/shop")} className="btn-primary">
          {dict.order.back}
        </Link>
        <Link href={localePath(locale, "/returns")} className="btn-secondary">
          {dict.returns.title}
        </Link>
      </div>
    </div>
  );
}
