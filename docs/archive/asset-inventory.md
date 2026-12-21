Archived 2026-12-21: clone phase. Paths and instructions here are out of date.

# Asset inventory (P0, T2)

Reference root: `D:\site` (read-only). Clone root: `D:\site\Clone`.

## Hash comparison: `reference-live` vs `_next\static\chunks`

`Get-FileHash -Algorithm SHA256`:

| File | reference-live SHA256 | chunks SHA256 | Match? |
|---|---|---|---|
| `1c6f03684e000bfd.js` | `5F96B413F4CCE4C0BDBE0C9CB4116E13C3402A02F76DCCA0CC8C550E39BAB894` | `45E3F7FB3303D2212F33A7B0DD7EDB559EB5427C4284CDA0A0DD8500891417D0` | NO. Live copy equals `chunks\1c6f03684e000bfd.js.backup` (`5F96...`); current chunk equals `.broken-attempt` (`45E3...`). Treat current chunk as edited / not pristine. |
| `63ccaffdc0b18825.js` | `04AA27AA84C72D5D23BA517234302D507CA03CCD11FC99BAAD901736E2273C8E` | same | YES |
| `b1963cf55a661242.js` | `B7B8D607B8DE40158FB6E51F5DC308306727E5097170C1B060235173B68472B8` | same | YES |

## What the special files do (observed)

- `cursor-trail.json`: Unicorn Studio scene definition (top-level keys `history`, `options`, `version`, `id`). `history` contains three effects: `gradient`, `mouseDraw`, `pixelate`, with compiled WebGL fragment/vertex shaders. It is a cursor/mouse trail effect source, not a runtime.
- `_vendor\embed.js`: Cal.com booking embed script. Header references `cal-ai-agent-instructions`, `[data-cal-link]`, `[data-cal-booking-path]` and Cal API paths. The page uses `data-cal-link="grilledpixels/30min"` on the Schedule a Call buttons.
- `_vendor\js`: Google Tag Manager container loader (`Copyright 2012 Google Inc.`, `resource.version 2`, macros/tags for GTM). Analytics only; no visual role.
- `_vendor\unicornStudio.umd.8d7f08a7.js`: Unicorn Studio runtime loaded by a `<script src="/_vendor/unicornStudio.umd.8d7f08a7.js">` at the end of `ecommerce\index.html`. Renders WebGL scenes; a `<section id="unicorn">` with `data-scene-id="85bdfaea-c0c7-47e2-9c76-387df3d43f88"` exists in the saved HTML.

## Files outside `Clone` (full inventory)

Types are inferred from extension/content. "Used by" is observed from HTML references where available; `UNKNOWN` where the reference only shows a hashed chunk with no explicit section. Reuse is a decision for the clone: `yes` = copy/recreate, `no` = reference only, `conditional` = needs approval or replacement.

