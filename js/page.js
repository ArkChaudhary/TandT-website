/**
 * Small entry for non-landing pages.
 * No Lenis, no animation engine, no Three.js scenes.
 */
import { loadSiteConfig } from './loading.js';
import { initHeader } from './header.js';

const state = { siteConfig: null };
window.__site = state;

(async () => {
  initHeader();
  try {
    const siteResult = await loadSiteConfig().catch(() => ({ config: null, errors: [] }));
    state.siteConfig = siteResult.config;
  } catch (error) {
    console.error('[page]', error);
  }
})();
