import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductCard } from "@/components/product-card";
import { ProductGallery } from "@/components/product-gallery";
import { PurchasePanel } from "@/components/purchase-panel";
import { asLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { getProductDetail, getProductReviews, getRelatedProducts } from "@/lib/catalog";
import { localePath, t } from "@/lib/format";
import { alternates, serializeJsonLd } from "@/lib/seo";
import { absoluteUrl } from "@/lib/site";
import { BUSINESS } from "@/lib/business";

export const dynamic = "force-dynamic";

type Params = Promise<{ locale: string; slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale: raw, slug } = await params;
  const product = await getProductDetail(asLocale(raw), slug);
  if (!product) return { robots: { index: false } };
  const locale = asLocale(raw);
  return {
    title: product.name,
    description: product.description.slice(0, 160),
    alternates: alternates(locale, `/product/${product.slug}`),
    // Sample products must not be indexed.
    ...(product.isSample ? { robots: { index: false, follow: true } } : {}),
  };
}

export default async function ProductPage({ params }: { params: Params }) {
  const { locale: raw, slug } = await params;
  const locale = asLocale(raw);
  const dict = getDictionary(locale);
  const product = await getProductDetail(locale, slug);
  if (!product) notFound();
  const related = await getRelatedProducts(locale, product.categoryId, product.slug);
  const reviews = await getProductReviews(product.id);
  const url = absoluteUrl(localePath(locale, `/product/${product.slug}`));

  const structured = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description,
    sku: product.sku,
    image: product.images.map((image) => absoluteUrl(image.url)),
    offers: {
      "@type": "Offer",
      priceCurrency: BUSINESS.currency,
      price: product.price,
      availability: product.inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      url,
    },
  };

  return (
    <div className="container-site pb-16 pt-6 md:pt-8">
      <nav aria-label={dict.breadcrumb} className="text-[12px] text-muted">
        <ol className="flex flex-wrap items-center gap-2">
          <li>
            <Link href={localePath(locale)} className="hover:text-ink">
              {dict.nav.home}
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>
            <Link href={localePath(locale, `/shop/${product.categorySlug}`)} className="hover:text-ink">
              {product.categoryName}
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li className="text-ink" aria-current="page">
            {product.name}
          </li>
        </ol>
      </nav>

      <div className="mt-6 grid gap-8 lg:mt-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-16">
        <div className="min-w-0">
          <ProductGallery
            images={product.images}
            name={product.name}
            previous={dict.listing.previous}
            next={dict.listing.next}
          />
        </div>

        <div className="min-w-0 lg:sticky lg:top-32 lg:self-start">
          <p className="label text-muted">{product.categoryName}</p>
          <h1 className="mt-2 font-display text-[2rem] font-medium leading-tight text-ink md:text-[2.6rem]">{product.name}</h1>
          <p className="mt-2 text-[12px] text-muted">
            {dict.product.sku} {product.sku}
          </p>
          {product.isSample && <p className="mt-4 border border-line bg-sand px-4 py-3 text-[13px] text-ink-soft">{dict.product.sampleNotice}</p>}

          <PurchasePanel
            locale={locale}
            product={product}
            dict={dict}
            url={url}
          />

          <div className="mt-8 divide-y divide-line border-y border-line text-[14px] leading-relaxed text-ink-soft">
            <details open className="group py-4">
              <summary className="flex cursor-pointer items-center justify-between text-[12px] font-medium uppercase tracking-[0.16em] text-ink">
                {dict.product.description}
                <span className="text-lg group-open:hidden">+</span>
                <span className="hidden text-lg group-open:inline">−</span>
              </summary>
              <p className="mt-3 whitespace-pre-line">{product.description}</p>
            </details>
            {product.specs.length > 0 && (
              <details className="group py-4">
                <summary className="flex cursor-pointer items-center justify-between text-[12px] font-medium uppercase tracking-[0.16em] text-ink">
                  {dict.product.specs}
                  <span className="text-lg group-open:hidden">+</span>
                  <span className="hidden text-lg group-open:inline">−</span>
                </summary>
                <dl className="mt-3 grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] gap-x-4 gap-y-3">
                  {product.specs.map((spec) => (
                    <div key={spec.label} className="contents">
                      <dt className="text-muted">{spec.label}</dt>
                      <dd className="text-ink">{spec.value}</dd>
                    </div>
                  ))}
                </dl>
              </details>
            )}
            <details className="group py-4">
              <summary className="flex cursor-pointer items-center justify-between text-[12px] font-medium uppercase tracking-[0.16em] text-ink">
                {dict.product.delivery}
                <span className="text-lg group-open:hidden">+</span>
                <span className="hidden text-lg group-open:inline">−</span>
              </summary>
              <p className="mt-3">{dict.product.deliveryText}</p>
              <p className="mt-2">{t(dict.product.returnsText, { n: BUSINESS.returnDays })}</p>
            </details>
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-20 border-t border-line pt-14">
          <h2 className="mb-8 font-display text-[2rem] font-medium text-ink">{dict.product.related}</h2>
          <ul className="grid grid-cols-2 gap-x-3 gap-y-10 md:grid-cols-4 sm:gap-x-5">
            {related.map((item) => (
              <li key={item.id}>
                <ProductCard product={item} locale={locale} dict={dict} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {reviews.length > 0 && (
        <section className="mt-14 border-t border-line pt-10">
          <h2 className="mb-6 font-display text-2xl font-medium text-ink">{dict.product.reviews}</h2>
          <ul className="grid gap-4 md:grid-cols-2">
            {reviews.map((review) => (
              <li key={review.id} className="rounded-2xl border border-line bg-white p-5">
                <p className="text-[13px] font-semibold uppercase tracking-[0.1em] text-gold-deep" aria-label={`${review.rating}/5`}>
                  {"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)}
                </p>
                {review.title && <p className="mt-2 font-medium text-ink">{review.title}</p>}
                <p className="mt-1 text-[14px] leading-relaxed text-ink-soft">{review.body}</p>
                <p className="mt-3 text-[12px] uppercase tracking-[0.12em] text-muted">{review.authorName}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd({
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: dict.nav.home, item: absoluteUrl(localePath(locale, "/")) },
              { "@type": "ListItem", position: 2, name: product.categoryName, item: absoluteUrl(localePath(locale, `/shop/${product.categorySlug}`)) },
              { "@type": "ListItem", position: 3, name: product.name, item: url },
            ],
          }),
        }}
      />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structured).replace(/</g, "\\u003c") }} />
    </div>
  );
}
