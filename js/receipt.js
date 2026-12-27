/**
 * The tear-off order slip, used by the order list and the bulk enquiry form.
 * Nothing is sent from here: tearing (or pressing the button) opens WhatsApp,
 * the email app or copies the text, and the visitor presses send there.
 */
import { BRAND } from './brand.js';
import { reducedMotion } from './motion.js';
import { escapeHtml } from './product-data.mjs';

const MAX_LINK_LENGTH = 1500;
const TEAR_DISTANCE = 70;
const NAMES = { whatsapp: 'WhatsApp', email: 'Email', copy: 'Copy' };
const APPS = { whatsapp: 'WhatsApp', email: 'your email app' };

export function makeReference(now = new Date()) {
  const two = (value) => String(value).padStart(2, '0');
  const random = crypto.getRandomValues(new Uint32Array(1))[0].toString(36).toUpperCase().padStart(4, '0').slice(-4);
  return `IA-${two(now.getFullYear() % 100)}${two(now.getMonth() + 1)}${two(now.getDate())}-${random}`;
}

/** Links for each way of sending. Long messages can only be copied. */
export function buildLinks(message, subject, site = {}) {
  const encoded = encodeURIComponent(message);
  const tooLong = encoded.length > MAX_LINK_LENGTH;
  const phone = String(site.whatsapp || '').replace(/\D/g, '');
  const email = String(site.email || '').trim();
  return {
    tooLong,
    whatsapp: !tooLong && phone ? `https://wa.me/${phone}?text=${encoded}` : '',
    email: !tooLong && email ? `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encoded}` : '',
  };
}

const track = (name, detail = null) => document.dispatchEvent(new CustomEvent('tt:track', { detail: { name, detail } }));

async function copyText(text, box) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Clipboard blocked: show the text, selected, so it can be copied by hand.
    box.hidden = false;
    box.focus();
    box.select();
    return false;
  }
}

/** Must run inside the tap or release itself, or phones may block the app. */
function openApp(channel, url) {
  if (channel === 'email') { window.location.assign(url); return; }
  const opened = window.open(url, '_blank');
  if (opened) opened.opener = null;
  else window.location.assign(url);
}

/**
 * @param root element to fill
 * @param order { lines: [{ text, amount }], total, reference, message, links, onSent }
 */
export function renderReceipt(root, { lines, total = '', reference, message, links, onSent }) {
  const channels = ['whatsapp', 'email'].filter((channel) => links[channel]).concat('copy');
  let channel = channels[0];
  const rows = [...lines.map((line) => [line.text, line.amount || '']), ...(total ? [['Total', total]] : [])];
  root.innerHTML = `
    <fieldset class="receipt-channels"><legend>Send with</legend>${channels.map((name) => `
      <label><input type="radio" name="channel-${escapeHtml(reference)}" value="${name}"${name === channel ? ' checked' : ''}> ${NAMES[name]}</label>`).join('')}
    </fieldset>
    ${links.tooLong ? '<p class="receipt-note">This order is too long for a link, so copy it and paste it into WhatsApp or email.</p>' : ''}
    <div class="receipt${reducedMotion ? '' : ' receipt--printing'}" data-clarity-mask="true">
      <p class="receipt__head"><strong>${escapeHtml(BRAND)}</strong><span>${escapeHtml(reference)}</span></p>
      <ul>${rows.map(([text, amount], index) => `<li style="--line:${index}"><span>${escapeHtml(text)}</span><span>${escapeHtml(amount)}</span></li>`).join('')}</ul>
      <div class="receipt__stub" data-tear><span aria-hidden="true">⌄</span> Pull down to tear and send</div>
    </div>
    <button type="button" class="button" data-send></button>
    <p class="receipt-note" data-note></p>
    <div class="receipt-after" data-after role="status" aria-live="polite"></div>
    <textarea class="receipt-text" data-text rows="6" readonly hidden aria-label="Order message" data-clarity-mask="true"></textarea>`;

  const find = (selector) => root.querySelector(selector);
  const send = find('[data-send]');
  const stub = find('[data-tear]');
  const after = find('[data-after]');
  const box = find('[data-text]');
  box.value = message;

  const label = () => {
    send.textContent = channel === 'copy' ? 'Copy order' : `Send on ${NAMES[channel]}`;
    find('[data-note]').textContent = channel === 'copy'
      ? 'Nothing is sent from this page. Paste the copy into a message and press send.'
      : `Nothing is sent until you press send in ${APPS[channel]}.`;
  };

  async function go() {
    root.querySelector('.receipt').classList.add('receipt--torn');
    track('receipt_tear', channel);
    onSent?.(channel);
    if (channel === 'copy') {
      const copied = await copyText(message, box);
      after.textContent = copied ? 'Copied. Paste it into WhatsApp or email and press send.' : 'Copy the text below, then paste and send it.';
      return;
    }
    openApp(channel, links[channel]);
    track(`${channel}_click`);
    after.innerHTML = `<p>Did ${APPS[channel]} not open? <a href="${escapeHtml(links[channel])}" data-no-track target="_blank" rel="noopener noreferrer">Open it here</a> or <button type="button" class="link-button" data-copy>copy the order</button>.</p>`;
  }

  let startY = null;
  let pulled = 0;
  stub.addEventListener('pointerdown', (event) => {
    startY = event.clientY;
    pulled = 0;
    stub.setPointerCapture(event.pointerId);
  });
  stub.addEventListener('pointermove', (event) => {
    if (startY === null) return;
    pulled = Math.max(0, event.clientY - startY);
    stub.style.transform = `translateY(${Math.min(pulled, TEAR_DISTANCE * 1.4)}px)`;
  });
  const release = (event) => {
    if (startY === null) return;
    startY = null;
    stub.style.transform = '';
    if (event.type === 'pointerup' && pulled >= TEAR_DISTANCE) go();
  };
  stub.addEventListener('pointerup', release);
  stub.addEventListener('pointercancel', release);

  send.addEventListener('click', go);
  after.addEventListener('click', async (event) => {
    if (!event.target.closest('[data-copy]')) return;
    if (await copyText(message, box)) after.textContent = 'Copied. Paste it into a message and press send.';
  });
  root.querySelector('.receipt-channels').addEventListener('change', (event) => {
    channel = event.target.value;
    after.textContent = '';
    box.hidden = true;
    root.querySelector('.receipt').classList.remove('receipt--torn');
    label();
  });
  label();
}
