import type { Metadata } from "next";
import Link from "next/link";
import { asLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { localePath } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  return { title: getDictionary(asLocale((await params).locale)).offline.title, robots: { index: false, follow: false } };
}

export default async function OfflinePage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = asLocale((await params).locale);
  const dict = getDictionary(locale);
  return (
    <div className="container-site flex min-h-[55vh] flex-col items-center justify-center py-20 text-center">
      <p className="label text-gold-deep">CHRIST COMMERCE</p>
      <h1 className="mt-3 font-display text-4xl font-medium text-ink">{dict.offline.title}</h1>
      <p className="mt-4 max-w-md text-base leading-relaxed text-muted">{dict.offline.text}</p>
      <Link href={localePath(locale, "/")} className="btn-primary mt-8 rounded-full">
        {dict.offline.retry}
      </Link>
    </div>
  );
}
