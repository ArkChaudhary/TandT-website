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
  if (reducedMotion) return null;

  const lenis = new Lenis({
    autoRaf: false,
    duration: 1.2,
  });

  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => {
    lenis.raf(time * 1000);
  });
  gsap.ticker.lagSmoothing(0);

  return lenis;
}
