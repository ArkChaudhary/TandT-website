# Animation map (T4)

## Rows

| ID | Section | Selector | Trigger | From | To | Duration | Easing | Stagger | Mobile difference | Confidence |
|---|---|---|---|---|---|---|---|---|---|---|
| A-01 | Intro | `#intro canvas` (Three.js) | load / scroll `top top -> bottom bottom` | helix cards visible, text opacity 1, scale 1 | text opacity `max(0,1-progress/0.35)`, scale `max(0.5,1-progress/0.4*0.5)`; scene `v.progress = t` from the same scroll | 0 (scrub) | linear progress | `h = 1 + (count-1)*0.15` spacing rescaled by the line-length formula | Canvas DPR `[1,2]` (original `[1,2]`); coarse pointers still use the T14a static fallback path | camera/fog/helix/textures/pixelation/`scrollTurns` recovered from code; camera `near/far` estimated |
| A-02 | Intro | nav indicator | active section change | current `y` | new `y` | 0.55 s | `power3.out` | none | same | from code |
| A-03 | Intro | nav link click | interaction | current scroll | target section, offset +2 | 1.2 s (Lenis) | Lenis default | none | same | from code |
| A-04 | Problem | `h2 span` / `p span` (SplitText words) | scroll `top top -> bottom bottom`, scrub, `trigger.window [0,0.28]` | word opacity 0 | opacity ramped over first 28% of progress; per-word window `0.28/n`, ramp `0.62*window` | 0 (scrub) | cubic out `1-(1-x)^3` | `0.28/n` progress per word | same | from code |
| A-05 | Problem | article cards (5 cards) | same scroll | `xVw` 108 (desktop) / 120, `yVh` 14/4+alternating 3, rotation 10/6, opacity 0 | bezier toward h=48-4*i (desktop) /38, `yVh` -10/-4, rotation 0, opacity 1, then exit upward/opacity 0 after 66% | 0 (scrub) | quadratic bezier + cubic out | 0.055 progress between cards | `matchMedia("(min-width:1024px)")` switches values; clone will use PRD `<768px` mobile | from code |
| A-06 | Problem | heading/cards wrapper | same scroll | blur 0, scale 1, clip inset 0 | blur 18px, scale 0.97 between 0.66-0.86 (exact); clone adds opacity 1 -> 0 over 0.86-1.0 (estimated); clip-path not implemented | 0 (scrub) | mapRange 0.66-0.86 | none | desktop uses average card bottoms for clip | blur/scale from code; final fade estimated |
| A-07 | Solution | `[data-roll-line]` | scroll `top top -> bottom bottom`, scrub, `trigger.window [0,0.52]` | `rotateX` initial `-l-a` computed from line height | rotateX interpolated to `s*a+2l+a` over first 52% | 0 (scrub) | linear mapRange | per line `-t*a` | line angle depends on viewport height; no separate mobile flag | from code; clone applies wrapper + per-line offset on each line with `transformPerspective = 0.6*innerHeight` |
| A-08 | Solution | rolling-lines wrapper | same scroll | rotateX 0, autoAlpha 0, blur 16px | rotateX interpolated, autoAlpha 1 then 0 from 80-88%, blur up to 18px | 0 (scrub) | cubic out | none | same | from code |
| A-09 | Solution | `[data-orbit-card]` (12 cards) | same scroll; master window `[0.42,0.93]` | autoAlpha 0, `x/y` offscreen, rotation ±(6+12a) | `x = ±min(0.22*vw,360)*sin(pi*local)^1.25`, `y` 1.22*vh -> -1.22*vh, rotation cos decay, autoAlpha 1 then 0 | 0 (scrub) | sine/cosine easing | `h = 1+(12-1)*0.15 = 2.65`; card `i` window `local(i) = master*h - 0.15*i`, so global start `0.42+0.51*(0.15*i/h)`, end `0.42+0.51*((1+0.15*i)/h)`; the last card ends at local 1 (global 0.93) | x amplitude uses `0.22*window.innerWidth` (max 360); clone additionally culls cards whose rotated box leaves the pinned viewport (estimated) | orbit maths from code; cull estimated |
| A-10 | Investment | `#investment [aria-label]` wrapper | scroll `top top -> bottom bottom`, scrub | autoAlpha 0, y 60px, blur 18px | autoAlpha 1 (05-22% progress), y 0, blur 0; reverse fade 72-100% | 0 (scrub) | `1-(1-x)^3` | none | same | from code |
| A-11 | Why Me | `#why-me .why-media` (absolute canvas layer behind heading) | scroll `top bottom -> bottom top` + continuous clock | image cards orbit around heading center | scroll progress sets orbit phase `e1(progress)*PI*2*scrollTurns` (e1 ramps 0.1..0.9 -> 0.4..0.9) and tilts ring (tiltX/tiltZ lerp by e1); clock adds `elapsed*speed` spin; cards face tangent with banked basis | continuous | continuous | IntersectionObserver `rootMargin:"40% 0px"` switches frameloop `demand/always`; pixelated-transition cover hides canvas | 12 logo/image cards (6 logos repeated), curved planes, radial vignette plane behind cards, DOM radial overlay | camera/lookAt/fog/renderOrder/curve/bank/tangent recovered; exact DOM overlay + depthTest-off layering reproduced; some material/vignette alpha values estimated |
| A-12 | Why Me | heading lines | load / static | visible | no animation detected in pristine chunk | none | none | none | same | observed from code (no animation) |
| A-13 | Get Started | `#get-started` heat/fire canvas | IntersectionObserver `rootMargin 240% 0px` + passive global pointermove | warm-started empty heat texture | pointer heat trail, 16-point tail, energy decays `0.88-0.12*calm`; calm on pointer enter of CTA | continuous | exponential smoothing `.08/.22` | none | grid size 7px instead of 10px | camera/grid/tail/smoothing/decay/palette from trusted backup; orthographic camera values and DPR cap `[1,2]` estimated |
| A-14 | Get Started | heading and CTA | static | visible | no animation detected | none | none | none | same | observed (screenshots) |
| A-15 | Global / cursor | `#unicorn canvas` + Unicorn scene | load + pointermove | `gradient`, `mouseDraw`, `pixelate` effects from `cursor-trail.json` | animated cursor trail (gradient + drawing + pixelation) | UNKNOWN (runtime-defined) | UNKNOWN | UNKNOWN | Unicorn scene may disable itself on touch devices (not observed) | observed from code, values UNKNOWN |
| A-16 | Global / loader | pixelated transition canvas | asset load + hero/why ready | cover visible | cover removed when ready | UNKNOWN | UNKNOWN | none | same | estimated (visual only; code not attributed confidently) |

