# Decisions

## Reference trust (T3)

- Live URL confirmed by user: `https://www.grilledpixels.com/ecommerce/`.
- Local saved copy served from `D:\site` with `python -m http.server 8000 --directory D:\site` (port 8000 initially held by unrelated stale servers; cleared them).
- `http://localhost:8000/ecommerce/index.html` loads but produces console errors:
  - `Error: Cal is not defined. This shouldn't happen` from `/_vendor/embed.js`.
  - Seven 404s for `/_next/static/media/*.woff2` fonts (files are absent from the saved reference tree).
  - One aborted Google Analytics request.
- Live site loads with **no console errors** and no failed local assets (only an aborted analytics request).
- The saved page also contains browser-extension artefacts (VirusTotal overlay text) and an injected Cal.com widget; the live page does not show these. Copy case differs because live CSS applies uppercase transforms; saved DOM text preserves source case.

**Decision:** the **live site is the trustworthy reference for current visual design and behaviour**. The saved `ecommerce\index.html` remains the trustworthy source for original copy, section order and initial inline states/values. Do not repair the saved files.

## Open decisions

- T4: renderer for the hero and cursor effect (Three.js/canvas rebuild vs Unicorn Studio runtime). User approval is required if the Unicorn runtime is chosen.
