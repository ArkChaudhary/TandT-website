# Tusk and Turtle Website Spec (current)

## Objective

Static catalogue/enquiry website for Tusk and Turtle. Visitors browse products and contact Tusk and Turtle directly by WhatsApp/email. No cart, checkout, payment, login, or WooCommerce.

## Stack

- Vite static build
- GSAP + ScrollTrigger (landing animations)
- Lenis smooth scroll (desktop/full-motion path)
- Lazy-loaded Three.js (hero/about canvas scenes only, full motion)
- Plain browser JS; no new runtime dependencies

## Pages

- `index.html` - landing (intro hero, categories, featured, why us, about, bulk CTA, contact CTA)
- `about/`, `contact/`, `bulk-orders/`
- `shop/` (generated)
- `category/*/` (generated)
- `product/*/` (generated)
- `privacy-policy/`, `terms-and-conditions/`, `shipping-returns/` (draft placeholders)

## Product data

- Source of truth: Supabase `products` table.
- Offline fallback/build source: `public/config/products.json`.
- `scripts/generate-catalogue.mjs` generates catalogue pages and `public/config/tiles.json` before dev/build.
- `npm run sync-products` writes `public/config/products.json` from Supabase.
- DB text is untrusted (escaped when rendered). `image_url` only accepted as `https:`.
- `price: null` => ?Price on request?.
- New DB products may appear in catalogue refreshes, but new product detail pages require rebuild/deploy.

## Enquiries

- Handoff only (default): validate form, build prefilled WhatsApp/mailto links or copyable message.
- No server submission, no ?message sent? claim.
- Enquiry list stored in localStorage (best effort).
- Bulk form requires products/quantities + contact details.
- Contact form requires name, message, and email or phone.

## Motion / accessibility

- Reduced motion and no-JS must keep content readable/usable.
- Three.js scenes are lazy-loaded and disabled for reduced motion / coarse pointer as configured.
- Contact CTA is a static dark band (no fire/heat animation).

## SEO / metadata

- Static pages include title/description/OG tags.
- Generated catalogue/product pages include title/description/OG/canonical (when `siteUrl` is set) and Product JSON-LD on product pages (price/offer only when price is set).
- `sitemap.xml` is generated only when `siteUrl` is set in `public/config/site.json`.

## Config

- `public/config/site.json` - company/contact/`siteUrl`/Supabase/form settings.
- `public/config/assets.json` - loader manifest (fonts).
- `public/config/manifest.json` - landing animation manifest.
- `public/config/scenes/manifest.json` - scene manifest (hero, about).

## Validation

- User instruction: do not run Playwright/tests for this pass; run only `npm run build`.
- Existing tests in `tests/` are out of date after redesign and were not updated.
