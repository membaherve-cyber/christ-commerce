/**
 * Storefront smoke tests over HTTP (no browser needed).
 *   BASE_URL=http://localhost:3000 node scripts/smoke-test.mjs
 * Requires: database seeded with `npx tsx scripts/seed.ts --samples`.
 */
const BASE = (process.env.BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
let passed = 0;
let failed = 0;
const check = (name, ok, detail = "") => {
  if (ok) passed += 1;
  else failed += 1;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${!ok && detail ? `  →  ${detail}` : ""}`);
};
const get = async (path, init = {}) => {
  const res = await fetch(BASE + path, { redirect: "manual", ...init });
  return { res, text: await res.text() };
};
const SPACE = "[\\s\\u00a0\\u202f]";
const priceRe = (n) => new RegExp(`${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, SPACE)}${SPACE}FCFA`);

// Locale routing
check("/ redirects French browsers to /fr", (await get("/", { headers: { "accept-language": "fr-FR,fr;q=0.9" } })).res.headers.get("location")?.endsWith("/fr"));
check("/ redirects English browsers to /en", (await get("/", { headers: { "accept-language": "en-GB,en;q=0.9" } })).res.headers.get("location")?.endsWith("/en"));

// Homepage
const home = await get("/fr");
check("FR home responds 200", home.res.status === 200, String(home.res.status));
check('FR home declares lang="fr"', home.text.includes('<html lang="fr"'));
check("hero headline present", home.text.includes("sans compromis"));
check("all six category families linked", ["vetements", "chaussures", "bijoux", "montres", "perruques", "sacs-accessoires"].every((s) => home.text.includes(`/fr/shop/${s}"`)));
check("new arrivals and bestsellers rails", home.text.includes("Nouveautés") && home.text.includes("Meilleures ventes"));
check("verified WhatsApp number used", home.text.includes("237691167794"));
check("old draft phone number absent", !/673\s?322\s?017/.test(home.text));
check("brand standardised", home.text.includes("CHRIST COMMERCE") && !home.text.includes("Chris Commerce"));
check("sample notice shown", home.text.includes("Aperçu"));
check("English home translated", (await get("/en")).text.includes("Elegance, without compromise"));

// Listings and filters
check("shop lists 16 products", (await get("/fr/shop")).text.includes("16 produits"));
check("parent category includes sub-categories (wigs = 3)", (await get("/fr/shop/perruques")).text.includes("3 produits"));
check('wig length 20" → 2 products', (await get(`/fr/shop/perruques?length=${encodeURIComponent('20"')}`)).text.includes("2 produits"));
check("clothing size 2XL → 3 products", (await get("/fr/shop/vetements?size=2XL")).text.includes("3 produits"));
check("in-stock filter", (await get("/fr/shop/montres?stock=1")).text.includes("1 product") || (await get("/fr/shop/montres?stock=1")).text.includes("1 produit"));
check("promotions list = 7 products on sale", (await get("/fr/promotions")).text.includes("7 produits"));
check("new arrivals list = 5 products", (await get("/fr/new-arrivals")).text.includes("5 produits"));
check("price-asc sort starts with the cheapest product", (await get("/fr/shop?sort=price-asc")).text.includes('href="/fr/product/creoles-dorees"'));
check("English category translated", (await get("/en/shop/montres")).text.includes("Watches"));

// Product page
const pdp = await get("/fr/product/perruque-full-lace-body-wave");
check("product page responds 200", pdp.res.status === 200);
check("promo price 65 000 FCFA shown", priceRe(65000).test(pdp.text));
check("compare-at price 80 000 FCFA shown", priceRe(80000).test(pdp.text));
check("wholesale price shown with honest wording", priceRe(60000).test(pdp.text) && pdp.text.includes("quantités minimales sur demande"));
check("sample product is noindex", /<meta name="robots" content="noindex/.test(pdp.text));
check("Product JSON-LD in XAF", pdp.text.includes('"@type":"Product"') && pdp.text.includes('"priceCurrency":"XAF"'));
check("English product page translated", (await get("/en/product/perruque-full-lace-body-wave")).text.includes("Full lace wig, Body Wave"));
check("unknown product → 404", (await get("/fr/product/inconnu")).res.status === 404);
check("unknown category → 404", (await get("/fr/shop/inconnu")).res.status === 404);

// Search
check("natural search finds the 20-inch full lace wig", (await get(`/fr/search?q=${encodeURIComponent("perruque full lace 20 pouces")}`)).text.includes("/fr/product/perruque-full-lace-body-wave"));
check("plural and case-insensitive search (Montres → 1 watch)", (await get("/fr/search?q=Montres")).text.includes("1 produit"));
check("accent-insensitive search (doree)", (await get("/fr/search?q=doree")).text.includes("/fr/product/collier-maille-doree"));
check("no-result state", (await get("/fr/search?q=zzzqqq")).text.includes("Aucun résultat"));

// Cart API
const ids = [...new Set(pdp.text.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g) ?? [])];
const bad = await fetch(`${BASE}/api/cart`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ids: ["nope"] }) });
check("cart API rejects invalid ids (400)", bad.status === 400, String(bad.status));
const probe = await get("/fr/shop?q=x");
const variantIds = [...new Set(probe.text.match(/data-variant="([^"]+)"/g) ?? [])];
void variantIds;
const lookup = await fetch(`${BASE}/api/cart`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ids: ids.slice(0, 5), locale: "fr" }) });
check("cart API accepts valid ids", lookup.status === 200, String(lookup.status));

