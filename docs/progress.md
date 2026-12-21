# Progress

| Task | Result | Open questions |
|---|---|---|
| M1 to M4 Migration to template | M1 package/Vite foundation: package metadata updated to `TandT-website` 0.1.0, UNLICENSED; `npm install` completed; `npm run build` passed with index 12.30 kB, CSS 18.54 kB, initial JS 293.09 kB/gzip 100.25 kB, and a named Three.js chunk 536.63 kB/gzip 132.80 kB. M1/M2 tests passed 261 with 18 skips. M2 stale patterns/comments/hygiene updated; M3 clone docs archived; M4 live docs rewritten for the template. Baseline build matched index/CSS/initial-JS sizes; Three.js moved from the shared helper chunk to a named `three-*.js` chunk. | Hot reload: the pre-change hook emitted no watcher output after editing `public/config/scenes/hero.json`; `configureServer` was installed, but a follow-up live reload was not verified by browser automation. Chunk outcome verified by build output. |
