# TandT Website

Configuration-driven, scroll-animated single-page site foundation built with Vite, GSAP, Lenis and lazy-loaded Three.js.

## Requirements

- Node.js 20.19+

## Quick start

```bash
npm install
npm run dev
npm run build
npm test
```

## Architecture

- `index.html`: content structure and semantic markup
- `css/tokens.css`: colours, fonts and design tokens
- `css/base.css`, `css/sections.css`, `css/dialog.css`: layout and component styling
- `public/config/*.json`: animation, scene and site configuration
- `js/`: boot, scroll, animation engine, loaders and scene controllers

## Folder map

```text
css/
js/
public/
  assets/
  config/
    animations/
    scenes/
    schema/
tests/
docs/
index.html
vite.config.js
```

## Customisation

- Add or replace copy in `index.html`.
- Change colours and fonts in `css/tokens.css`.
- Change scroll animation values in `public/config/animations/`.
- Change Three.js scene values in `public/config/scenes/`.
- Change contact-form behaviour and copy in `public/config/site.json`.

## URL flags

- `?motion=0`: force reduced-motion/static behaviour
- `?motion=1`: force motion on
- `?debug=1`: enable debug diagnostics
- `?formfail=1`: force the contact form error state for testing

## Before you publish

- Replace brand copy.
- Replace logos and brand assets.
- Replace or licence fonts and images.
- Confirm all third-party licences.
