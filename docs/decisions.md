2026-12-21: repo changed from clone to template foundation.

# Decisions

## Reference trust (historical: T3 clone phase)

- Live URL confirmed by user: `https://www.grilledpixels.com/ecommerce/`.
- Local saved copy served from `D:\site` with `python -m http.server 8000 --directory D:\site` (port 8000 initially held by unrelated stale servers; cleared them).
- `http://localhost:8000/ecommerce/index.html` loads but produces console errors:
  - `Error: Cal is not defined. This shouldn't happen` from `/_vendor/embed.js`.
  - Seven 404s for `/_next/static/media/*.woff2` fonts (files are absent from the saved reference tree).
  - One aborted Google Analytics request.
- Live site loads with **no console errors** and no failed local assets (only an aborted analytics request).
- The saved page also contains browser-extension artefacts (VirusTotal overlay text) and an injected Cal.com widget; the live page does not show these. Copy case differs because live CSS applies uppercase transforms; saved DOM text preserves source case.

**Decision:** the **live site is the trustworthy reference for current visual design and behaviour**. The saved `ecommerce\index.html` remains the trustworthy source for original copy, section order and initial inline states/values. Do not repair the saved files.

## Renderer decision (historical: T4 clone phase)

- Hero: observed `three.js r181` canvas in `#intro` and `#why`; chunk `1c6f...js.backup` uses `Canvas`, `useThree`, camera position `[0,-1.1,8.2]`, fov 38, DPR `[1,2]`. Decision: rebuild with Three.js, loaded on demand.
- Cursor: observed Unicorn Studio scene loaded by chunk `afdc74784cb0a780.js`: `UnicornStudio.addScene({ elementId: "unicorn", filePath: "/cursor-trail.json" })`; `cursor-trail.json` has `gradient`, `mouseDraw`, `pixelate` effects.
- User decision (T4): **rebuild the cursor effect independently in canvas/Three.js; do not use the Unicorn Studio runtime.** No third-party Unicorn dependency will be added.

## Contact form CTA (T13)

- Owner decision: every "Schedule a Call" link (`.header-cta` and `.button`) opens a native `<dialog>` containing the contact form.
- Each CTA keeps `href="#get-started"` so the no-JS fallback still reaches the section.
- The form remains in mock mode; a live endpoint can be set later in `public/config/site.json`.

## Open decisions

- T13: where the contact form should send data in live mode (mock mode until decided).
- T14: exact visual match of the rebuilt cursor effect cannot be verified without a recording; accept approximation.
