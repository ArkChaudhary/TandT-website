/**
 * Slide-out order list, opened from the header "Enquiry" link, the phone order
 * bar or "Order now". Steps: review the list, add name and area, tear the slip.
 */
import '../css/order.css';
import { BRAND } from './brand.js';
import {
  addEnquiryItem, getEnquiryItems, getLastOrder, getLastRemoved, getProductBySlug, removeEnquiryItem,
  clearEnquiryItems, saveLastOrder, setEnquiryQuantity, stepper, undoRemove,
} from './enquiry-list.js';
import { escapeHtml, formatPrice } from './product-data.mjs';
import { buildLinks, makeReference, renderReceipt } from './receipt.js';

const CUSTOMER_KEY = 'tt-customer';

function loadCustomer() {
  try {
    const saved = JSON.parse(localStorage.getItem(CUSTOMER_KEY)) || {};
    return { name: String(saved.name || ''), area: String(saved.area || '') };
  } catch {
    return { name: '', area: '' };
  }
}

/** Lines, total and whether anything is priced on request. */
function summary() {
  let total = 0;
  let unpriced = false;
  let count = 0;
  const lines = getEnquiryItems().map(({ slug, quantity }) => {
    const product = getProductBySlug(slug);
    const priced = product?.price != null;
    if (priced) total += product.price * quantity;
    else unpriced = true;
    count += quantity;
    return {
      slug,
      quantity,
      name: product?.name || slug,
      price: formatPrice(product?.price),
      text: `${quantity} x ${product?.name || slug}`,
      amount: priced ? formatPrice(product.price * quantity) : 'On request',
    };
  });
  const totalText = total ? `${formatPrice(total)}${unpriced ? ' + on request' : ''}` : 'Price on request';
  return { lines, count, total, unpriced, totalText };
}

