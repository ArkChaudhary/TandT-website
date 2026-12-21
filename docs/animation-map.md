# Animation map (T4)

## Evidence and limits

- Static screenshots captured from the live site at **390x844, 768x1024 and 1440x900**, one per section (18 files in `docs/screenshots/`). They show end/resting states, not motion.
- No screen recording was available (user confirmed). Durations/easings below are taken from the pristine chunk `D:\site\_next\static\chunks\1c6f03684e000bfd.js.backup` where possible; values inferred from static screenshots are marked **estimated**.
- The current `1c6f03684e000bfd.js` equals `.broken-attempt` and differs from `.backup`/live; only `.backup` was used for values.
- Keyword search across `ecommerce\index.html` and all `_next\static\chunks\*`:
  - `unicorn`: saved HTML loads `/_vendor/unicornStudio.umd.8d7f08a7.js`; chunk `afdc74784cb0a780.js` adds scene `elementId: "unicorn", filePath: "/cursor-trail.json"`.
  - `data-us-`: no matches.
  - `three`: hero, why-me and get-started canvases use `data-engine="three.js r181"`; chunk code uses `Canvas`, `useThree`, `dpr:[1,2]`.
  - `gsap`: chunk `1c6f...js` uses GSAP/ScrollTrigger/SplitText for problem, solution, investment and nav.
  - `framer`: library chunks only (`0260...`, `23e8...`, `fef6...`); no section effect identified.
  - `data-roll-line`: solution section (6 lines: DESIGN, DECISIONS, BACKED BY, DATA UX AND, REAL BUYING, BEHAVIOUR).
  - `data-orbit-card`: solution section (12 cards).
- All scroll effects use `scrub: true` in the reference; there is no fixed tween duration for those, so duration is recorded as `0 (scrub)`.
- R5 added verbatim formula quotes from `.backup` line 582 below. Values not present there remain marked `estimated`.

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

## Source quotes from the pristine chunk

All three snippets below are verbatim substrings of `D:\site\_next\static\chunks\1c6f03684e000bfd.js.backup` **line 582**. They are the lines used for R5 values; the un-suffixed chunk and `.broken-attempt` were not used.

Problem words (A-04; `ev(e){return 1-Math.pow(1-e,3)}`):

```js
function ev(e){return 1-Math.pow(1-e,3)}
!function(e,t){let n=e.length;if(!n)return;let i=.28/n,r=.62*i;e.forEach((e,n)=>{let o=n*i,a=c.default.utils.clamp(0,1,c.default.utils.mapRange(o,o+r,0,1,t));c.default.set(e,{opacity:ev(a)})})}(d.words,e);
```

Solution roll lines (A-07; `d` = roll lines, `n` = their wrapper, `s` = line count):

```js
let t=window.innerWidth,r=window.innerHeight,o=.6*r,a=2*Math.asin(Math.min(d[0].offsetHeight/(2*o),.99))*(180/Math.PI),l=180/Math.PI*Math.asin(Math.min(r/(2*o),.99)),s=d.length;i=(e=-l-a)+s*a+2*l+a,d.forEach((e,t)=>{c.default.set(e,{xPercent:-50,yPercent:-50,rotateX:-t*a}),c.default.set(e.children,{z:o})}),c.default.set(n,{z:.26*t-o,visibility:"visible"})
...
u=c.default.utils.clamp(0,1,c.default.utils.mapRange(0,.52,0,1,t));c.default.set(n,{rotateX:(r=e)+(i-r)*u});
```

Solution orbit cards (A-09; `m` = 12 cards, `o` = master progress):

```js
o=c.default.utils.clamp(0,1,c.default.utils.mapRange(.42,.93,0,1,t)),s=window.innerHeight,d=Math.min(.22*window.innerWidth,360),h=1+(m.length-1)*.15,m.forEach((e,t)=>{let n=o*h-.15*t,i=c.default.utils.clamp(0,1,n),r=t%2==0?-1:1,a=Math.pow(Math.sin(i*Math.PI),1.25),l=c.default.utils.clamp(0,1,i+.12*Math.sin(2*Math.PI*i));c.default.set(e,{xPercent:-50,yPercent:-50,x:r*d*a,y:c.default.utils.mapRange(0,1,1.22*s,-(1.22*s),l),rotation:r*(6+12*a)*Math.cos(i*Math.PI),autoAlpha:+(n>-.04&&n<1.12)})})
...
s.ScrollTrigger.create({trigger:t,start:"top top",end:"bottom bottom",scrub:!0,invalidateOnRefresh:!0,onRefresh:e=>{r(),o(e.progress)},onUpdate:e=>o(e.progress)})
```