| Path (relative to D:\site) | Type | Used by | Reuse |
|---|---|---|---|
| `_next\static\chunks\0260d5c04a03c406.js` | Next.js JS chunk | UNKNOWN (loaded by page) | no |
| `_next\static\chunks\0f504762c366cd1d.js` | Next.js JS chunk | UNKNOWN | no |
| `_next\static\chunks\1627bf2f54f2038d.js` | Next.js JS chunk | UNKNOWN | no |
| `_next\static\chunks\1c6f03684e000bfd.js` | Next.js JS chunk (edited; equals `.broken-attempt`) | behaviour clues only | no |
| `_next\static\chunks\1c6f03684e000bfd.js.backup` | Backup JS chunk (equals reference-live copy) | behaviour clues only | no |
| `_next\static\chunks\1c6f03684e000bfd.js.broken-attempt` | Broken-attempt JS chunk (equals current) | do not trust | no |
| `_next\static\chunks\23e81395fcd6e963.js` | Next.js JS chunk | UNKNOWN | no |
| `_next\static\chunks\3dc7127d80fb1ad6.js` | Next.js JS chunk | UNKNOWN | no |
| `_next\static\chunks\48d69c1b4b466ea0.js` | Next.js JS chunk | UNKNOWN | no |
| `_next\static\chunks\56ef26cf59ad42e4.js` | Next.js JS chunk | UNKNOWN | no |
| `_next\static\chunks\5ddbffe3a365ea92.js` | Next.js JS chunk | UNKNOWN | no |
| `_next\static\chunks\63ccaffdc0b18825.js` | Next.js JS chunk | UNKNOWN | no |
| `_next\static\chunks\69be39811437728d.js` | Next.js JS chunk | UNKNOWN | no |
| `_next\static\chunks\73d5b3d8275b50eb.js` | Next.js JS chunk | UNKNOWN | no |
| `_next\static\chunks\805b0a308dadbb46.js` | Next.js JS chunk | UNKNOWN | no |
| `_next\static\chunks\81c36abf9c6e4dad.js` | Next.js JS chunk | UNKNOWN | no |
| `_next\static\chunks\8ab6c2813e7dbe45.js` | Next.js JS chunk | UNKNOWN | no |
| `_next\static\chunks\97484b9c41b91670.js` | Next.js JS chunk | UNKNOWN | no |
| `_next\static\chunks\9c62f6e740f0cf7d.js` | Next.js JS chunk | UNKNOWN | no |
| `_next\static\chunks\9c7c5d383596db62.js` | Next.js JS chunk | UNKNOWN | no |
| `_next\static\chunks\9f2bb0c48386ea27.js` | Next.js JS chunk | UNKNOWN | no |
| `_next\static\chunks\a2128ee2855484d1.js` | Next.js JS chunk | UNKNOWN | no |
| `_next\static\chunks\a6dad97d9634a72d.js` | Next.js JS chunk | UNKNOWN | no |
| `_next\static\chunks\ab544e0a5bb1583e.js` | Next.js JS chunk | UNKNOWN | no |
| `_next\static\chunks\afdc74784cb0a780.js` | Next.js JS chunk | UNKNOWN | no |
| `_next\static\chunks\b1963cf55a661242.js` | Next.js JS chunk | UNKNOWN | no |
| `_next\static\chunks\b317d72a89751ea8.js` | Next.js JS chunk | UNKNOWN | no |
| `_next\static\chunks\b7f414347eecff66.js` | Next.js JS chunk | UNKNOWN | no |
| `_next\static\chunks\b89f16516982ade0.css` | Next.js CSS chunk | global styles / tokens | reference for tokens |
| `_next\static\chunks\bbbe29af69cd5049.js` | Next.js JS chunk | UNKNOWN | no |
| `_next\static\chunks\bd8ab92716ae2681.js` | Next.js JS chunk | UNKNOWN | no |
| `_next\static\chunks\ce008d831be750fa.js` | Next.js JS chunk | UNKNOWN | no |
| `_next\static\chunks\d2be314c3ece3fbe.js` | Next.js JS chunk | UNKNOWN | no |
| `_next\static\chunks\e48638ccd746d3d5.css` | Next.js CSS chunk | global styles / tokens | reference for tokens |
| `_next\static\chunks\e58a2bf8b26df379.js` | Next.js JS chunk (2.2 MB, likely framework) | framework | no |
| `_next\static\chunks\ed883ddbfd0f372e.js` | Next.js JS chunk | UNKNOWN | no |
| `_next\static\chunks\f25331da47a06bc5.css` | Next.js CSS chunk | global styles / tokens | reference for tokens |
| `_next\static\chunks\fef6e8be479b0632.js` | Next.js JS chunk | UNKNOWN | no |
| `_next\static\chunks\ff1a16fafef87110.js` | Next.js JS chunk | UNKNOWN | no |
| `_next\static\chunks\turbopack-c449ca23e56f3f5e.js` | Turbopack runtime | dev runtime | no |
| `_vendor\embed.js` | JS: Cal.com booking embed | Get Started / Schedule a Call buttons | conditional (needs endpoint decision) |
| `_vendor\js` | JS: Google Tag Manager loader | analytics globally | conditional (F-15 off by default) |
| `_vendor\unicornStudio.umd.8d7f08a7.js` | JS: Unicorn Studio WebGL runtime | hero/intro, why-me canvas area | conditional (T4 decision) |
| `cursor-trail.json` | JSON: Unicorn scene (gradient + mouseDraw + pixelate) | cursor / hero visual | conditional (T4 decision) |
| `ecommerce\index.html` | HTML: saved page | all six sections | reference only (copy text/structure, not code) |
| `icon_checkoutfriction.png` | PNG image | Problem card | yes -> `public/assets/icons/icon-checkout-friction.png` |
| `icon_mobile_ux.png` | PNG image | Problem card | yes -> `public/assets/icons/icon-mobile-ux.png` |
| `icon_product_page.png` | PNG image | Problem card | yes -> `public/assets/icons/icon-product-page.png` |
| `icon_stores.png` | PNG image | Problem card | yes -> `public/assets/icons/icon-stores.png` |
| `icon_traffic.png` | PNG image | Problem card | yes -> `public/assets/icons/icon-traffic.png` |
| `reference-live\1c6f03684e000bfd.js` | JS chunk (live copy, equals backup) | behaviour clues | no |
| `reference-live\63ccaffdc0b18825.js` | JS chunk (live copy) | behaviour clues | no |
| `reference-live\b1963cf55a661242.js` | JS chunk (live copy) | behaviour clues | no |

### Media referenced by HTML but absent from the saved filesystem

`Get-ChildItem -Recurse D:\site\_next\static` shows no `media` directory. The saved `ecommerce\index.html` references these fonts; files are **not present locally**, so they cannot be copied from the reference. They are listed here because they are media files referenced by the reference.

