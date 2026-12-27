/**
 * Shared enquiry list stored in localStorage (in try/catch).
 * Items are { slug, quantity }; quantities are whole numbers >= 1.
 */
import { SLUG_PATTERN, escapeHtml, formatPrice, isCurrentList } from './product-data.mjs';

const STORAGE_KEY = 'tt-enquiry-list';
const MAX_QUANTITY = 9999;

let items = [];
let productMap = new Map();
let ready = false;
let catalogueLoaded = false;
let pendingRequestedSlug = '';

const isValidItem = (item) => (
  item
  && typeof item === 'object'
  && SLUG_PATTERN.test(String(item.slug || ''))
  && Number.isInteger(item.quantity)
  && item.quantity >= 1
  && item.quantity <= MAX_QUANTITY
);

function loadStored() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    if (!Array.isArray(parsed)) return [];
    const seen = new Set();
    return parsed.filter((item) => {
      if (!isValidItem(item) || seen.has(item.slug)) return false;
      seen.add(item.slug);
      return true;
    });
  } catch {
    return [];
  }
}

function saveStored() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Private browsing / disabled storage: list still works for this page view.
  }
}

function notify({ render = true } = {}) {
  saveStored();
  updateHeaderCount();
  if (render) renderRows();
  document.dispatchEvent(new CustomEvent('enquiry:updated', {
    detail: { items: getEnquiryItems() },
  }));
}

function maybePrefillRequested() {
  if (!pendingRequestedSlug || !ready) return;
  const slug = pendingRequestedSlug;
  if (!SLUG_PATTERN.test(slug) || !document.querySelector('[data-enquiry-rows]')) {
    pendingRequestedSlug = '';
    return;
  }
  if (!productMap.has(slug)) {
    if (catalogueLoaded) pendingRequestedSlug = '';
    return;
  }
  if (!items.some((item) => item.slug === slug)) {
    items.push({ slug, quantity: 1 });
    saveStored();
  }
  pendingRequestedSlug = '';
}

export function setProductMap(products, { loaded = true } = {}) {
  if (!Array.isArray(products)) return;
  productMap.clear();
  for (const product of products) {
    if (product && SLUG_PATTERN.test(String(product.slug || ''))) {
      productMap.set(product.slug, product);
    }
  }
  catalogueLoaded = loaded;
  if (loaded) {
    items = items.filter((item) => productMap.has(item.slug));
    saveStored();
  }
  if (ready) {
    maybePrefillRequested();
    renderRows();
  }
}

export function getEnquiryItems() {
  return items.map((item) => ({ ...item }));
}

export function getProductBySlug(slug) {
  return productMap.get(String(slug || '')) || null;
}

export function addEnquiryItem(slug, quantity = 1) {
  const cleanSlug = String(slug || '');
  if (!SLUG_PATTERN.test(cleanSlug)) return false;
  if (catalogueLoaded && !productMap.has(cleanSlug)) return false;
  const qty = Number.isInteger(quantity) && quantity >= 1
    ? Math.min(quantity, MAX_QUANTITY)
    : 1;
  const existing = items.find((item) => item.slug === cleanSlug);
  if (existing) existing.quantity = Math.min(existing.quantity + qty, MAX_QUANTITY);
  else items.push({ slug: cleanSlug, quantity: qty });
  notify();
  return true;
}

export function setEnquiryQuantity(slug, quantity, { render = false } = {}) {
  const item = items.find((entry) => entry.slug === slug);
  if (!item) return;
  const qty = Number(quantity);
  if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QUANTITY) return;
  item.quantity = qty;
  notify({ render });
}

export function removeEnquiryItem(slug) {
  const before = items.length;
  items = items.filter((item) => item.slug !== slug);
  if (items.length !== before) notify();
}

function updateHeaderCount() {
  const count = items.reduce((sum, item) => sum + item.quantity, 0);
  document.querySelectorAll('[data-enquiry-count-value]').forEach((el) => {
    el.textContent = String(count);
  });
  document.querySelectorAll('[data-enquiry-link]').forEach((el) => {
    el.setAttribute('aria-label', `Enquiry list, ${count} ${count === 1 ? 'item' : 'items'}`);
    el.hidden = false;
  });
}

function announce(message) {
  let live = document.getElementById('enquiry-live');
  if (!live) {
    live = document.createElement('p');
    live.id = 'enquiry-live';
    live.className = 'visually-hidden';
    live.setAttribute('role', 'status');
    live.setAttribute('aria-live', 'polite');
    document.body.appendChild(live);
  }
  live.textContent = message;
}

