import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";
import { LanguageSwitcher } from "@/components/language-switcher";
import { WhatsAppIcon } from "@/components/icons";
import type { MenuCategory, MenuDepartment } from "@/components/site-header";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { BUSINESS, whatsappUrl } from "@/lib/business";
import { localePath } from "@/lib/format";
import { getFooterDescription, getSocialLinks } from "@/lib/settings";

/**
 * Five-column footer (ShopCart structure, Christ Commerce content): brand,
 * quick links, customer service, account and contact. Descriptions and social
 * links come from backoffice settings; payment badges show ONLY the payment
 * method actually offered (cash on delivery).
 */
export async function SiteFooter({
  locale,
  dict,
  categories,
  departments,
}: {
  locale: Locale;
  dict: Dictionary;
  categories: MenuCategory[];
  departments: MenuDepartment[];
}) {
  const link = "text-[14px] text-ink-soft transition-colors hover:text-ink";
  const [description, social] = await Promise.all([getFooterDescription(locale, dict.footer.tagline), getSocialLinks()]);
  const quickLinks = [
    { href: "/", label: dict.header.home },
    { href: "/shop", label: dict.nav.shop },
    { href: "/promotions", label: dict.header.deals },
    { href: "/new-arrivals", label: dict.nav.newArrivals },
    { href: "/bestsellers", label: dict.nav.bestsellers },
    { href: "/pages/a-propos", label: dict.links.about },
  ];
  const customerService = [
    { href: "/contact", label: dict.links.contact },
    { href: "/pages/livraison", label: dict.links.delivery },
    { href: "/pages/retours", label: dict.links.returns },
    { href: "/faq", label: dict.links.faq },
    { href: "/pages/conditions-generales", label: dict.links.terms },
    { href: "/pages/confidentialite", label: dict.links.privacy },
  ];
  const account = [
    { href: "/account", label: dict.footer.myOrders },
    { href: "/wishlist", label: dict.wishlist.title },
    { href: "/account", label: dict.footer.accountDetails },
  ];

  return (
    <footer className="bg-ink text-white">
      <div className="container-site grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-5 lg:gap-8">
        <div>
          <Link href={localePath(locale, "/")} aria-label={BUSINESS.brand}>
            <BrandLogo markSize={60} tone="light" textClassName="text-lg tracking-[0.14em]" />
          </Link>
          <p className="mt-4 max-w-xs text-[14px] leading-relaxed text-white/70">{description}</p>
          <ul className="mt-5 flex gap-2">
            <li>
              <a
                href={whatsappUrl()}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="WhatsApp"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/25 transition-colors hover:border-gold hover:text-gold"
              >
                <WhatsAppIcon size={17} />
              </a>
            </li>
            {social.facebookUrl && (
              <li>
                <a href={social.facebookUrl} target="_blank" rel="noopener noreferrer" aria-label="Facebook" className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/25 transition-colors hover:border-gold hover:text-gold">
                  f
                </a>
              </li>
            )}
            {social.instagramUrl && (
              <li>
                <a href={social.instagramUrl} target="_blank" rel="noopener noreferrer" aria-label="Instagram" className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/25 transition-colors hover:border-gold hover:text-gold">
                  ig
                </a>
              </li>
            )}
          </ul>
        </div>

        <nav aria-label={dict.footer.shop}>
          <h2 className="label text-gold">{dict.header.home === "Accueil" ? "Liens rapides" : "Quick Links"}</h2>
          <ul className="mt-5 space-y-3">
            {quickLinks.map((item) => (
              <li key={`${item.href}-${item.label}`}>
                <Link href={localePath(locale, item.href)} className="text-[14px] text-white/70 transition-colors hover:text-white">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
          <h2 className="label mt-7 text-gold">{dict.header.shopByDepartment}</h2>
          <ul className="mt-4 space-y-3">
            {departments.map((department) => (
              <li key={department.slug}>
                <Link href={localePath(locale, `/${department.slug}`)} className="text-[14px] text-white/70 transition-colors hover:text-white">
                  {department.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label={dict.footer.help}>
          <h2 className="label text-gold">{dict.footer.help}</h2>
          <ul className="mt-5 space-y-3">
            {customerService.map((item) => (
              <li key={item.href}>
                <Link href={localePath(locale, item.href)} className={link + " !text-white/70 hover:!text-white"}>
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label={dict.footer.myAccount}>
          <h2 className="label text-gold">{dict.footer.myAccount}</h2>
          <ul className="mt-5 space-y-3">
            {account.map((item) => (
              <li key={`${item.href}-${item.label}`}>
                <Link href={localePath(locale, item.href)} className="text-[14px] text-white/70 transition-colors hover:text-white">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
          <h2 className="label mt-7 text-gold">{dict.footer.payments}</h2>
          <p className="mt-4 inline-flex items-center rounded-md border border-white/25 px-3 py-1.5 text-[12px] uppercase tracking-[0.1em] text-white/80">
            {dict.footer.cod}
          </p>
        </nav>

        <div>
          <h2 className="label text-gold">{dict.footer.contact}</h2>
          <ul className="mt-5 space-y-3 text-[14px] text-white/70">
            <li>
              <a href={whatsappUrl()} target="_blank" rel="noopener noreferrer" className="transition-colors hover:text-white">
                {BUSINESS.phone}
              </a>
            </li>
            <li>
              <a href={`mailto:${BUSINESS.email}`} className="break-all transition-colors hover:text-white">
                {BUSINESS.email}
              </a>
            </li>
            <li>
              {BUSINESS.city}, {BUSINESS.country[locale]}
            </li>
          </ul>
          <h2 className="label mt-7 text-gold">{dict.footer.shop}</h2>
          <ul className="mt-4 space-y-3">
            {categories.slice(0, 6).map((category) => (
              <li key={category.slug}>
                <Link href={localePath(locale, `/shop/${category.slug}`)} className="text-[14px] text-white/70 transition-colors hover:text-white">
                  {category.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="border-t border-white/15">
        <div className="container-site flex flex-col gap-4 py-6 text-[12px] text-white/60 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} {BUSINESS.brand}. {dict.footer.rights}
          </p>
          <div className="flex items-center gap-4">
            <span className="tracking-[0.12em]">XAF · FCFA</span>
            <LanguageSwitcher locale={locale} />
          </div>
        </div>
      </div>
    </footer>
  );
}
