import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

/**
 * Smooth scrolling via Lenis, synced to GSAP ScrollTrigger.
 * Respects reduced-motion (PRD FR-12 / T11-fix): when motion is disabled we
 * keep native scroll and do not create a Lenis instance.
 */
export function initScroll({ reducedMotion = false } = {}) {
  if (reducedMotion) return { lenis: null, destroy() {} };

  const lenis = new Lenis({
    autoRaf: false,
    duration: 1.2,
  });

  const onScroll = () => ScrollTrigger.update();
  lenis.on('scroll', onScroll);

  const onTick = (time) => {
    lenis.raf(time * 1000);
  };
  gsap.ticker.add(onTick);
  gsap.ticker.lagSmoothing(0);

  let destroyed = false;
  return {
    lenis,
    destroy() {
      if (destroyed) return;
      destroyed = true;
      gsap.ticker.remove(onTick);
      lenis.off('scroll', onScroll);
      if (typeof lenis.destroy === 'function') lenis.destroy();
    },
  };
}
