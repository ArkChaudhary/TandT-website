import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import gsap from 'gsap';

// Styles are linked from index.html so they also apply with JavaScript disabled.
// Cascade order: tokens.css -> base.css -> sections.css -> dialog.css.
import { loadAnimationConfigs, loadSceneConfigs, loadSiteConfig, loadAssets, loadOptionalAssets, Loader } from './loading.js';
import { AnimationEngine } from './animations.js';
import { initContactForm, isPlainAnchorClick } from './contact-form.js';
import { initHeader } from './header.js';
import { initScenes } from './scenes.js';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

const params = new URLSearchParams(location.search);
const debug = params.get('debug') === '1';
// FR-12: respect the OS reduced-motion setting. `?motion=1` is an explicit
// local debug override so developers can test animations without changing OS.
const motionOverride = params.get('motion');
const reducedMotion = motionOverride === '1'
  ? false
  : motionOverride === '0'
    ? true
    : window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// PRD 7: a change of the OS motion preference reloads so the layout mode and
// engine are rebuilt from scratch. An explicit ?motion override wins.
if (motionOverride === null) {
  window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', () => location.reload());
}

const state = {
  configErrors: [],
  configWarnings: [],
  assets: null,
  siteConfig: null,
  contactForm: null,
  scenes: {},
  sceneController: null,
  lenis: null,
  navigation: null,
  scroll: null,
  debug,
  reducedMotion,
};

initHeader();

const header = document.querySelector('.site-header');
new ResizeObserver(() => {
  document.documentElement.style.setProperty('--header-offset', `${header.offsetHeight}px`);
}).observe(header);

// Config problems are collected on window.__clone and logged with their file
// path. The engine calls these for strict section/selector checks.
state.engine = new AnimationEngine({
  reducedMotion,
  debug,
  onError: (message) => {
    state.configErrors.push(message);
    console.error('[config]', message);
  },
  onWarning: (message) => {
    state.configWarnings.push(message);
    console.warn('[config]', message);
  },
});
window.__clone = state;

const loader = new Loader();
loader.start();
loader.update({ loaded: 0, failed: 0, total: 0 });

(async () => {
  try {
    const [configResult, sceneResult, siteResult, assetResult] = await Promise.all([
      loadAnimationConfigs().catch((error) => ({ configs: [], errors: [error.message] })),
      loadSceneConfigs().catch((error) => ({ configs: [], errors: [error.message] })),
      loadSiteConfig().catch((error) => ({ config: null, errors: [error.message] })),
      loadAssets('/config/assets.json', (progress) => loader.update(progress)).catch((error) => ({
        total: 0,
        loaded: 0,
        failed: 0,
        missing: [],
        errors: [error?.message || String(error)],
        timedOut: false,
        done: true,
        optional: [],
      })),
    ]);

    state.configErrors.push(
      ...(configResult.errors || []),
      ...(sceneResult.errors || []),
      ...(siteResult.errors || [])
    );
    state.configWarnings.push(...(configResult.warnings || []), ...(sceneResult.warnings || []));
    state.siteConfig = siteResult.config;
    state.assets = assetResult;
    state.engine.configs = configResult.configs || [];
    state.configErrors.forEach((message) => console.error('[config]', message));
    state.configWarnings.forEach((message) => console.warn('[config]', message));

    // Init scroll before animations so ScrollTrigger uses Lenis' scroll position.
    const scrollController = initScroll({ reducedMotion });
    state.scroll = scrollController;
    state.lenis = scrollController?.lenis ?? null;
    // Static CSS is the default; full-motion tall scenes are enabled only here,
    // after boot reached the engine step and motion is allowed.
    if (!reducedMotion) {
      document.documentElement.dataset.motion = 'full';
      // Lenis measured the short static document; recompute after the tall
      // scenes are enabled so anchor targets are not clamped to the old limit.
      state.lenis?.resize?.();
    }
    state.engine.init();
    state.sceneController = initScenes({
      configs: sceneResult.configs || [],
      reducedMotion,
      onError: (message) => {
        state.configErrors.push(message);
        console.error('[config]', message);
      },
      onWarning: (message) => {
        state.configWarnings.push(message);
        console.warn('[config]', message);
      },
    });
    state.scenes = state.sceneController.scenes;
    ScrollTrigger.refresh();
    state.navigation = initNavigation(state.lenis, { reducedMotion });
    state.contactForm = initContactForm({ config: state.siteConfig, lenis: state.lenis });
  } catch (error) {
    console.error('[boot]', error);
  } finally {
    loader.finish(state.assets);
    if (!reducedMotion) playEntrance();
  }

  // Optional assets do not gate the loader or block boot.
  loadOptionalAssets(state.assets?.optional);
})();

function playEntrance() {
  const tl = gsap.timeline({
    delay: 0.35,
    defaults: { duration: 0.9, ease: 'power3.out', clearProps: 'transform,opacity,visibility' },
  });
  tl.from('.brand > span', { y: -16, autoAlpha: 0, stagger: 0.08 }, 0)
    .from('.site-nav a', { y: -16, autoAlpha: 0, stagger: 0.06 }, 0.15)
    .from('.header-cta', { y: -16, autoAlpha: 0 }, 0.45)
    .from('#intro-title', { y: 40, autoAlpha: 0 }, 0.3)
    .from('.intro-inner p', { y: 30, autoAlpha: 0 }, 0.5)
    .from('.intro-inner .button', { y: 20, autoAlpha: 0 }, 0.65);
}

