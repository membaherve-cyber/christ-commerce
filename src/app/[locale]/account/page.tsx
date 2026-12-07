import type { Metadata } from "next";
import Link from "next/link";
import { OrderTracking } from "@/components/order-tracking";
import { asLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { localePath } from "@/lib/format";
import { alternates } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const locale = asLocale((await params).locale);
  return { title: getDictionary(locale).account.title, robots: { index: false, follow: true }, alternates: alternates(locale, "/account") };
}

export default async function AccountPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = asLocale((await params).locale);
  const dict = getDictionary(locale);
  return (
    <div className="container-site max-w-3xl pb-20 pt-6 md:pt-8">
      <nav aria-label={dict.breadcrumb} className="text-[12px] text-muted">
        <Link href={localePath(locale)} className="hover:text-ink">
          {dict.nav.home}
        </Link>{" "}
        / <span className="text-ink">{dict.account.title}</span>
      </nav>
      <h1 className="mt-8 font-display text-4xl font-medium md:text-5xl">{dict.account.title}</h1>
      <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-muted">{dict.account.intro}</p>
      <div className="mt-8">
        <OrderTracking locale={locale} dict={dict} />
      </div>
      <div className="mt-4 rounded-2xl border border-line bg-white p-6 sm:p-8">
        <h2 className="font-display text-2xl font-medium text-ink">{dict.account.wishlistTitle}</h2>
        <Link href={localePath(locale, "/wishlist")} className="btn-secondary mt-4">
          {dict.wishlist.title}
        </Link>
      </div>
    </div>
  );
}
