import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// ===== animation-values.js (from src/core/animation-values.js) =====
/* Value resolution helpers for the animation engine.
   Kept separate from type builders so timing, easing and viewport maths stay
   identical across every animation type. */

const clamp01 = (value) => Math.min(1, Math.max(0, value));

function mapRange(inMin, inMax, outMin, outMax, value) {
  if (inMax === inMin) return outMax;
  return outMin + ((value - inMin) / (inMax - inMin)) * (outMax - outMin);
}

const cubicOut = (value) => 1 - (1 - value) ** 3;

const EASES = {
  none: (t) => t,
  linear: (t) => t,
  'power1.out': (t) => 1 - (1 - t) ** 1,
  'power2.out': (t) => 1 - (1 - t) ** 2,
  'power3.out': cubicOut,
  'power4.out': (t) => 1 - (1 - t) ** 4,
  'cubic.out': cubicOut,
};

function easeFn(name) {
  return EASES[name] || EASES[`${name}.out`] || EASES.none;
}

function merged(base, override) {
  return { ...(base || {}), ...(override || {}) };
}

/**
 * Viewport-relative keys stay as GSAP function values so they are recomputed
 * on every ScrollTrigger refresh (resize, font load, breakpoint change).
 */
export function normalizeValues(values = {}) {
  const result = {};
  for (const [key, value] of Object.entries(values)) {
    const match = /^([xy])(Vw|Vh)$/.exec(key);
    if (match && typeof value === 'number') {
      const axis = match[1];
      const sizeKey = match[2] === 'Vw' ? 'innerWidth' : 'innerHeight';
      result[axis] = () => (value / 100) * window[sizeKey];
    } else if (key === 'transformPerspectiveVh' && typeof value === 'number') {
      result.transformPerspective = () => (value / 100) * window.innerHeight;
    } else {
      result[key] = value;
    }
  }
  return result;
}

/** Merge base values with the matching breakpoint override. */
export function resolveValues(animation, conditions = {}) {
  const bp = animation.breakpoints || {};
  const active = conditions.mobile ? bp.mobile : conditions.tablet ? bp.tablet : bp.desktop;
  return {
    from: merged(animation.from, active?.from),
    to: merged(animation.to, active?.to),
    duration: active?.duration ?? animation.duration ?? 0,
    stagger: active?.stagger ?? animation.stagger ?? 0,
    ease: active?.ease ?? animation.ease ?? 'none',
    stages: active?.stages || animation.stages || [],
    window: active?.window || animation.trigger?.window || [0, 1],
    wordRamp: active?.wordRamp ?? animation.wordRamp ?? 0.62,
    orbit: merged(animation.orbit, active?.orbit),
  };
}

/* Exact geometry from the pristine .backup chunk (line 582):
   radius = .6 * innerHeight; line angle = 2*asin(lineHeight/(2*radius));
   horizon = asin(innerHeight/(2*radius)); wrapper start = -horizon-angle;
   wrapper end = lineCount*angle + 2*horizon + angle. The clone applies the
   wrapper rotation to each line (minus its own -index*angle offset) and gives
   the same element transformPerspective, because the clone has no child span
   inside each line. */
function rollGeometry(targets) {
  const first = targets[0];
  const lineHeight = first?.offsetHeight
    || Number.parseFloat(first ? getComputedStyle(first).lineHeight : '0')
    || 0;
  const radius = 0.6 * window.innerHeight;
  const angle = 2 * Math.asin(Math.min(lineHeight / (2 * radius), 0.99)) * (180 / Math.PI);
  const horizon = Math.asin(Math.min(window.innerHeight / (2 * radius), 0.99)) * (180 / Math.PI);
  return { radius, angle, horizon, count: targets.length };
}

function rollValue(expression, context) {
  const geometry = rollGeometry(context.targets);
  const index = context.index || 0;
  switch (expression) {
    case 'roll:radius': return geometry.radius;
    case 'roll:angle': return geometry.angle;
    case 'roll:horizon': return geometry.horizon;
    case 'roll:start': return -geometry.horizon - geometry.angle - index * geometry.angle;
    case 'roll:end': return (geometry.count + 1) * geometry.angle + 2 * geometry.horizon - index * geometry.angle;
    default: return 0;
  }
}

function resolveSingle(value, context) {
  if (typeof value === 'function') return value();
  if (typeof value === 'string' && value.startsWith('roll:')) return rollValue(value, context);
  return value;
}

function numericStringParts(value) {
  if (typeof value !== 'string') return null;
  const match = value.match(/^(.*?)(-?\d+(?:\.\d+)?)(.*)$/);
  if (!match) return null;
  return { prefix: match[1], value: Number(match[2]), suffix: match[3] };
}