// ===== Scroll =====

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

// ===== Navigation =====
/**
 * Navigation: active-state on scroll, smooth anchor scroll, and hash sync.
 * Works with or without Lenis (reduced-motion keeps native scroll).
 */


export function initNavigation(lenis, { reducedMotion = false } = {}) {
  const links = Array.from(document.querySelectorAll('.site-nav a[data-section]'));
  const sections = links
    .map((link) => document.getElementById(link.dataset.section))
    .filter(Boolean);
  if (!links.length || !sections.length) return { destroy() {} };

  let isProgrammaticScroll = false;
  let scrollFallbackTimer = null;

  const setActive = (id) => {
    links.forEach((link) => {
      const active = link.dataset.section === id;
      if (active) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
      link.classList.toggle('is-active', active);
    });
  };

  const clearProgrammaticScroll = () => {
    isProgrammaticScroll = false;
    if (scrollFallbackTimer) {
      clearTimeout(scrollFallbackTimer);
      scrollFallbackTimer = null;
    }
  };

  const getActiveSectionId = () => {
    const probeY = window.innerHeight * 0.2;
    const containing = sections.filter((section) => {
      const rect = section.getBoundingClientRect();
      return rect.top <= probeY && rect.bottom > probeY;
    });
    const picked = containing[containing.length - 1] || sections[0];
    return picked?.id || null;
  };

  const syncActiveFromScroll = () => {
    if (isProgrammaticScroll) return;
    const id = getActiveSectionId();
    if (!id) return;
    setActive(id);
    const hash = `#${id}`;
    if (location.hash !== hash) history.replaceState(null, '', hash);
  };

  // Use IntersectionObserver as a scroll-position signal; active section is the
  // one whose box contains the viewport probe line (top 20%, per rootMargin).
  const observer = new IntersectionObserver(
    () => {
      syncActiveFromScroll();
    },
    { rootMargin: '-20% 0px -55% 0px', threshold: 0 }
  );
  sections.forEach((section) => observer.observe(section));

  const focusTarget = (target) => {
    if (!target) return;
    if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
    try {
      target.focus({ preventScroll: true });
    } catch {
      target.focus();
    }
  };

  const scrollToId = (id, { immediate = false, updateHash = false, moveFocus = false } = {}) => {
    const target = document.getElementById(id);
    if (!target) return false;

    isProgrammaticScroll = true;
    if (scrollFallbackTimer) clearTimeout(scrollFallbackTimer);

    setActive(id);
    if (updateHash) {
      const hash = `#${id}`;
      if (location.hash !== hash) history.pushState(null, '', hash);
    }
    if (moveFocus) focusTarget(target);

    const onDone = () => {
      clearProgrammaticScroll();
      const landedId = getActiveSectionId() || id;
      setActive(landedId);
      const landedHash = `#${landedId}`;
      if (location.hash !== landedHash) history.replaceState(null, '', landedHash);
      if (moveFocus) focusTarget(target);
    };

    if (lenis) {
      lenis.scrollTo(target, {
        offset: 0,
        immediate,
        onComplete: onDone,
      });
    } else {
      target.scrollIntoView({ behavior: immediate ? 'instant' : 'smooth', block: 'start' });
      // No Lenis callback in native mode; use a short fallback.
      scrollFallbackTimer = setTimeout(onDone, immediate ? 0 : 1500);
    }

    // Safety fallback for Lenis (e.g. interrupted/stopped scroll).
    if (lenis) {
      scrollFallbackTimer = setTimeout(() => {
        if (isProgrammaticScroll) onDone();
      }, 1500);
    }

    return true;
  };

  // In-page nav clicks.
  const onDocumentClick = (event) => {
    if (!isPlainAnchorClick(event)) return;

    // Contact CTAs keep their #get-started href for no-JS users, but the form
    // component owns their plain clicks. Let modified clicks fall through.
    if (event.target.closest('[data-contact-dialog]')) return;

    const link = event.target.closest('a[href^="#"]');
    if (!link) return;
    const id = link.getAttribute('href')?.slice(1);
    if (!id || !document.getElementById(id)) return;

    event.preventDefault();
    const hash = `#${id}`;
    const shouldPushHash = location.hash !== hash;
    scrollToId(id, { immediate: reducedMotion || !lenis, updateHash: false, moveFocus: true });
    if (shouldPushHash) history.pushState(null, '', hash);
  };

  // Deep link on load / back-forward.
  const onHashChange = () => {
    const id = location.hash.slice(1);
    if (!id) return;
    scrollToId(id, { immediate: reducedMotion || !lenis, updateHash: false, moveFocus: false });
  };

  document.addEventListener('click', onDocumentClick);
  window.addEventListener('hashchange', onHashChange);

  // Initial sync.
  const initialId = location.hash.slice(1);
  if (initialId && document.getElementById(initialId)) {
    scrollToId(initialId, { immediate: true, updateHash: false, moveFocus: false });
  } else {
    setActive(getActiveSectionId() || sections[0].id);
  }

  return {
    destroy() {
      clearProgrammaticScroll();
      observer.disconnect();
      document.removeEventListener('click', onDocumentClick);
      window.removeEventListener('hashchange', onHashChange);
    },
  };
}
