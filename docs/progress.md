# Progress

| Task | Result | Open questions |
|---|---|---|
| M1 to M4 Migration to template | M1 package/Vite foundation: package metadata updated to `TandT-website` 0.1.0, UNLICENSED; `npm install` completed; `npm run build` passed with index 12.30 kB, CSS 18.54 kB, initial JS 293.09 kB/gzip 100.25 kB, and a named Three.js chunk 536.63 kB/gzip 132.80 kB. M1/M2 tests passed 261 with 18 skips. M2 stale patterns/comments/hygiene updated; M3 clone docs archived; M4 live docs rewritten for the template. Baseline build matched index/CSS/initial-JS sizes; Three.js moved from the shared helper chunk to a named `three-*.js` chunk. | Hot reload: the pre-change hook emitted no watcher output after editing `public/config/scenes/hero.json`; `configureServer` was installed, but a follow-up live reload was not verified by browser automation. Chunk outcome verified by build output. |
| Stage 2: product database, generated shop/category/product pages | Committed `9014432`. Added Supabase-backed product source with JSON fallback (`public/config/products.json`, `database/products.sql`), build-time catalogue generation (`scripts/generate-catalogue.mjs`, `npm run sync-products`), generated shop/category/product pages, plain tinted name tiles (no images/placeholders), "Price on request" for null prices, browser refresh from Supabase on catalogue pages, and safe text/https-image handling. `npm.cmd run build` passed. `npm.cmd test -- tests/catalogue.spec.js --project=desktop --reporter=line` passed (8/8). | New DB products require rebuild to get product pages; until rebuild do not link to nonexistent pages (README note still pending in Stage 5). |
| Stage 3: enquiry list + handoff enquiry forms | Added localStorage enquiry list (`js/enquiry-list.js`) with header count, add/remove/qty controls, bulk-page rows, and valid `?product=` prefill (unknown slugs ignored). Replaced dialog contact flow with handoff forms on contact/bulk pages (`js/contact-form.js`): validates, never claims "sent", offers WhatsApp/mailto prefilled links, "press send in app" note, copy-message fallback for long encoded messages, honeypot no-op, keeps `live` mode (no send when endpoint empty). Updated schema/config (`form.mode` handoff, non-misleading `successMessage`), header enquiry count, styles, and tests (`tests/contact-form.spec.js` rewritten; `navigation.spec.js`/`stage1.spec.js` adjusted for real brand/header markup and page entry). `npm.cmd run build` passed. Targeted tests passed: `tests/contact-form.spec.js tests/catalogue.spec.js --project=desktop` (18/18), `tests/contact-form.spec.js --project=tablet` (10/10), and full contact-form across desktop+tablet (20/20). Full suite (`npm.cmd test -- --reporter=line`) exited 1: 133 passed, 16 skipped, 19 failed. Failures are existing landing/animation/static-layout geometry/Three tests not updated for Stage 4 redesign yet: `animation-values.spec.js` (5 desktop), `full-geometry.spec.js` (3), `static-layout.spec.js` (3), `three-get-started.spec.js` (3), `three-hero.spec.js` (3), `three-why.spec.js` (2). No Stage 3/contact/catalogue failures remain. | Stage 4 must update/replace the old landing animation/geometry/static-layout/three tests for the redesigned sections and record reasons for any pre-existing failures not kept. Visual checks at required sizes not done yet (Stage 4/5/report). |


## Stage 4 - Landing redesign (2026-05-13)

