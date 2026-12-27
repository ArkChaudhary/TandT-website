/**
 * Shared enquiry list stored in localStorage (in try/catch).
 * Items are { slug, quantity }; quantities are whole numbers >= 1.
 */
import { SLUG_PATTERN, escapeHtml, formatPrice, isCurrentList } from './product-data.mjs';
import { reducedMotion } from './motion.js';

const STORAGE_KEY = 'tt-enquiry-list';
const MAX_QUANTITY = 9999;
const LAST_ORDER_KEY = 'tt-last-order';
let lastRemoved = null; // { item, index }, for Undo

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

/** Wrap a quantity input in minus and plus buttons. */
export function stepper(input, name) {
  const value = Number(/value="(\d+)"/.exec(input)?.[1] || 1);
  const button = (step, sign, word, off) => `<button type="button" data-step="${step}" aria-label="${word} ${escapeHtml(name)}"${off ? ' disabled' : ''}>${sign}</button>`;
  return `<span class="stepper">${button(-1, '−', 'One less', value <= 1)}${input}${button(1, '+', 'One more', value >= MAX_QUANTITY)}</span>`;
}

function onStep(event) {
  const button = event.target.closest('[data-step]');
  const input = button?.parentElement.querySelector('input');
  if (!input) return;
  const next = Math.min(MAX_QUANTITY, Math.max(1, (Number(input.value) || 1) + Number(button.dataset.step)));
  input.value = String(next);
  button.parentElement.querySelector('[data-step="-1"]').disabled = next <= 1;
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

/** A dot flies from the button to the order list count. */
async function flyToList(from) {
  const target = document.querySelector('[data-enquiry-count-value]');
  if (reducedMotion || !target?.getClientRects().length) return;
  const start = from.getBoundingClientRect();
  const [{ default: gsap }, { Flip }] = await Promise.all([import('gsap'), import('gsap/Flip')]);
  gsap.registerPlugin(Flip);
  const dot = document.body.appendChild(document.createElement('span'));
  dot.className = 'order-dot';
  dot.setAttribute('aria-hidden', 'true');
  Object.assign(dot.style, { left: `${start.left + start.width / 2}px`, top: `${start.top + start.height / 2}px` });
  const state = Flip.getState(dot);
  const end = target.getBoundingClientRect();
  Object.assign(dot.style, { left: `${end.left + end.width / 2 - 7}px`, top: `${end.top + end.height / 2 - 7}px` });
  Flip.from(state, { duration: 0.6, ease: 'power2.in', onComplete: () => dot.remove() });
}

export function getLastRemoved() {
  return lastRemoved ? { ...lastRemoved.item } : null;
}

export function undoRemove() {
  if (!lastRemoved) return;
  const { item, index } = lastRemoved;
  lastRemoved = null;
  if (!items.some((entry) => entry.slug === item.slug)) items.splice(index, 0, item);
  notify();
}

export function clearEnquiryItems() {
  items = [];
  lastRemoved = null;
  notify();
}

/** Remember what was ordered, so it can be ordered again next visit. */
export function saveLastOrder() {
  try {
    localStorage.setItem(LAST_ORDER_KEY, JSON.stringify(items));
  } catch {
    // Storage blocked: nothing to offer next time.
  }
}

export function getLastOrder() {
  try {
    const saved = JSON.parse(localStorage.getItem(LAST_ORDER_KEY));
    const usable = (Array.isArray(saved) ? saved : [])
      .filter((item) => isValidItem(item) && (!catalogueLoaded || productMap.has(item.slug)));
    return usable.length ? usable : null;
  } catch {
    return null;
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
  const index = items.findIndex((item) => item.slug === slug);
  if (index < 0) return;
  lastRemoved = { item: items[index], index };
  items.splice(index, 1);
  notify();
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

  const removedName = lastRemoved && (productMap.get(lastRemoved.item.slug)?.name || lastRemoved.item.slug);
  const undo = removedName
    ? `<p class="undo" role="status">Removed ${escapeHtml(removedName)}. <button type="button" class="link-button" data-enquiry-undo>Undo</button></p>`
    : '';

  if (!items.length) {
    container.innerHTML = `${undo}<p class="enquiry-empty" data-enquiry-empty>No products in your enquiry yet. Add products from the shop or choose one above.</p>`;
    return;
  }

  container.innerHTML = undo + items.map((item) => {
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
        ${stepper(`<input id="enquiry-qty-${safeSlug}" type="number" min="1" step="1" max="${MAX_QUANTITY}" value="${item.quantity}" data-enquiry-qty="${safeSlug}" />`, name)}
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
      flyToList(addButton).catch(() => {});
      setTimeout(() => { addButton.textContent = addButton.dataset.label; }, 1500);
      announce(`${product?.name || slug} added to your enquiry list.`);
      return;
    }

    if (event.target.closest('[data-enquiry-undo]')) {
      undoRemove();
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

  document.addEventListener('click', onStep);
  document.addEventListener('click', onClick);
  document.addEventListener('change', onChange);
  document.addEventListener('input', onInput);
  document.addEventListener('products:updated', onProductsUpdated);
  renderRows();

  return {
    destroy() {
      document.removeEventListener('click', onStep);
      document.removeEventListener('click', onClick);
      document.removeEventListener('change', onChange);
      document.removeEventListener('input', onInput);
      document.removeEventListener('products:updated', onProductsUpdated);
    },
    get items() { return getEnquiryItems(); },
  };
}
