import './styles/base.css';
import './styles/layout.css';
import './styles/components.css';
import './styles/responsive.css';
import { loadAnimationConfigs } from './core/config-loader.js';
import { AnimationEngine } from './core/animation-engine.js';

const debug = new URLSearchParams(location.search).get('debug') === '1';
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const state = {
  engine: new AnimationEngine({ reducedMotion, debug }),
  configErrors: [],
  debug,
  reducedMotion,
};
window.__clone = state;

(async () => {
  try {
    const { configs, errors } = await loadAnimationConfigs();
    state.configErrors = errors;
    state.engine.configs = configs;
    errors.forEach((message) => console.error('[config]', message));
  } catch (error) {
    state.configErrors = [error.message];
    console.error('[config]', error.message);
  }
  state.engine.init();
})();
