import type { Metadata } from "next";
import Link from "next/link";
import { AuthForms } from "@/components/auth-forms";
import { OrderTracking } from "@/components/order-tracking";
import { asLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { getSessionCustomer } from "@/lib/customer-auth";
import { getCustomerOrders } from "@/lib/orders";
import { formatPrice, localePath, t } from "@/lib/format";
import { logoutCustomer } from "@/lib/actions/account";
import { alternates } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const locale = asLocale((await params).locale);
  return { title: getDictionary(locale).account.title, robots: { index: false, follow: true }, alternates: alternates(locale, "/account") };
}

export default async function AccountPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = asLocale((await params).locale);
  const dict = getDictionary(locale);
  const customer = await getSessionCustomer().catch(() => null);

  return (
    <div className="container-site max-w-3xl pb-20 pt-6 md:pt-8">
      <nav aria-label={dict.breadcrumb} className="text-[12px] text-muted">
        <Link href={localePath(locale)} className="hover:text-ink">
          {dict.nav.home}
        </Link>{" "}
        / <span className="text-ink">{dict.account.title}</span>
      </nav>
      <h1 className="mt-8 font-display text-4xl font-medium md:text-5xl">
        {customer ? t(dict.auth.welcome, { name: customer.name.split(" ")[0] ?? customer.name }) : dict.account.title}
      </h1>
      <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-muted">{dict.account.intro}</p>

      {customer ? (
        <>
          <div className="mt-8 rounded-2xl border border-line bg-white p-6 sm:p-8">
            <h2 className="font-display text-2xl font-medium text-ink">{dict.auth.profile}</h2>
            <dl className="mt-4 grid gap-3 text-[14px] sm:grid-cols-2">
              <div>
                <dt className="label text-muted">{dict.checkout.name}</dt>
                <dd className="mt-1 text-ink">{customer.name}</dd>
              </div>
              <div>
                <dt className="label text-muted">{dict.checkout.phone}</dt>
                <dd className="mt-1 text-ink">{customer.phone}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="label text-muted">{dict.auth.email}</dt>
                <dd className="mt-1 break-all text-ink">{customer.email}</dd>
              </div>
            </dl>
            <form action={logoutCustomer} className="mt-6">
              <input type="hidden" name="locale" value={locale} />
              <button type="submit" className="btn-secondary h-11 rounded-full px-6">
                {dict.auth.logout}
              </button>
            </form>
          </div>

          <OrdersSection locale={locale} dict={dict} customerId={customer.id} />
        </>
      ) : (
        <div className="mt-8">
          <AuthForms locale={locale} dict={dict} />
        </div>
      )}

      <div className="mt-4">
        <OrderTracking locale={locale} dict={dict} />
      </div>
      <div className="mt-4 rounded-2xl border border-line bg-white p-6 sm:p-8">
        <h2 className="font-display text-2xl font-medium text-ink">{dict.account.wishlistTitle}</h2>
        <Link href={localePath(locale, "/wishlist")} className="btn-secondary mt-4 rounded-full">
          {dict.wishlist.title}
        </Link>
      </div>
    </div>
  );
}

async function OrdersSection({
  locale,
  dict,
  customerId,
}: {
  locale: "fr" | "en";
  dict: ReturnType<typeof getDictionary>;
  customerId: string;
}) {
  const orders = await getCustomerOrders(customerId).catch(() => []);
  return (
    <div className="mt-4 rounded-2xl border border-line bg-white p-6 sm:p-8">
      <h2 className="font-display text-2xl font-medium text-ink">{dict.auth.myOrders}</h2>
      {orders.length === 0 ? (
        <p className="mt-3 text-[14px] text-muted">{dict.auth.noOrders}</p>
      ) : (
        <ul className="mt-4 divide-y divide-line">
          {orders.map((order) => (
            <li key={order.id} className="flex flex-wrap items-center justify-between gap-3 py-4 text-[14px]">
              <span>
                <span className="font-medium">{order.orderNumber}</span>
                <span className="block text-[12px] text-muted">
                  {new Date(order.createdAt).toLocaleDateString(locale === "en" ? "en-GB" : "fr-FR", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}{" "}
                  · {dict.orderStatus[order.status as keyof typeof dict.orderStatus] ?? order.status}
                </span>
              </span>
              <span className="flex items-center gap-4">
                <span className="font-medium">{formatPrice(order.total, locale)}</span>
                <Link href={localePath(locale, `/order/${order.orderNumber}`)} className="link-underline text-[12px] uppercase tracking-[0.12em]">
                  {dict.account.viewOrder}
                </Link>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