function interpolate(from, to, progress, context) {
  const a = resolveSingle(from, context);
  const b = resolveSingle(to, context);
  if (typeof a === 'number' && typeof b === 'number') return a + (b - a) * progress;
  if (typeof a === 'string' && typeof b === 'string') {
    if (a === b) return a;
    const first = numericStringParts(a);
    const second = numericStringParts(b);
    if (first && second && first.prefix === second.prefix && first.suffix === second.suffix) {
      return `${first.prefix}${first.value + (second.value - first.value) * progress}${second.suffix}`;
    }
  }
  if (typeof a === 'boolean' && typeof b === 'boolean') return progress < 0.5 ? a : b;
  return progress < 0.5 ? a : b;
}

function interpolateValues(fromValues = {}, toValues = {}, progress, context) {
  const result = {};
  for (const key of new Set([...Object.keys(fromValues), ...Object.keys(toValues)])) {
    const a = key in fromValues ? fromValues[key] : toValues[key];
    const b = key in toValues ? toValues[key] : fromValues[key];
    result[key] = interpolate(a, b, progress, context);
  }
  return result;
}

function concreteValues(values, context) {
  const result = {};
  for (const [key, raw] of Object.entries(values || {})) {
    const value = resolveSingle(raw, context);
    const match = /^([xy])(Vw|Vh)$/.exec(key);
    if (match && typeof value === 'number') {
      const sizeKey = match[2] === 'Vw' ? 'innerWidth' : 'innerHeight';
      result[match[1]] = (value / 100) * window[sizeKey];
    } else if (key === 'transformPerspectiveVh' && typeof value === 'number') {
      result.transformPerspective = (value / 100) * window.innerHeight;
    } else {
      result[key] = value;
    }
  }
  return result;
}

/** Map section progress into the animation's own window. */
function windowProgress(progress, range) {
  const [start, end] = range || [0, 1];
  if (end <= start) return progress >= end ? 1 : 0;
  return clamp01((progress - start) / (end - start));
}

/** Spread a per-item stagger inside the already windowed progress. */
function itemProgress(progress, stagger, index) {
  const offset = Math.min(Math.max(stagger || 0, 0) * index, 0.95);
  return offset + progress * (1 - offset);
}

function stageState(stages, progress, easeName, context) {
  if (!stages.length) return {};
  const first = stages[0];
  const last = stages[stages.length - 1];
  if (progress <= first.progress) return first.values || {};
  if (progress >= last.progress) return last.values || {};
  for (let i = 1; i < stages.length; i += 1) {
    const previous = stages[i - 1];
    const current = stages[i];
    const fromProgress = previous.progress ?? (i - 1) / (stages.length - 1);
    const toProgress = current.progress ?? i / (stages.length - 1);
    if (progress <= toProgress) {
      const local = clamp01((progress - fromProgress) / (toProgress - fromProgress || 1));
      const eased = easeFn(current.ease || easeName)(local);
      return interpolateValues(previous.values, current.values, eased, context);
    }
  }
  return last.values || {};
}

export {
  clamp01,
  mapRange,
  easeFn,
  interpolateValues,
  concreteValues,
  windowProgress,
  itemProgress,
  stageState,
};

// ===== animation-types.js (from src/core/animation-types.js) =====
/* Animation type builders. Each builder turns resolved values into an `apply`
   function; timing, easing and value maths live in animation-values.js. */

function buildFromToApply(animation, values, targets) {
  const ease = easeFn(values.ease);
  return (progress) => {
    const scoped = windowProgress(progress, values.window);
    targets.forEach((target, index) => {
      const context = { targets, index, target };
      const local = ease(itemProgress(scoped, values.stagger, index));
      const state = interpolateValues(values.from, values.to, local, context);
      gsap.set(target, concreteValues(state, context));
    });
  };
}

function buildStagesApply(values, targets) {
  return (progress) => {
    const scoped = windowProgress(progress, values.window);
    targets.forEach((target, index) => {
      const context = { targets, index, target };
      const local = itemProgress(scoped, values.stagger, index);
      const state = stageState(values.stages, local, values.ease, context);
      gsap.set(target, concreteValues(state, context));
    });
  };
}

function wordRampFor(values) {
  return values.wordRamp ?? 0.62;
}

function createTextRevealApply(animation, values, targets) {
  const state = { pieces: [], progress: 0, splitTween: null };
  const type = animation.split === 'lines' ? 'lines' : 'words';

  const applyText = () => {
    const pieces = state.pieces;
    if (!pieces.length) return;
    const [start, end] = values.window;
    const wordWindow = (end - start) / pieces.length;
    const ramp = Math.max(wordRampFor(values) * wordWindow, 1e-6);
    const ease = easeFn(values.ease);
    pieces.forEach((piece, index) => {
      const context = { targets: pieces, index, target: piece };
      const itemStart = start + index * wordWindow;
      const local = clamp01((state.progress - itemStart) / ramp);
      const stateValues = interpolateValues(values.from, values.to, ease(local), context);
      gsap.set(piece, concreteValues(stateValues, context));
    });
  };

  const split = SplitText.create(targets, {
    type,
    autoSplit: true,
    onSplit(self) {
      state.pieces = type === 'lines' ? self.lines : self.words;
      applyText();
      return state.splitTween;
    },
  });

  return {
    apply(progress) {
      state.progress = progress;
      applyText();
    },
    kill() {
      state.splitTween?.kill();
      split.revert();
    },
  };
}

