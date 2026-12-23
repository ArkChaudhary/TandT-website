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
- `shop/` (hand-written layout; products load dynamically)
- `product/` (hand-written detail layout; selected with `?p=<slug>`)
- `privacy-policy/`, `terms-and-conditions/`, `shipping-returns/` (draft placeholders)

## Product data

- Source of truth: Supabase `products` table.
- Offline fallback: `public/config/products.json`.
- The browser shares one cached product list across the shop, product detail, featured products, 3D tiles, and enquiry components.
- Category filters use `/shop/?category=<slug>`; Home Decor also includes Puja.
- `npm run sync-products` writes `public/config/products.json` from Supabase.
- Database text is rendered with DOM text APIs. `image_url` only accepts `https:`.
- `price: null` displays as "Price on request".
- New database products appear without a rebuild; the shared product layout handles any row by slug.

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
- Static pages include title/description/OG tags; `siteUrl` adds canonical and OG URL tags.
- Product-specific structured data and generated product/category sitemaps are not used.

## Config

- `public/config/site.json` - company/contact/`siteUrl`/Supabase/form settings.
- `public/config/assets.json` - loader manifest (fonts).
- `public/config/manifest.json` - landing animation manifest.
- `public/config/scenes/manifest.json` - scene manifest (hero, about).

## Validation

- User instruction: do not run Playwright/tests for this pass; run only `npm run build`.
- Existing tests in `tests/` are out of date after redesign and were not updated.
