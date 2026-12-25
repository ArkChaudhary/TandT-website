// Run from the project root:  node tt-update/apply.mjs
import fs from 'node:fs';

const staged = new Map();
const read = (f) => staged.get(f) ?? fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
function edit(file, anchor, make) {
  const text = read(file);
  const found = typeof anchor === 'string' ? text.includes(anchor) : anchor.test(text);
  if (!found) throw new Error(`${file}: could not find ${anchor}. Nothing was changed.`);
  staged.set(file, text.replace(anchor, make));
}
if (fs.existsSync('js/analytics.js')) throw new Error('Already applied.');

edit('js/page.js', "import { loadSiteConfig }", (m) => `import './analytics.js';\n${m}`);
edit('js/main.js', 'import { initEnquiryDrawer } from "./enquiry-drawer.js";', (m) => `${m}\nimport "./analytics.js";`);

edit('js/admin.js', "const BUCKET = 'product-images';", (m) =>
  `import { captchaBody, resetCaptcha, checkLock, recordFailure, clearFailures } from './admin-guard.js';\n\n${m}`);
edit('js/admin.js', "await signIn('password', { email: loginForm.elements.email.value.trim(), password: loginForm.elements.password.value });", () =>
  `checkLock();
    await signIn('password', { email: loginForm.elements.email.value.trim(), password: loginForm.elements.password.value, ...captchaBody() })
      .catch((error) => { recordFailure(); throw error; });
    clearFailures();`);
edit('js/admin.js', 'submit.disabled = false;', (m) => `${m}\n    resetCaptcha();`);

edit('admin/index.html', '<meta name="robots" content="noindex, nofollow" />', (m) =>
  `${m}\n  <meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; connect-src 'self' https://*.supabase.co; img-src 'self' https: blob: data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'self'" />`);
edit('admin/index.html', '<button class="button" type="submit">Sign in</button>', (m) => `<div data-captcha></div>\n      ${m}`);

edit('privacy-policy/index.html', /<div class="page-content">[\s\S]*?<\/div>/, () => `<div class="page-content">
          <p class="policy-note">Draft, pending review.</p>
          <h2>Information we collect</h2>
          <p>If you accept analytics, we record the pages and products you view, what you click and search for, the site that referred you and your device type, against a random ID stored in your browser. We also use Google Analytics and Microsoft Clarity, which set cookies and can record how you use the pages.</p>
          <p>If you decline, none of this is collected.</p>
          <h2>How we use information</h2>
          <p>To understand which products interest visitors and to improve the website. Our own activity records are deleted after 13 months.</p>
          <h2>Your choice</h2>
          <p>You can change it at any time with "Privacy choices" at the bottom of any page.</p>
          <h2>Contact</h2>
          <p><a href="mailto:tuskandturtle@gmail.com">tuskandturtle@gmail.com</a></p>
        </div>`);

staged.set('css/site.css', read('css/site.css') + `
/* Consent banner */
.consent { position: fixed; z-index: 150; inset: auto var(--space-4) var(--space-4); max-width: 60rem; margin-inline: auto; padding: var(--space-5); background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-md); box-shadow: 0 1rem 4rem var(--color-overlay); }
.consent div { display: flex; flex-wrap: wrap; gap: var(--space-3); margin-top: var(--space-4); }
`);

staged.set('public/config/extras.json', JSON.stringify({ turnstileSiteKey: '', ga4Id: '', clarityId: '' }, null, 2) + '\n');

staged.set('js/admin-guard.js', `/** CAPTCHA and a cooldown for the admin sign-in form. */
const KEY = 'tt-admin-fails';
const MAX = 5;
const WAIT = 15 * 60 * 1000;
let token = '';
let widget;
let enabled = false;

const state = () => { try { return JSON.parse(localStorage.getItem(KEY)) || { n: 0, until: 0 }; } catch { return { n: 0, until: 0 }; } };
export function checkLock() {
  const left = state().until - Date.now();
  if (left > 0) throw new Error(\`Too many attempts. Try again in \${Math.ceil(left / 60000)} minutes.\`);
  if (enabled && !token) throw new Error('Please complete the verification first.');
}
export function recordFailure() {
  const n = state().n + 1;
  localStorage.setItem(KEY, JSON.stringify(n >= MAX ? { n: 0, until: Date.now() + WAIT } : { n, until: 0 }));
}
export function clearFailures() {
  localStorage.removeItem(KEY);
  localStorage.setItem('tt-no-track', '1'); // leave the owner out of analytics
}
export const captchaBody = () => (token ? { gotrue_meta_security: { captcha_token: token } } : {});
export function resetCaptcha() { token = ''; if (widget !== undefined) window.turnstile?.reset(widget); }

const { turnstileSiteKey } = await fetch('/config/extras.json').then((r) => r.json()).catch(() => ({}));
if (turnstileSiteKey) {
  enabled = true;
  const script = document.createElement('script');
  script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
  script.onload = () => {
    widget = window.turnstile.render('[data-captcha]', {
      sitekey: turnstileSiteKey,
      callback: (value) => { token = value; },
      'expired-callback': () => { token = ''; },
    });
  };
  document.head.appendChild(script);
}
`);

