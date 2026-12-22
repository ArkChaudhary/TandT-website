# Tusk and Turtle website: implementation brief

## 0. Context and rules

You are working in `D:\TandT website` (Windows). It is a Vite site using GSAP, Lenis and lazy Three.js. It began as a clone of another company's animated page. Turn it into the website of **Tusk and Turtle**, a seller of everyday products. Visitors browse products and send enquiries. **There is no cart, checkout, payment or login.** Do not use WordPress or WooCommerce.

Read first: `README.md`, `docs/` (spec, handover, decisions), `index.html`, `css/`, `js/`, `public/config/`, `tests/`.

Rules:
- Work one stage at a time. After each stage run `npm run build` and `npm test`, report the real output, commit, and **stop for approval**.
- Before stage 1, make sure the folder is a git repository and commit the current state.
- No new dependencies without asking. UTF-8 without BOM. Colour literals only in `css/tokens.css`.
- Never invent prices, product specifications, reviews, statistics, addresses or policy terms. Use the placeholders given here.
- Keep reduced-motion and no-JavaScript behaviour working: all content must be readable.
- If the code does not match this brief, or something is missing, ask.

## 1. Design reference

`docs/reference/Catalog.html` and `docs/reference/Product_preview.html` are saved WordPress demo pages. Use them **only for look and layout**. Do not copy their code, images, logo, text or scripts. Keep them out of `public/` and add `docs/reference/` to `.gitignore` (one contains saved admin-session markup).

Tokens to set in `css/tokens.css` (light theme):

| Use | Value |
|---|---|
| Page background | `#ffffff` |
| Tint background | `#ecf4d3` |
| Accent (decoration, large shapes) | `#88ad35` |
| Accent hover / links on large text | `#698927` |
| Button and small link colour, with white button text | `#55701f` |
| Headings / body text | `#222222` / `#454545` |
| Borders | `#d1d1d1` |
| Dark band (final call to action only) | `#001219` |

Fonts: **Inter** (headings) and **Instrument Sans** (body), self-hosted `woff2` under `public/assets/fonts/` with their OFL licence files. If you cannot download them, ask me to add them.

Logo: the text "Tusk & Turtle" set in Inter. The company name in copy is "Tusk and Turtle".

## 2. Single sources of data

`public/config/site.json`: add (and update its schema)
- `company`: `Tusk and Turtle`
- `email`: `tuskandturtle@gmail.com`
- `phone`: `+91 9898987858`
- `whatsapp`: `919898987858`
- `siteUrl`: `""` (domain not chosen yet)

`public/config/products.json`: one entry per product with `slug`, `name`, `category`, `price` (number or `null`), `image`, `description` (`""`), `featured` (boolean), `sku` (`TT-001` onward).

| Category | Products |
|---|---|
| Home & Kitchen (`home-kitchen`) | Brass Diya*, Copper Ball, Akhand Diya |
| Kitchen (`kitchen`) | Soup Spoon, Combo Spoon, Measuring Jar, Carafe*, Glass Straw Set, Insulated Lunch Bag, Candy Jar, Dessert Soup Spoon, Lion Whiskey Glass, Noodle Spoon |
| Cleaning (`cleaning`) | Wooden Utensil Brush*, Scrubber with Handle, Reusable Wipes, Utensil Brush with Handle |
| Home Decor (`home-decor`) | Loban Daan* |
| Puja (`puja`) | Loota |
| Personal Care (`personal-care`) | Kids Mini Hair Brush, Brown Massager*, Wooden Back Scrubber, Lava Pumice Stone, Beard Brush (Stiff Bristle), White Massager |
| Pet (`pet`) | Cat Hair Brush |
| Bags (`bags`) | Cross Shoulder Moon Bag*, Cat Bag, PU Cross Body Bag (Unisex) |

That is 29 products. `*` = `featured: true`. Slugs are the lower-case hyphenated name.

- `price: null` displays **"Price on request"**. A number displays as `₹` with Indian digit grouping.
- Images: photos are not available yet. Write `scripts/make-placeholders.mjs` to create one labelled SVG per product (with `width` and `height` set) in `public/assets/products/`. Replacing an image must only need a change in `products.json`.
- Empty descriptions hide the description block.

## 3. Pages and build

| URL | Content |
|---|---|
| `/` | Animated landing page |
| `/shop/` | All products: search, category filter, price sort |
| `/category/<slug>/` | Same grid, one category |
| `/product/<slug>/` | Image, name, category, price, two enquiry buttons, related products |
| `/bulk-orders/` | How it works, bulk enquiry form |
| `/about/`, `/contact/` | About text; contact details and form |
| `/shipping-returns/`, `/privacy-policy/`, `/terms-and-conditions/` | Headings and "Draft: content to follow" |
| `404.html` | Link back to Home and Shop |

