import Image from "next/image";
import Link from "next/link";
import { ArrowRightIcon, ReturnIcon, ShieldIcon, StarIcon, TruckIcon, WhatsAppIcon } from "@/components/icons";
import { HeroScrub } from "@/components/hero-scrub";
import { NewsletterForm } from "@/components/newsletter-form";
import { ProductCard } from "@/components/product-card";
import { SaleCountdown } from "@/components/sale-countdown";
import { TestimonialsCarousel } from "@/components/testimonials-carousel";
import type { HomeSectionContent } from "@/db/schema";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import {
  flattenCategories,
  getActivePromotion,
  getBlogPosts,
  getBrands,
  getCategoryBySlug,
  getCategoryTree,
  getDepartments,
  getSaleSummary,
  getShopStats,
  getTestimonials,
  listProducts,
  localizedText,
  type CategoryNode,
} from "@/lib/catalog";
import { getFaqs } from "@/lib/content";
import { BUSINESS, WHATSAPP_TEMPLATES, whatsappUrl } from "@/lib/business";
import { localePath, t } from "@/lib/format";

type HomepageSection = { key: string; type: string; content: HomeSectionContent };

/** Renders the configured homepage sections in their saved order. */
export function HomeSections({ sections, locale, dict }: { sections: HomepageSection[]; locale: Locale; dict: Dictionary }) {
  return (
    <>
      {sections.map((section, index) => (
        <HomeSection key={section.key} section={section} locale={locale} dict={dict} isFirst={index === 0} />
      ))}
    </>
  );
}

async function getCategoriesBySlugs(locale: Locale, slugs: string[]): Promise<CategoryNode[]> {
  const all = flattenCategories(await getCategoryTree(locale));
  return slugs
    .map((slug) => all.find((category) => category.slug === slug))
    .filter((category): category is CategoryNode => Boolean(category));
}

async function getProductRail(locale: Locale, source: "new" | "bestsellers" | "featured", limit: number) {
  const result = await listProducts(
    locale,
    { newOnly: source === "new", bestOnly: source === "bestsellers" },
    "featured",
    1,
    Math.min(Math.max(limit, 1), 24),
  );
  return result.items;
}

const tx = (field: { fr: string; en: string } | undefined, locale: Locale): string =>
  localizedText(field ?? { fr: "", en: "" }, locale);

type SectionProps = {
  section: HomepageSection;
  locale: Locale;
  dict: Dictionary;
  isFirst: boolean;
};

/** Renders one database-configured homepage section. Sections without real data render nothing. */
export function HomeSection(props: SectionProps) {
  switch (props.section.type) {
    case "hero":
      return <HeroSection {...props} />;
    case "categories":
      return <CategoriesSection {...props} />;
    case "product_rail":
      return <ProductRailSection {...props} />;
    case "sale_banner":
      return <SaleBannerSection {...props} />;
    case "departments":
      return <DepartmentsSection {...props} />;
    case "testimonials_stats":
      return <TestimonialsStatsSection {...props} />;
    case "newsletter":
      return <NewsletterSocialSection {...props} />;
    case "blog_latest":
      return <BlogSection {...props} />;
    case "faq_section":
      return <FaqSection {...props} />;
    case "trust_strip":
      return <TrustStripSection {...props} />;
    case "wholesale":
      return <WholesaleSection {...props} />;
    default:
      return null;
  }
}

function SectionHead({ title, eyebrow, action }: { title: string; eyebrow?: string; action?: { href: string; label: string } }) {
  return (
    <div className="mb-7 flex items-end justify-between gap-6 md:mb-9">
      <div>
        {eyebrow && <p className="label text-gold-deep">{eyebrow}</p>}
        <h2 className="mt-2 font-display text-[1.9rem] font-medium leading-tight text-ink md:text-[2.5rem]">{title}</h2>
      </div>
      {action && (
        <Link
          href={action.href}
          className="group inline-flex shrink-0 items-center gap-1.5 pb-1 text-[12px] font-medium uppercase tracking-[0.14em] text-ink"
        >
          {action.label}
          <ArrowRightIcon size={15} className="transition-transform duration-300 group-hover:translate-x-1" />
        </Link>
      )}
    </div>
  );
}

