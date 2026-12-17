# Progress

| Task | Result | Open questions |
|---|---|---|
| T1 Setup | node v24.15.0, git 2.47.1.windows.1, python 3.10.11. Node meets Vite requirement (>=20.19). git init done in Clone, .gitignore created (node_modules, dist, test-results, .playwright). | None. |
| T2 Inventory | All 53 reference files listed in docs/asset-inventory.md; 5 PNG icons + 7 referenced fonts have entries; SHA256 comparison done (live chunk 1c6f... matches `.backup`, not current chunk; other two match). `cursor-trail.json` = Unicorn scene (gradient/mouseDraw/pixelate); `_vendor\embed.js` = Cal.com embed; `_vendor\js` = GTM; `_vendor\unicornStudio...` = Unicorn runtime. | Live URL needed for T3; font files absent locally; Unicorn decision pending T4. |
| T3 Run reference | Local saved page: 7 missing font 404s + `Cal is not defined` console error; live site: no console errors (only aborted analytics request). DOM sections identical on both; local copy includes extension/Cal artefacts. Live URL confirmed: https://www.grilledpixels.com/ecommerce/. | Live site chosen as trustworthy visual/behaviour reference; saved HTML for copy/initial states. Screen recording of motion still needed for T4. |
| T4 Map behaviour | 18 screenshots captured (390x844, 768x1024, 1440x900 x six sections). animation-map.md has 16 rows covering all six sections; keyword searches done; hero=Three.js, cursor=Unicorn scene. User chose independent rebuild (no Unicorn runtime). | No screen recording supplied; scrub durations/easings marked from code; cursor visual match estimated. T13 form endpoint still open. |
| T5 Scaffold | Folder tree created; dependencies installed (gsap, lenis, three, ajv, vite, @playwright/test), Playwright Chromium downloaded. `npm run build` succeeded (vite v8.4.4, built in 301ms); `npm run dev` served http://localhost:5173/ with status 200. | Font files still absent from reference (T6). |

