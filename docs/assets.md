# Asset inventory

All third-party assets remain **unconfirmed** for public deployment until licences are verified.

## In use

| File | Used by | Status | Notes |
|---|---|---|---|
| `public/assets/fonts/Inter-latin.woff2` | `css/tokens.css` (display/mono fallback stack) | unconfirmed, replace or license before publishing | Confirm Inter licence/source before public deployment. |
| `public/assets/fonts/Inter-latin-ext.woff2` | `css/tokens.css` | unconfirmed, replace or license before publishing | Same as above. |
| `public/assets/fonts/InstrumentSans-latin.woff2` | `css/tokens.css` (body) | unconfirmed, replace or license before publishing | Confirm Instrument Sans licence/source before public deployment. |
| `public/assets/fonts/InstrumentSans-latin-ext.woff2` | `css/tokens.css` | unconfirmed, replace or license before publishing | Same as above. |
| `public/assets/fonts/Inter-OFL.txt` | licence reference | included | Keep with Inter font files if Inter is retained. |
| `public/assets/fonts/InstrumentSans-OFL.txt` | licence reference | included | Keep with Instrument Sans font files if retained. |

## Removed from working site

Old clone-era images and icons (client logos, showcase images, hero poster, problem icons) were removed from `public/assets/` and from the loader manifest. They remain only in git history if needed for reference.

## Product images

Product images are not bundled locally. Product `image_url` values come from product data (Supabase/`public/config/products.json`) and must be absolute `https:` URLs. Missing or invalid image URLs render as a plain tinted product-name tile (no placeholder image).
