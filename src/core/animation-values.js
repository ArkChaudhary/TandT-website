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