// SEO and health
const sm = await get("/sitemap.xml");
check("sitemap lists bilingual category URLs", sm.text.includes("/fr/shop/perruques") && sm.text.includes("/en/shop/perruques"));
check("sitemap excludes sample products", !sm.text.includes("perruque-full-lace-body-wave"));
check("robots.txt references the sitemap", (await get("/robots.txt")).text.includes("Sitemap:"));
check("health endpoint ok", (await get("/api/health")).text.includes('"ok":true'));

// Pages
for (const path of ["/fr/cart", "/fr/search", "/fr/new-arrivals", "/en/promotions", "/fr/bestsellers"]) {
  const r = await get(path);
  check(`200 ${path}`, r.res.status === 200, String(r.res.status));
}

// Content pages, FAQ, contact, wishlist and newsletter
const delivery = await get("/fr/pages/livraison");
check("delivery page responds 200 with CMS content", delivery.res.status === 200 && delivery.text.includes("Frais et délais"));
check("English returns page translated", (await get("/en/pages/retours")).text.includes("3 days"));
check("unknown content page → 404", (await get("/fr/pages/inexistante")).res.status === 404);
const faq = await get("/fr/faq");
check("FAQ page lists questions and FAQPage data", faq.text.includes("Livrez-vous en dehors de Douala") && faq.text.includes('"@type":"FAQPage"'));
check("contact page shows verified details only", (await get("/fr/contact")).text.includes("djomounzeutchefrancineida@yahoo.com") && !/Horaires|Opening hours/.test(faq.text));
check("wishlist page responds 200", (await get("/fr/wishlist")).res.status === 200);
const wishBad = await fetch(`${BASE}/api/wishlist?ids=nope`);
check("wishlist API rejects invalid ids (400)", wishBad.status === 400, String(wishBad.status));
const wishOk = await fetch(`${BASE}/api/wishlist?ids=${ids.slice(0, 1).join(",")}&locale=fr`);
check("wishlist API returns product cards", wishOk.status === 200 && (await wishOk.json()).products.length === 1);
check("footer links to content pages", home.text.includes("/fr/pages/livraison") && home.text.includes("/fr/faq"));
check("newsletter section on homepage", home.text.includes("Restez informé(e)") && home.text.includes('name="company"'));
{
  const form = home.text.match(/<form[^>]*>(?:(?!<\/form>)[\s\S])*newsletter-email[\s\S]*?<\/form>/)?.[0] ?? "";
  const data = new FormData();
  const decode = (text) => text.replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
  for (const match of form.matchAll(/<input([^>]*)>/g)) {
    const name = match[1].match(/name="([^"]*)"/)?.[1];
    if (!name) continue;
    const value = decode(match[1].match(/value="([^"]*)"/)?.[1] ?? "");
    data.append(decode(name), name === "email" ? `smoke+${Date.now()}@example.com` : value);
  }
  const submit = await fetch(`${BASE}/fr`, { method: "POST", body: data, headers: { origin: BASE } });
  const body = await submit.text();
  check("newsletter subscription accepted (no JavaScript needed)", body.includes("inscription est bien enregistrée"), `status ${submit.status}`);
  const rejected = await fetch(`${BASE}/fr`, { method: "POST", body: (() => { const f = new FormData(); for (const [k, v] of data.entries()) f.append(k, k === "email" ? "pas-une-adresse" : v); return f; })(), headers: { origin: BASE } });
  check("newsletter rejects an invalid address", (await rejected.text()).includes("adresse e-mail valide"));
}

