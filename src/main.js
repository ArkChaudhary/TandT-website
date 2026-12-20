// Styles are linked from index.html so they also apply with JavaScript disabled.
// Cascade order: base -> layout -> header -> intro -> problem -> solution ->
// investment -> why-me -> get-started -> dialog. Section CSS lives beside its
// section under src/sections/<name>/<name>.css; responsive rules stay with the
// section or shared file they affect. Keep this order when adding a section.
import { loadAnimationConfigs, loadSceneConfigs, loadSiteConfig } from './core/config-loader.js';
import { loadAssets, loadOptionalAssets } from './core/asset-loader.js';
import { AnimationEngine } from './core/animation-engine.js';
import { initContactForm } from './components/contact-form.js';
import { Loader } from './controllers/loader.js';
import { initScroll } from './controllers/scroll.js';
import { initNavigation } from './controllers/navigation.js';
import { initScenes } from './core/scene-controller.js';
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
  }

  // Optional assets do not gate the loader or block boot.
  loadOptionalAssets(state.assets?.optional);
})();

