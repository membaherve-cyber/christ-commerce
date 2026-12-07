import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRightIcon } from "@/components/icons";
import { asLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { getBlogPosts } from "@/lib/catalog";
import { localePath } from "@/lib/format";
import { alternates } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const locale = asLocale((await params).locale);
  return { title: getDictionary(locale).blog.title, alternates: alternates(locale, "/blog") };
}

export default async function BlogPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = asLocale((await params).locale);
  const dict = getDictionary(locale);
  // No articles are invented: an empty blog shows an honest empty state.
  const posts = await getBlogPosts(locale, 50);
  return (
    <div className="container-site pb-20 pt-6 md:pt-8">
      <nav aria-label={dict.breadcrumb} className="text-[12px] text-muted">
        <Link href={localePath(locale)} className="hover:text-ink">
          {dict.nav.home}
        </Link>{" "}
        / <span className="text-ink">{dict.blog.title}</span>
      </nav>
      <h1 className="mt-8 font-display text-4xl font-medium md:text-5xl">{dict.blog.title}</h1>
      {posts.length === 0 ? (
        <p className="mt-8 max-w-md border border-line bg-white p-8 text-[15px] text-ink-soft">{dict.blog.empty}</p>
      ) : (
        <ul className="mt-10 grid gap-5 md:grid-cols-3">
          {posts.map((post) => (
            <li key={post.id}>
              <Link href={localePath(locale, `/blog/${post.slug}`)} className="group block overflow-hidden rounded-2xl border border-line bg-white">
                {post.imageUrl && (
                  <span className="relative block aspect-[16/10] bg-sand">
                    <Image src={post.imageUrl} alt="" fill sizes="(min-width:768px) 31vw, 100vw" className="object-cover transition-transform duration-700 motion-safe:group-hover:scale-[1.04]" />
                  </span>
                )}
                <span className="block p-5">
                  <span className="block font-display text-xl font-medium text-ink">{post.title}</span>
                  {post.excerpt && <span className="mt-2 line-clamp-2 block text-[14px] text-muted">{post.excerpt}</span>}
                  <span className="mt-3 inline-flex items-center gap-1.5 text-[12px] font-medium uppercase tracking-[0.12em] text-gold-deep">
                    {dict.blog.readMore}
                    <ArrowRightIcon size={14} />
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