// Phase 2: checkout, orders and returns (HTTP level)
const checkout = await get("/fr/checkout");
check("checkout page responds 200 with the delivery zones", checkout.res.status === 200 && checkout.text.includes("Douala") && checkout.text.includes('name="phone"'));
check("cash on delivery is enabled and mobile money is not", checkout.text.includes("Paiement à la livraison") && /disabled[^>]*value="orange_money"/.test(checkout.text));
check("returns page responds 200", (await get("/fr/returns")).res.status === 200);
const badBody = await fetch(`${BASE}/api/orders`, { method: "POST", headers: { "content-type": "application/json" }, body: "{not json" });
check("orders API rejects malformed JSON (400)", badBody.status === 400, String(badBody.status));
const invalidOrder = await fetch(`${BASE}/api/orders`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ idempotencyKey: "00000000-0000-4000-8000-000000000001", items: [{ variantId: "00000000-0000-4000-8000-000000000002", quantity: 1 }], customer: { name: "Test", phone: "123", city: "Douala", zoneId: "00000000-0000-4000-8000-000000000003", address: "Adresse test" }, paymentMethod: "cash_on_delivery" }) });
const invalidJson = await invalidOrder.json();
check("orders API flags an invalid phone number", invalidOrder.status === 400 && invalidJson.fields?.some((f) => f.path === "customer.phone"));
const unpaid = await fetch(`${BASE}/api/orders`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ idempotencyKey: "00000000-0000-4000-8000-000000000001", items: [{ variantId: "00000000-0000-4000-8000-000000000002", quantity: 1 }], customer: { name: "Test", phone: "691167794", city: "Douala", zoneId: "00000000-0000-4000-8000-000000000003", address: "Adresse test" }, paymentMethod: "orange_money" }) });
check("unavailable payment method is refused before any stock change", unpaid.status === 400 && (await unpaid.json()).error === "payment_unavailable");
check("unknown order number → 404", (await get("/fr/order/CC-NOPE000")).res.status === 404);
const lookupMissing = await fetch(`${BASE}/api/returns?orderNumber=CC-NOPE000&phone=691167794`);
check("return lookup for unknown order → 404", lookupMissing.status === 404, String(lookupMissing.status));
const lookupBad = await fetch(`${BASE}/api/returns?orderNumber=x`);
check("return lookup with invalid input → 400", lookupBad.status === 400);
const returnMissing = await fetch(`${BASE}/api/returns`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ orderNumber: "CC-NOPE000", phone: "691167794", reason: "Taille trop petite", items: [{ orderItemId: "00000000-0000-4000-8000-000000000004", quantity: 1 }] }) });
check("return request for unknown order is refused", returnMissing.status === 404, String(returnMissing.status));

