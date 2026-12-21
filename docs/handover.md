# Handover

## 1. Repository role

This repository is the template/foundation for the owner's site. Clone-phase evidence and progress records are archived under `docs/archive/`.

## Operating rules

- Use UTF-8 files without BOM.
- Keep colour literals in `css/tokens.css`.
- Do not add dependencies or alter copy, animation values or brand assets without explicit direction.
- Prefer existing build and Playwright commands for verification.
- Report commands and real output, including build sizes and test counts.

## Report format

Report changed files and purpose, verification commands and real output, pass/fail counts, and remaining open decisions or unverified items.

## Flat file map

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
public/config/
public/assets/
tests/
docs/
```

## Roadmap

1. Separate content from structure (copy into a config or clearly marked blocks).
2. Replace brand assets with neutral placeholders; fill in `docs/assets.md`.
3. D-21: configurable base path, no hard-coded `/assets` or `/config`.
4. D-20: keep Ajv out of the production bundle.
5. Cursor trail and loader transition; debug panel and motion toggle.
6. Production: SEO, 404, CI, performance budget.
7. Guide: "Adding a section".
