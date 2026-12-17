import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

/* A scrubbed tween has no fixed real-time duration: GSAP maps the whole
   timeline onto the scroll range. 1 is the internal timeline unit. */
const SCRUB_UNIT = 1;

const MEDIA = {
  mobile: '(max-width: 767px)',
  tablet: '(min-width: 768px) and (max-width: 1023px)',
  desktop: '(min-width: 1024px)',
};

function merged(base, override) {
  return { ...base, ...(override || {}) };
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
  };
}

/**
 * The single animation engine. Section configs describe what to animate;
 * this module only decides how. New behaviour = new engine `type`.
 */
export class AnimationEngine {
  constructor({ configs = [], reducedMotion = false, debug = false } = {}) {
    this.configs = configs;
    this.reducedMotion = reducedMotion;
    this.debug = debug;
    this.instances = new Map();
    this.matchMedia = null;
  }

  init() {
    if (this.reducedMotion) return this;

    this.matchMedia = gsap.matchMedia();
    for (const { path, config } of this.configs) {
      const section = document.getElementById(config.section) || document;
      for (const animation of config.animations || []) {
        this.matchMedia.add(MEDIA, (context) => {
          const values = resolveValues(animation, context.conditions);
          const instance = this.create(animation, values, section);
          this.instances.set(animation.id, instance);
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

  create(animation, values, section) {
    const targets = Array.from(section.querySelectorAll(animation.target));
    if (!targets.length) return null;

    const scrubbed = animation.trigger?.type === 'scroll' && animation.trigger.scrub !== false;
    const duration = scrubbed ? SCRUB_UNIT : Math.max(values.duration, 0.001);
    const common = {
      duration,
      ease: values.ease,
      stagger: values.stagger,
      delay: animation.delay || 0,
    };

    const scrollTrigger = scrubbed
      ? {
          trigger: section,
          start: animation.trigger.start || 'top top',
          end: animation.trigger.end || 'bottom bottom',
          scrub: true,
          markers: this.debug,
        }
      : undefined;

    if (animation.trigger?.type === 'interaction' && animation.trigger.event) {
      return this.createInteraction(animation, targets, values, common);
    }

    if (animation.type === 'textReveal') {
      return this.createTextReveal(animation, targets, values, common, scrollTrigger);
    }

    if (animation.type === 'sequence') {
      return this.createSequence(animation, section, values, common, scrollTrigger);
    }

    return gsap.fromTo(targets, values.from, { ...values.to, ...common, scrollTrigger });
  }

  createTextReveal(animation, targets, values, common, scrollTrigger) {
    const type = animation.split === 'lines' ? 'lines' : 'words';
    let tween = null;
    const split = SplitText.create(targets, {
      type,
      autoSplit: true,
      onSplit(self) {
        const pieces = type === 'lines' ? self.lines : self.words;
        tween = gsap.fromTo(pieces, values.from, { ...values.to, ...common, scrollTrigger });
        return tween;
      },
    });
    return {
      kill() {
        tween?.scrollTrigger?.kill();
        tween?.kill();
        split.revert();
      },
      get tween() { return tween; },
    };
  }

  createSequence(animation, section, values, common, scrollTrigger) {
    const timeline = gsap.timeline({ scrollTrigger, paused: !scrollTrigger });
    for (const step of animation.steps || []) {
      const stepTargets = Array.from(section.querySelectorAll(step.target));
      if (!stepTargets.length) continue;
      const stepValues = resolveValues(step);
      timeline.fromTo(
        stepTargets,
        stepValues.from,
        {
          ...stepValues.to,
          duration: scrollTrigger ? SCRUB_UNIT : Math.max(stepValues.duration, 0.001),
          ease: stepValues.ease,
          stagger: stepValues.stagger,
        },
        '<'
      );
    }
    return timeline;
  }

  createInteraction(animation, targets, values, common) {
    const event = animation.trigger.event;
    const handler = () => gsap.fromTo(targets, values.from, { ...values.to, ...common });
    targets.forEach((target) => target.addEventListener(event, handler));
    return { kill() { targets.forEach((target) => target.removeEventListener(event, handler)); } };
  }

  /** Replay one configured animation (used by the future debug panel). */
  replay(id, progress = 0) {
    const instance = this.instances.get(id);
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
