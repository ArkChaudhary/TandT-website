# Handover: finish Stage 1

You are taking over from another agent that stopped partway through **Stage 1** in `D:\TandT website` (Windows, PowerShell). The full specification is `docs/agent-brief.md`. Read it completely first. If it is missing, use `C:\Users\arkch\AppData\Local\Temp\opencode\brief.txt`; if that is missing too, stop and ask.

## 1. Protect the existing work

Stage 1 is **uncommitted**. Do not run `git reset`, `git checkout -- <file>`, `git restore`, `git clean` or `git stash`, and do not start again.

1. Run `git status --untracked-files=all` and `git log --oneline -5`. The baseline commit is `421d1c5`.
2. Check that `.gitignore` covers `docs/reference/`, `node_modules/`, `dist/` and test output.
3. Commit everything as `WIP: stage 1 partial`.

## 2. What the previous agent did

Verify these; do not redo them.
- Light tokens and `@font-face` in `css/tokens.css`; Inter and Instrument Sans with OFL licences in `public/assets/fonts/`; seven old font files deleted.
- Shared header and footer in `templates/`, inserted by an `@include` Vite plugin; `js/header.js`, `js/page.js`, `css/site.css`.
- Company fields in `site.json` and its schema. A `handoff` form mode was started in `js/loading.js` and the schema; the form behaviour is Stage 3.
- Starter pages made by `scripts/make-starter-pages.mjs` (shop, about, contact, bulk-orders, three policy pages, 404).
- Vite 8 inputs are in `rolldownOptions.input` with keys such as `shop/index`. Keep this: `rollupOptions.input` was overridden.
- Header page links replaced the old `#section` links. The contact dialog is opened only by the `#get-started` button until Stage 3 or 4.

## 3. Last known results (may be out of date)

- `npm run build`: passed, 9 HTML inputs.
- `npm test`: 279 tests, **173 passed, 88 failed, 18 skipped**, about 12 minutes.
- Full output: `C:\Users\arkch\AppData\Local\share\opencode\shell\11b5a5dab14acc20dcf9c236bd7fb7eb94dd8894\sh_29cfed774001yMg7qKuJnBlf5a.out`

The 88 failures have **not** been separated into new breakage and failures that existed before.

## 4. What to do

**a. Get a baseline.** A detached worktree of `421d1c5` is at `C:\Users\arkch\AppData\Local\Temp\opencode\baseline`.
- Before testing it, stop any server on port 5173. Otherwise Playwright may test the current code instead of the baseline.
- Run the specs that fail now on the baseline, including `animation-values`, `full-geometry` and `three-*`.
- Its `node_modules` is a **junction to the real folder**. To remove the worktree, first run `cmd /c rmdir "C:\Users\arkch\AppData\Local\Temp\opencode\baseline\node_modules"` (no `/s`), then `git worktree remove` on the baseline path. Never delete it recursively with the junction in place.

**b. Sort each failure** into: (1) real Stage 1 bug, fix the code; (2) test expects the old design that Stage 1 replaced, update the test; (3) also fails on the baseline, leave it and list it.

Items to check:
- Mobile static layout height: 6953 against a limit below 6752. It may be the new footer.
- Full-motion `#intro` height ratio: 3 against an expected 5.
- Header possibly intercepting pointer clicks.
- `boot` (font path), `smoke` (brand and title), `navigation` (new header and menu), `contact-form` (selectors and config), `static-layout` (heights).

**c. Do not change animation values to satisfy tests.** These looked mismatched before Stage 1; confirm on the baseline and report them:
- `hero.json` spin is `49.9380520837`; `three-hero.spec.js` expects `11.9380520837`.
- `solution.json` window is `[0, 0.8]`; `animation-values.spec.js` expects `[0, 0.52]`.

**d. Check the loose ends.**
- `js/main.js` still has old `initNavigation()` code, and `playEntrance()` animates header elements. Confirm both work with the new header.
- Confirm the starter pages have the shared header and footer, and say how the starter script is meant to be used.
- Old images in `assets.json` and old branding stay until Stages 4 and 5.

**e. Add Stage 1 tests:** shared header and footer on every page, multi-page output, mobile menu, content readable without JavaScript, new fonts load, no colour literals outside `css/tokens.css`. Check that edited files are UTF-8 without BOM.

Do not delete, skip or weaken a test just to make it pass.

## 5. Finish

Run single specs while working, then `npm run build` and one full `npm test` (run it so a tool timeout cannot cut it off). Commit as `Stage 1: theme, fonts, logo, shared layout, multi-page build`. Remove the baseline worktree as described above.

Report the files changed, real output with pass, fail and skip counts, every remaining failure with its reason, and anything unverified. **Stop and wait for approval.** Do not start Stage 2.