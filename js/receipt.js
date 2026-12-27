/**
 * The order slip, used by the order list and the bulk enquiry form. It prints,
 * and pressing the button tears it off, then opens WhatsApp or the email app
 * (or copies the text). Nothing is sent from here.
 * Printer look and timing follow Kokonut UI's receipt-printer (MIT, @dorianbaffier),
 * rebuilt without React.
 */
import { animate, utils } from 'animejs';
import { BRAND } from './brand.js';
import { reducedMotion } from './motion.js';
import { escapeHtml } from './product-data.mjs';

const MAX_LINK_LENGTH = 1500;
const LINE = 15; // paper moved by each feed step, in px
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

/** Feed the paper out of the slot one line at a time, like a thermal printer. */
function print(paper, header, status) {
  const height = paper.offsetHeight;
  const steps = Math.max(1, Math.min(20, Math.ceil(height / LINE)));
  utils.set(paper, { translateY: `${-height}px` });
  paper.style.visibility = '';
  const buzz = animate(header, { translateX: [-0.5, 0.5], duration: 40, loop: true, alternate: true });
  return animate(paper, {
    translateY: Array.from({ length: steps }, (_, index) => ({
      to: `${-height + (height / steps) * (index + 1)}px`,
      duration: 45,
      delay: index ? 55 + Math.random() * 50 : 250,
      ease: 'out(2)',
    })),
    onComplete: () => {
      buzz.cancel();
      utils.set(header, { translateX: 0 });
      status.textContent = 'Ready to send';
      animate(paper, { rotate: [0, -1.4, 0.8, -0.3, 0], duration: 700, ease: 'inOut(2)' });
    },
  });
}

/** Tug the slip, break it off the slot and let it drop off the screen. */
async function tearOff(feed, paper, header) {
  await animate(paper, { translateY: '14px', rotate: '0deg', duration: 160, ease: 'out(3)' });
  navigator.vibrate?.(14);
  const box = paper.getBoundingClientRect();
  // Hold the space open and lift the paper out of the slot, where nothing clips it.
  feed.style.height = `${feed.offsetHeight}px`;
  utils.set(paper, { translateY: '0px' });
  Object.assign(paper.style, { position: 'fixed', zIndex: '5', margin: '0', top: `${box.top}px`, left: `${box.left}px`, width: `${box.width}px` });
  paper.classList.add('receipt--torn');
  animate(header, { translateY: [0, 1.5, 0], duration: 220 });
  await animate(paper, {
    translateY: [{ to: '10px', duration: 140, ease: 'out(2)' }, { to: `${window.innerHeight - box.top + 80}px`, duration: 650, ease: 'in(2)' }],
    translateX: { to: '36px', duration: 790, ease: 'in(1)' },
    rotate: { to: '16deg', duration: 790, ease: 'in(1.5)' },
  });
  paper.hidden = true;
  animate(feed, { height: 0, duration: 250, ease: 'out(2)' });
}

/**
 * @param root element to fill
 * @param order { lines: [{ text, amount }], total, reference, message, links, onSent }
 * @param chosen channel to keep selected when the slip is printed again
 */