function buildOrbitApply(values, targets) {
  const orbit = values.orbit || {};
  const [start, end] = orbit.window || values.window || [0, 1];
  const count = targets.length;
  const span = 1 + (count - 1) * orbit.stagger;
  const xRatio = orbit.xRatio ?? 0.22;
  const xMax = orbit.xMax ?? 360;
  const yVh = orbit.yVh ?? 122;
  const yAmplitude = () => (yVh / 100) * window.innerHeight;
  const wobble = orbit.yWobble ?? 0.12;
  const rotationBase = orbit.startRotation ?? 6;
  const rotationSwing = orbit.rotationSwing ?? 12;
  const visibleBefore = orbit.visibleBefore ?? -0.04;
  const visibleAfter = orbit.visibleAfter ?? 1.12;
  const viewportCull = orbit.viewportCull === true;

  return (progress) => {
    const master = windowProgress(progress, [start, end]);
    const amplitude = Math.min(xRatio * window.innerWidth, xMax);
    const height = yAmplitude();
    targets.forEach((target, index) => {
      // Exact .backup rescale: n = master*(1+(N-1)*stagger) - stagger*index.
      // The last card reaches n=1 when master=1, which maps to global `end`.
      const n = master * span - orbit.stagger * index;
      const local = clamp01(n);
      const sign = index % 2 === 0 ? -1 : 1;
      const sine = Math.sin(local * Math.PI);
      const xShape = sine ** (orbit.xPower ?? 1.25);
      const x = sign * amplitude * xShape;
      const l = clamp01(local + wobble * Math.sin(2 * Math.PI * local));
      const y = mapRange(0, 1, height, -height, l);
      const rotation = sign * (rotationBase + rotationSwing * xShape) * Math.cos(local * Math.PI);
      let autoAlpha = n > visibleBefore && n < visibleAfter ? 1 : 0;
      if (autoAlpha && viewportCull) {
        // Estimated: the original relies on overflow:hidden to clip cards that
        // leave the pinned box. The clone hides those cards instead, so their
        // computed opacity matches what the owner can actually see.
        const headerBottom = document.querySelector('.site-header')?.getBoundingClientRect().bottom ?? 0;
        const w = target.offsetWidth || 0;
        const h = target.offsetHeight || 0;
        const radians = Math.abs(rotation) * Math.PI / 180;
        const halfW = (w * Math.cos(radians) + h * Math.sin(radians)) / 2;
        const halfH = (w * Math.sin(radians) + h * Math.cos(radians)) / 2;
        const cx = window.innerWidth / 2 + x;
        const cy = window.innerHeight / 2 + y;
        autoAlpha = cx - halfW >= -1 && cx + halfW <= window.innerWidth + 1
          && cy - halfH >= headerBottom - 1 && cy + halfH <= window.innerHeight + 1 ? 1 : 0;
      }
      gsap.set(target, { xPercent: -50, yPercent: -50, x, y, rotation, autoAlpha });
    });
  };
}

function buildSequenceApply(animation, values, section, targets) {
  const steps = animation.steps || [];
  const [start, end] = values.window;
  const perStep = steps.length ? (end - start) / steps.length : 0;
  return (progress) => {
    steps.forEach((step, index) => {
      const stepTargets = Array.from(section.querySelectorAll(step.target));
      if (!stepTargets.length) return;
      const stepValues = resolveValues(step);
      const stepStart = start + index * perStep;
      const local = clamp01((progress - stepStart) / (perStep || 1));
      const eased = easeFn(stepValues.ease)(local);
      stepTargets.forEach((target, targetIndex) => {
        const context = { targets: stepTargets, index: targetIndex, target };
        const state = interpolateValues(stepValues.from, stepValues.to, eased, context);
        gsap.set(target, concreteValues(state, context));
      });
    });
  };
}

export {
  buildFromToApply,
  buildStagesApply,
  createTextRevealApply,
  buildOrbitApply,
  buildSequenceApply,
};

// ===== animation-engine.js (from src/core/animation-engine.js) =====

gsap.registerPlugin(ScrollTrigger, SplitText);


/* A scrubbed tween has no fixed real-time duration: GSAP maps the whole
   timeline onto the scroll range. 1 is the internal timeline unit. */
