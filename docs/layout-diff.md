# Layout comparison (T7)

Static screenshots of the clone were captured at 390x844, 768x1024 and 1440x900 for all six sections (`docs/clone-screenshots/`). I cannot visually inspect images in this environment, so comparison used DOM metrics from Playwright plus the reference screenshots in `docs/screenshots/`; the user should review the images visually.

## Measured equivalence

| Width | Section | Live height / heading font | Clone height / heading font |
|---|---|---|---|
| 390x844 | intro | 4220px / 42px | 4220px / 42px |
| 390x844 | problem | 6246px / 32px | 6246px / 32px |
| 390x844 | solution | 6414px / 15px | 6414px / 15px |
| 390x844 | investment | 3376px / 28px | 3376px / 28px |
| 390x844 | why | 844px / 28px | 844px / 28px |
| 390x844 | get-started | 844px / 32px | 844px / 32px |
| 768x1024 | intro | 5120px / 80px | 5120px / 79.872px |
| 768x1024 | problem | 7578px / 48px | 7578px / 48px |
| 768x1024 | solution | 7782px / 15px | 7782px / 15px |
| 768x1024 | investment | 4096px / 33.792px | 4096px / 33.792px |
| 768x1024 | why | 1024px / 32.256px | 1024px / 32.256px |
| 768x1024 | get-started | 1024px / 39.936px | 1024px / 39.936px |
| 1440x900 | intro | 4500px / 140px | 4500px / 140px |
| 1440x900 | problem | 6660px / 48px | 6660px / 48px |
| 1440x900 | solution | 6840px / 15px | 6840px / 15px |
| 1440x900 | investment | 3600px / 56px | 3600px / 56px |
| 1440x900 | why | 900px / 56px | 900px / 56px |
| 1440x900 | get-started | 900px / 64px | 900px / 64px |

`document.documentElement.scrollWidth === clientWidth` at all three widths (390, 768, 1440): no horizontal scroll.

## Remaining differences (expected, later tasks)

1. Live uses Three.js canvases in intro/why and a Unicorn cursor scene; clone currently shows a static poster/image. WebGL is planned for T14.
2. Scroll-scrubbed animation is now implemented for Intro, Problem, Solution and Investment (T8/T10/T11). Why Me and Get Started DOM content is static by design (A-12/A-14); their canvas effects remain T14.
3. Navigation active state, Lenis smooth scrolling and URL hash handling are not wired until T12.
4. Contact form/booking widget is not present until T13.
5. Intro heading at 768px is 79.872px vs live 80px (sub-pixel clamp difference only).
6. Visual styling is an approximation from extracted tokens; pixel-level comparison requires a human review of `docs/screenshots/` vs `docs/clone-screenshots/`.
