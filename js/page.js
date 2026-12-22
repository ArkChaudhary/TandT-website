/**
 * Small entry for non-landing pages.
 * No Lenis, no animation engine, no Three.js scenes.
 */
import { loadSiteConfig } from './loading.js';
import { initHeader } from './header.js';
import { initCatalogue } from './catalogue.js';
import { refreshProductsFromDatabase } from './product-data.mjs';

const state = { siteConfig: null };
window.__site = state;

(async () => {
  initHeader();
  initCatalogue();
  try {
    const siteResult = await loadSiteConfig().catch(() => ({ config: null, errors: [] }));
    state.siteConfig = siteResult.config;
    await refreshProductsFromDatabase({ siteConfig: siteResult.config, showCategory: true });
  } catch (error) {
    console.error('[page]', error);
  }
})();