export function renderRows() {
  const container = document.querySelector('[data-enquiry-rows]');
  updateHeaderCount();
  if (!container) return;

  const productNames = new Map();
  document.querySelectorAll('[data-product-slug]').forEach((card) => {
    const name = card.querySelector('[data-product-name]')?.textContent?.trim();
    if (name) productNames.set(card.dataset.productSlug, name);
  });

  const select = document.querySelector('[data-enquiry-add-select]');
  if (select) {
    const current = select.value;
    const sorted = Array.from(productMap.values())
      .sort((a, b) => a.name.localeCompare(b.name));
    select.innerHTML = sorted.length
      ? sorted.map((product) => `<option value="${escapeHtml(product.slug)}">${escapeHtml(product.name)}</option>`).join('')
      : '<option value="">No products available</option>';
    if (sorted.some((p) => p.slug === current)) select.value = current;
  }

  if (!items.length) {
    container.innerHTML = '<p class="enquiry-empty" data-enquiry-empty>No products in your enquiry yet. Add products from the shop or choose one above.</p>';
    return;
  }

  container.innerHTML = items.map((item) => {
    const product = productMap.get(item.slug);
    const name = product?.name || productNames.get(item.slug) || item.slug;
    const price = product ? `<span class="product-price" data-enquiry-price>${escapeHtml(formatPrice(product.price))}</span>` : '';
    const safeSlug = escapeHtml(item.slug);
    const safeName = escapeHtml(name);
    return `<div class="enquiry-row" data-enquiry-row="${safeSlug}">
      <div class="enquiry-row__info">
        <span class="enquiry-row__name" data-enquiry-name>${safeName}</span>
        ${price}
      </div>
      <div class="enquiry-row__controls">
        <label for="enquiry-qty-${safeSlug}">Quantity</label>
        <input id="enquiry-qty-${safeSlug}" type="number" min="1" step="1" max="${MAX_QUANTITY}" value="${item.quantity}" data-enquiry-qty="${safeSlug}" />
        <button type="button" class="button button--small button--outline" data-enquiry-remove="${safeSlug}" aria-label="Remove ${safeName} from enquiry">Remove</button>
      </div>
    </div>`;
  }).join('');
}

export function initEnquiryList({ products = [], loaded = products.length > 0 } = {}) {
  setProductMap(products, { loaded });
  items = loadStored();
  ready = true;

  // Prefill from a valid product link (e.g. /bulk-orders/?product=brass-diya).
  pendingRequestedSlug = new URLSearchParams(location.search).get('product') || '';
  maybePrefillRequested();

  const onClick = (event) => {
    const addButton = event.target.closest('[data-add-enquiry]');
    if (addButton) {
      const slug = addButton.dataset.addEnquiry;
      if (!SLUG_PATTERN.test(slug)) return;
      const product = productMap.get(slug);
      const existing = items.find((item) => item.slug === slug);
      const input = addButton.hasAttribute('data-use-quantity') && document.querySelector('[data-add-quantity]');
      addEnquiryItem(slug, input ? Number(input.value) : 1);
      addButton.dataset.inEnquiry = 'true';
      addButton.dataset.label ||= addButton.textContent;
      addButton.textContent = 'Added ✓';
      setTimeout(() => { addButton.textContent = addButton.dataset.label; }, 1500);
      announce(`${product?.name || slug} added to your enquiry list.`);
      return;
    }

    const removeButton = event.target.closest('[data-enquiry-remove]');
    if (removeButton) {
      const slug = removeButton.dataset.enquiryRemove;
      const product = productMap.get(slug);
      removeEnquiryItem(slug);
      announce(`${product?.name || slug} removed from your enquiry list.`);
      return;
    }

    if (event.target.closest('[data-enquiry-add-button]')) {
      const select = document.querySelector('[data-enquiry-add-select]');
      const slug = select?.value || '';
      if (slug && productMap.has(slug)) {
        addEnquiryItem(slug);
        announce(`${productMap.get(slug).name} added to your enquiry list.`);
      }
    }
  };

  const onChange = (event) => {
    const input = event.target.closest('[data-enquiry-qty]');
    if (!input) return;
    const qty = Number(input.value);
    const valid = Number.isInteger(qty) && qty >= 1 && qty <= MAX_QUANTITY;
    input.setAttribute('aria-invalid', valid ? 'false' : 'true');
    if (valid) setEnquiryQuantity(input.dataset.enquiryQty, qty, { render: false });
  };

  const onInput = (event) => {
    const input = event.target.closest('[data-enquiry-qty]');
    if (!input) return;
    const qty = Number(input.value);
    const valid = Number.isInteger(qty) && qty >= 1 && qty <= MAX_QUANTITY;
    input.setAttribute('aria-invalid', valid ? 'false' : 'true');
    if (valid) setEnquiryQuantity(input.dataset.enquiryQty, qty, { render: false });
  };

  const onProductsUpdated = (event) => {
    const products = event.detail?.products || [];
    // Only an up-to-date list may remove items from the visitor's enquiry.
    setProductMap(products, { loaded: isCurrentList(products) });
  };

  document.addEventListener('click', onClick);
  document.addEventListener('change', onChange);
  document.addEventListener('input', onInput);
  document.addEventListener('products:updated', onProductsUpdated);
  renderRows();

  return {
    destroy() {
      document.removeEventListener('click', onClick);
      document.removeEventListener('change', onChange);
      document.removeEventListener('input', onInput);
      document.removeEventListener('products:updated', onProductsUpdated);
    },
    get items() { return getEnquiryItems(); },
  };
}