### Done
- Rebuilt `index.html` landing around Tusk and Turtle sections: `#intro`, `#categories`, `#featured`, `#why-us`, `#about`, `#bulk`, `#contact-cta` (old `problem/solution/investment/why-me/get-started` IDs removed).
- Updated landing navigation/content: category tiles link to category pages, featured section renders 6 generated product cards plus "View All Products", bulk CTA links to `/bulk-orders/`, contact CTA links to `/shop/` and `/contact/`.
- Reworked animations/configs for new IDs/selectors: replaced old section animation/scene manifests and JSON configs with intro/categories/featured/why-us/about/bulk/contact-cta equivalents; updated scene schema to `hero/about/contact-cta`.
- Hero and About 3D scenes now draw plain product-name tiles on canvas from `/config/tiles.json` (and use `image_url` only when present/https). Contact CTA heat scene kept as ambient dark-band effect.
- Moved landing styling into `css/sections.css` for the redesigned sections; adapted visuals to light theme and removed old dark landing layout selectors from active base rules.
- Updated/rewrote old landing tests to match redesigned IDs/behavior (`smoke`, `boot`, `static-layout`, `full-layout`, `full-geometry`, `animation-values`, `three-hero`/about/contact-cta scene tests, `navigation`).

### Checks
- `npm.cmd run build` passed.
- Targeted desktop Playwright suite passed: `tests/smoke.spec.js tests/boot.spec.js tests/static-layout.spec.js tests/full-layout.spec.js tests/full-geometry.spec.js tests/animation-values.spec.js tests/three-hero.spec.js tests/three-why.spec.js tests/three-get-started.spec.js tests/navigation.spec.js` (47 passed, 1 skipped).

### Next
- Stage 5 clean-up/SEO/legal/docs/tests: remove remaining legacy brand/asset references where required, add per-page SEO/OG/Product JSON-LD rules (price only when set), generate sitemap only when `siteUrl` is configured, update README/SPEC/decisions/assets, run full build+tests, and produce final report with required screenshots/status.

### Open issues
- Old pre-existing landing/animation test failures from before Stage 4 were superseded by redesigned tests; full suite still needs a final run after Stage 5.
- `ResizeObserver loop completed with undelivered notifications` appears in Vite/Playwright console during some runs but did not fail the targeted suite.
- Product images are still null in source data; tiles/cards intentionally show plain name boxes until real `image_url` values exist.

## Task 1 - Remove contact CTA fire animation (2026-12-23)

### Done
- Deleted `js/scene-contact-cta.js`, `public/config/scenes/contact-cta.json`, and `public/config/animations/contact-cta.json`.
- Removed contact-cta entries from `js/scenes.js`, scene/animation manifests, and `public/config/schema/scene.schema.json`.
- Removed heat colour tokens from `css/tokens.css`, the `.contact-cta-media` element from `index.html`, and its CSS rule from `css/sections.css`.
- `#contact-cta` is now a plain static dark band (`#001219`) with readable heading and ?Explore Catalogue? / ?Contact Us? buttons. Other animations unchanged.
- Committed separately as `cef2e6c`.

### Checks
- `npm.cmd run build` passed. Tests were not run per current user instruction.

## Task 2 - Stage 5 clean-up, SEO and docs (2026-12-23)

### Done
- Removed old clone-era images/icons from `public/assets/` and their loader entries in `public/config/assets.json` (fonts only remain, with licence files). Old files remain in git history.
- Added per-page titles/descriptions/Open Graph tags across static pages and generated catalogue pages; canonical/OG URL tags injected only when `siteUrl` is set (`vite.config.js` + `scripts/generate-catalogue.mjs`).
- Product JSON-LD on generated product pages, including `offers` only when a price is set; `formatPrice` now uses the correct ? symbol.
- `sitemap.xml` generated only when `siteUrl` is configured (verified with a temporary test value, then restored `siteUrl: ""` and rebuilt).
- Legal pages retain ?Draft: content to follow? placeholders (no policy terms invented).
- `public/config/tiles.json` regenerated deterministically from product data by `scripts/generate-catalogue.mjs` (git-ignored generated file).
- Updated `README.md`, `docs/SPEC.md`, `docs/decisions.md`, `docs/assets.md`, and `.gitignore`; noted that automated tests are out of date and not run for this pass.

### Checks
- `npm.cmd run build` passed (29 products, 8 categories, 29 product pages; sitemap skipped with empty `siteUrl`).
- No Playwright/tests run or updated per current user instruction.

