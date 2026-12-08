# CHRIST COMMERCE storefront

Retail and wholesale fashion storefront for CHRIST COMMERCE, Douala. French and English, prices in XAF.

## Self-hosted production (app + PostgreSQL on the same server)

```bash
cp .env.production.example .env.production   # set POSTGRES_PASSWORD + NEXT_PUBLIC_SITE_URL
docker compose --env-file .env.production up -d --build
docker compose --env-file .env.production logs -f app
```

The app container waits for Postgres, applies the schema (`drizzle-kit
push`, no-op when in sync), loads idempotent seed data, then serves the
storefront on `APP_PORT` (default 3000). Updates: `git pull` and rebuild.
Data lives in the `pgdata` volume; back it up with `pg_dump` on your
schedule. No external database or cloud account is required.

## Commands (local development)

```bash
npx drizzle-kit push                       # create or update tables
npx tsx scripts/seed.ts                    # categories, sections, content, delivery zones (idempotent)
npx tsx scripts/seed.ts --samples          # sample catalogue, for review only
npx tsx scripts/seed.ts --purge-samples    # remove every sample product before launch
npx tsx scripts/seed-shopcart.ts           # departments, settings, promotion, new homepage sections
npx tsx scripts/test-orders.ts             # 21 order, stock and return tests against the database
npm run build && npm run start
BASE_URL=http://localhost:3000 node scripts/smoke-test.mjs   # HTTP checks (67)
```

## Homepage (ShopCart structure, Christ Commerce content)

Announcement bar (backoffice messages, EN/FR, fixed XAF) → header with
Categories mega-menu + Pages dropdown → hero with real-discount badge →
category + department cards → best-sellers (6 across on desktop) → sale
banner (countdown only from a real promotion expiry) → departments →
testimonials (hidden until verified reviews exist) + genuine stats →
newsletter (privacy consent required) + catalogue gallery → blog (hidden
until real posts exist) → FAQ → trust strip → wholesale → 5-column footer.

Content-integrity rules: no invented products, testimonials, statistics,
brand logos, ratings, free-shipping claims, countdowns or social handles.
Empty sections render nothing. Product cards show no rating until approved
reviews exist. Only cash on delivery is offered; Orange Money / MTN MoMo
stay disabled until configured and tested.

## Key routes

`/men /women /children /unisex` and `/men/shoes`, `/women/jewelry`,
`/women/wigs`, `/children/clothing`, `/unisex/accessories` (all
department × family combinations resolve; empty aisles show the empty
state, never a 404). `/blog`, `/account` (order tracking without login),
`/api/products/[slug]` (quick-view data), `/api/orders/lookup`.

## Status

- **Phase 1 (storefront):** catalogue, search, product pages, cart, wishlist, content pages, FAQ, contact, newsletter.
- **Phase 2 (commerce, in progress):**
  - Checkout with cash on delivery. Orange Money and MTN Mobile Money are shown but disabled until a provider is configured and tested.
  - Orders with an order number, status history and confirmation page.
  - Stock reservation in the same transaction as the order. Stock is taken on dispatch and released on cancellation.
  - Idempotent order submission (repeated requests return the same order).
  - Locked stock rows, so two buyers cannot take the last unit.
  - Delivery zones with fees left to be confirmed (never invented).
  - Return requests for clothing in an unsuitable size within 3 days. Requests are never approved automatically.
  - Append-only stock ledger.
- **Not yet built:** back office and staff login (Phase 3), suppliers and purchase orders, payment providers (Phase 7), ImageKit media, accounting, AI concierge, and social integrations.

## Key API endpoints

| Method and path | Purpose |
| --- | --- |
| `POST /api/cart` | Live price, stock and label for cart lines |
| `POST /api/orders` | Create an order (validated, re-priced, stock reserved, idempotent) |
| `GET /api/returns?orderNumber&phone` | Returnable items for a delivered order (phone must match) |
| `POST /api/returns` | Create a return request for review |
| `GET /api/wishlist?ids` | Product cards for the wishlist |

## Before launch

- Replace the sample catalogue, then run `--purge-samples`.
- Set `NEXT_PUBLIC_SITE_URL` to the production domain.
- Confirm delivery fees per zone (they are empty until management sets them).
- Provide the social profile URLs and any street address or opening hours; none are published until supplied.
