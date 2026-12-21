# Animation catalogue

| ID | Section | Selector | Trigger | From | To | Duration | Easing | Stagger | Mobile difference | Where to change it |
|---|---|---|---|---|---|---|---|---|---|---|
| A-01 | Intro | `#intro canvas` | load / scroll | helix visible; text opacity 1/scale 1 | text fades/scales with scroll | 0 scrub | linear | helix spacing | DPR and static fallback | `public/config/scenes/hero.json`; `js/scene-hero.js` |
| A-02 | Intro | nav indicator | active section | current y | new y | 0.55 s | power3.out | none | same | `js/main.js` |
| A-03 | Intro | nav link | interaction | current scroll | target section | 1.2 s | Lenis default | none | same | `js/main.js` |
| A-04 | Problem | heading spans | scroll | word opacity 0 | reveal by scroll window | 0 scrub | cubic out | 0.28/n | same | `public/config/animations/problem.json`; `js/animations.js` |
| A-05 | Problem | article cards | scroll | offscreen/opacity 0 | enter, hold, exit | 0 scrub | quadratic/cubic | 0.055 | mobile overrides | `public/config/animations/problem.json`; `js/animations.js` |
| A-06 | Problem | wrapper | scroll | blur 0/scale 1 | blur/scale/fade sequence | 0 scrub | staged | none | desktop clip | `public/config/animations/problem.json`; `js/animations.js` |
| A-07 | Solution | roll lines | scroll | initial rotateX | final rotateX | 0 scrub | linear | line offset | viewport-height radius | `public/config/animations/solution.json`; `js/animations.js` |
| A-08 | Solution | rolling wrapper | scroll | rotateX 0/blur 16 | fade and exit | 0 scrub | cubic out | none | same | `public/config/animations/solution.json`; `js/animations.js` |
| A-09 | Solution | orbit cards | scroll | offscreen/opacity 0 | orbit to exit | 0 scrub | sine/cosine | 0.15 spacing | viewport amplitude | `public/config/animations/solution.json`; `js/animations.js` |
| A-10 | Investment | wrapper | scroll | opacity 0/y 60/blur 18 | visible/positioned/clear | 0 scrub | cubic out | none | same | `public/config/animations/investment.json`; `js/animations.js` |
| A-11 | Why Me | image canvas | scroll + clock | orbit start | orbit/tilt end | continuous | continuous | none | frame mode | `public/config/scenes/why-me.json`; `js/scene-why-me.js` |
| A-12 | Why Me | heading | static | visible | unchanged | none | none | none | same | `index.html`; `css/sections.css` |
| A-13 | Get Started | heat canvas | pointer/observer | empty heat | pointer heat trail | continuous | exponential | none | 7px grid | `public/config/scenes/get-started.json`; `js/scene-get-started.js` |
| A-14 | Get Started | heading/CTA | static | visible | unchanged | none | none | none | same | `index.html`; `css/sections.css` |
| A-15 | Global cursor | cursor canvas | load/pointer | baseline | trail effect | unknown | unknown | none | touch fallback | `js/main.js` |
| A-16 | Global loader | loader canvas | asset load | cover visible | cover removed | unknown | unknown | none | same | `js/loading.js`; `js/main.js` |
