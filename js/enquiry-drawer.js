/** Slide-out enquiry cart, opened from the header "Enquiry" link. */
import { BRAND } from './brand.js';
import { getEnquiryItems, getProductBySlug, setEnquiryQuantity, removeEnquiryItem } from './enquiry-list.js';
import { escapeHtml, formatPrice } from './product-data.mjs';

export function initEnquiryDrawer() {
  const link = document.querySelector('[data-enquiry-link]');
  if (!link) return;
  const dialog = document.createElement('dialog');
  dialog.className = 'cart';
  dialog.setAttribute('aria-label', 'Your enquiry');
  dialog.setAttribute('data-lenis-prevent', '');
  document.body.appendChild(dialog);
  let whatsapp = '';
  fetch('/config/site.json')
    .then((response) => response.json())
    .then((site) => { whatsapp = String(site.whatsapp || '').replace(/\D/g, ''); render(); })
    .catch(() => {});

  function render() {
    const items = getEnquiryItems();
    let total = 0;
    let unpriced = false;
    const lines = [];
    const rows = items.map(({ slug, quantity }) => {
      const product = getProductBySlug(slug);
      const name = product?.name || slug;
      if (product?.price == null) unpriced = true;
      else total += product.price * quantity;
      lines.push(`- ${quantity} x ${name}`);
      return `<div class="cart__row">
        <div><strong>${escapeHtml(name)}</strong><br>${escapeHtml(formatPrice(product?.price))}</div>
        <div><input type="number" min="1" max="9999" value="${quantity}" data-cart-qty="${escapeHtml(slug)}" aria-label="Quantity of ${escapeHtml(name)}">
        <button type="button" class="button button--small button--outline" data-cart-remove="${escapeHtml(slug)}">Remove</button></div>
      </div>`;
    }).join('');
    const text = encodeURIComponent(`Hello ${BRAND}, I would like to order:\n${lines.join('\n')}`);
    dialog.innerHTML = `<div class="cart__head"><h2>Your enquiry</h2>
      <button type="button" class="button button--small button--outline" data-cart-close>Close</button></div>
      ${items.length ? `${rows}
        <p><strong>Estimated total: ${escapeHtml(formatPrice(total))}</strong>${unpriced ? ' plus items priced on request' : ''}</p>
        <div class="cart__actions">
          <a class="button" href="https://wa.me/${escapeHtml(whatsapp)}?text=${text}" target="_blank" rel="noopener noreferrer">Order on WhatsApp</a>
          <a class="button button--secondary" href="/bulk-orders/#enquiry-list">Request a bulk quote</a>
        </div>` : '<p>Your list is empty.</p><a class="button" href="/shop/">Browse the shop</a>'}`;
  }

  link.addEventListener('click', (event) => {
    event.preventDefault();
    render();
    dialog.showModal();
  });
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog || event.target.closest('[data-cart-close]')) dialog.close();
    const remove = event.target.closest('[data-cart-remove]');
    if (remove) removeEnquiryItem(remove.dataset.cartRemove);
  });
  dialog.addEventListener('change', (event) => {
    const input = event.target.closest('[data-cart-qty]');
    if (input) setEnquiryQuantity(input.dataset.cartQty, Number(input.value), { render: true });
  });
  document.addEventListener('enquiry:updated', render);
  document.addEventListener('products:updated', render);
}
