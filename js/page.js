/**
 * Small entry for non-landing pages.
 * No Lenis, no animation engine, no Three.js scenes.
 */
import { loadSiteConfig } from './loading.js';
import { initHeader } from './header.js';
import { initCatalogue } from './catalogue.js';
import { loadCatalogue, refreshProductsFromDatabase } from './product-data.mjs';
import { initEnquiryList } from './enquiry-list.js';
import { initContactForm } from './contact-form.js';

const state = {
  siteConfig: null,
  configErrors: [],
  enquiryList: null,
  contactForm: null,
};
window.__site = state;

(async () => {
  initHeader();
  initCatalogue();
  // Attach enquiry handlers immediately so add-to-enquiry works before async data loads.
  state.enquiryList = initEnquiryList({ products: [] });
  try {
    const siteResult = await loadSiteConfig().catch(() => ({ config: null, errors: [] }));
    state.siteConfig = siteResult.config;
    state.configErrors = siteResult.errors || [];
    const { products, source } = await loadCatalogue({ siteConfig: siteResult.config });
    state.contactForm = initContactForm({ config: siteResult.config, products });
    await refreshProductsFromDatabase({ siteConfig: siteResult.config, products, source });
  } catch (error) {
    console.error('[page]', error);
  }
})();
