/* Animation type builders. Each builder turns resolved values into an `apply`
   function; timing, easing and value maths live in animation-values.js. */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';
import {
  clamp01,
  mapRange,
  easeFn,
  interpolateValues,
  concreteValues,
  resolveValues,
  windowProgress,
  itemProgress,
  stageState,
} from './animation-values.js';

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