export function initEnquiryDrawer() {
  const link = document.querySelector('[data-enquiry-link]');
  if (!link) return;
  const dialog = document.createElement('dialog');
  dialog.className = 'cart';
  dialog.setAttribute('aria-label', 'Your enquiry');
  dialog.setAttribute('data-lenis-prevent', '');
  document.body.appendChild(dialog);

  const bar = document.createElement('button');
  bar.type = 'button';
  bar.className = 'order-bar';
  bar.hidden = true;
  document.body.appendChild(bar);

  let site = {};
  let step = 'list';
  fetch('/config/site.json')
    .then((response) => response.json())
    .then((config) => { site = config; })
    .catch(() => {});

  const head = (title, back) => `<div class="cart__head"><h2>${title}</h2><div>
    ${back ? `<button type="button" class="button button--small button--outline" data-go="${back}">Back</button>` : ''}
    <button type="button" class="button button--small button--outline" data-cart-close>Close</button></div></div>`;

  function renderList() {
    const { lines, total, unpriced } = summary();
    const removed = getLastRemoved();
    const undo = removed ? `<p class="undo" role="status">Removed ${escapeHtml(getProductBySlug(removed.slug)?.name || removed.slug)}.
      <button type="button" class="link-button" data-undo>Undo</button></p>` : '';
    const last = getLastOrder();
    const rows = lines.map(({ slug, quantity, name, price }) => `<div class="cart__row">
        <div><strong>${escapeHtml(name)}</strong><br>${escapeHtml(price)}</div>
        <div>${stepper(`<input type="number" min="1" max="9999" value="${quantity}" data-cart-qty="${escapeHtml(slug)}" aria-label="Quantity of ${escapeHtml(name)}">`, name)}
        <button type="button" class="button button--small button--outline" data-cart-remove="${escapeHtml(slug)}">Remove</button></div>
      </div>`).join('');
    dialog.innerHTML = `${head('Your enquiry')}${undo}
      ${lines.length ? `${rows}
        <p><strong>Estimated total: ${escapeHtml(formatPrice(total))}</strong>${unpriced ? ' plus items priced on request' : ''}</p>
        <div class="cart__actions">
          <button type="button" class="button" data-go="details">Order these</button>
          <a class="button button--secondary" href="/bulk-orders/#enquiry-list">Request a bulk quote</a>
        </div>` : `<p>Your list is empty.</p><div class="cart__actions">
          ${last ? '<button type="button" class="button" data-again>Order the same again</button>' : ''}
          <a class="button${last ? ' button--secondary' : ''}" href="/shop/">Browse the shop</a></div>`}`;
  }

  function renderDetails() {
    const { lines, totalText } = summary();
    const { name, area } = loadCustomer();
    dialog.innerHTML = `${head('Your details', 'list')}
      <p>${lines.map((line) => escapeHtml(line.text)).join('<br>')}</p>
      <p><strong>Total: ${escapeHtml(totalText)}</strong></p>
      <form class="cart__details" data-details data-clarity-mask="true">
        <label>Your name (optional)<input name="customer" autocomplete="name" maxlength="80" value="${escapeHtml(name)}"></label>
        <label>Your area (optional)<input name="area" autocomplete="address-level2" maxlength="80" value="${escapeHtml(area)}"></label>
        <p class="receipt-note">Remembered on this device only.</p>
        <button type="submit" class="button">Make my order slip</button>
      </form>`;
  }

  function renderSlip({ name, area }) {
    const { lines, totalText } = summary();
    const reference = makeReference();
    const message = [
      `Hello ${BRAND}, I would like to order:`,
      ...lines.map((line) => `- ${line.text}`),
      `Total: ${totalText}`,
      '',
      ...(name ? [`Name: ${name}`] : []),
      ...(area ? [`Area: ${area}`] : []),
      `Order ref: ${reference}`,
    ].join('\n');
    dialog.innerHTML = `${head('Your order slip', 'details')}<div data-slip></div>
      <div class="cart__actions"><button type="button" class="button button--secondary" data-clear hidden>I have sent it, clear my list</button></div>`;
    renderReceipt(dialog.querySelector('[data-slip]'), {
      lines,
      total: totalText,
      reference,
      message,
      links: buildLinks(message, `Order ${reference} - ${BRAND}`, site),
      onSent: () => {
        saveLastOrder();
        dialog.querySelector('[data-clear]').hidden = false;
      },
    });
    document.dispatchEvent(new CustomEvent('tt:track', { detail: { name: 'enquiry_prepared', detail: 'order' } }));
  }

  function show(next) {
    step = next === 'details' && !getEnquiryItems().length ? 'list' : next;
    if (step === 'list') renderList();
    else renderDetails();
  }

  function open(next) {
    show(next);
    if (!dialog.open) dialog.showModal();
  }

  function updateBar() {
    const { count, totalText } = summary();
    bar.hidden = !count;
    document.body.classList.toggle('has-order-bar', Boolean(count));
    bar.innerHTML = `<span>${count} ${count === 1 ? 'item' : 'items'} · ${escapeHtml(totalText)}</span><strong>View order</strong>`;
  }

  /** Redraw the list after a change, keeping the keyboard where it was. */
  function refresh() {
    updateBar();
    if (step !== 'list' || !dialog.open) return;
    const active = dialog.contains(document.activeElement) ? document.activeElement : null;
    const row = active?.closest('.cart__row')?.querySelector('[data-cart-qty]')?.dataset.cartQty;
    const direction = active?.dataset.step;
    renderList();
    if (row && direction) {
      const input = dialog.querySelector(`[data-cart-qty="${row}"]`);
      const button = input?.parentElement.querySelector(`[data-step="${direction}"]`);
      (button?.disabled ? input : button)?.focus();
    }
  }

  link.addEventListener('click', (event) => {
    event.preventDefault();
    open('list');
  });
  bar.addEventListener('click', () => open('list'));
  document.addEventListener('click', (event) => {
    const now = event.target.closest('[data-order-now]');
    if (!now) return;
    const slug = now.dataset.slug;
    if (!slug) return;
    const quantity = Number(document.querySelector('[data-add-quantity]')?.value) || 1;
    if (getEnquiryItems().some((item) => item.slug === slug)) setEnquiryQuantity(slug, quantity, { render: true });
    else addEnquiryItem(slug, quantity);
    open('details');
  });
  dialog.addEventListener('click', (event) => {
    const target = event.target.closest('button');
    if (event.target === dialog || target?.matches('[data-cart-close]')) dialog.close();
    if (!target) return;
    if (target.dataset.cartRemove) removeEnquiryItem(target.dataset.cartRemove);
    else if (target.matches('[data-undo]')) undoRemove();
    else if (target.dataset.go) show(target.dataset.go);
    else if (target.matches('[data-again]')) getLastOrder()?.forEach((item) => addEnquiryItem(item.slug, item.quantity));
    else if (target.matches('[data-clear]')) { clearEnquiryItems(); show('list'); }
  });
  dialog.addEventListener('change', (event) => {
    const input = event.target.closest('[data-cart-qty]');
    if (input) setEnquiryQuantity(input.dataset.cartQty, Number(input.value), { render: true });
  });
  dialog.addEventListener('submit', (event) => {
    if (!event.target.matches('[data-details]')) return;
    event.preventDefault();
    const customer = {
      name: event.target.elements.customer.value.trim(),
      area: event.target.elements.area.value.trim(),
    };
    try { localStorage.setItem(CUSTOMER_KEY, JSON.stringify(customer)); } catch { /* not remembered */ }
    step = 'slip';
    renderSlip(customer);
  });
  document.addEventListener('enquiry:updated', refresh);
  document.addEventListener('products:updated', refresh);
  updateBar();
}
