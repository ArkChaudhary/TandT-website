/**
 * Small entry for non-landing pages.
 * No Lenis, no animation engine, no Three.js scenes.
 */
import './analytics.js';
import { loadSiteConfig } from './loading.js';
import { initHeader } from './header.js';
import { initCatalogue } from './catalogue.js';
import { loadProducts, onProductsRefreshed } from './product-data.mjs';
import { initProductPage } from './product-page.js';
import { initEnquiryList } from './enquiry-list.js';
import { initEnquiryDrawer } from './enquiry-drawer.js';
import { initContactForm } from './contact-form.js';

const state = {
  siteConfig: null,
  configErrors: [],
  enquiryList: null,
  contactForm: null,
};
window.__site = state;

initHeader();
state.enquiryList = initEnquiryList();
initEnquiryDrawer();

(async () => {
  const [siteResult, productResult] = await Promise.all([
    loadSiteConfig(),
    loadProducts().then(
      (products) => ({ products }),
      (error) => ({ error })
    ),
  ]);
  state.siteConfig = siteResult.config;
  state.configErrors = siteResult.errors || [];

  if (productResult.error) {
    console.error('[page] products unavailable', productResult.error);
    initCatalogue(null, productResult.error);
    initProductPage(null, productResult.error);
    state.contactForm = initContactForm({ config: siteResult.config });
    return;
  }

  const { products } = productResult;
  document.dispatchEvent(new CustomEvent('products:updated', { detail: { products } }));
  const catalogue = initCatalogue(products);
  initProductPage(products);
  state.contactForm = initContactForm({ config: siteResult.config, products });

  onProductsRefreshed((fresh) => {
    document.dispatchEvent(new CustomEvent('products:updated', { detail: { products: fresh } }));
    catalogue.update?.(fresh);
    initProductPage(fresh);
  });
})();
