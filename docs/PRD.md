# PRD v2: Grilled Pixels Website Rebuild

## 1. Objective
Rebuild the Grilled Pixels showcase site as an independent, configuration-driven website in `D:\site\Clone`, using the saved files and the live site as **reference only**. Reach visual and behavioural parity first, then add features.

Assumption: the owner of this project owns the Grilled Pixels content or has permission to reuse it. Confirm this (and font and image licences) before any public deployment.

## 2. Reference material (read-only, all under `D:\site`)
| Path | What it is (verify in P0) |
|---|---|
| `ecommerce\index.html` | Saved page: structure, copy, initial states |
| `_next\static\chunks\` | Next.js JS and CSS. CSS gives design tokens; JS gives clues to timings |
| `_next\static\media\` | Fonts, images and other media |
| `reference-live\` | Three chunks with the same names as files in `chunks`; probably unmodified copies |
| `_vendor\` | `embed.js`, `unicornStudio.umd.*.js`: the site probably uses Unicorn Studio (WebGL) |
| `cursor-trail.json` | Possibly a WebGL scene or cursor effect definition |
| `icon_*.png` (5 files) | Probably cards in "The Problem" |

`1c6f03684e000bfd.js` has `.backup` and `.broken-attempt` siblings, so it was edited at some point. Do not treat it as pristine.

## 3. Sections
Intro, The Problem, The Solution, Investment, Why Me, Get Started.

## 4. Stack
- Vanilla HTML, CSS, JavaScript (ES modules), built with Vite
- GSAP with ScrollTrigger and SplitText
- Lenis for smooth scrolling
- Three.js for 3D, if P0 shows it is needed
- Ajv for JSON config validation
- Playwright for screenshots and smoke tests
- Git

No Next.js runtime, no requests to the original deployment, no copied chunk code.

**Open decision:** if the hero or cursor effect turns out to be a Unicorn Studio scene, choose between (a) rebuilding it in Three.js or plain canvas (default, independent) and (b) loading the Unicorn runtime (faster and closer, but a third-party dependency with its own licence).

## 5. Architecture
- HTML: structure and content
- CSS: layout, tokens, visual states
- JSON: what animates, when, and with what values
- JavaScript: how it animates

All animation goes through one engine. Sections never ship their own animation code; a new behaviour becomes a new engine type.

```
Clone/
  index.html
  vite.config.js
  public/
    config/        site.json, assets.json, animations/*.json, scenes/*.json, schema/
    assets/        images/ icons/ fonts/ media/
  src/
    main.js
    styles/        tokens, base, layout, components, responsive
    core/          config-loader, animation-engine, asset-loader, events
    controllers/   loader, scroll, navigation, scene
    components/    contact-form, cursor-trail, debug-panel
  docs/            PRD, asset-inventory, animation-map, decisions, progress, testing
  tests/
```

## 6. Core requirements (parity)
| ID | Requirement | Acceptance check |
|---|---|---|
| FR-01 | Six sections, semantic HTML | All present, in order |
| FR-02 | Navigation with active state | Click and scroll both update it |
| FR-03 | Loader driven by real asset status | Completes, or releases the page after a timeout |
| FR-04 | Hero visual and 3D or WebGL effect | Renders, resizes, has a static fallback |
| FR-05 | Scroll-triggered sequences | Correct in both scroll directions |
| FR-06 | Line and word text reveals | Re-split correctly on resize |
| FR-07 | Card movement, rotation, opacity, stagger | Values come from JSON |
| FR-08 | Section entrance and exit effects | Match the animation map |
| FR-09 | Responsive at 390, 768, 1440 px | No horizontal scroll |
| FR-10 | Contact form | Validation, sending, success, error states |
| FR-11 | Scene settings in JSON | Editing JSON changes the scene |
| FR-12 | Reduced motion | All content visible without motion |

## 7. Added features (after parity)
**Developer tools**
- F-01: `?debug=1` panel: FPS, active section, loaded assets, config errors, ScrollTrigger markers
- F-02: Replay any animation by ID and scrub its progress from the panel
- F-03: Reload on config change; errors name the file and field
- F-04: Screenshot comparison against the reference at the three widths
- F-05: Smoke tests and a GitHub Actions workflow

**Visitor experience**
- F-06: Motion on/off toggle, remembered in `localStorage`
- F-07: Scroll progress bar
- F-08: Deep links per section and working back button
- F-09: Keyboard section navigation, skip link, visible focus
- F-10: Adaptive 3D quality when FPS drops; pause when off screen or tab hidden
- F-11: Cursor trail (desktop pointer only)

**Production**
- F-12: SEO and social meta tags, sitemap, robots.txt, 404 page
- F-13: Form submit adapter with mock mode, honeypot spam trap, configurable endpoint
- F-14: Performance budget in CI
- F-15: Analytics event hook, off by default, sends nothing until configured

**Backlog, only if wanted:** light/dark theme, multi-language content from JSON, content editor, offline support, real ecommerce flow (catalogue, cart, payments).

## 8. Non-functional targets
- Lighthouse on a production build: Performance ≥ 85 mobile, Accessibility ≥ 95
- Initial JS excluding 3D: ≤ 200 KB gzipped; 3D code loaded on demand
- No console errors, no failed requests
- Current Chrome, Edge, Firefox, Safari

## 9. Phases
| Phase | Work | Done when |
|---|---|---|
| P0 | Inventory, run reference, screenshots, animation map | Every section and interaction is documented |
| P1 | Project setup, static responsive page | Matches screenshots without animation |
| P2 | Config schema, loader, engine | One JSON-driven animation works |
| P3 | Asset loader | Missing asset is reported and page still opens |
| P4 | Section animations (Problem first) | All six match the map |
| P5 | Lenis and navigation | Scroll, triggers and active state stay in sync |
| P6 | 3D and cursor effects | Renders with fallback |
| P7 | Contact form, added features | Each feature passes its check |
| P8 | QA and optimisation | Section 8 targets met |

P6 and the contact form can run in parallel with P4 and P5.

## 10. Risks
| Risk | Safeguard |
|---|---|
| Saved page does not run correctly | Compare with the live site |
| Motion cannot be recovered from a snapshot | Record the live site; mark guessed values as estimated |
| Unicorn scene cannot be rebuilt exactly | Take the open decision early; accept a visual approximation |
| Lower-capability agent drifts from the plan | Small tasks, done checks, stop conditions, commits |