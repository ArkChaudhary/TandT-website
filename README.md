# I am Available website

Static Vite site for I am Available (everyday products). Visitors browse the catalogue and send enquiries by WhatsApp or email. There is no cart, checkout, payment, or login.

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
- Offline fallback: `public/config/products.json` (also used when Supabase is not configured or unavailable).
- The browser shares one cached product request across the shop, product detail, featured products, 3D tiles, and enquiry components.
- The hand-written `shop/index.html` and `product/index.html` files are layouts, not individual catalogue records. Product detail URLs use `/product/?p=<slug>`; category filters use `/shop/?category=<slug>`.
- New products added to Supabase appear without a rebuild. When using the saved JSON fallback, update `public/config/products.json`; the static JSON file is read by the browser at runtime.
- `npm run sync-products` writes `public/config/products.json` and copies the photos to `public/assets/products/`. Run it before building for a manual upload.
- `.github/workflows/publish-products.yml` does the same daily and uploads by FTPS. It needs the secrets `FTP_SERVER`, `FTP_USERNAME`, `FTP_PASSWORD` and `FTP_DIR`. GitHub pauses scheduled jobs in a public repository after 60 days without activity; re-enable it in the Actions tab.
- The browser keeps the last good list (`tt-products`) and shows it while fetching a fresh one.

## Configuration

- `public/config/site.json`: company/contact details, `siteUrl`, Supabase config, and form mode.
  - `supabaseUrl` / `supabaseKey` default to empty strings.
  - Only a publishable key (`sb_publishable_...`) may be used. Secret/service-role keys are rejected.
  - `siteUrl` is used to add canonical and Open Graph URL tags; when empty, those tags are skipped.
- `public/config/assets.json`: loader asset manifest (fonts only by default).
- `database/setup.sql` sets up products and photos; `database/analytics.sql` sets up visitor analytics. Paste each into the Supabase SQL Editor.

## Behaviour notes

- Enquiries are handoff-only by default: the site validates input and prepares a WhatsApp/mailto link or copyable message. It never claims a message was sent.
- No server, no cart, no checkout, no payment, no login.
- Product names/text come from the product data source; DB text is treated as untrusted.
- Photos are stored in two sizes, `…-400` and `…-1200`; only the address of the large one is saved in the database.
- `image_url` must be `https:` or a photo in `/assets/products/`; missing/invalid images fall back to a plain tinted name tile.
- `price: null` displays as “Price on request”.

## Validation

- Per current user instruction: run only `npm run build` to confirm compilation.
- Automated Playwright tests exist in `tests/` but are **out of date** after the catalogue/enquiry/landing redesign and were **not run or updated** for this pass. Manual checks are required.

## Before publishing

- Set real `siteUrl`, Supabase publishable config, and confirm contact details in `public/config/site.json`.
- Add real product `image_url` values (https) and confirm prices/descriptions.
- Replace draft legal/policy content (`privacy-policy/`, `terms-and-conditions/`, `shipping-returns/`).
- Confirm font/image licences for any assets you keep.
- Product rows do not require a rebuild; deploy code changes normally, and publish updated `products.json` when using the fallback.
