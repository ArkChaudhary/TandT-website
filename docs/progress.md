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