| Referenced path | Type | Used by | Reuse |
|---|---|---|---|
| `/_next/static/media/AtHaussMono_Medium-s.p.1c9149d6.woff2` | font | global mono | UNKNOWN (file missing) |
| `/_next/static/media/AtHaussMono_Regular-s.p.aee370f1.woff2` | font | global mono | UNKNOWN (file missing) |
| `/_next/static/media/TronicaMono_Regular-s.p.55332ede.woff2` | font | global mono | UNKNOWN (file missing) |
| `/_next/static/media/UntitledSans_Bold-s.p.e6f0b14d.woff2` | font | global sans | UNKNOWN (file missing) |
| `/_next/static/media/UntitledSans_Medium-s.p.9652517b.woff2` | font | global sans | UNKNOWN (file missing) |
| `/_next/static/media/UntitledSans_Regular-s.p.babd8302.woff2` | font | global sans | UNKNOWN (file missing) |
| `/_next/static/media/UntitledSans_RegularItalic-s.p.a02ab60b.woff2` | font | global sans italic | UNKNOWN (file missing) |

## Old -> new names copied in T6

The seven font files were absent locally, so they were downloaded from the live site (`https://www.grilledpixels.com/_next/static/media/...`) into `public\assets\fonts\`. Rights to fonts/images are **not confirmed**; confirm before any public deployment.

| Old reference path/name | New path in `Clone` | Source |
|---|---|---|
| `icon_traffic.png` | `public/assets/icons/traffic.png` | local reference root |
| `icon_product_page.png` | `public/assets/icons/product-page.png` | local reference root |
| `icon_checkoutfriction.png` | `public/assets/icons/checkout-friction.png` | local reference root |
| `icon_stores.png` | `public/assets/icons/stores.png` | local reference root |
| `icon_mobile_ux.png` | `public/assets/icons/mobile-ux.png` | local reference root |
| `/_next/static/media/UntitledSans_Regular-s.p.babd8302.woff2` | `public/assets/fonts/untitled-sans-regular.woff2` | live site |
| `/_next/static/media/UntitledSans_RegularItalic-s.p.a02ab60b.woff2` | `public/assets/fonts/untitled-sans-italic.woff2` | live site |
| `/_next/static/media/UntitledSans_Medium-s.p.9652517b.woff2` | `public/assets/fonts/untitled-sans-medium.woff2` | live site |
| `/_next/static/media/UntitledSans_Bold-s.p.e6f0b14d.woff2` | `public/assets/fonts/untitled-sans-bold.woff2` | live site |
| `/_next/static/media/TronicaMono_Regular-s.p.55332ede.woff2` | `public/assets/fonts/tronica-mono-regular.woff2` | live site |
| `/_next/static/media/AtHaussMono_Regular-s.p.aee370f1.woff2` | `public/assets/fonts/at-hauss-mono-regular.woff2` | live site |
| `/_next/static/media/AtHaussMono_Medium-s.p.1c9149d6.woff2` | `public/assets/fonts/at-hauss-mono-medium.woff2` | live site |
| `/logos/urbanjungle.png` | `public/assets/images/urbanjungle.png` | live site |
| `/logos/halfords.png` | `public/assets/images/halfords.png` | live site |
| `/logos/missguided.png` | `public/assets/images/missguided.png` | live site |
| `/logos/cooplands.png` | `public/assets/images/cooplands.png` | live site |
| `/logos/maria-akerberg.png` | `public/assets/images/maria-akerberg.png` | live site |
| `/logos/pyb.png` | `public/assets/images/pyb.png` | live site |
| `/helix/ecommerce-gamermerch.png` | `public/assets/images/ecommerce-gamermerch.png` | live site |
| `/helix/ecommerce-mariaakerberg-home.png` | `public/assets/images/ecommerce-mariaakerberg-home.png` | live site |
| `/helix/ecommerce-mariaakerberg.png` | `public/assets/images/ecommerce-mariaakerberg.png` | live site |
| `/helix/ecommerce-mos.png` | `public/assets/images/ecommerce-mos.png` | live site |
| `/helix/ecommerce-photoscoper.png` | `public/assets/images/ecommerce-photoscoper.png` | live site |
| `/helix/ecommerce-pyb.png` | `public/assets/images/ecommerce-pyb.png` | live site |
| `/helix/ecommerce-retreats.png` | `public/assets/images/ecommerce-retreats.png` | live site |
| `/helix/ecommerce-studio713.png` | `public/assets/images/ecommerce-studio713.png` | live site |
| `/helix/ecommerce-uj-cart.png` | `public/assets/images/ecommerce-uj-cart.png` | live site |
| `/helix/ecommerce-uj.png` | `public/assets/images/ecommerce-uj.png` | live site |
| Mux thumbnail `vOaoj5vWSqs3lYRsjzAg2F8KK7TGpf3OtjSG01vfhYVc` | `public/assets/images/hero-poster.webp` | live site |

## CHECK

Every file found by `Get-ChildItem -Recurse -File D:\site` outside `Clone` is listed above. Every media file and icon (local PNGs plus referenced fonts) has an entry. Hash comparison done with `Get-FileHash`; results recorded. Needs follow-up in T3/T6: live URL for comparison and font file availability.
Archived 2026-12-21: clone phase. Paths and instructions here are out of date.