const SCRUB_UNIT = 1;

const MEDIA = {
  mobile: '(max-width: 767px)',
  tablet: '(min-width: 768px) and (max-width: 1023px)',
  desktop: '(min-width: 1024px)',
};

/**
 * The single animation engine. Section configs describe what to animate;
 * this module only decides how. New behaviour = new engine `type`.
 */
export class AnimationEngine {
  constructor({ configs = [], reducedMotion = false, debug = false, onError, onWarning } = {}) {
    this.configs = configs;
    this.reducedMotion = reducedMotion;
    this.debug = debug;
    this.onError = onError;
    this.onWarning = onWarning;
    this.instances = new Map();
    this.matchMedia = null;
  }

  init() {
    if (this.reducedMotion) return this;

    this.matchMedia = gsap.matchMedia();
    for (const { path, config } of this.configs) {
      const section = document.getElementById(config.section);
      if (!section) {
        this.onError?.(`${path} /section: section id "${config.section}" not found`);
        continue;
      }
      for (const [index, animation] of (config.animations || []).entries()) {
        this.matchMedia.add(MEDIA, (context) => {
          const values = resolveValues(animation, context.conditions);
          const instance = this.create(animation, values, section, path, index);
          if (instance) this.instances.set(animation.id, instance);
          // matchMedia calls this again on resize; kill and re-split cleanly.
          return () => {
            instance?.kill?.();
            this.instances.delete(animation.id);
          };
        });
      }
      if (this.debug && path) console.debug('[animation] loaded', path);
    }
    ScrollTrigger.refresh();
    return this;
  }

  create(animation, values, section, path, index) {
    const targets = Array.from(section.querySelectorAll(animation.target));
    if (!targets.length) {
      this.onWarning?.(
        `${path} /animations/${index}/target: selector "${animation.target}" matched no elements in #${section.id} (animation "${animation.id}")`
      );
      return null;
    }

    const scrubbed = animation.trigger?.type === 'scroll' && animation.trigger.scrub !== false;
    const duration = scrubbed ? SCRUB_UNIT : Math.max(values.duration, 0.001);
    const common = {
      duration,
      ease: values.ease,
      stagger: values.stagger,
      delay: animation.delay || 0,
    };

    let apply;
    let helper = null;
    if (animation.type === 'textReveal') {
      helper = createTextRevealApply(animation, values, targets);
      apply = helper.apply;
    } else if (animation.type === 'sequence') {
      apply = buildSequenceApply(animation, values, section, targets);
    } else if (animation.type === 'stages') {
      apply = buildStagesApply(values, targets);
    } else if (animation.type === 'orbit') {
      apply = buildOrbitApply(values, targets);
    } else {
      apply = buildFromToApply(animation, values, targets);
    }

    if (scrubbed) {
      let progress = 0;
      const trigger = ScrollTrigger.create({
        trigger: section,
        start: animation.trigger.start || 'top top',
        end: animation.trigger.end || 'bottom bottom',
        scrub: true,
        invalidateOnRefresh: true,
        markers: this.debug,
        onUpdate: (self) => {
          progress = self.progress;
          apply(progress);
        },
        onRefresh: (self) => {
          progress = self.progress;
          apply(progress);
        },
      });
      apply(0);
      return {
        kill() {
          trigger.kill();
          helper?.kill();
        },
        get progress() { return progress; },
        restart() { apply(0); },
      };
    }

    // Non-scrubbed animations (load / interaction) keep the normal GSAP path.
    if (animation.trigger?.type === 'interaction' && animation.trigger.event) {
      const handler = () => gsap.fromTo(
        targets,
        normalizeValues(values.from),
        { ...normalizeValues(values.to), ...common }
      );
      targets.forEach((target) => target.addEventListener(animation.trigger.event, handler));
      return { kill() { targets.forEach((target) => target.removeEventListener(animation.trigger.event, handler)); } };
    }

    const proxy = { progress: 0 };
    const tween = gsap.to(proxy, {
      progress: 1,
      ...common,
      onUpdate: () => apply(proxy.progress),
    });
    return {
      tween,
      kill() {
        tween.kill();
        helper?.kill();
      },
    };
  }

  /** Replay one configured animation (used by the future debug panel). */
  replay(id, progress = 0) {
    const instance = this.instances.get(id);
    if (instance?.restart) {
      instance.restart();
      if (progress > 0 && typeof instance.progress === 'number') {
        instance.restart(progress);
      }
      return true;
    }
    const tween = instance?.tween || instance;
    if (!tween?.restart) return false;
    tween.restart();
    if (progress > 0 && tween.totalDuration) tween.progress(progress);
    return true;
  }

  destroy() {
    this.matchMedia?.revert();
    this.instances.clear();
    this.matchMedia = null;
  }
}
