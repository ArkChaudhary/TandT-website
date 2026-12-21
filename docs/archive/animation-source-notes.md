Archived 2026-12-21: clone phase. Paths and instructions here are out of date.

# Animation source notes

## Evidence and limits

- Static screenshots were captured at 390x844, 768x1024 and 1440x900, one per section (18 files). They show end/resting states, not motion.
- No screen recording was available. Durations/easings came from pristine reference code where possible; values inferred from static screenshots are estimated.
- The pristine backup chunk was used for values; other or broken variants were not.
- All scroll effects in the reference use scrub; durations are recorded as 0 (scrub).

## Source quotes from the pristine chunk

Problem words:

```js
function ev(e){return 1-Math.pow(1-e,3)}
!function(e,t){let n=e.length;if(!n)return;let i=.28/n,r=.62*i;e.forEach((e,n)=>{let o=n*i,a=c.default.utils.clamp(0,1,c.default.utils.mapRange(o,o+r,0,1,t));c.default.set(e,{opacity:ev(a)})})}(d.words,e);
```

Solution orbit cards:

```js
o=c.default.utils.clamp(0,1,c.default.utils.mapRange(.42,.93,0,1,t)),s=window.innerHeight,d=Math.min(.22*window.innerWidth,360),h=1+(m.length-1)*.15,m.forEach((e,t)=>{let n=o*h-.15*t,i=c.default.utils.clamp(0,1,n),r=t%2==0?-1:1,a=Math.pow(Math.sin(i*Math.PI),1.25),l=c.default.utils.clamp(0,1,i+.12*Math.sin(2*Math.PI*i));c.default.set(e,{xPercent:-50,yPercent:-50,x:r*d*a,y:c.default.utils.mapRange(0,1,1.22*s,-(1.22*s),l),rotation:r*(6+12*a)*Math.cos(i*Math.PI),autoAlpha:+(n>-.04&&n<1.12)})})
```

### A-01 hero

```js
let y={radius:1.55,turns:2.35,totalHeight:7.4,yStart:-8.2,yEnd:13.2,spin:3.8*Math.PI,cardHeight:1.38,curveRadius:2.35,bank:1,gap:.32,minAspect:.85,maxAspect:1.7},v={progress:0,pixelSize:1},
```

```js
(0,t.jsx)(i.Canvas,{camera:{position:[0,-1.1,8.2],fov:38},dpr:[1,2],gl:{antialias:!0,alpha:!0,powerPreference:"high-performance",stencil:!1},onCreated:({gl:e})=>e.setClearColor(0,0),
```

```js
function B(e,t,n,i){let r=e*y.turns*Math.PI*2+n*y.spin+t,o=(e-.5)*y.totalHeight+h.MathUtils.lerp(y.yStart,y.yEnd,n);i.set(Math.sin(r)*y.radius,o,Math.cos(r)*y.radius)}
```

### A-11 Why Me

```js
let eQ=["/logos/urbanjungle.png","/logos/halfords.png","/logos/missguided.png","/logos/cooplands.png","/logos/maria-akerberg.png","/logos/pyb.png","/logos/urbanjungle.png","/logos/halfords.png","/logos/missguided.png","/logos/cooplands.png","/logos/maria-akerberg.png","/logos/pyb.png"];p.preload([...new Set(eQ)]);
```

```js
let eK={radiusX:2.2,radiusZ:2,tiltX:h.MathUtils.degToRad(16),tiltXEnd:h.MathUtils.degToRad(-22),tiltZ:h.MathUtils.degToRad(28),tiltZEnd:h.MathUtils.degToRad(-6),cx:.12,cy:.06,speed:.16,scrollTurns:.85,bank:1,curveRadius:1.6},eJ=[3.2,2.7],e0={progress:0};function e1(e){return h.MathUtils.lerp(.4,.9,h.MathUtils.smoothstep(e,.1,.9))}
```