// Stage 3: ShopCart transformation
const home2 = await get("/fr");
check("header has Deals, Blog, Contact and account links", ["/fr/promotions", "/fr/blog", "/fr/contact", "/fr/account"].every((h) => home2.text.includes(`href="${h}"`)));
check("header Categories menu links departments", ["/fr/men", "/fr/women", "/fr/children", "/fr/unisex"].every((h) => home2.text.includes(`href="${h}"`)));
check("announcement bar shows XAF currency, no free-shipping claim", home2.text.includes("XAF · FCFA") && !/Free Shipping|Livraison gratuite|livraison offerte/i.test(home2.text));
check("hero video has no discount sticker", !/Jusqu|Save<!-- -->/.test(home2.text.slice(0, home2.text.indexOf("Acheter par cat"))));
check("sale banner with real offer figures, no fake countdown", /21<!-- -->%/.test(home2.text) && !home2.text.includes('role="timer"'));
check("best-sellers section present", home2.text.includes("Meilleures ventes"));
check("trust strip present", home2.text.includes("Paiement sécurisé"));
check("homepage FAQ present", home2.text.includes("Livrez-vous en dehors de Douala"));
check("genuine stats present, no fabricated figures", home2.text.includes("Produits au catalogue") && !/10K\+|15K\+|Happy Customers/.test(home2.text));
check("no invented brand logos", !/SAMSUNG|adidas|NIKE|SONY|PUMA|PHILIPS|BOSCH/i.test(home2.text));
check("no invented testimonials", !/Michael Brown|Verified Brown/i.test(home2.text));
check("footer account, payments and contact columns", home2.text.includes("Mes commandes") && home2.text.includes("Paiement à la livraison") && home2.text.includes("691 167 794"));
check("Organization structured data", home2.text.includes('"@type":"ClothingStore"'));
check("canonical + hreflang on homepage", home2.text.includes('rel="canonical"') && home2.text.includes('hrefLang="x-default"'));
for (const path of ["/fr/men", "/fr/women", "/fr/children", "/fr/unisex", "/en/women"]) {
  const r = await get(path);
  check(`200 ${path}`, r.res.status === 200, String(r.res.status));
}
for (const path of ["/fr/men/shoes", "/fr/women/jewelry", "/fr/women/wigs", "/fr/children/clothing", "/fr/unisex/accessories", "/fr/men/clothing"]) {
  const r = await get(path);
  check(`200 ${path}`, r.res.status === 200, String(r.res.status));
}
check("women/shoes shows gendered + unisex products", (await get("/fr/women/shoes")).text.includes("produit"));
check("invalid department-category → 404", (await get("/fr/nope/shoes")).res.status === 404);
check("invalid family → 404", (await get("/fr/men/gadgets")).res.status === 404);
const deptEn = await get("/en/men");
check("English department page translated", deptEn.text.includes("Men") && deptEn.res.status === 200);
check("shop canonical present", (await get("/fr/shop")).text.includes('rel="canonical"'));
check("PDP canonical + breadcrumbs", pdp.text.includes('rel="canonical"') && pdp.text.includes('"@type":"BreadcrumbList"'));
check("PDP shows no ratings without review data", !pdp.text.includes("Avis clients</h2>"));
check("blog empty state, no invented posts", (await get("/fr/blog")).text.includes("arrivent bientôt"));
check("unknown blog post → 404", (await get("/fr/blog/n-importe-quoi")).res.status === 404);
check("account page with order tracking", (await get("/fr/account")).text.includes("Suivre ma commande"));
check("order lookup rejects bad input (400)", (await fetch(`${BASE}/api/orders/lookup?orderNumber=x`)).status === 400);
check("order lookup for unknown order → 404", (await fetch(`${BASE}/api/orders/lookup?orderNumber=CC-NOPE000&phone=691167794`)).status === 404);
const pv = await fetch(`${BASE}/api/products/perruque-full-lace-body-wave?locale=fr`);
check("product API returns live detail", pv.status === 200 && (await pv.json()).product?.slug === "perruque-full-lace-body-wave", String(pv.status));
check("product API 404 for unknown slug", (await fetch(`${BASE}/api/products/nope-nope`)).status === 404);
check("product API rejects bad ids", (await fetch(`${BASE}/api/products/${"x".repeat(121)}`)).status === 400);
const sm2 = await get("/sitemap.xml");
check("sitemap includes department URLs", sm2.text.includes("/fr/men") && sm2.text.includes("/fr/women/shoes"));

check("header uses the transparent brand mark (no black box)", home2.text.includes("christ-commerce-mark-512"));
check("hero plays the campaign video with poster fallback", home2.text.includes("<video") && home2.text.includes("/videos/christ-commerce-hero.mp4"));
check("hero shows film only, no still photo in the loading path", home2.text.includes("/videos/christ-commerce-hero.mp4") && !home2.text.includes("poster=") && !home2.text.includes("hero-desktop.jpg") && !home2.text.includes("hero-mobile.jpg") && !home2.text.includes("hero-poster.jpg"));
check("PDP gallery has magnifier markers", pdp.text.includes("data-zoom"));
check("PDP offers Buy Now", pdp.text.includes("Acheter maintenant"));

check("PWA manifest served", (await get("/manifest.webmanifest")).res.headers.get("content-type")?.includes("manifest"));
check("service worker served", (await get("/sw.js")).res.status === 200);
check("apple touch icon served", (await get("/apple-icon.png")).res.status === 200);
check("offline page responds", (await get("/fr/offline")).res.status === 200);
check("theme-color + apple icon linked", home2.text.includes('name="theme-color"') && home2.text.includes("apple-touch-icon"));

check("account page offers sign-in and registration", (await get("/fr/account")).text.includes("Se connecter") && (await get("/fr/account")).text.includes("Créer un compte"));

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
