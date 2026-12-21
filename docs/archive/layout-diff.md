Archived 2026-12-21: clone phase. Paths and instructions here are out of date.

# Layout comparison

## What the numbers actually mean

The section heights in full-motion mode are copied constants from the reference
(`intro 500vh`, `problem 740vh`, `solution 760vh`, `investment 400vh`, `why-me`
and `get-started 100vh`). The earlier "Measured equivalence" table simply showed
that those same constants were applied to both pages; it was **not** evidence of
visual parity. Equal heights and equal heading font sizes do not prove that the
content sits in the same place, has the same copy wrapping, or animates the same
way.

No visual parity is certified by an automated agent. Screenshots are saved for
the owner to review:

- static layout: `docs/clone-screenshots/static/`
- full-motion layout: `docs/clone-screenshots/full/`

## Current state

- Static layout (default, reduced motion, no JS and boot failure) is normal flow:
  auto-height sections, poster images behind content, readable grids and no
  `position: sticky`. Content is not hidden with `aria-hidden`.
- Full-motion layout (`html[data-motion='full']`, set only after a successful
  boot with motion allowed) keeps the copied tall-section constants. Intro and
  Get Started posters are cover layers that overlap the pinned content.
- Solution cards in static mode form a non-overlapping grid (1 / 2 / 3 columns).
  In full mode they are absolutely positioned inside the pinned 100vh box; the
  mobile breakpoint keeps them pinned with narrower cards and a smaller x
  amplitude. Those mobile values are **estimated** (also marked
  `estimated: true` in `public/config/animations/solution.json`).
- The hidden `#solution-title` no longer has a hard-coded 15px font size; it is
  visually hidden and its size is irrelevant.

## Remaining differences (expected, later tasks)

1. Live uses Three.js canvases in intro/why and a Unicorn cursor scene; the clone
   currently shows a static poster/image. WebGL is planned for T14.
2. Why Me and Get Started DOM content is static by design (A-12/A-14); their
   canvas effects remain T14.
3. The contact form/booking widget is not present until T13. The "Schedule a
   Call" target is still an open owner decision.
4. Visual styling is an approximation from extracted tokens; pixel-level
   comparison requires a human review of the saved screenshots.
Archived 2026-12-21: clone phase. Paths and instructions here are out of date.

