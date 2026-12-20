# HANDOVER: read this first

You are taking over a half-built project. You have no memory of earlier work. This file is everything you need to continue. Read it fully, then read `docs/PRD.md` (v3), then start with task R0.

## 1. The project in one paragraph

An independent, configuration-driven rebuild of the Grilled Pixels ecommerce showcase website (six sections: Intro, The Problem, The Solution, Investment, Why Me, Get Started). It lives in `D:\site\Clone`. The original site (Next.js) is reference only and sits in `D:\site` (read-only). The rebuild is vanilla HTML/CSS/JS built with Vite, with GSAP (ScrollTrigger, SplitText), Lenis smooth scroll, Three.js (not used yet), Ajv config validation, and Playwright. Animation behaviour is described in JSON (`public/config/animations/*.json`) and executed by one engine (`src/core/animation-engine.js`).

## 2. Operating rules (follow all of them)

1. Work on ONE task at a time, in the order given. When a task is finished, stop and report. Do not start the next task.
2. Only edit files inside `D:\site\Clone`. Everything else under `D:\site` is read-only reference. Never delete, move or "repair" reference files.
3. Environment is Windows PowerShell. Use `npm.cmd`, not `npm`, when a command is blocked. Node 24, Python 3.10, git available. Dev server: `npm.cmd run dev` (http://localhost:5173/). Build: `npm.cmd run build`.
4. Evidence rule. Say "verified" only for something a saved automated test in `tests/` proves, and quote the test names and the real command output. Ad-hoc browser poking is not evidence.
5. If you cannot view images, say so. Take screenshots, save them to `docs/clone-screenshots/`, and list them under "needs owner visual review". Never claim visual parity.
6. Do not add dependencies, delete features, or change copy text unless the task says so. If you think a dependency is needed, stop and ask.
7. Colour literals only in `src/styles/tokens.css`. Source files UTF-8 without BOM. Prefer ASCII in code comments.
8. Values you guess (not read from reference code) must have `"estimated": true` in the JSON and a note in `docs/animation-map.md`.
9. One git commit per task: `<TaskID>: <summary>`. Never use `git reset --hard`, `git clean`, or force pushes. Check `git status` is clean before you start a task.
10. If a done-check still fails after two honest attempts, STOP and report what you tried and what you saw. Do not weaken the test to make it pass.
11. Do not make decisions listed as "open" in `docs/PRD.md` section 15. Ask the owner.
12. Update `docs/progress.md` with one honest row per task (what changed, which tests prove it, what is NOT verified, open questions).

## 3. Report format (end of every task)

```
Task: <ID>
Commit: <hash>
Files changed: <list>
Tests added/changed: <file: test names>
Commands run + result: <npm.cmd test summary, npm.cmd run build summary>
Not verified / needs owner visual review: <list with screenshot paths>
Deviations from the task card: <list or "none">
Open questions: <list or "none">
```

## 4. Current state (as of commit 2feb2c4 on branch main)

Done and committed: T1-T12 (setup, inventory, reference analysis, scaffold, tokens/assets, markup/layout, config engine, asset loader, Problem/Intro/Solution/Investment animations, Lenis and navigation). Not started: contact form, Three.js scenes, cursor effect, extra features, production work.

An independent code review after T12 found the defects listed in `docs/PRD.md` section 14 (D-01 to D-24). Earlier "CHECK passed" statements in `docs/progress.md` were ad-hoc and missed those. Do not trust them. Fix the defects (tasks R0-R5) before building anything new.

### File map

```
index.html                         six sections, data-anim hooks, nav, header
src/main.js                        boot: motion preference, Loader, load configs + assets, Lenis, engine.init, navigation
src/core/config-loader.js          loadJson, loadAnimationConfigs (manifest -> configs, Ajv validation)
src/core/asset-loader.js           loadAssets (manifest of fonts/images, timeout 6000 ms, never rejects - SEE D-01)
src/core/animation-engine.js       AnimationEngine: fromTo, textReveal, sequence, stages; matchMedia breakpoints
src/controllers/loader.js          JS-created full-screen loader
src/controllers/scroll.js          Lenis synced to GSAP ticker
src/controllers/navigation.js      active state (IntersectionObserver), click/hash handling
src/styles/                        tokens.css base.css layout.css components.css responsive.css
public/config/manifest.json        lists schema + 6 animation files
public/config/assets.json          29 assets (some optional and unused)
public/config/animations/*.json    intro, problem, solution, investment, why-me (empty), get-started (empty)
public/config/schema/*.json        animation.schema.json, assets.schema.json
public/assets/{fonts,icons,images} downloaded/copied assets
docs/                              PRD.md, asset-inventory.md, animation-map.md, decisions.md, layout-diff.md, progress.md, screenshots/, clone-screenshots/
```

### How things work (so you do not have to rediscover it)

- Sections are pinned scenes: `.section-intro` 500vh, `-problem` 740vh, `-solution` 760vh, `-investment` 400vh, `-why` and `-get-started` 100vh. Inside each, an inner element is `position: sticky; top: 0; height: 100vh`.
- Scroll animations are scrubbed (`scrub: true`): ScrollTrigger maps the section's scroll range 0-1 onto the timeline. "Progress p" means (scrollY - sectionTop) / (sectionHeight - viewportHeight).
- `stages` animations are keyframes: `[{progress, values}]` applied per target, with a per-target stagger offset (`stagger * index`, capped at 0.8, remaining range rescaled).
- `xVw`/`yVh` in JSON values mean viewport-width/height percentages; the engine converts them to `x`/`y` pixels.
- Breakpoint overrides live in each animation's `breakpoints.{mobile,tablet,desktop}`.
- `window.__clone` exposes `{engine, configErrors, assets, lenis, navigation, debug, reducedMotion}` for tests.
- URL flags: `?motion=1` forces motion ON, `?motion=0` forces it OFF, `?debug=1` shows ScrollTrigger markers. The owner's OS reports `prefers-reduced-motion: reduce`, so WITHOUT `?motion=1` their browser shows the no-animation path. That path is currently broken (D-04, D-05). Playwright's default is no-preference, so tests see animations without the flag, but pass `?motion=1` explicitly in tests anyway.
- The original animation maths is documented in `docs/animation-map.md` (rows A-01 to A-16). The only trustworthy original source is `D:\site\_next\static\chunks\1c6f03684e000bfd.js.backup`. Search it for `data-roll-line`, `data-orbit-card`, `SplitText`, `ScrollTrigger`. Do not use the un-suffixed `1c6f...js` or `.broken-attempt`.

### Decisions already made (do not reopen)

- No Unicorn Studio runtime; the cursor effect will be rebuilt independently.
- Live site `https://www.grilledpixels.com/ecommerce/` is the visual/behaviour reference; saved HTML is the copy reference.
- Contact form will be mock mode with a configurable endpoint.
- Local-only. Font/image rights unconfirmed (do not deploy).

## 5. Task cards

### R0 - Test harness and honest records

Goal: make verification repeatable before fixing anything.

Steps:
1. Check `git status` is clean and `git log --oneline -3` shows `2feb2c4` at the top. If not, stop and report.
2. Create `playwright.config.js`: `testDir: 'tests'`; `use.baseURL: 'http://localhost:5173'`; `webServer: { command: 'npm run dev', url: 'http://localhost:5173', reuseExistingServer: true }`; three projects, all Chromium, viewports 390x844 (`mobile`), 768x1024 (`tablet`), 1440x900 (`desktop`).
3. Create `tests/helpers.js` exporting:
   - `gotoFull(page, hash = '')`: goes to `/?motion=1` + hash and waits until `window.__clone` exists and `#loader` has class `loader--done`.
   - `scrollToProgress(page, sectionId, p)`: computes `y = sectionTop + p * (sectionHeight - innerHeight)` inside `page.evaluate`, then scrolls with `window.__clone.lenis.scrollTo(y, {immediate: true, force: true})` if Lenis exists, else `window.scrollTo(0, y)`; then waits two animation frames.
   - `computed(page, selector, prop)`: returns `getComputedStyle(el)[prop]` of the first match.
4. Create `tests/smoke.spec.js` with: all six sections exist in order; no console errors or warnings during load (`gotoFull`); `window.__clone.configErrors` is empty; `window.__clone.engine.instances.size` is 10 in full mode; `document.documentElement.scrollWidth <= clientWidth`.
5. Check D-24: search `index.html` and `docs/*.md` for the byte sequence of `â€` (UTF-8 bytes `C3 A2 E2 82 AC`) using PowerShell `Select-String` or a small Node script reading bytes. If real corruption exists in `index.html`, fix the copy to proper UTF-8 characters (em dash, apostrophes) and save without BOM; add a test that `index.html` contains no `â€`. If the files are correct and only the terminal display was wrong, record that in progress.md.
6. Append a section "Review corrections (post-T12)" to `docs/progress.md` listing D-01 to D-24 by ID with the line "Earlier CHECK results for T8-T12 were ad-hoc and are superseded by saved tests". Do not delete the old rows.

Done-check: `npm.cmd test` runs the smoke suite on all three projects and passes; `npm.cmd run build` passes; progress.md updated.

### R1 - Boot hardening and loader (blocker)

Fixes D-01, D-02, D-03. Files: `src/main.js`, `src/core/asset-loader.js`, `src/controllers/loader.js`, `index.html`, `src/styles/components.css`, `public/config/assets.json`, `public/config/schema/assets.schema.json`.

Steps:
1. `asset-loader.js`: move the schema load and `ajv.compile` inside the existing `try`; on any failure return the failed-result object (`done: true`, `errors` filled). `loadAssets` must never reject, whatever fails.
2. `main.js`: wrap the whole boot in `try { ... } catch (error) { console.error('[boot]', error); } finally { loader.finish(state.assets); }`. Add `.catch` on `loadAssets` returning a failed-result object. Order inside `try`: load configs and assets, `state.lenis = initScroll(...)`, `engine.init()`, `initNavigation(...)`. If one of these throws, the loader must still finish and the page must stay usable.
3. Loader: initial progress is 0% (when `total` is 0 and not done, show 0). Final message: "Ready" when everything loaded, "Ready - N assets missing" when some failed, "Continuing with available assets" when timed out. Remove the loader element from the DOM after its fade-out (listen for `transitionend`, with a 600 ms fallback timer).
4. Avoid the flash of un-loaded page: put the loader markup and a `<noscript><style>.loader{display:none}</style></noscript>` in `index.html`; `Loader.start()` adopts the existing element instead of creating one (create it only if missing). No-JS visitors must still see the full page.
5. Optional assets: assets with `"required": false` are NOT counted in loader progress and are loaded after `loader.finish()` (fire and forget, failures only logged with `console.warn`).
6. Fonts: for `type: font` assets, confirm availability with `document.fonts.load(...)` for each declared family/weight (derive the list from the manifest or add a `family`/`weight` field to the schema and manifest) before counting them loaded; keep a timeout.

Done-check (saved tests in `tests/boot.spec.js`):
- Abort the request for `**/config/schema/assets.schema.json` via `page.route`: the page still opens; `#loader` is gone from the DOM within 3 s; `window.__clone.assets.errors` is non-empty.
- Abort `**/config/assets.json`: same.
- Abort `**/config/manifest.json`: page opens; `configErrors` non-empty.
- Abort one required image: page opens, `assets.missing` names it.
- At the first frame after navigation the loader bar width is 0 (use `page.addInitScript` or check `#loader` exists in the raw HTML).
- With `javaScriptEnabled: false` the six sections are visible and `#loader` is not displayed.
- All existing tests still pass.

### R2 - Navigation and scroll controller

Fixes D-14 to D-17. Files: `src/controllers/navigation.js`, `src/controllers/scroll.js`, `src/main.js`, `src/styles/layout.css`, `index.html`.

Steps:
1. `initNavigation(lenis, { reducedMotion })`. When `reducedMotion` or no Lenis: jump with `behavior: 'auto'`. Wrap `html { scroll-behavior: smooth }` in `@media (prefers-reduced-motion: no-preference)` and also gate it on `html:not([data-motion='full'])` being false (when Lenis is active it must not apply; the Lenis stylesheet already handles most of this - confirm in a test).
2. Click handler: ignore when `event.defaultPrevented`, `event.button !== 0`, or any of meta/ctrl/shift/alt is held. Do not `pushState` if `location.hash === '#' + id`. After scrolling, move focus: give each `<section>` `tabindex="-1"` and call `target.focus({ preventScroll: true })`. The skip link must land focus on `#intro`.
3. While a click-initiated scroll is in progress, ignore IntersectionObserver updates (flag cleared in `lenis.scrollTo`'s `onComplete`, or after a 1500 ms fallback in the non-Lenis path). Set the active link immediately on click; set the hash once.
4. Replace the dead IO thresholds (`[0, 0.25, 0.5]`) with `threshold: 0`, drop the ratio sort, and choose the active section as the one whose box contains the viewport probe line (the `rootMargin` band). Behaviour must match: active link follows scroll position.
5. `initScroll` returns `{ lenis, destroy }` where `destroy` removes the exact ticker callback (store the function reference), calls `lenis.destroy()`, and `initNavigation` returns `{ destroy }` that disconnects the observer and removes the document and window listeners. Store both on `window.__clone`.

Done-check (`tests/navigation.spec.js`):
- Clicking "The Solution" scrolls to `#solution`; `aria-current` is on that link only; `history.length` grew by exactly 1; the hash was set exactly once (spy on `history.replaceState`/`pushState` with `addInitScript`).
- Clicking the link for the current section does not add a history entry.
- Ctrl+click on a nav link is not intercepted (`defaultPrevented` false).
- Skip link: Tab then Enter moves `document.activeElement` to `#intro`.
- Scrolling with the mouse wheel through each section updates `aria-current` in order, with no flicker back to a previous section (sample 20 scroll positions).
- With `emulateMedia({ reducedMotion: 'reduce' })`: `window.__clone.lenis` is null, clicking a nav link lands at the section top within one frame, `getComputedStyle(documentElement).scrollBehavior` is `auto`.
- `destroy()` leaves no ticker callbacks and no observers (assert via a counter in the test: call `window.__clone` destroy functions, then scroll and confirm `aria-current` no longer changes).

### R3 - Static layout mode and accessibility (blocker)

Fixes D-04, D-05. Read `docs/PRD.md` section 7 first. Files: `src/main.js`, `src/styles/layout.css`, `src/styles/components.css`, `src/styles/responsive.css`, `index.html`.

Steps:
1. Invert the CSS: the DEFAULT rules are the static layout (auto heights, no sticky, normal flow, readable grid layouts as described in PRD section 7). Move the existing tall-scene, sticky and absolute-position rules under `html[data-motion='full'] ...` selectors.
2. In `main.js`, set `document.documentElement.dataset.motion = 'full'` only when `!reducedMotion` and boot reached the engine step, immediately before `engine.init()`. Do not set it in reduced-motion mode or when boot threw before that point. Then call `ScrollTrigger.refresh()` after init (already done at the end of `engine.init`).
3. Remove `aria-hidden` from `.solution-lines` and `.solution-cards`. In static mode the six `.solution-line` divs read as a normal uppercase statement and the 12 cards form a grid (1 / 2 / 3 columns). Keep the visually hidden `<h2>` as is.
4. Add a `matchMedia('(prefers-reduced-motion: reduce)')` change listener that reloads the page (only when no `?motion` override is present).
5. Intro poster in static mode: behind the heading/paragraph/button (a normal `position: relative` block with the image as an absolutely positioned cover). Do not leave it as a flex sibling.

Done-check (`tests/static-layout.spec.js`), at all three viewports, run (a) with `reducedMotion: 'reduce'`, (b) with `javaScriptEnabled: false`, and (c) with `?motion=0`:
- `document.documentElement.scrollHeight` is less than `8 * innerHeight` (current full mode is about 31 viewport heights).
- The 12 `.solution-card` boxes do not pairwise intersect.
- Every `h1`, `h2`, `h3`, each of the 5 problem cards, the 12 solution cards, the investment paragraph and the Get Started button is visible (`toBeVisible`) and has computed opacity 1.
- No element with `aria-hidden="true"` contains visible text content (except the loader and decorative images).
- No horizontal scroll.
- Full mode regression: `?motion=1` still gives 10 engine instances and the same section heights as before (500/740/760/400/100/100 vh; assert via `offsetHeight / innerHeight`).
- Save screenshots of every section in static mode at all three widths to `docs/clone-screenshots/static/`.

Report: list the screenshots under "needs owner visual review".

### R4 - Intro poster and mobile Solution (full mode)

Fixes D-06, D-07, D-19. Files: `src/styles/layout.css`, `src/styles/responsive.css`, `public/config/animations/solution.json`, `docs/layout-diff.md`. Full-motion mode only (`html[data-motion='full']`).

Steps:
1. Intro: the poster must fill the viewport behind the pinned heading for the whole intro pin. Make the section a single stacking context where `.intro-media` and `.intro-inner` overlap (both sticky at top 0, the media with `width: 100%` and a negative bottom margin equal to its height, or use a grid with both in the same cell). Do not rely on `z-index: -1` alone.
2. Solution on mobile: remove the mobile `position: relative; inset: auto !important` override for `.solution-card`. Cards stay absolutely positioned inside the pinned 100vh box and animate with a mobile breakpoint override in `solution.json` (narrower cards, about 86vw wide; smaller x amplitude; keep y travel). Mark the mobile values `estimated: true`.
3. Remove the `#solution-title { font-size: 15px }` hack in `components.css`; the heading is visually hidden so its size is irrelevant. Rewrite `docs/layout-diff.md` to state plainly that section heights are copied constants and that the earlier "measured equivalence" is not evidence of visual parity.

Done-check (`tests/full-layout.spec.js`):
- At each viewport at p=0, the `.intro-media img` bounding box covers the full viewport (width and height within 2 px of the viewport) and `.intro-inner h1` is horizontally centred (centre within 2 px of the viewport centre).
- At 390x844, sampling p in {0.5, 0.6, 0.7, 0.8, 0.9} for `#solution`, at least one `.solution-card` is entirely inside the viewport (and below the header) at one or more samples, and no card is wider than the viewport.
- No horizontal scroll at any viewport.
- Screenshots of intro (p=0, 0.2) and solution (p=0.5, 0.7, 0.9) at all three widths saved to `docs/clone-screenshots/full/`.

Report: list screenshots under "needs owner visual review".

### R5 - Engine corrections and animation values

Fixes D-08 to D-13. Files: `src/core/animation-engine.js`, `public/config/schema/animation.schema.json`, `public/config/animations/{problem,solution}.json`, `src/styles/*.css` (perspective), `docs/animation-map.md`.

Steps:
1. Implement the engine contract in `docs/PRD.md` section 8: lazy `xVw`/`yVh` values with `invalidateOnRefresh: true` (use function-based values), `trigger.window`, `transformPerspective` support, strict config errors and warnings, schema conditionals, duplicate-id check. Config errors go to `window.__clone.configErrors` (and `configWarnings`) and the console, naming file path and field.
2. `problem-words`: `window: [0, 0.28]`, per-word windows as in map row A-04 (word window `0.28/n`, ramp `0.62 * window`, ease `1-(1-x)^3`). Set `estimated` honestly.
3. `problem-wrapper`: convert to `stages`: hold (opacity 1, scale 1, blur 0) until p=0.66; reach blur 18px and scale 0.97 at p=0.86 (map row A-06). The map also lists a `clip-path` which is not implemented: end with opacity 1 -> 0 between 0.86 and 1.0, mark that part `estimated: true`, and note it in the animation map.
4. Solution lines (A-07): add `transformPerspective` so `rotateX` actually reads as a roll. Read the exact perspective and angle formula in the `.backup` chunk; if you cannot find it, choose a value, mark `estimated: true`.
5. Solution cards (A-09): add an `orbit` engine type and replace the odd/even `stages` configs with one `orbit` animation across all 12 cards in DOM order. Read the original formula in the `.backup` chunk (search `data-orbit-card`) and implement it exactly: x amplitude `min(0.22 * innerWidth, 360)` times `sin(pi * progress)^1.25` with alternating sign by card parity, y from +1.22vh to -1.22vh, rotation with cosine decay, autoAlpha 1 then 0, a progress offset between consecutive cards (map says 0.15; the window of each card must be rescaled so the last card finishes at progress 1 - derive from the chunk and document it). Do not guess; if a term is ambiguous, quote the chunk lines you used in the animation-map note.
6. Fix the `estimated` flags to match reality in all configs.

Done-check (`tests/animation-values.spec.js`; each test uses `scrollToProgress`):
- Problem words: at p=0.28 every split word has opacity 1; at p=0.14 at least one word has opacity strictly between 0 and 1; at p=0 all are 0.
- Problem wrapper: at p=0.5 `filter` is `blur(0px)` (or `none`) and opacity 1; at p=0.86 blur is 18px and scale 0.97.
- Solution lines: at p=0.1 computed transform of `.solution-line` is a 3D matrix (`matrix3d`), proving perspective is active.
- Solution cards: card 1 and card 2 do NOT have identical start progress (they are staggered individually); sampled x at p=0 and p=1 is 0 for visible cards; x at the card's mid-progress equals `sign * min(0.22 * innerWidth, 360) * sin(pi*0.5)^1.25` within 1 px (compute the expectation in the test from the config).
- Resize: at p=0.5 record a card's transform x at 1440 wide, resize the viewport to 1920 wide, wait for refresh, confirm x changed to the value computed for 1920 (within 1 px). Same test for a Problem card's `xVw` value.
- Reverse scroll: values at p=0.35 reached going forward and going backward match within 0.5.
- Config tests (can be Node tests inside Playwright): a config with a missing `section` id yields a config error; two animations with the same id yield a config error; a selector with no match yields a warning naming the id; `type: stages` without `stages` fails schema validation.
- All earlier tests still pass.

### After R5: stop and report to the owner

Do not continue to T13 until the owner has reviewed the screenshots from R3 and R4 and confirmed. The owner will give you the go-ahead and any visual corrections.

## 6. Cards for later tasks (summary only; full cards will be issued after review)

- T13: contact form in mock mode (validation, sending state, success, error, honeypot), endpoint in `public/config/site.json`, decide the "Schedule a Call" target with the owner (open decision). Fixes D-22.
- T14: Three.js hero, Why Me canvas, Get Started heat canvas (animation map A-01, A-11, A-13), loaded on demand, static fallback, scene parameters in `public/config/scenes/*.json`.
- T15: independent cursor trail (A-15) and pixelated loader transition (A-16).
- T16: debug panel, motion toggle, progress bar, adaptive 3D quality, verify config hot-reload (D-23).
- T17: production work (D-20, D-21, SEO, CI, performance budget).
- T18: final QA.

## 5. Consolidated report (TASK 1, TASK 2, T14a, T14b, T14c)

### TASK 1 - V1 visual fixes

Task: TASK 1 (V1: problem heading clipping and solution card placement)
Commit: `46e0e4f8111e37a9fc22e4fe5a499a4f1964bf55`
Files changed: `docs/animation-map.md`, `docs/progress.md`, `public/config/animations/solution.json`, `public/config/schema/animation.schema.json`, `src/core/animation-engine.js`, `src/styles/{tokens,layout,components,responsive}.css`, `tests/animation-values.spec.js`, `tests/full-geometry.spec.js`, and regenerated `docs/clone-screenshots/full/` PNGs.
Tests added/changed: `tests/full-geometry.spec.js`: `V1 full-mode geometry > problem heading lines stay below the header and above the viewport bottom at all six viewports`; `V1 full-mode geometry > solution cards stay inside the viewport and are not clipped at all six viewports`; `V1 full-mode geometry > refresh V1 screenshots at the requested viewports and progress samples`. `tests/animation-values.spec.js` was updated for the restored `xPercent/yPercent:-50` orbit centre.
Commands run + result: `npm.cmd test` -> `14 skipped`, `184 passed (2.6m)`. `npm.cmd run build` -> `dist/index.html 11.32 kB`, CSS `16.81 kB`, JS `286.21 kB / gzip 97.25 kB`, `built in 676ms`. Revert proof: removing the safe centre/top padding made `problem heading lines stay below the header and above the viewport bottom at all six viewports` fail with `1 failed`; `git restore src/styles/layout.css` restored `1 passed`.
Not verified / needs owner visual review: visual parity is NOT verified because I cannot view images. Screenshots: `docs/clone-screenshots/full/problem-p{005,02,05}-{1366x650,1440x900,390x844}.png` and `docs/clone-screenshots/full/solution-p{03..09}-{1366x650,1440x900,390x844}.png`.
Deviations from the task card: the viewport cull that hides clipped outgoing cards is explicitly estimated in JSON/docs; no visual-equality claim was made.
Open questions: none beyond PRD section 15.

### TASK 2 - skipped-test audit

Task: TASK 2 (skipped-test audit)
Commit: `d88711b30da15ae56da46780238bb5ef908e48ef`
Files changed: `docs/progress.md` only (a complete table of all 14 skips with reasons and saved targeted results).
Tests added/changed: no test code changed. Audited `tests/animation-values.spec.js` (six `desktop geometry check` skips per mobile/tablet = 12 skips) and `tests/full-layout.spec.js` (`mobile breakpoint only` skip on tablet/desktop = 2 skips). No `test.fixme`, no unconditional `test.skip(...)`, and no hidden failure was found.
Commands run + result: `npm.cmd test` -> `14 skipped`, `184 passed (1.4m)`; `npm.cmd test -- tests/animation-values.spec.js --project=desktop --reporter=list` -> `10 passed (15.3s)`; `npm.cmd test -- tests/full-layout.spec.js --project=mobile --reporter=list` -> `1 passed (5.6s)`; build passed in `508ms`. Revert proof: forcing mobile cards to `position:relative` made `mobile solution cards stay pinned, visible and inside the viewport` fail with all 12 positions `relative`; `git restore src/styles/responsive.css` restored `1 passed`.
Not verified / needs owner visual review: no new screenshots; the audited viewport-only skips need no visual review.
Deviations from the task card: none.
Open questions: none.

### T14a - Three.js hero

Task: T14a (Three.js hero scene)
Commit: `131c9a1a7079e638b191def31a32b60a6d0bd414`
Files changed: `docs/PRD.md`, `docs/animation-map.md`, `docs/progress.md`, `public/config/scenes/{manifest,hero}.json`, `public/config/schema/scene.schema.json`, `src/core/{config-loader,scene-controller}.js`, `src/main.js`, `src/scenes/{shared,hero}.js`, `src/styles/components.css`, `tests/three-hero.spec.js`, and `docs/clone-screenshots/three/hero-p01-*.png`.
Tests added/changed: `tests/three-hero.spec.js`: `static mode keeps the poster and never imports a scene module`; `full mode adds an aria-hidden canvas after a lazy import`; `route-patched hero config reaches the renderer`; `an invalid scene field is reported with file and field and keeps the poster`; `the frame loop pauses off screen and on document.hidden, then resumes`; `context loss and missing WebGL fall back without console errors`; `a browser without WebGL keeps the poster and skips Three.js`; `resize recomputes renderer size with DPR capped at 2`; `save hero scene screenshots for owner visual review`.
Commands run + result: targeted desktop `9 passed (18.3s)`; full suite `211 passed`, `14 skipped`; build passed (`index.html 11.32 kB`, CSS `17.06 kB`, JS `292.14 kB / gzip 99.31 kB`, lazy `hero` chunk `530.21 kB / gzip 130.77 kB`, `built in 458ms`); the initial JS chunk contains no `WebGLRenderer`. Revert proof: changing the loop to `cardCount - 1` made `route-patched hero config reaches the renderer` fail (`Expected: 6`, `Received: 5`); `git restore src/scenes/hero.js` restored `1 passed (5.5s)`.
Not verified / needs owner visual review: visual parity is NOT verified because I cannot view images. Screenshots: `docs/clone-screenshots/three/hero-p01-{1366x650,1440x900,390x844}-{desktop,mobile,tablet}.png`.
Deviations from the task card: camera/fog/helix constants are from the trusted backup; card count, box geometry, materials, lights and aspect scaling are implementation choices and are marked `estimated: true` in JSON and `docs/animation-map.md`.
Open questions: none beyond PRD section 15.

### T14b - Three.js Why Me

Task: T14b (Three.js Why Me canvas)
Commit: `04dce6b64712afc475eeb88eb868cdfffc2d1fba`
Files changed: `docs/PRD.md`, `docs/animation-map.md`, `docs/progress.md`, `public/config/scenes/{manifest,why-me}.json`, `src/core/scene-controller.js`, `src/scenes/why-me.js`, `tests/three-why.spec.js`, and `docs/clone-screenshots/three/why-me-p05-*.png`.
Tests added/changed: `tests/three-why.spec.js`: `full mode builds the 3D image column instead of the static logo strip`; `route-patched Why Me config changes the rendered card count`; `Why Me scroll progress drives the group tilt`; `save Why Me scene screenshots for owner visual review`.
Commands run + result: targeted desktop `4 passed (12.1s)`; full suite `223 passed`, `14 skipped`; build passed (`index.html 11.32 kB`, CSS `17.06 kB`, JS `292.54 kB / gzip 99.51 kB`, lazy `hero` `1.64 kB` and `why-me` `2.13 kB` chunks sharing a `540.82 kB / gzip 133.12 kB` Three.js chunk, `built in 496ms`). Revert proof: changing the loop to `imageCount - 1` made `route-patched Why Me config changes the rendered card count` fail (`Expected: 6`, `Received: 5`); `git restore src/scenes/why-me.js` restored `1 passed (5.5s)`.
Not verified / needs owner visual review: visual parity is NOT verified because I cannot view images. Screenshots: `docs/clone-screenshots/three/why-me-p05-{1366x650,1440x900,390x844}-{desktop,mobile,tablet}.png`.
Deviations from the task card: the original `/logos/...` were unavailable, so the 12 planes reuse the six local logo assets already in `assets.json`; plane materials and the 512px radial vignette are implementation choices and are marked estimated. No optional `ecommerce-*.png` is fetched at boot.
Open questions: asset/copy/logo rights remain a PRD section 15 decision.

### T14c - Three.js Get Started heat scene

Task: T14c (Three.js Get Started heat canvas)
Commit: HEAD (`T14c get-started`; the exact hash is reported in the handover message after this commit)
Files changed: `docs/PRD.md`, `docs/animation-map.md`, `docs/progress.md`, `docs/handover.md`, `public/config/scenes/{manifest,get-started}.json`, `public/config/schema/scene.schema.json`, `src/core/scene-controller.js`, `src/scenes/{shared,get-started}.js`, `src/styles/tokens.css`, `tests/three-get-started.spec.js`, and `docs/clone-screenshots/three/get-started-p00-*.png`.
Tests added/changed: `tests/three-get-started.spec.js`: `static mode keeps the background and never imports a scene module`; `full mode adds an aria-hidden heat canvas after a lazy import`; `route-patched heat config changes the simulation grid`; `an invalid heat field is reported with file and field and keeps the background`; `pointer movement steers the heat field with a 16-point tail`; `CTA pointerenter and pointerleave drive calm mode`; `offscreen pause stops frames and detaches the pointer listener`; `a browser without WebGL keeps the static background and skips Three.js`; `save Get Started scene screenshots for owner visual review`.
Commands run + result: targeted desktop `9 passed (33.7s)`; corrected all-project route recheck `3 passed (12.9s)`; isolated tablet loader recheck `1 passed (11.7s)`; corrected full suite `250 passed`, `14 skipped`; build passed (`index.html 11.32 kB`, CSS `17.25 kB`, JS `292.89 kB / gzip 99.65 kB`, lazy `hero` `1.64 kB`, `why-me` `2.13 kB`, `get-started` `6.25 kB`, shared Three.js `541.03 kB / gzip 133.22 kB`, `built in 501ms`); the initial JS chunk contains no `WebGLRenderer`. Revert proof is recorded in the handover message after commit.
Not verified / needs owner visual review: visual parity is NOT verified because I cannot view images. Screenshots: `docs/clone-screenshots/three/get-started-p00-{1366x650,1440x900,390x844}-{desktop,mobile,tablet}.png`.
Deviations from the task card: orthographic camera values and the shared DPR cap `[1,2]` are estimated (the reference canvas used DPR 1); palette floats live only in `tokens.css`. The first full run caught a mobile-only grid patch error in the new test and one load-related tablet loader timeout; both were rechecked and the corrected full suite passed.
Open questions: exact cursor visual match and PRD section 15 decisions remain open; T15 was not started.