- Keep shared header and footer in one place (`templates/`), inserted with a small local Vite plugin.
- Generate shop, category and product pages from `products.json` with a script run automatically before `dev` and `build`. Product cards must be in the HTML, not added only by JavaScript. Git-ignore generated files.
- Configure every page as a Vite build input, following the installed Vite version's documentation.
- `js/main.js` stays the landing-page entry. Other pages get a small `js/page.js` that does not load Lenis scenes or Three.js.
- Header: logo, Home, Shop, About, Contact, and a highlighted Bulk Orders button. Add an accessible menu button on mobile.
- Footer: short description, page links, categories, policy links, email (`mailto:`), phone (`tel:`), WhatsApp link.

## 4. Enquiries

There is no server, so **never show "message sent"**.
- On submit, validate, then offer **Send on WhatsApp** (`https://wa.me/<whatsapp>?text=...`) and **Send by email** (`mailto:`) with an encoded, prefilled message. Tell the visitor to press send in the app that opens. Keep the email address and number visible as a fallback.
- Keep the honeypot and accessible validation. Add this as a `handoff` mode in `contact-form.js` and the schema; keep `live` mode for a later form service.
- Contact form: name, email or phone (at least one), message.
- Bulk form: name, business name (optional), customer type (Retailer, Reseller, Business, Institution, Individual, Other), email, phone, delivery location, additional details, and product rows each with a quantity (whole number, 1 or more).
- Product buttons: **Enquire to Order** goes to `/contact/?product=<slug>`; **Request Bulk Pricing** goes to `/bulk-orders/?product=<slug>`. Both prefill. Ignore unknown slugs.
- Enquiry list: "Add to enquiry" on cards and product pages, stored in `localStorage` (in try/catch), with a header count. The bulk page shows it with editable quantities and remove buttons.
- If a message is too long for a link (over about 1,500 characters encoded), provide a "Copy message" button instead.

## 5. Landing page

Keep the animation engine. Change markup, CSS and JSON configs.

| Order | Section | Animation | Content |
|---|---|---|---|
| 1 | `#intro` | Image helix (`hero.json`) with product images | "Everyday essentials. Better value." / "Practical products for your home, kitchen and everyday needs. Browse, then contact us directly." Buttons: Explore Products (`/shop/`), Bulk Enquiries (`/bulk-orders/`) |
| 2 | `#problem`, rename `#categories` | Existing card entrance | "Products for everyday needs." Seven linked tiles: Home & Kitchen, Kitchen, Cleaning, Home Decor & Puja (links to `/category/home-decor/`, and that page also lists Puja), Personal Care, Bags, Pet. 4 columns desktop, 2 mobile |
| 3 | `#solution`, rename `#featured` | Keep rolling words ("BRASS / KITCHEN / CLEANING / CARE / BAGS / & MORE"). Replace orbit with a `fromTo` fly-in that **ends in a still grid** | Six featured products, whole card clickable, then "View All Products". 3x2 desktop, 2x3 mobile |
| 4 | `#investment`, rename `#why-us` | Existing fade/blur | "A simpler way to buy everyday products." A diverse collection; Talk to us directly; Bulk purchasing |
| 5 | `#why-me`, rename `#about` | 3D ring with product images | "A direct connection to everyday products." One paragraph: an independent seller of everyday essentials serving individual and bulk buyers |
| 6 | new `#bulk` | Simple `fromTo` reveal | "Buying in bulk? Let's talk." Browse, choose, send quantities, receive a quotation. "Request a Quote" |
| 7 | `#get-started`, rename `#contact-cta` | Heat effect on the dark band, recoloured greens | "Found something you need?" Explore Catalogue, Contact Us |
| 8 | footer | none | Shared footer |

When renaming IDs, update every matching config, selector, scene file and test. Also:
- Adapt the fog, vignette and veil effects to the light theme. `scene-why-me.js` has hard-coded dark gradient colours; move them to tokens.
- No card may be clipped at 360x640, 768x1024, 1366x768 or 1920x1080.
- Clickable cards must not move once settled, and must be reachable by keyboard.

## 6. Clean-up before launch

- Remove "Grilled Pixels", "Adam Roberts", the $2,500 pricing, the client logos and the original icons, images and fonts, including their entries in `index.html`, the loader, `assets.json`, scene configs, README, `package.json` and docs. Old files stay only in git history; tell me that they are still there.
- Add per-page titles and descriptions, Open Graph tags and Product structured data (include price only when set). Generate `sitemap.xml` only when `siteUrl` is set.
- Update `docs/assets.md`, the spec and decisions.

## Stages

1. Tokens, fonts, logo, shared header and footer, multi-page build.
2. `products.json`, placeholders, shop, category and product pages.
3. Enquiry forms, prefill and enquiry list.
4. Landing page sections and animations.
5. Clean-up, legal drafts, SEO, updated tests.

Tests to add: every product has a working page; search, filter and sort; prefill; enquiry list; generated WhatsApp and email links; no old brand text in the built output; no horizontal scroll at the four sizes above.