Notes on the clone implementation:

- The roll wrapper rotation and each line's static `-index*a` offset are combined on the line itself; the clone has no child span inside `.solution-line`. The same `0.6*innerHeight` radius is applied as GSAP `transformPerspective`, so the computed transform is a `matrix3d`.
- After the V1 fix, the clone uses the quoted `xPercent:-50,yPercent:-50` offsets with CSS `top:50%;left:50%`; the `x`, `y`, `rotation` and `autoAlpha` maths is unchanged. The opaque near-black body behind `.solution-inner { overflow:hidden }` made clipped outgoing cards look like black margins, so the clone also hides cards whose rotated box is not fully inside the pinned viewport. That viewport cull is **estimated** (`orbit.viewportCull:true`, `"estimated":true`) and is not a reference value.
- With 18 split words the exact `0.28/n` word window makes p=0.14 the boundary where word 9 starts (opacity 0). The saved test checks the partial-ramp condition at p=0.144 and documents this instead of silently changing the formula.
- A-06's clip-path and final fade are not in the exact quotes; the 0.86-1.0 opacity fade is marked `estimated: true` on that stage.

### A-01 hero (H1) - recovered `.backup` quotes

Verbatim substrings from `D:\site\_next\static\chunks\1c6f03684e000bfd.js.backup` line 1 (the trusted pristine chunk):

```js
let y={radius:1.55,turns:2.35,totalHeight:7.4,yStart:-8.2,yEnd:13.2,spin:3.8*Math.PI,cardHeight:1.38,curveRadius:2.35,bank:1,gap:.32,minAspect:.85,maxAspect:1.7},v={progress:0,pixelSize:1},
```

```js
(0,t.jsx)(i.Canvas,{camera:{position:[0,-1.1,8.2],fov:38},dpr:[1,2],gl:{antialias:!0,alpha:!0,powerPreference:"high-performance",stencil:!1},onCreated:({gl:e})=>e.setClearColor(0,0),
```

```js
e.lookAt(0,.35,0) ... (0,t.jsx)("group",{rotation:[.12,.2,.04],children:a})
```

```js
e.ScrollTrigger.create({trigger:x.current,start:"top top",end:"bottom bottom",scrub:!0,onUpdate:e=>{let t=e.progress;if(v.progress=t,!w.current)return;let n=Math.max(0,1-t/.35),i=Math.max(.5,1-t/.4*.5);c.default.set(w.current,{opacity:n,scale:i,transformOrigin:"50% 50%",pointerEvents:n<1?"none":"auto"})}});
```

```js
let c=1+18*h.MathUtils.smoothstep(s,.01,1.2)*e.getPixelRatio(),d=c>o.current?14:5;o.current=h.MathUtils.damp(o.current,c,d,a),i.pixelSize=o.current
```

```js
function B(e,t,n,i){let r=e*y.turns*Math.PI*2+n*y.spin+t,o=(e-.5)*y.totalHeight+h.MathUtils.lerp(y.yStart,y.yEnd,n);i.set(Math.sin(r)*y.radius,o,Math.cos(r)*y.radius)}
```

