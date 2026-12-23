# Tusk and Turtle website

Static Vite site for Tusk and Turtle (everyday products). Visitors browse the catalogue and send enquiries by WhatsApp or email. There is no cart, checkout, payment, or login.

## Requirements

- Node.js 20.19+

## Quick start

```bash
npm install
npm run dev
npm run build
```

## Product data

- Source of truth: Supabase `products` table (public read with a publishable key).
- Offline fallback: `public/config/products.json` (also the default build source when Supabase is not configured).
- `npm run dev` / `npm run build` run `scripts/generate-catalogue.mjs` first (`predev`/`prebuild`) to generate shop, category, and product pages from the product source.
- `npm run sync-products` fetches the Supabase `products` table and writes `public/config/products.json`.

Generated (git-ignored) outputs:
- `shop/index.html`, `category/*/index.html`, `product/*/index.html`
- `scripts/.generated/featured-products.html`
- `public/config/tiles.json` (generated from product names for the hero/about canvas tiles)

Important: new products added to Supabase appear in the live catalogue refresh on catalogue pages, but **new product detail pages only exist after a rebuild/deploy**. Until rebuild, those new products are not linked to a nonexistent product page.

## Configuration

- `public/config/site.json`: company/contact details, `siteUrl`, Supabase config, and form mode.
  - `supabaseUrl` / `supabaseKey` default to empty strings.
  - Only a publishable key (`sb_publishable_...`) may be used. Secret/service-role keys are rejected.
  - `siteUrl` is used for canonical/OG URLs and `sitemap.xml`; when empty, canonical/OG URL tags and sitemap generation are skipped.
- `public/config/assets.json`: loader asset manifest (fonts only by default).

## Behaviour notes

- Enquiries are handoff-only by default: the site validates input and prepares a WhatsApp/mailto link or copyable message. It never claims a message was sent.
- No server, no cart, no checkout, no payment, no login.
- Product names/text come from the product data source; DB text is treated as untrusted.
- `image_url` must be `https:`; missing/invalid images fall back to a plain tinted name tile.
- `price: null` displays as “Price on request”.

## Validation

- Per current user instruction: run only `npm run build` to confirm compilation.
- Automated Playwright tests exist in `tests/` but are **out of date** after the catalogue/enquiry/landing redesign and were **not run or updated** for this pass. Manual checks are required.

## Before publishing

- Set real `siteUrl`, Supabase publishable config, and confirm contact details in `public/config/site.json`.
- Add real product `image_url` values (https) and confirm prices/descriptions.
- Replace draft legal/policy content (`privacy-policy/`, `terms-and-conditions/`, `shipping-returns/`).
- Confirm font/image licences for any assets you keep.
- Rebuild and deploy after product-data changes that require new product pages.
