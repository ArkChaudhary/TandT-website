# Template Specification

## 1. Objective

Provide a reusable, configuration-driven single-page foundation for the owner's website, preserving static/no-Javascript behaviour and optional scroll/Three.js enhancements.

## 2. Template scope

The template includes six semantic sections, config-driven GSAP animation, Lenis smooth scrolling, lazy-loaded Three.js scenes, a native-dialog contact form and Playwright regression coverage.

## 5. Architecture

- HTML defines content and fallback markup.
- `css/` defines tokens, layout and presentation.
- `public/config/` defines runtime animation, asset and scene configuration.
- `js/` implements boot, loading, scrolling, animation and scene behaviour.

```text
css/tokens.css
css/base.css
css/sections.css
css/dialog.css
js/main.js
js/animations.js
js/loading.js
js/scenes.js
js/scene-helpers.js
js/scene-hero.js
js/scene-why-me.js
js/scene-get-started.js
js/contact-form.js
```

## 6. Behaviour

Reduced motion follows OS preferences and may be overridden by URL flags. Static mode does not import scene modules. Full mode lazy-loads scene modules and Three.js. The contact form is mock-mode by default.

## 7. Motion

Animation values live in `public/config/animations/`; scene values live in `public/config/scenes/`.

## 8. Assets

Asset metadata is in `public/config/assets.json`; fonts, icons and images are under `public/assets/`.

## 9. Testing

Playwright tests cover static/full modes, layout, configuration, scenes and form behaviour.

## 11. Configuration

- `public/config/manifest.json`: animation manifest
- `public/config/assets.json`: asset manifest
- `public/config/site.json`: site/form configuration
- `public/config/scenes/*.json`: Three.js scene configuration
- `public/config/animations/*.json`: animation configuration

## 12. Status

The template foundation is implemented. Clone-era records are archived under `docs/archive/`.

## 13. Roadmap

1. Separate content from structure (copy into a config or clearly marked blocks).
2. Replace brand assets with neutral placeholders; fill in `docs/assets.md`.
3. D-21: configurable base path, no hard-coded `/assets` or `/config`.
4. D-20: keep Ajv out of the production bundle.
5. Cursor trail and loader transition; debug panel and motion toggle.
6. Production: SEO, 404, CI, performance budget.
7. Guide: "Adding a section".

## 14. Known issues

- D-20: Ajv should remain isolated from the production runtime bundle.
- D-21: absolute `/assets` and `/config` paths prevent configurable base-path deployments.
- D-23: JSON hot reload is implemented and closed after M1.

## 15. Standing decisions

- No Unicorn runtime.
- Contact form uses mock mode with a configurable endpoint.
- "Schedule a Call" opens the native contact dialog; `href="#get-started"` remains the no-Javascript fallback.
