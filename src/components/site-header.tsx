"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  BagIcon,
  ChevronDownIcon,
  CloseIcon,
  HeartIcon,
  MenuIcon,
  SearchIcon,
  UserIcon,
} from "@/components/icons";
import { BrandLogo } from "@/components/brand-logo";
import { LanguageSwitcher } from "@/components/language-switcher";
import { useCart } from "@/lib/cart";
import { localePath } from "@/lib/format";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";

export type MenuCategory = { slug: string; name: string };
export type MenuDepartment = { slug: string; name: string };

/**
 * ShopCart-structure header with Christ Commerce identity: logo left,
 * primary nav with Categories mega-menu + Pages dropdown, product search,
 * account, wishlist and a live cart counter. Mobile gets a drawer with
 * accordions and search.
 */
export function SiteHeader({
  locale,
  brand,
  dict,
  categories,
  departments,
}: {
  locale: Locale;
  brand: string;
  dict: Dictionary;
  categories: MenuCategory[];
  departments: MenuDepartment[];
}) {
  const [drawer, setDrawer] = useState(false);
  const [menu, setMenu] = useState<"categories" | "pages" | null>(null);
  const [pinned, setPinned] = useState<"categories" | "pages" | null>(null);
  const openMenu = (name: "categories" | "pages") => {
    setMenu(name);
  };
  const togglePin = (name: "categories" | "pages") => {
    if (pinned === name) {
      setPinned(null);
      setMenu(null);
    } else {
      setPinned(name);
      setMenu(name);
    }
  };
  const hoverLeave = (name: "categories" | "pages") => {
    // A pinned (clicked) menu stays open until toggled, Escape, or navigation;
    // previewing the other menu falls back to the pinned one afterwards.
    if (pinned && pinned !== name) setMenu(pinned);
    else if (!pinned) setMenu((current) => (current === name ? null : current));
  };
  const [mobileSearch, setMobileSearch] = useState(false);
  const count = useCart().reduce((sum, item) => sum + item.qty, 0);
  const pathname = usePathname();
  const href = (path: string) => localePath(locale, path);

  useEffect(() => {
    setDrawer(false);
    setMenu(null);
    setPinned(null);
    setMobileSearch(false);
  }, [pathname]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setDrawer(false);
        setMenu(null);
        setPinned(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const pages = [
    { href: href("/pages/a-propos"), label: dict.links.about },
    { href: href("/pages/livraison"), label: dict.links.delivery },
    { href: href("/pages/retours"), label: dict.links.returns },
    { href: href("/faq"), label: dict.links.faq },
    { href: href("/pages/conditions-generales"), label: dict.links.terms },
    { href: href("/pages/confidentialite"), label: dict.links.privacy },
  ];
  const linkClass =
    "inline-flex items-center gap-1 py-3 text-[13px] font-medium uppercase tracking-[0.12em] text-ink transition-colors hover:text-gold-deep";

  // NOTE: the drawer is a sibling of <header> (not a child): backdrop-blur on the
  // sticky bar creates a containing block that would trap any fixed descendant.
  return (
    <>
    <header className="sticky top-0 z-40 border-b border-line bg-white/95 backdrop-blur">
      <div className="container-site flex h-16 items-center gap-2 sm:gap-4 lg:h-[76px] lg:gap-8">
        <button type="button" onClick={() => setDrawer(true)} className="icon-btn -ml-2 shrink-0 lg:hidden" aria-label={dict.openMenu} aria-expanded={drawer}>
          <MenuIcon size={22} />
        </button>

        <Link href={href("/")} aria-label={`${brand} — ${dict.header.home}`}>
          <BrandLogo markSize={44} priority textClassName="whitespace-nowrap text-[15px] tracking-[0.14em] min-[400px]:text-[17px] sm:text-[20px]" />
        </Link>

        <nav aria-label={dict.mainNav} className="hidden min-w-0 flex-1 items-center justify-center gap-7 lg:flex">
          <Link href={href("/")} className={linkClass}>
            {dict.header.home}
          </Link>
          <Link href={href("/shop")} className={linkClass}>
            {dict.nav.shop}
          </Link>
          <div className="relative" onMouseEnter={() => openMenu("categories")} onMouseLeave={() => hoverLeave("categories")}>
            <button
              type="button"
              className={linkClass}
              aria-expanded={menu === "categories"}
              aria-haspopup="true"
              onClick={() => togglePin("categories")}
            >
              {dict.nav.categories}
              <ChevronDownIcon size={14} />
            </button>
            {menu === "categories" && (
              <div className="absolute left-1/2 top-full z-50 w-[36rem] -translate-x-1/2 pt-3">
                <div className="grid grid-cols-2 gap-8 rounded-2xl border border-line bg-white p-7 shadow-[0_24px_60px_rgba(16,24,40,0.12)]">
                  <div>
                    <p className="label text-muted">{dict.header.shopByDepartment}</p>
                    <ul className="mt-4 space-y-2.5">
                      {departments.map((department) => (
                        <li key={department.slug}>
                          <Link href={href(`/${department.slug}`)} className="text-[15px] text-ink-soft transition-colors hover:text-ink">
                            {department.name}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="label text-muted">{dict.header.allCategories}</p>
                    <ul className="mt-4 space-y-2.5">
                      {categories.map((category) => (
                        <li key={category.slug}>
                          <Link href={href(`/shop/${category.slug}`)} className="text-[15px] text-ink-soft transition-colors hover:text-ink">
                            {category.name}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}
          </div>
          <Link href={href("/promotions")} className={linkClass}>
            {dict.header.deals}
          </Link>
          <div className="relative" onMouseEnter={() => openMenu("pages")} onMouseLeave={() => hoverLeave("pages")}>
            <button
              type="button"
              className={linkClass}
              aria-expanded={menu === "pages"}
              aria-haspopup="true"
              onClick={() => togglePin("pages")}
            >
              {dict.header.pages}
              <ChevronDownIcon size={14} />
            </button>
            {menu === "pages" && (
              <div className="absolute left-1/2 top-full z-50 w-64 -translate-x-1/2 pt-3">
                <ul className="rounded-2xl border border-line bg-white p-3 shadow-[0_24px_60px_rgba(16,24,40,0.12)]">
                  {pages.map((page) => (
                    <li key={page.href}>
                      <Link href={page.href} className="block rounded-lg px-3 py-2.5 text-[14px] text-ink-soft transition-colors hover:bg-sand hover:text-ink">
                        {page.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          <Link href={href("/blog")} className={linkClass}>
            {dict.header.blog}
          </Link>
          <Link href={href("/contact")} className={linkClass}>
            {dict.header.contact}
          </Link>
        </nav>

        <div className="ml-auto flex items-center gap-0.5 sm:gap-1">
          <form action={href("/search")} method="get" role="search" className="hidden xl:block">
            <label htmlFor="header-search" className="sr-only">
              {dict.search}
            </label>
            <div className="flex h-12 w-52 items-center gap-2 rounded-full border border-line bg-surface px-4 transition-colors focus-within:border-ink">
              <input
                id="header-search"
                name="q"
                type="search"
                maxLength={100}
                placeholder={dict.searchPlaceholder}
                className="h-full w-full bg-transparent text-[14px] outline-none placeholder:text-muted"
              />
              <button type="submit" aria-label={dict.searchSubmit} className="icon-btn h-11 w-11 shrink-0">
                <SearchIcon size={17} className="text-muted" />
              </button>
            </div>
          </form>
          <button type="button" className="icon-btn hidden shrink-0 min-[400px]:inline-flex xl:hidden" aria-label={dict.search} aria-expanded={mobileSearch} onClick={() => setMobileSearch((v) => !v)}>
            <SearchIcon />
          </button>
          <Link href={href("/account")} className="icon-btn hidden shrink-0 sm:inline-flex" aria-label={dict.header.account}>
            <UserIcon />
          </Link>
          <Link href={href("/wishlist")} className="icon-btn relative hidden shrink-0 sm:inline-flex" aria-label={`${dict.wishlist.title}`}>
            <HeartIcon />
          </Link>
          <Link href={href("/cart")} className="icon-btn relative shrink-0" aria-label={`${dict.nav.cart} (${count})`}>
            <BagIcon />
            {count > 0 && (
              <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-gold-deep px-1 text-[10px] font-semibold leading-none text-white">
                {count > 99 ? "99+" : count}
              </span>
            )}
          </Link>
        </div>
      </div>

      {mobileSearch && (
        <div className="border-t border-line bg-white xl:hidden">
          <form action={href("/search")} method="get" role="search" className="container-site flex gap-2 py-3">
            <label htmlFor="header-search-mobile" className="sr-only">
              {dict.search}
            </label>
            <input id="header-search-mobile" name="q" type="search" maxLength={100} placeholder={dict.searchPlaceholder} className="input h-11 rounded-full" />
            <button type="submit" className="btn-primary h-11 shrink-0 rounded-full px-5">
              {dict.searchSubmit}
            </button>
          </form>
        </div>
      )}

    </header>
      {drawer && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label={dict.menu}>
          <div aria-hidden="true" onClick={() => setDrawer(false)} className="absolute inset-0 cursor-default bg-ink/40" />
          <div className="absolute inset-y-0 left-0 flex w-[88%] max-w-sm flex-col bg-white">
            <div className="flex h-16 shrink-0 items-center justify-between border-b border-line px-4">
              <BrandLogo markSize={36} textClassName="text-[15px] tracking-[0.18em]" />
              <button type="button" onClick={() => setDrawer(false)} className="icon-btn -mr-2" aria-label={dict.closeMenu}>
                <CloseIcon />
              </button>
            </div>
            <nav
              aria-label={dict.mainNav}
              className="flex-1 overflow-y-auto px-4 pb-8"
              onClick={(event) => {
                if ((event.target as HTMLElement).closest("a")) setDrawer(false);
              }}
            >
              <ul className="divide-y divide-line">
                <li>
                  <Link href={href("/")} className="flex py-4 text-[15px]">
                    {dict.header.home}
                  </Link>
                </li>
                <li>
                  <Link href={href("/shop")} className="flex py-4 text-[15px]">
                    {dict.nav.shop}
                  </Link>
                </li>
                <li>
                  <details className="group">
                    <summary className="flex cursor-pointer items-center justify-between py-4 text-[15px]">
                      {dict.nav.categories}
                      <ChevronDownIcon size={18} className="text-muted transition-transform group-open:rotate-180" />
                    </summary>
                    <p className="label px-1 pb-2 text-muted">{dict.header.shopByDepartment}</p>
                    <ul className="space-y-3 px-1 pb-5">
                      {departments.map((department) => (
                        <li key={department.slug}>
                          <Link href={href(`/${department.slug}`)} className="text-[14px] font-medium text-ink">
                            {department.name}
                          </Link>
                        </li>
                      ))}
                    </ul>
                    <p className="label px-1 pb-2 text-muted">{dict.header.allCategories}</p>
                    <ul className="space-y-3 px-1 pb-5">
                      {categories.map((category) => (
                        <li key={category.slug}>
                          <Link href={href(`/shop/${category.slug}`)} className="text-[14px] text-ink-soft">
                            {category.name}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </details>
                </li>
                <li>
                  <Link href={href("/promotions")} className="flex py-4 text-[15px]">
                    {dict.header.deals}
                  </Link>
                </li>
                <li>
                  <details className="group">
                    <summary className="flex cursor-pointer items-center justify-between py-4 text-[15px]">
                      {dict.header.pages}
                      <ChevronDownIcon size={18} className="text-muted transition-transform group-open:rotate-180" />
                    </summary>
                    <ul className="space-y-3 px-1 pb-5">
                      {pages.map((page) => (
                        <li key={page.href}>
                          <Link href={page.href} className="text-[14px] text-ink-soft">
                            {page.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </details>
                </li>
                <li>
                  <Link href={href("/blog")} className="flex py-4 text-[15px]">
                    {dict.header.blog}
                  </Link>
                </li>
                <li>
                  <Link href={href("/contact")} className="flex py-4 text-[15px]">
                    {dict.header.contact}
                  </Link>
                </li>
                <li>
                  <Link href={href("/account")} className="flex py-4 text-[15px]">
                    {dict.header.account}
                  </Link>
                </li>
              </ul>
              <div className="mt-6 flex justify-center">
                <LanguageSwitcher locale={locale} />
              </div>
            </nav>
          </div>
        </div>
      )}
    </>
  );
}
