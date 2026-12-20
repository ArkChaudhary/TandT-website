import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { normalizeValues, resolveValues } from './animation-values.js';
import {
  buildFromToApply,
  buildStagesApply,
  createTextRevealApply,
  buildOrbitApply,
  buildSequenceApply,
} from './animation-types.js';

gsap.registerPlugin(ScrollTrigger, SplitText);

export { normalizeValues, resolveValues };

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