## Decisions recorded

- Hero: Three.js scene (observed `three.js r181` canvas and chunk code) -> rebuild with Three.js.
- Cursor: Unicorn Studio scene loading `cursor-trail.json` (observed in chunk `afdc74784cb0a780.js`) -> **user chose independent rebuild**; no Unicorn runtime will be added. See `docs/decisions.md`.

## CHECK

All six sections have rows (Intro A-01..A-03, Problem A-04..A-06, Solution A-07..A-09, Investment A-10, Why Me A-11/A-12, Get Started A-13/A-14); global effects A-15/A-16 are additional. All requested keywords were searched. 18 screenshots exist at the three required widths.



```js
let l=i/r*Math.PI*2,...;let n=l+e1(e0.progress)*Math.PI*2*eK.scrollTurns+e;to(n,e5),to(n+.05,e4),... t.position.copy(e5),t.quaternion.copy(tr),t.renderOrder=10*(e5.z>0)
```

```js
function tl(){... radialGradient(256,256,61.44,256,256,256);n.addColorStop(0,"rgba(5, 5, 5, 0.88)"),n.addColorStop(.45,"rgba(5, 5, 5, 0.5)"),n.addColorStop(1,"rgba(5, 5, 5, 0)"),... (0,t.jsxs)("mesh",{position:[eK.cx,eK.cy,0],renderOrder:5,children:[(0,t.jsx)("planeGeometry",{args:eJ}),(0,t.jsx)("meshBasicMaterial",{map:e,transparent:!0,depthTest:!1,depthWrite:!1,toneMapped:!1})]})}
```

```js
... (0,t.jsx)(i.Canvas,{frameloop:a?"always":"demand",camera:{position:[0,2.2,8.5],fov:42},dpr:[1,2],gl:{antialias:!0,alpha:!0,powerPreference:"high-performance",stencil:!1},onCreated:({gl:e})=>e.setClearColor(0,0),...})
```

```js
let e=new IntersectionObserver(([e])=>{e.isIntersecting&&c(!0)},{rootMargin:"40% 0px"}); ... let e=s.ScrollTrigger.create({trigger:r.current,start:"top bottom",end:"bottom top",invalidateOnRefresh:!0,onUpdate:e=>{e0.progress=e.progress}});
```

DOM/layering recovered: Why Me section uses a full-bleed absolute media container (`eq`: absolute inset:0, z-index:2, pointer-events:none) holding the Canvas behind the heading; the heading/content sits above it (z-index:3) with a radial dark overlay (`background: radial-gradient(ellipse 58% 48% at 50% 46%, rgba(0,0,0,0.62)... )`). There is no front/back canvas split in the recovered code; depth ordering is handled by per-card `renderOrder = 10*(z>0)` plus `depthTest:false/depthWrite:false` and the vignette mesh at `renderOrder:5`. Estimated deviation: original `radiusZ` was 2.0 (ellipse); config uses 2.2 for a circular orbit to satisfy the H2 equal-distance acceptance test and `params.estimated:true` is set. Camera `near/far` not in recovered snippet (schema defaults/values kept).