staged.set('js/analytics.js', `/** Consent banner and visitor analytics. Nothing is collected before "Accept". */
const CHOICE = 'tt-consent';
const get = (store, key) => { try { return store.getItem(key); } catch { return null; } };
const set = (store, key, value) => { try { store.setItem(key, value); } catch { /* blocked */ } };
const id = (store, key) => {
  let value = get(store, key);
  if (!value) { value = crypto.randomUUID(); set(store, key, value); }
  return value;
};
const json = (url) => fetch(url).then((r) => r.json()).catch(() => ({}));

function banner() {
  document.querySelector('.consent')?.remove();
  const box = document.createElement('section');
  box.className = 'consent';
  box.setAttribute('aria-label', 'Privacy choices');
  box.innerHTML = '<p>May we record how you use this site (pages, clicks, searches, with cookies) to improve it? <a href="/privacy-policy/"><u>Privacy policy</u></a></p><div><button type="button" class="button" data-choice="yes">Accept</button><button type="button" class="button" data-choice="no">Decline</button></div>';
  box.addEventListener('click', (event) => {
    const choice = event.target.dataset.choice;
    if (!choice) return;
    const before = get(localStorage, CHOICE);
    set(localStorage, CHOICE, choice);
    box.remove();
    if (before === 'yes' && choice === 'no') location.reload();
    else if (before !== 'yes' && choice === 'yes') start();
  });
  document.body.appendChild(box);
}

function addScript(src) {
  const script = document.createElement('script');
  script.async = true;
  script.src = src;
  document.head.appendChild(script);
}

async function start() {
  if (get(localStorage, 'tt-no-track')) return;
  const [site, extras] = await Promise.all([json('/config/site.json'), json('/config/extras.json')]);
  const params = new URLSearchParams(location.search);
  const source = (params.get('utm_source') || (document.referrer && new URL(document.referrer).host !== location.host ? new URL(document.referrer).host : '')).slice(0, 120);
  if (source) set(sessionStorage, 'tt-source', source);
  const device = innerWidth < 768 ? 'mobile' : innerWidth < 1024 ? 'tablet' : 'desktop';
  const slug = () => (location.pathname.startsWith('/product') ? params.get('p') : null);

  const track = (name, product = slug(), detail = null) => {
    if (!site.supabaseUrl || !site.supabaseKey?.startsWith('sb_publishable_')) return;
    fetch(\`\${site.supabaseUrl}/rest/v1/rpc/track\`, {
      method: 'POST',
      keepalive: true,
      headers: { apikey: site.supabaseKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        p_visitor: id(localStorage, 'tt-visitor'), p_session: id(sessionStorage, 'tt-session'),
        p_name: name, p_product: product?.slice(0, 80) || null, p_detail: detail?.slice(0, 120) || null,
        p_path: location.pathname.slice(0, 200), p_source: get(sessionStorage, 'tt-source'), p_device: device,
      }),
    }).catch(() => {});
  };

  track('page_view');

  document.addEventListener('click', (event) => {
    const el = event.target.closest('a, button');
    if (!el) return;
    const card = el.closest('[data-product-slug]')?.dataset.productSlug;
    const href = el.getAttribute('href') || '';
    if (el.dataset.addEnquiry) track('add_enquiry', el.dataset.addEnquiry);
    else if (el.dataset.enquiryRemove || el.dataset.cartRemove) track('remove_enquiry', el.dataset.enquiryRemove || el.dataset.cartRemove);
    else if (el.matches('[data-product-link]')) track('product_click', card);
    else if (href.startsWith('https://wa.me/')) track('whatsapp_click');
    else if (href.startsWith('mailto:')) track('email_click');
    else if (href.startsWith('tel:')) track('phone_click');
    else if (el.matches('[data-share]')) track('share');
    else if (el.matches('.category-tile')) track('category', null, new URL(el.href).searchParams.get('category') || 'all');
  }, true);

  let timer;
  document.addEventListener('input', (event) => {
    if (!event.target.matches('[data-catalogue-search]')) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      const term = event.target.value.trim().toLowerCase();
      // Skip anything that looks like an email address or phone number.
      if (term.length < 2 || /@|\\d{6}/.test(term)) return;
      const results = document.querySelector('[data-product-count]')?.textContent;
      track(results === '0' ? 'search_empty' : 'search', null, term);
    }, 1200);
  });
  document.addEventListener('change', (event) => {
    if (event.target.matches('[data-catalogue-category]')) track('category', null, event.target.value || 'all');
  });
  document.addEventListener('submit', (event) => {
    const form = event.target;
    if (!form.matches('[data-enquiry-form]')) return;
    setTimeout(() => { if (form.dataset.state === 'handoff') track('enquiry_prepared', null, form.dataset.form); }, 0);
  });

  if (extras.ga4Id) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag() { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', extras.ga4Id);
    addScript(\`https://www.googletagmanager.com/gtag/js?id=\${encodeURIComponent(extras.ga4Id)}\`);
  }
  if (extras.clarityId) {
    window.clarity = window.clarity || function clarity() { (window.clarity.q = window.clarity.q || []).push(arguments); };
    window.clarity('consentv2', { ad_Storage: 'denied', analytics_Storage: 'granted' });
    addScript(\`https://www.clarity.ms/tag/\${encodeURIComponent(extras.clarityId)}\`);
  }
}

const footer = document.querySelector('.site-footer__bottom .container');
if (footer) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'button button--small button--outline';
  button.textContent = 'Privacy choices';
  button.addEventListener('click', banner);
  footer.appendChild(button);
}
const choice = get(localStorage, CHOICE);
if (choice === 'yes') start();
else if (choice !== 'no') banner();
`);

for (const [file, text] of staged) {
  fs.writeFileSync(file, text);
  console.log('updated', file);
}
