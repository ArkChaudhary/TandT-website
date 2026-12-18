import './styles/base.css';
import './styles/layout.css';
import './styles/components.css';
import './styles/responsive.css';
import { loadAnimationConfigs } from './core/config-loader.js';
import { loadAssets, loadOptionalAssets } from './core/asset-loader.js';
import { AnimationEngine } from './core/animation-engine.js';
import { Loader } from './controllers/loader.js';
import { initScroll } from './controllers/scroll.js';
import { initNavigation } from './controllers/navigation.js';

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

const state = {
  engine: new AnimationEngine({ reducedMotion, debug }),
  configErrors: [],
  assets: null,
  lenis: null,
  navigation: null,
  scroll: null,
  debug,
  reducedMotion,
};
window.__clone = state;

const loader = new Loader();
loader.start();
loader.update({ loaded: 0, failed: 0, total: 0 });

(async () => {
  try {
    const [configResult, assetResult] = await Promise.all([
      loadAnimationConfigs().catch((error) => ({ configs: [], errors: [error.message] })),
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

    state.configErrors = configResult.errors || [];
    state.assets = assetResult;
    state.engine.configs = configResult.configs || [];
    state.configErrors.forEach((message) => console.error('[config]', message));

    // Init scroll before animations so ScrollTrigger uses Lenis' scroll position.
    const scrollController = initScroll({ reducedMotion });
    state.scroll = scrollController;
    state.lenis = scrollController?.lenis ?? null;
    state.engine.init();
    state.navigation = initNavigation(state.lenis, { reducedMotion });
  } catch (error) {
    console.error('[boot]', error);
  } finally {
    loader.finish(state.assets);
  }

  // Optional assets do not gate the loader or block boot.
  loadOptionalAssets(state.assets?.optional);
})();

