import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RichText } from "@/components/rich-text";
import { asLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { getBlogPost } from "@/lib/catalog";
import { localePath } from "@/lib/format";
import { alternates, serializeJsonLd } from "@/lib/seo";
import { absoluteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

type Params = Promise<{ locale: string; slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale: raw, slug } = await params;
  const locale = asLocale(raw);
  const post = await getBlogPost(locale, slug);
  if (!post) return { robots: { index: false } };
  return { title: post.title, description: post.excerpt || undefined, alternates: alternates(locale, `/blog/${slug}`) };
}

export default async function BlogPostPage({ params }: { params: Params }) {
  const { locale: raw, slug } = await params;
  const locale = asLocale(raw);
  const dict = getDictionary(locale);
  const post = await getBlogPost(locale, slug);
  if (!post) notFound();
  return (
    <article className="container-site max-w-3xl pb-20 pt-6 md:pt-8">
      <nav aria-label={dict.breadcrumb} className="text-[12px] text-muted">
        <Link href={localePath(locale)} className="hover:text-ink">
          {dict.nav.home}
        </Link>{" "}
        /{" "}
        <Link href={localePath(locale, "/blog")} className="hover:text-ink">
          {dict.blog.title}
        </Link>{" "}
        / <span className="text-ink">{post.title}</span>
      </nav>
      <h1 className="mt-8 font-display text-4xl font-medium leading-tight md:text-5xl">{post.title}</h1>
      {post.publishedAt && (
        <p className="mt-3 text-[13px] uppercase tracking-[0.12em] text-muted">
          {new Date(post.publishedAt).toLocaleDateString(locale === "en" ? "en-GB" : "fr-FR", { day: "numeric", month: "long", year: "numeric" })}
        </p>
      )}
      {post.imageUrl && (
        <span className="relative mt-8 block aspect-[16/9] overflow-hidden rounded-2xl bg-sand">
          <Image src={post.imageUrl} alt="" fill sizes="(min-width:768px) 768px, 100vw" className="object-cover" />
        </span>
      )}
      <RichText text={post.body} className="mt-8 space-y-4 text-[15px] leading-relaxed text-ink-soft" />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd({
            "@context": "https://schema.org",
            "@type": "BlogPosting",
            headline: post.title,
            description: post.excerpt,
            ...(post.imageUrl ? { image: absoluteUrl(post.imageUrl) } : {}),
            ...(post.publishedAt ? { datePublished: post.publishedAt } : {}),
          }),
        }}
      />
    </article>
  );
}
