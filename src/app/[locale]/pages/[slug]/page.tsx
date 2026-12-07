import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { RichText } from "@/components/rich-text";
import { asLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { getContentPage } from "@/lib/content";
import { localePath } from "@/lib/format";

export const dynamic = "force-dynamic";

type Params = Promise<{ locale: string; slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale: raw, slug } = await params;
  const page = await getContentPage(asLocale(raw), slug);
  return page ? { title: page.title, description: page.description ?? undefined } : { robots: { index: false } };
}

export default async function ContentPage({ params }: { params: Params }) {
  const { locale: raw, slug } = await params;
  const locale = asLocale(raw);
  const dict = getDictionary(locale);
  const page = await getContentPage(locale, slug);
  if (!page) notFound();
  return (
    <article className="container-site max-w-3xl pb-20 pt-6 md:pt-8">
      <nav aria-label={dict.breadcrumb} className="text-[12px] text-muted">
        <Link href={localePath(locale)} className="hover:text-ink">
          {dict.nav.home}
        </Link>{" "}
        / <span className="text-ink">{page.title}</span>
      </nav>
      <h1 className="mt-8 font-display text-4xl font-medium leading-tight md:text-5xl">{page.title}</h1>
      <RichText text={page.body} className="mt-8 space-y-4 text-[15px] leading-relaxed text-ink-soft" />
      {slug === "retours" && (
        <Link href={localePath(locale, "/returns")} className="btn-primary mt-10">
          {dict.returns.title}
        </Link>
      )}
    </article>
  );
}