async function HeroSection({ section, locale, dict }: SectionProps) {
  const content = section.content;
  const desktop = content.imageDesktop;
  const mobile = content.imageMobile ?? desktop;
  if (!desktop || !mobile) return null;

  const copy = (
    <>
      {content.eyebrow && (
        <p className="inline-flex w-fit items-center rounded-full bg-white px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-gold-deep">
          {tx(content.eyebrow, locale)}
        </p>
      )}
      <h1 className="mt-4 font-display text-[2.5rem] font-medium leading-[1.04] text-ink sm:text-6xl">
        {tx(content.title, locale)}
      </h1>
      {content.text && <p className="mt-4 max-w-md text-[15px] leading-relaxed text-ink-soft sm:text-[16px]">{tx(content.text, locale)}</p>}
      <div className="mt-7 flex flex-wrap gap-3">
        {content.ctaHref && (
          <Link href={localePath(locale, content.ctaHref)} className="btn-primary rounded-full">
            {tx(content.ctaLabel, locale)}
          </Link>
        )}
        {content.secondaryCtaHref && (
          <Link href={localePath(locale, content.secondaryCtaHref)} className="btn-secondary rounded-full">
            {tx(content.secondaryCtaLabel, locale)}
          </Link>
        )}
      </div>
      <ul className="mt-8 grid max-w-md grid-cols-3 gap-3 border-t border-line-strong/60 pt-5 text-[12px] text-ink-soft">
        <li className="flex items-center gap-2">
          <TruckIcon size={18} className="shrink-0 text-gold-deep" />
          {dict.trust.delivery}
        </li>
        <li className="flex items-center gap-2">
          <ReturnIcon size={18} className="shrink-0 text-gold-deep" />
          {dict.trust.returns}
        </li>
        <li className="flex items-center gap-2">
          <ShieldIcon size={18} className="shrink-0 text-gold-deep" />
          {dict.trust.quality}
        </li>
      </ul>
    </>
  );

  // Scroll-scrubbed cinematic hero while a campaign video is configured.
  if (content.videoUrl) {
    return (
      <HeroScrub src={content.videoUrl} poster={content.posterImage ?? desktop} label={tx(content.imageAlt, locale)}>
        <div aria-hidden="true" className="absolute inset-0 hidden bg-gradient-to-r from-white/92 via-white/55 to-transparent lg:block" />
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-white/95 via-white/30 to-transparent lg:hidden" />
        <div className="container-site relative flex h-full flex-col justify-end pb-12 sm:pb-16 lg:justify-center lg:pb-0">
          <div className="max-w-xl">{copy}</div>
        </div>
      </HeroScrub>
    );
  }

  return (
    <section className="container-site pt-4 md:pt-6">
      <div className="grid overflow-hidden rounded-3xl bg-sand lg:grid-cols-2">
        <div className="flex flex-col justify-center p-7 sm:p-10 lg:p-14">{copy}</div>
        <div className="relative min-h-[420px] overflow-hidden sm:min-h-[480px] lg:min-h-[620px]">
          <picture>
            <source media="(min-width: 1024px)" srcSet={desktop} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={mobile} alt={tx(content.imageAlt, locale)} fetchPriority="high" className="absolute inset-0 h-full w-full object-cover" />
          </picture>
        </div>
      </div>
    </section>
  );
}
async function CategoriesSection({ section, locale, dict }: SectionProps) {
  const families = await getCategoriesBySlugs(locale, section.content.categorySlugs ?? []);
  const departments = await getDepartments(locale);
  const deptCards = (section.content.departmentSlugs ?? [])
    .map((slug: string) => departments.find((department) => department.slug === slug))
    .filter((department): department is (typeof departments)[number] => Boolean(department));
  if (!families.length && !deptCards.length) return null;
  return (
    <section className="container-site py-12 md:py-16">
      <SectionHead
        title={tx(section.content.title, locale)}
        action={{ href: localePath(locale, "/shop"), label: dict.header.viewAll }}
      />
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4 lg:grid-cols-7">
        {families.map((category) => (
          <li key={category.id}>
            <Link
              href={localePath(locale, `/shop/${category.slug}`)}
              className="group block rounded-2xl border border-line bg-white p-2.5 transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_16px_36px_rgba(16,24,40,0.10)]"
            >
              <span className="relative block aspect-square overflow-hidden rounded-xl bg-sand">
                {category.imageUrl && (
                  <Image
                    src={category.imageUrl}
                    alt=""
                    fill
                    sizes="(min-width: 1024px) 13vw, (min-width: 640px) 22vw, 44vw"
                    className="object-cover transition-transform duration-700 ease-soft motion-safe:group-hover:scale-[1.06]"
                  />
                )}
              </span>
              <span className="block px-1 py-2.5 text-center text-[12px] font-medium uppercase tracking-[0.1em] text-ink">{category.name}</span>
            </Link>
          </li>
        ))}
        {deptCards.map((department) => (
          <li key={department.slug}>
            <Link
              href={localePath(locale, `/${department.slug}`)}
              className="group block rounded-2xl border border-ink/15 bg-ink p-2.5 transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_16px_36px_rgba(16,24,40,0.18)]"
            >
              <span className="relative block aspect-square overflow-hidden rounded-xl">
                {department.imageUrl && (
                  <Image
                    src={department.imageUrl}
                    alt=""
                    fill
                    sizes="(min-width: 1024px) 13vw, (min-width: 640px) 22vw, 44vw"
                    className="object-cover transition-transform duration-700 ease-soft motion-safe:group-hover:scale-[1.06]"
                  />
                )}
              </span>
              <span className="block px-1 py-2.5 text-center text-[12px] font-medium uppercase tracking-[0.1em] text-white">{department.name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

async function ProductRailSection({ section, locale, dict }: SectionProps) {
  const content = section.content;
  const items = await getProductRail(locale, content.source ?? "featured", content.limit ?? 8);
  if (!items.length) return null;
  const bestsellers = content.source === "bestsellers";
  return (
    <section className="container-site py-12 md:py-16">
      <SectionHead
        eyebrow={tx(content.eyebrow, locale) || undefined}
        title={tx(content.title, locale)}
        action={content.viewAllHref ? { href: localePath(locale, content.viewAllHref), label: dict.nav.viewAll } : undefined}
      />
      <ul className={bestsellers ? "grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-6" : "grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4"}>
        {items.map((product) => (
          <li key={product.id} className="min-w-0">
            <ProductCard product={product} locale={locale} dict={dict} sizes={bestsellers ? "(min-width: 1280px) 15vw, (min-width: 640px) 30vw, 48vw" : undefined} />
          </li>
        ))}
      </ul>
    </section>
  );
}

async function SaleBannerSection({ section, locale, dict }: SectionProps) {
  const [promotion, sale] = await Promise.all([getActivePromotion(locale), getSaleSummary(locale)]);
  if (!promotion && !sale?.count) return null;
  const title = promotion?.title ?? tx(section.content.title, locale);
  const subtitle =
    promotion?.subtitle ||
    (sale?.count
      ? t(
          locale === "en" ? "{n} reduced items, while stocks last." : "{n} articles à prix réduits, dans la limite des stocks.",
          { n: sale.count },
        )
      : tx(section.content.text, locale));
  return (
    <section className="container-site py-4 md:py-6">
      <div className="flex flex-col items-start gap-7 rounded-3xl bg-ink p-7 sm:p-10 lg:flex-row lg:items-center lg:justify-between lg:p-12">
        <div className="max-w-xl">
          <p className="label text-gold">{tx(section.content.eyebrow, locale) || promotion?.title}</p>
          <h2 className="mt-2 font-display text-3xl font-medium leading-tight text-white sm:text-4xl">
            {title}
            {sale && sale.maxPct > 0 && (
              <span className="text-gold">
                {" "}
                {dict.sale.upTo} {sale.maxPct}% {dict.sale.off}
              </span>
            )}
          </h2>
          {subtitle && <p className="mt-3 text-[15px] leading-relaxed text-white/70">{subtitle}</p>}
        </div>
        <div className="flex flex-col items-start gap-5">
          {promotion?.endsAt && (
            <div>
              <p className="label mb-3 text-white/60">{dict.sale.endsIn}</p>
              <SaleCountdown endsAt={promotion.endsAt} labels={dict.sale} />
            </div>
          )}
          <Link
            href={localePath(locale, promotion?.ctaHref ?? section.content.viewAllHref ?? "/promotions")}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-gold px-8 text-[12px] font-semibold uppercase tracking-[0.14em] text-ink transition-colors hover:bg-white"
          >
            {promotion?.ctaLabel ?? dict.sale.shopSale}
          </Link>
        </div>
      </div>
    </section>
  );
}

async function DepartmentsSection({ section, locale, dict }: SectionProps) {
  // Brand fallback: the shop has no brand portfolio, so this strip showcases
  // real departments instead of inventing partnerships. Real brands render here
  // automatically once added in the backoffice.
  const [brands, departments] = await Promise.all([getBrands(), getDepartments(locale)]);
  if (brands.length) {
    return (
      <section className="container-site py-12 md:py-16">
        <SectionHead title={tx(section.content.title, locale)} />
        <ul className="flex items-center gap-8 overflow-x-auto rounded-2xl border border-line bg-white px-8 py-6">
          {brands.map((brand) => (
            <li key={brand.id} className="flex shrink-0 items-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={brand.logoUrl} alt={brand.name} title={brand.name} className="h-8 w-auto object-contain grayscale transition-all hover:grayscale-0" loading="lazy" />
            </li>
          ))}
        </ul>
      </section>
    );
  }
  if (!departments.length) return null;
  return (
    <section className="container-site py-12 md:py-16">
      <SectionHead title={tx(section.content.title, locale) || dict.departments.title} />
      <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {departments.map((department) => (
          <li key={department.slug}>
            <Link
              href={localePath(locale, `/${department.slug}`)}
              className="group relative block overflow-hidden rounded-2xl bg-ink"
            >
              <span className="relative block aspect-[4/3] sm:aspect-[16/10] lg:aspect-[4/3]">
                {department.imageUrl && (
                  <Image
                    src={department.imageUrl}
                    alt=""
                    fill
                    sizes="(min-width: 1024px) 23vw, (min-width: 640px) 48vw, 50vw"
                    className="object-cover opacity-90 transition-transform duration-700 ease-soft motion-safe:group-hover:scale-[1.05]"
                  />
                )}
                <span className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" aria-hidden="true" />
              </span>
              <span className="absolute inset-x-0 bottom-0 p-4 sm:p-5">
                <span className="block font-display text-xl font-medium text-white sm:text-2xl">{department.name}</span>
                {department.description && <span className="mt-1 hidden text-[13px] text-white/75 sm:block">{department.description}</span>}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

async function TestimonialsStatsSection({ section, locale, dict }: SectionProps) {
  const [items, stats] = await Promise.all([getTestimonials(locale), getShopStats()]);
  const figures = [
    { value: String(stats.products), label: dict.stats.products },
    { value: String(stats.categories), label: dict.stats.categories },
    { value: String(stats.zones), label: dict.stats.zones },
    { value: "WhatsApp", label: dict.stats.support },
  ];
  return (
    <section className="container-site py-12 md:py-16">
      <div className={`grid gap-4 ${items.length ? "lg:grid-cols-2" : ""}`}>
        {items.length > 0 && (
          <div className="rounded-3xl bg-sand p-6 sm:p-8">
            <h2 className="font-display text-2xl font-medium text-ink sm:text-3xl">{tx(section.content.title, locale)}</h2>
            <div className="mt-6">
              <TestimonialsCarousel items={items} verifiedLabel={dict.testimonials.verified} />
            </div>
          </div>
        )}
        <div className="rounded-3xl border border-line bg-white p-6 sm:p-8">
          <h2 className={`font-display text-2xl font-medium text-ink sm:text-3xl ${items.length ? "" : "text-center"}`}>
            {tx(section.content.statsTitle, locale) || dict.stats.title}
          </h2>
          <dl className={`mt-7 grid grid-cols-2 gap-6 ${items.length ? "" : "sm:grid-cols-4"}`}>
            {figures.map((figure) => (
              <div key={figure.label} className={items.length ? "" : "text-center"}>
                <dt className="order-2 mt-1 block text-[12px] uppercase tracking-[0.12em] text-muted">{figure.label}</dt>
                <dd className="font-display text-3xl font-semibold text-ink sm:text-4xl">{figure.value}</dd>
              </div>
            ))}
          </dl>
          {!items.length && (
            <p className="mt-6 text-center text-[13px] text-muted">{dict.stats.supportText}</p>
          )}
        </div>
      </div>
    </section>
  );
}

async function NewsletterSocialSection({ section, locale, dict }: SectionProps) {
  const images = (section.content.galleryImages ?? []).slice(0, 4);
  return (
    <section className="container-site py-12 md:py-16">
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-3xl bg-sand p-6 sm:p-10">
          <h2 className="font-display text-2xl font-medium text-ink sm:text-3xl">{tx(section.content.title, locale) || dict.newsletter.title}</h2>
          <p className="mt-2 text-[14px] text-muted">{tx(section.content.text, locale) || dict.newsletter.text}</p>
          <div className="mt-6">
            <NewsletterForm locale={locale} labels={dict.newsletter} />
          </div>
        </div>
        <div className="rounded-3xl border border-line bg-white p-6 sm:p-10">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-medium text-ink sm:text-3xl">{dict.social.title}</h2>
              <p className="mt-2 text-[14px] text-muted">{dict.social.fromCatalogue}</p>
            </div>
            <a
              href={whatsappUrl(WHATSAPP_TEMPLATES.general[locale])}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-ink px-5 text-[12px] font-medium uppercase tracking-[0.12em] text-white transition-colors hover:bg-ink-soft"
            >
              <WhatsAppIcon size={16} />
              {dict.social.followUs}
            </a>
          </div>
          {images.length > 0 && (
            <ul className="mt-6 grid grid-cols-4 gap-2 sm:gap-3">
              {images.map((src) => (
                <li key={src} className="relative aspect-square overflow-hidden rounded-xl bg-sand">
                  <Image src={src} alt="" fill sizes="(min-width: 1024px) 10vw, 22vw" className="object-cover" loading="lazy" />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}

async function BlogSection({ section, locale, dict }: SectionProps) {
  // Only real published articles are ever displayed.
  const posts = await getBlogPosts(locale, section.content.sectionLimit ?? 3);
  if (!posts.length) return null;
  return (
    <section className="container-site py-12 md:py-16">
      <SectionHead
        title={tx(section.content.title, locale) || dict.blog.title}
        action={section.content.viewAllHref ? { href: localePath(locale, section.content.viewAllHref), label: dict.blog.viewAll } : undefined}
      />
      <ul className="grid gap-4 sm:gap-5 md:grid-cols-3">
        {posts.map((post) => (
          <li key={post.id}>
            <Link href={localePath(locale, `/blog/${post.slug}`)} className="group block overflow-hidden rounded-2xl border border-line bg-white transition-shadow hover:shadow-[0_16px_40px_rgba(16,24,40,0.10)]">
              {post.imageUrl && (
                <span className="relative block aspect-[16/10] overflow-hidden bg-sand">
                  <Image
                    src={post.imageUrl}
                    alt=""
                    fill
                    sizes="(min-width: 768px) 31vw, 100vw"
                    loading="lazy"
                    className="object-cover transition-transform duration-700 motion-safe:group-hover:scale-[1.04]"
                  />
                </span>
              )}
              <span className="block p-5">
                {post.publishedAt && (
                  <span className="text-[12px] uppercase tracking-[0.12em] text-muted">
                    {new Date(post.publishedAt).toLocaleDateString(locale === "en" ? "en-GB" : "fr-FR", { day: "numeric", month: "long", year: "numeric" })}
                  </span>
                )}
                <span className="mt-2 block font-display text-xl font-medium leading-snug text-ink">{post.title}</span>
                {post.excerpt && <span className="mt-2 line-clamp-2 block text-[14px] leading-relaxed text-muted">{post.excerpt}</span>}
                <span className="mt-3 inline-flex items-center gap-1.5 text-[12px] font-medium uppercase tracking-[0.12em] text-gold-deep">
                  {dict.blog.readMore}
                  <ArrowRightIcon size={14} />
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

async function FaqSection({ section, locale }: SectionProps) {
  const faqs = (await getFaqs(locale)).slice(0, section.content.sectionLimit ?? 6);
  if (!faqs.length) return null;
  return (
    <section className="container-site py-12 md:py-16">
      <div className="mx-auto max-w-3xl">
        <h2 className="text-center font-display text-[1.9rem] font-medium text-ink md:text-[2.5rem]">{tx(section.content.title, locale)}</h2>
        <div className="mt-8 divide-y divide-line rounded-2xl border border-line bg-white px-5 sm:px-7">
          {faqs.map((faq) => (
            <details key={faq.id} className="group py-1">
              <summary className="flex cursor-pointer items-center justify-between gap-6 py-4 text-[15px] font-medium text-ink">
                {faq.question}
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-line text-lg leading-none transition-transform duration-300 group-open:rotate-45 group-open:border-ink" aria-hidden="true">
                  +
                </span>
              </summary>
              <p className="pb-5 text-[14px] leading-relaxed text-ink-soft">{faq.answer}</p>
            </details>
          ))}
        </div>
        {section.content.viewAllHref && (
          <p className="mt-6 text-center">
            <Link href={localePath(locale, section.content.viewAllHref)} className="link-underline text-[12px] uppercase tracking-[0.14em]">
              {locale === "en" ? "All questions" : "Toutes les questions"}
            </Link>
          </p>
        )}
      </div>
    </section>
  );
}

function TrustStripSection({ section, locale, dict }: SectionProps) {
  void section;
  void locale;
  const items = [
    { Icon: ShieldIcon, title: dict.trust.secure, text: dict.trust.secureText },
    { Icon: ReturnIcon, title: dict.trust.returns, text: dict.trust.returnsText },
    { Icon: StarIcon, title: dict.trust.quality, text: dict.trust.qualityText },
    { Icon: TruckIcon, title: dict.trust.delivery, text: dict.trust.deliveryText },
  ];
  return (
    <section className="border-y border-line bg-white">
      <ul className="container-site grid grid-cols-2 gap-6 py-8 lg:grid-cols-4">
        {items.map(({ Icon, title, text }) => (
          <li key={title} className="flex items-start gap-3.5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sand text-gold-deep" aria-hidden="true">
              <Icon size={20} />
            </span>
            <span>
              <span className="block text-[14px] font-semibold text-ink">{title}</span>
              <span className="mt-0.5 block text-[12.5px] leading-snug text-muted">{text}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

async function WholesaleSection({ section, locale, dict }: SectionProps) {
  const content = section.content;
  void dict;
  return (
    <section className="container-site py-12 md:py-16">
      <div className="grid overflow-hidden rounded-3xl border border-line bg-white md:grid-cols-2">
        {content.image && (
          <div className="relative aspect-[4/3] md:aspect-auto md:min-h-[420px]">
            <Image src={content.image} alt={tx(content.imageAlt, locale)} fill sizes="(min-width: 768px) 50vw, 100vw" loading="lazy" className="object-cover" />
          </div>
        )}
        <div className="flex flex-col justify-center p-7 sm:p-10 lg:p-14">
          {tx(content.eyebrow, locale) && <p className="label text-gold-deep">{tx(content.eyebrow, locale)}</p>}
          <h2 className="mt-3 font-display text-3xl font-medium leading-tight text-ink sm:text-4xl">{tx(content.title, locale)}</h2>
          {tx(content.text, locale) && <p className="mt-4 max-w-md text-[15px] leading-relaxed text-ink-soft">{tx(content.text, locale)}</p>}
          <div className="mt-8 flex flex-wrap gap-3">
            {content.ctaHref && (
              <Link href={localePath(locale, content.ctaHref)} className="btn-primary rounded-full">
                {tx(content.ctaLabel, locale)}
              </Link>
            )}
            <a
              href={whatsappUrl(WHATSAPP_TEMPLATES.wholesale[locale])}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary rounded-full"
            >
              <WhatsAppIcon size={18} />
              WhatsApp
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

