# PRD v3: Grilled Pixels Website Rebuild

Replaces `docs/PRD.md` (v2). Any other copy of the PRD (for example a v1 copy outside the repo) is obsolete.

## 0. What changed from v2

- Status updated: T1-T12 were built, but an independent review of the code found defects the earlier self-checks missed. These are logged in section 14 and fixed by remediation tasks R0-R6 BEFORE any new feature work.
- New section 7: two layout modes (static and full). Reduced motion, no-JS and JS failure all use the static layout.
- New section 8: engine contract (adds `window`, lazy values, strict error reporting).
- New section 9: definition of done. A task is not done without a saved automated test.
- Task plan rewritten (section 13). Unicorn and form-endpoint decisions recorded (section 15).

## 1. Objective

Rebuild the Grilled Pixels showcase site as an independent, configuration-driven website in `D:\site\Clone`, using the saved files and the live site as reference only. Reach visual and behavioural parity first, then add features. The project stays local-only until the open decisions in section 15 are settled.

Assumption: the project owner owns the Grilled Pixels content or has permission to reuse it. Font and image licences are unconfirmed. Confirm before any public deployment.

## 2. Reference material (read-only, all under `D:\site`)

| Path | What it is |
|---|---|
| `ecommerce\index.html` | Saved page. Trustworthy for copy, section order, initial states. Contains browser-extension and Cal.com artefacts. Do not repair it. |
| live site `https://www.grilledpixels.com/ecommerce/` | Trustworthy for current visuals and behaviour. Loads with no console errors. |
| `_next\static\chunks\1c6f03684e000bfd.js.backup` | The only trustworthy source of animation maths (identical to `reference-live\1c6f03684e000bfd.js`). The un-suffixed copy in `chunks` and `.broken-attempt` are NOT trustworthy. |
| other chunks, `reference-live\` | Behaviour clues only. Never copy code. |
| `_vendor\embed.js` | Cal.com booking embed. `_vendor\js` is Google Tag Manager. `_vendor\unicornStudio.umd.*.js` is the Unicorn Studio runtime (NOT to be used, see section 15). |
| `cursor-trail.json` | Unicorn Studio scene (gradient, mouseDraw, pixelate). Reference for the independent cursor rebuild. |
| `icon_*.png` | Problem-section card icons (already copied into `public/assets/icons/`). |

Fonts and images in `public/assets/` were downloaded from the live site (fonts were absent from the saved tree). Rights unconfirmed.

## 3. Sections

Intro, The Problem, The Solution, Investment, Why Me, Get Started.

## 4. Stack

- Vanilla HTML, CSS, JavaScript (ES modules), built with Vite
- GSAP with ScrollTrigger and SplitText
- Lenis for smooth scrolling
- Three.js for 3D, loaded on demand
- Ajv for JSON config validation (see NFR: production target is build/test-time validation)
- Playwright for screenshots and automated tests
- Git

No Next.js runtime, no requests to the original deployment, no copied chunk code, no Unicorn Studio runtime.

## 5. Architecture

- HTML: structure and content
- CSS: layout, tokens, visual states
- JSON: what animates, when, with what values
- JavaScript: how it animates

All animation goes through one engine (`src/core/animation-engine.js`). Sections never ship their own animation code; new behaviour becomes a new engine type.

```
Clone/
  index.html  vite.config.js  playwright.config.js
  public/
    config/        manifest.json, assets.json, animations/*.json, schema/*.json (later: site.json, scenes/*.json)
    assets/        images/ icons/ fonts/ (later: media/)
  src/
    main.js
    styles/        tokens, base, layout, components, responsive
    core/          config-loader, animation-engine, asset-loader
    controllers/   loader, scroll, navigation (later: scene)
    components/    (later: contact-form, cursor-trail, debug-panel)
  docs/            PRD, HANDOVER, asset-inventory, animation-map, decisions, progress, layout-diff, testing
  tests/           helpers.js and *.spec.js (Playwright)
```

Rules:
- Colour literals only in `src/styles/tokens.css`.
- 1rem = 10px (root font-size 62.5%).
- Breakpoints: mobile < 768, tablet 768-1023, desktop >= 1024.
- Values guessed rather than recovered from reference code carry `"estimated": true` in JSON and a note in `docs/animation-map.md`.
- Source files are UTF-8 without BOM.

## 6. Core requirements (parity)

| ID | Requirement | Acceptance check (must be an automated test unless marked visual) |
|---|---|---|
| FR-01 | Six sections, semantic HTML | All present, in order, with correct ids |
| FR-02 | Navigation with active state | Click and scroll both update active link; skip link moves focus to the target; modifier-clicks are not hijacked; one history entry per navigation |
| FR-03 | Loader driven by real asset status | Page opens when the manifest, the schema or any asset fails, and after the timeout. Progress starts at 0. Loader leaves the DOM when done |
| FR-04 | Hero visual and 3D or WebGL effect | Renders, resizes, has static fallback (visual + smoke test) |
| FR-05 | Scroll-triggered sequences | Values correct at sampled progress points in both scroll directions |
| FR-06 | Line and word text reveals | Re-split correctly on resize |
| FR-07 | Card movement, rotation, opacity, stagger | Values come from JSON; resize recomputes viewport-relative values |
| FR-08 | Section entrance and exit effects | Match `docs/animation-map.md` at sampled progress points |
| FR-09 | Responsive at 390, 768, 1440 px | No horizontal scroll; content inside the viewport where pinned (visual review by the owner) |
| FR-10 | Contact form | Validation, sending (mock mode), success, error states |
| FR-11 | Scene settings in JSON | Editing JSON changes the scene |
| FR-12 | Reduced motion | Static layout (section 7): all content visible, readable, non-overlapping, accessible, no smooth scrolling |

## 7. Layout modes (new)

The page has two layout modes, selected by `document.documentElement.dataset.motion`:

- **static (default, no attribute or any value other than `full`)**: used for reduced motion, no-JS, and any JS/boot failure.
  - Sections have `height: auto`; nothing is `position: sticky`; no tall empty scroll space.
  - Intro: poster as a background behind the heading, paragraph and button.
  - Problem: heading text, aside, then the 5 cards in a grid.
  - Solution: heading statement as normal visible text, the "Most will run..." copy, "I will...", then the 12 cards in a non-overlapping grid (1 column mobile, 2 tablet, 3 desktop).
  - Investment, Why Me, Get Started: normal flow, readable, `min-height` no more than 100svh.
  - Every piece of content is in the accessibility tree (no `aria-hidden` on real content).
- **full**: set by `main.js` immediately before `engine.init()` and ONLY when motion is allowed and boot succeeded. Enables the tall pinned scroll scenes (intro 500vh, problem 740vh, solution 760vh, investment 400vh, why-me and get-started 100vh) and the animations.

Motion preference is read once at load (`prefers-reduced-motion`, with the `?motion=1` / `?motion=0` developer override). On a change of the OS setting the page reloads.

## 8. Engine contract (new and changed)

Types: `fromTo`, `textReveal`, `sequence`, `stages`, plus new `orbit` (card orbit, see A-09).

Required behaviour:
- **Lazy values.** Viewport-relative keys (`xVw`, `yVh`) are evaluated through GSAP function-based values with `invalidateOnRefresh: true`, so they recompute on resize/refresh within the same breakpoint.
- **`trigger.window: [a, b]`** (0-1). The animation occupies only that fraction of the scrub range; before `a` it holds the `from` state, after `b` the `to` state. Per-item stagger is spread inside the window.
- **`transformPerspective`** is accepted as a normal numeric value (needed for `rotateX` on the Solution lines).
- **Strict errors.** A config whose `section` id does not exist is a config error (no silent fallback to `document`). A selector that matches nothing produces a warning naming the animation id and selector. Duplicate animation ids across files are a config error. Errors/warnings are collected in `window.__clone.configErrors` / `configWarnings` and logged with the file path.
- **Schema conditionals.** `type: stages` requires `stages`; `sequence` requires `steps`; `textReveal` requires `split`; `orbit` requires its parameter block.
- **Teardown.** The engine, scroll controller and navigation controller each expose `destroy()` that removes every listener, observer and ticker callback they added.

## 9. Definition of done (new)

A task is done only when ALL are true:
1. The change is implemented as specified.
2. A saved automated test (in `tests/`) covers each acceptance check, and `npm.cmd test` passes. Ad-hoc one-off browser checks do not count as evidence.
3. `npm.cmd run build` passes with no new warnings.
4. No console errors or warnings in the tested flows.
5. `docs/progress.md` has an honest row: what was changed, which test proves it, what was NOT verified (especially anything visual), open questions.
6. One git commit per task with message `<TaskID>: <summary>`.

Visual parity cannot be certified by an agent that cannot view images. Such items are listed under "needs owner visual review" with screenshot paths in `docs/clone-screenshots/`.

## 10. Added features (after parity and remediation)

**Developer tools**
- F-01: `?debug=1` panel: FPS, active section, loaded assets, config errors and warnings, ScrollTrigger markers
- F-02: Replay any animation by ID and scrub its progress from the panel
- F-03: Reload on config change; errors name the file and field (verify that the current Vite hook actually fires for files in `public/`)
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

**Backlog, only if wanted:** light/dark theme, multi-language content from JSON, content editor, offline support, real ecommerce flow.

## 11. Non-functional targets

- Lighthouse on a production build: Performance >= 85 mobile, Accessibility >= 95
- Initial JS excluding 3D <= 200 KB gzipped (currently about 92 KB); 3D code loaded on demand
- No console errors, no failed requests
- Works under a strict CSP: no runtime `eval`/`new Function`. Therefore Ajv schema validation runs in tests and at build time; the production bundle ships without Ajv (or validation is dev-only)
- Configurable base path (the live site lives under `/ecommerce/`); no hard-coded absolute `/assets` or `/config` paths in source
- Optional or unused assets must not gate the loader
- Current Chrome, Edge, Firefox, Safari

## 12. Status

| Phase | Status |
|---|---|
| P0 Reference analysis | Done (docs/asset-inventory.md, animation-map.md, decisions.md) |
| P1 Static responsive page | Built; layout defects D-06, D-07 open; static-mode layout missing (D-04) |
| P2 Config engine | Built; defects D-12, D-13 open |
| P3 Asset loader | Built; defects D-01 to D-03 open (blocker) |
| P4 Section animations | Built for Intro, Problem, Solution, Investment; D-08 to D-11 open. Why Me and Get Started have no animation by design (A-12, A-14) |
| P5 Lenis and navigation | Built (T12); defects D-14 to D-17 open |
| P6 3D and cursor | Hero, Why Me and Get Started Three.js scenes added on demand with fallback (T14a/T14b/T14c); independent cursor effect pending |
| P7 Form and added features | Not started |
| P8 QA and optimisation | Not started |

## 13. Task plan

Do tasks strictly in order. One task per session, one commit per task. Task cards with steps and done-checks are in `docs/HANDOVER.md`.

| Task | Scope | Fixes |
|---|---|---|
| R0 | Playwright harness, helpers, `npm test` runs; correct progress.md; encoding check | D-18, D-24 |
| R1 | Boot hardening and loader | D-01, D-02, D-03 |
| R2 | Navigation and scroll controller fixes, teardown | D-14 to D-17 |
| R3 | Static layout mode and accessibility of Solution content | D-04, D-05 |
| R4 | Intro poster placement; Solution on mobile | D-06, D-07, D-19 |
| R5 | Engine corrections and animation values vs the map | D-08 to D-13 |
| T13 | Contact form (mock mode, configurable endpoint) and the "Schedule a Call" CTA | D-22 |
| T14 | Three.js hero scene, Why Me canvas, Get Started heat canvas (A-01, A-11, A-13), loaded on demand with fallback | FR-04, FR-11 |
| T15 | Independent cursor trail (A-15) and pixelated loader transition (A-16) | F-11 |
| T16 | Added features F-01 to F-10 (debug panel, motion toggle, progress bar, adaptive 3D quality) | - |
| T17 | Production: SEO, 404, Ajv out of the bundle, base path, lazy optional assets, perf budget, CI | D-20, D-21, F-12 to F-15 |
| T18 | Final QA: three widths, four browsers, Lighthouse, console and network clean | Section 11 |

## 14. Defect register (from independent review after T12)

| ID | Defect | Task |
|---|---|---|
| D-01 | Boot can hang forever: assets schema fetch is outside the try in `loadAssets`; `main.js` has no `.catch` on `loadAssets` and no `finally` around init, so any throw leaves the full-screen loader up | R1 |
| D-02 | Loader shows 100% at first paint (total 0), shows "Ready" for timeout and failures alike, is injected by JS after first paint (flash of page), is never removed from the DOM, and 9 unused optional PNGs gate progress | R1 |
| D-03 | Fonts are "verified" with `fetch`, not `document.fonts.load`, so text can still swap after the loader leaves | R1 |
| D-04 | Reduced motion, no-JS or failed JS leaves 500-760vh empty sticky scenes and 12 Solution cards stacked in 6 slots (overlapping) | R3 |
| D-05 | Solution lines and cards are `aria-hidden`, so the content is invisible to assistive tech in every mode | R3 |
| D-06 | Intro poster likely sits beside the content (flex row) instead of behind it. Needs screenshot confirmation | R4 |
| D-07 | Mobile Solution: cards forced to `position: relative` inside a 100vh sticky box while the animation still offsets them by 122vh, so they probably never appear | R4 |
| D-08 | Problem words (A-04): map says reveal completes in the first 28% of scroll; config spreads it across 0-100% | R5 |
| D-09 | Problem wrapper (A-06): map says blur and scale apply in the 0.66-0.86 window; config fades opacity linearly across the whole section, dimming cards through their parent | R5 |
| D-10 | Solution cards (A-09): x profile is inverted versus the map (`sin(pi p)^1.25`, zero at the ends); stagger is computed per odd/even group so card pairs move together; map says 12 cards in sequence | R5 |
| D-11 | Solution lines (A-07): `rotateX` with no perspective, so it looks flat | R5 |
| D-12 | `xVw`/`yVh` are converted to pixels once per breakpoint, so they go stale on resize | R5 |
| D-13 | Silent config problems: missing section falls back to `document`, zero-target animations are silent, schema lacks type conditionals and duplicate-id checks, several `estimated` flags are wrong (for example `problem-words`) | R5 |
| D-14 | Reduced motion still smooth-scrolls (`scrollIntoView({behavior:'smooth'})` and `html { scroll-behavior: smooth }`) | R2 |
| D-15 | Skip link is broken: the global click handler `preventDefault()`s all in-page anchors and never moves focus | R2 |
| D-16 | Nav: active state and hash are rewritten for every section crossed during a click scroll; duplicate `pushState` on same-section click; Ctrl/Cmd/middle-click hijacked; IntersectionObserver thresholds 0.25/0.5 are unreachable | R2 |
| D-17 | Lenis, its ticker callback and the observer have no teardown | R2 |
| D-18 | No saved tests: `npm test` runs Playwright but no tests or config are in the repo; all earlier CHECK results were ad-hoc | R0 |
| D-19 | `docs/layout-diff.md` equivalence is weak evidence (section heights are copied vh constants; the hidden `#solution-title` is hard-set to 15px to match a measurement) | R4 |
| D-20 | Ajv compiles schemas at runtime in production (needs `unsafe-eval`, adds weight) | T17 |
| D-21 | Absolute `/assets` and `/config` paths, no configurable base | T17 |
| D-22 | "Schedule a Call" buttons link to `#get-started` (dead CTA) | T13 |
| D-23 | Vite hot-reload hook for `public/config/*.json` is unverified | T16 |
| D-24 | Possible text-encoding corruption (`â€”`, `â€™`) in `index.html` copy. May only be a terminal display artefact. Check with a byte-level search | R0 |

## 15. Decisions

Made:
- Cursor/hero effect: rebuild independently in canvas/Three.js. No Unicorn Studio runtime (owner decision, T4).
- Live site is the reference for visuals and behaviour; saved HTML is the reference for copy and initial states; only the `.backup` chunk is trusted for animation maths.
- Contact form: mock mode, no real endpoint, endpoint configurable later (owner decision).
- "Schedule a Call" links (`.header-cta`, `.button`) open a native contact dialog; `href="#get-started"` remains the no-JS fallback (owner decision, T13).
- Project stays local-only for now.
- Developer override: `?motion=1` forces full motion, `?motion=0` forces static. The owner's OS reports `prefers-reduced-motion: reduce`, so the default view on their machine is the static mode.

Open (do not decide without asking the owner):
- Where the contact form sends data in live mode (needed before any real sending).
- Whether the contact form needs a real backend after the mock-mode build is reviewed.
- Font and image licences; ownership of the copy, name and client logos.
- Exact visual match of the cursor effect (no recording exists; approximation accepted).

## 16. Risks

| Risk | Safeguard |
|---|---|
| Agent reports success without evidence | Section 9: saved tests, honest "not verified" list |
| Agent cannot view screenshots | It must say so and list items for owner visual review; never claim visual parity |
| Motion cannot be fully recovered from a snapshot | Read the `.backup` chunk for exact maths; mark guesses `estimated` |
| Unicorn scene cannot be rebuilt exactly | Accepted approximation |
| Regressions between tasks | The full test suite must pass at every commit |
| Scope drift | One task at a time, stop and report after each |