# Finish the Tusk and Turtle website (Stages 2 to 5, one run)

Project: `D:\TandT website`. Stage 1 is approved (commit `1b429d1`). Read `docs/agent-brief.md` first. This file overrides it where they differ.

## How to run
- Do Stages 2, 3, 4 and 5 **without stopping for approval**. Stop only if continuing would mean inventing information or losing work.
- After each stage: `npm run build`, `npm test`, commit, and update `docs/progress.md` (done, next, open issues) so a fresh agent can resume.
- 19 tests already failed before Stage 1. No new failures are allowed. Update or replace tests for sections you redesign, so none of the 19 is left without a stated reason. Do not delete coverage just to pass.
- No new dependencies. Read Supabase with plain `fetch`.

## Product database (replaces the `products.json` plan in section 2)
I will supply `products.sql` and `products.json`. Put them in `database/products.sql` and `public/config/products.json`.
- The source of truth is a Supabase table `products`. `products.json` is the offline fallback.
- Add to `site.json` and its schema: `supabaseUrl` and `supabaseKey`, both `""` by default. Only the **publishable** key (`sb_publishable_...`) may go there. Reject any `sb_secret_` or `service_role` key.
- Request: `GET <supabaseUrl>/rest/v1/products?select=*&order=sort_order` with the header `apikey: <key>` and no `Authorization` header.
- Build time: fetch the table if configured and generate pages from it; otherwise use `products.json`. A failed fetch prints a warning and uses the fallback.
- In the browser: render the built HTML first, then refresh names, prices, images, descriptions and product list on shop and category pages from the database. On failure keep the built content, with no visible error.
- Product pages for **new** products appear after a rebuild. Until then, do not link to a page that does not exist. Document this in the README.
- Treat database text as untrusted: use `textContent`, escape it in generated HTML, and accept only `https:` image URLs.
- Add `npm run sync-products` to rewrite `products.json` from the database.

## Images and prices
- `image_url` is `null` for every product. **Leave images empty:** show a plain tinted box with the product name. Do not create placeholder SVG files and do not use the old images.
- `price: null` shows "Price on request". Do not guess a price.
- Where the landing animations need pictures (hero helix, About ring), draw the same plain name tiles on a canvas, and use `image_url` when present.

## Everything else
Follow `docs/agent-brief.md` for pages, enquiries, landing sections, clean-up and SEO. If an animation cannot be made to work after two attempts, use a static grid for that section, record it in `docs/progress.md`, and carry on.

## Final report
Real build and test output, remaining failures with reasons, screenshots or an explicit "not visually checked" for 360x640, 768x1024, 1366x768 and 1920x1080, and what I still have to supply.