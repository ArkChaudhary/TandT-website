# Decisions

2026-12-21: repo changed from clone to template foundation.

## Current decisions

- Product source of truth is Supabase `products` table; `public/config/products.json` is the offline fallback and sync target.
- Supabase browser/build access uses publishable key only (`sb_publishable_...`); secret/service-role keys are rejected. Requests use `apikey` header only.
- No cart/checkout/payment/login. Enquiries are handoff-only (WhatsApp/mailto/copy), never ?sent? by the site.
- Product names come from product data; DB/user-facing text is treated as untrusted. `image_url` only `https:` or `/assets/products/`.
- `price: null` renders as ?Price on request?. No prices/specs/policy terms invented.
- Catalogue pages are generated before dev/build. New DB products need rebuild/deploy to get product detail pages.
- `public/config/tiles.json` is generated from product data by `scripts/generate-catalogue.mjs` (not hand-edited).
- Contact CTA fire/heat animation removed (Task 1). Landing scenes remain only for hero/about.
- `sitemap.xml`/canonical/OG URL tags are generated only when `siteUrl` is configured.

## Validation process (current user override)

- Do not run `npm test` / Playwright and do not write/fix/update tests for this pass.
- Run `npm run build` only to confirm compilation; manual visual/functional checks by user.

## Historical notes

- Earlier clone/reference decisions are historical and not active product requirements. Old assets/files were removed from working tree; they remain in git history.