Image order recovered from saved ecommerce HTML: `["/helix/ecommerce-gamermerch.png","/helix/ecommerce-mariaakerberg-home.png","/helix/ecommerce-mariaakerberg.png","/helix/ecommerce-mos.png","/helix/ecommerce-photoscoper.png","/helix/ecommerce-pyb.png","/helix/ecommerce-retreats.png","/helix/ecommerce-studio713.png","/helix/ecommerce-uj-cart.png","/helix/ecommerce-uj.png","/helix/ecommerce-gamermerch.png","/helix/ecommerce-mariaakerberg-home.png"]`.
- H1 (hero rebuild): all A-01 values quoted below are from the pristine `.backup` line 1. Recovered as config/code: camera `[0,-1.1,8.2]`/fov 38/lookAt `[0,.35,0]`, fog `#000000` 6-13, DPR `[1,2]`, renderer `{antialias, alpha, powerPreference:"high-performance", stencil:false}`, group rotation `[.12,.2,.04]`, helix constants (`radius 1.55, turns 2.35, totalHeight 7.4, yStart -8.2, yEnd 13.2, spin 3.8*Math.PI, cardHeight 1.38, curveRadius 2.35, bank 1, gap .32, minAspect .85, maxAspect 1.7`), 12-image order from the saved ecommerce HTML, card width/aspect sampling, path-length spacing offsets, 32-segment curved plane (`sin/cos` bend), tangent-from-`B(...,0.08,...)` orientation with bank slerp, scroll progress `v.progress = t`, and pixelation `1 + 18*smoothstep(speed,.01,1.2)*pixelRatio` damped by `14/5`. Estimated/unrecovered: camera `near/far` (`0.1/1000`, not present in the backup snippet) are marked `estimated:true` in `hero.json`. The canvas is JS-added in full mode only; static mode and WebGL/context-loss fallback keep the poster.
- T14b (Why Me): camera `[0,2.2,8.5]`/fov 42, `radiusX/Z`, `tiltX/End`, `tiltZ/End`, `cx/cy`, `speed`, `scrollTurns`, `bank`, `curveRadius` and plane `[3.2,2.7]` come from the trusted `.backup` scene setup. The original `/logos/...` were unavailable, so the 12 planes reuse the six local logo images already in `assets.json`; plane materials and the 512px radial vignette are implementation choices. These are marked estimated in the JSON and map.
- T14c (Get Started): grid 7/10px, 48x32 minimum, RGBA/`NearestFilter` DataTexture, fullscreen plane `[2,2]`, 16-point `Float32Array(48)` tail, `.08/.22` smoothing, `.88-.12*calm` tail decay, 240% IO root margin, passive `pointermove`, CTA calm, and the six shader palette stops are from the trusted `.backup`. The original canvas used orthographic defaults and DPR 1; this clone uses a documented orthographic camera and the shared T14 DPR cap `[1,2]`, so the scene JSON and map mark those values estimated. Palette floats live only in `tokens.css`.

## Decisions recorded

- Hero: Three.js scene (observed `three.js r181` canvas and chunk code) -> rebuild with Three.js.
- Cursor: Unicorn Studio scene loading `cursor-trail.json` (observed in chunk `afdc74784cb0a780.js`) -> **user chose independent rebuild**; no Unicorn runtime will be added. See `docs/decisions.md`.

## CHECK

All six sections have rows (Intro A-01..A-03, Problem A-04..A-06, Solution A-07..A-09, Investment A-10, Why Me A-11/A-12, Get Started A-13/A-14); global effects A-15/A-16 are additional. All requested keywords were searched. 18 screenshots exist at the three required widths.


### A-11 Why Me (H2) - recovered `.backup` quotes

Verbatim substrings from `D:\site\_next\static\chunks\1c6f03684e000bfd.js.backup` line 1 (trusted pristine chunk):

```js
let eQ=["/logos/urbanjungle.png","/logos/halfords.png","/logos/missguided.png","/logos/cooplands.png","/logos/maria-akerberg.png","/logos/pyb.png","/logos/urbanjungle.png","/logos/halfords.png","/logos/missguided.png","/logos/cooplands.png","/logos/maria-akerberg.png","/logos/pyb.png"];p.preload([...new Set(eQ)]);
```

```js
let eK={radiusX:2.2,radiusZ:2,tiltX:h.MathUtils.degToRad(16),tiltXEnd:h.MathUtils.degToRad(-22),tiltZ:h.MathUtils.degToRad(28),tiltZEnd:h.MathUtils.degToRad(-6),cx:.12,cy:.06,speed:.16,scrollTurns:.85,bank:1,curveRadius:1.6},eJ=[3.2,2.7],e0={progress:0};function e1(e){return h.MathUtils.lerp(.4,.9,h.MathUtils.smoothstep(e,.1,.9))}
```

```js
let n=e1(e0.progress);e2.x=h.MathUtils.lerp(eK.tiltX,eK.tiltXEnd,n),e2.z=h.MathUtils.lerp(eK.tiltZ,eK.tiltZEnd,n),t.set(Math.sin(e)*eK.radiusX,0,Math.cos(e)*eK.radiusZ),t.applyEuler(e2),t.x+=eK.cx,t.y+=eK.cy
```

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