export function renderReceipt(root, order, chosen) {
  const { lines, total = '', reference, message, links, onSent } = order;
  const channels = ['whatsapp', 'email'].filter((name) => links[name]).concat('copy');
  let channel = channels.includes(chosen) ? chosen : channels[0];
  const rows = [...lines.map((line) => [line.text, line.amount || '']), ...(total ? [['Total', total]] : [])];
  const date = new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
  root.innerHTML = `
    <fieldset class="receipt-channels"><legend>Send with</legend>${channels.map((name) => `
      <label><input type="radio" name="channel-${escapeHtml(reference)}" value="${name}"${name === channel ? ' checked' : ''}> ${NAMES[name]}</label>`).join('')}
    </fieldset>
    ${links.tooLong ? '<p class="receipt-note">This order is too long for a link, so copy it and paste it into WhatsApp or email.</p>' : ''}
    <div class="printer" data-clarity-mask="true">
      <div class="printer__head" data-head><strong>${escapeHtml(BRAND)}</strong><span data-status role="status">${reducedMotion ? 'Ready to send' : 'Printing…'}</span></div>
      <div class="printer__feed" data-feed>
        <div class="receipt" data-paper>
          <p class="receipt__head"><strong>${escapeHtml(reference)}</strong><span>${escapeHtml(date)}</span></p>
          <ul>${rows.map(([text, amount]) => `<li><span>${escapeHtml(text)}</span><span>${escapeHtml(amount)}</span></li>`).join('')}</ul>
          <p class="receipt__foot">Thank you</p>
        </div>
      </div>
    </div>
    <button type="button" class="button" data-send></button>
    <p class="receipt-note" data-note></p>
    <div class="receipt-after" data-after role="status" aria-live="polite"></div>
    <textarea class="receipt-text" data-text rows="6" readonly hidden aria-label="Order message" data-clarity-mask="true"></textarea>`;

  const find = (selector) => root.querySelector(selector);
  const send = find('[data-send]');
  const feed = find('[data-feed]');
  const paper = find('[data-paper]');
  const header = find('[data-head]');
  const status = find('[data-status]');
  const after = find('[data-after]');
  const box = find('[data-text]');
  box.value = message;

  let printing = null;
  let torn = false;
  let busy = false;
  if (!reducedMotion) {
    // Out of sight until it can be measured; the panel may only just have been shown.
    paper.style.visibility = 'hidden';
    requestAnimationFrame(() => {
      if (torn) return;
      if (paper.offsetHeight) printing = print(paper, header, status);
      else paper.style.visibility = '';
    });
  }

  const label = () => {
    send.textContent = channel === 'copy' ? 'Copy order' : `Order on ${NAMES[channel]}`;
    find('[data-note]').textContent = channel === 'copy'
      ? 'Nothing is sent from this page. Paste the copy into a message and press send.'
      : `Nothing is sent until you press send in ${APPS[channel]}.`;
  };

  async function go() {
    if (busy) return;
    busy = true;
    const target = channel;
    // Copy straight away: browsers only allow it during the tap itself.
    const copying = target === 'copy' ? copyText(message, box) : null;
    if (!torn) {
      torn = true;
      track('receipt_tear', target);
      if (!reducedMotion) {
        printing?.complete();
        paper.style.visibility = '';
        await tearOff(feed, paper, header);
      } else paper.classList.add('receipt--torn');
      status.textContent = 'Torn off';
    }
    busy = false;
    // Closed or left while it was falling: do not open anything.
    if (!root.isConnected || !root.getClientRects().length) return;
    onSent?.(target);
    if (copying) {
      after.textContent = (await copying) ? 'Copied. Paste it into WhatsApp or email and press send.' : 'Copy the text below, then paste and send it.';
      return;
    }
    openApp(target, links[target]);
    track(`${target}_click`);
    after.innerHTML = `<p>Did ${APPS[target]} not open? <a href="${escapeHtml(links[target])}" data-no-track target="_blank" rel="noopener noreferrer">Open it here</a> or <button type="button" class="link-button" data-copy>copy the order</button>.</p>`;
  }

  send.addEventListener('click', go);
  after.addEventListener('click', async (event) => {
    if (!event.target.closest('[data-copy]')) return;
    if (await copyText(message, box)) after.textContent = 'Copied. Paste it into a message and press send.';
  });
  find('.receipt-channels').addEventListener('change', (event) => {
    if (busy) return;
    // A torn slip is printed again for the new choice.
    if (torn) { renderReceipt(root, order, event.target.value); root.querySelector('input:checked')?.focus(); return; }
    channel = event.target.value;
    box.hidden = true;
    label();
  });
  label();
}
