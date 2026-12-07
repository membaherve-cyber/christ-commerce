import type { Metadata } from "next";
import Link from "next/link";
import { WishlistView } from "@/components/wishlist-view";
import { asLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { localePath } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  return { title: getDictionary(asLocale((await params).locale)).wishlist.title, robots: { index: false, follow: true } };
}

export default async function WishlistPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = asLocale((await params).locale);
  const dict = getDictionary(locale);
  return (
    <div className="container-site pb-20 pt-6 md:pt-8">
      <nav aria-label={dict.breadcrumb} className="text-[12px] text-muted">
        <Link href={localePath(locale)} className="hover:text-ink">
          {dict.nav.home}
        </Link>{" "}
        / <span className="text-ink">{dict.wishlist.title}</span>
      </nav>
      <h1 className="mt-8 font-display text-4xl font-medium md:text-5xl">{dict.wishlist.title}</h1>
      <div className="mt-10">
        <WishlistView locale={locale} dict={dict} />
      </div>
    </div>
  );
}