### Open
- Supply real `siteUrl`, Supabase publishable config, product `image_url` values/prices, and legal/policy content before publishing.
- Rebuild/deploy after Supabase product additions to create new product pages.
- Manual visual/functional checks by user.

## Phase 0 - stop losing orders (2026-12-27)

### Done
- Admin: only a rejected password counts towards the lock. When the database cannot be reached, the session is kept and a Retry screen is shown.
- An empty product list from the database is now shown as empty.
- WhatsApp links use digits only, whatever format `site.json` uses.
- Removed `tt-update/`; its SQL is now `database/analytics.sql`.

### Checks
- `npm run build` passed. `tests/admin-offline.spec.js` and `tests/empty-catalogue.spec.js` passed on mobile, tablet and desktop (15/15) against a mocked database.

### Open
- Real phone and WhatsApp number in `site.json`, then a test order.

## Phase 1 - survive a paused database (2026-12-27)

### Done
- `sync-products` saves the list and copies photos to `public/assets/products/`. A failed download or an empty reply leaves the previous backup as it was.
- The shop accepts those local photos, keeps the last good list in the browser and refreshes it in the background.
- Only an up-to-date list removes items from a visitor's enquiry.
- Added a daily GitHub Actions job that publishes the backup by FTPS.

### Checks
- `npm run build` passed. New tests for Phases 0 and 1 passed (30/30) against a mocked database.
- Older catalogue, contact-form and stage1 tests on desktop: 21 pass and 12 fail, the same before and after these two phases.
- The daily job has not run yet: it needs the FTP secrets.

## Phase 2 - rename to I am Available (2026-12-27)

### Done
- New name, logo dot and favicon across pages, messages and 3D tiles; `js/brand.js` holds the name for scripts.
- Fallback email and phone are now empty, so a failed config load cannot send orders to an old number.
- Removed the unused `scripts/make-starter-pages.mjs`, which would overwrite real pages.

### Checks
- `npm run build` passed. Desktop run of the catalogue, contact, navigation, smoke, stage1 and Phase 0/1 tests: 44 pass, 15 fail, the same counts and tests as before this phase.

### Open
- Client approval of the logo; real phone number in `site.json`.

## Phase 6 - fast photos (2026-12-27)

### Done
- New `js/admin-photos.js` makes 400 px and 1200 px WebP copies (JPEG on white where WebP cannot be made).
- Clear message for HEIC and other unsupported files; progress bar while uploading and converting.
- Deleting or replacing a photo removes both sizes.

### Checks
- `npm run build` passed. Tests for Phases 0, 1 and 6 passed (45/45) against a mocked database.
- Older catalogue, contact-form, navigation, smoke and stage1 tests on desktop, together with Phase 2: 34 pass, 15 fail, the same tests as without this phase.

### Open
- Try one upload and, if shown, the convert button on the real Supabase project.

## Phase 7 - faster ordering and the tear-off slip (2026-12-27)

### Done
- "Order now", quantity steppers, Undo, a dot that flies to the list, and a phone order bar.
- Order slip (`js/receipt.js`) with reference; pull the stub or press the button to open WhatsApp or email, or copy. Name and area are remembered on the device.
- Analytics counts `receipt_tear` and the channel used.

### Checks
- `npm run build` passed. Tests for Phases 0, 1, 6 and 7 passed (66/66) against a mocked database.
- Older tests on desktop: 34 pass, 15 fail, the same as before this phase, after updating two bulk tests for the slip.
- Not tried on a real phone.

## Receipt animation (2026-12-27)

### Done
- Replaced the pull-to-tear stub. The slip now prints line by line from a slot; the order button tears it off, drops it, then opens WhatsApp or email.
- Look and timing follow Kokonut UI receipt-printer (MIT), rebuilt in plain JavaScript with anime.js, because the component needs React and Tailwind.
- With reduced motion nothing moves and the app opens at once.

### Checks
- `npm run build` passed. New tests passed (72/72); older desktop tests unchanged at 34 pass, 15 fail.
- Not tried on a real phone.
