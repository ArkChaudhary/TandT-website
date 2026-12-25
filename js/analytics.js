/** Consent banner and visitor analytics. Nothing is collected before "Accept". */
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
    fetch(`${site.supabaseUrl}/rest/v1/rpc/track`, {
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
      if (term.length < 2 || /@|\d{6}/.test(term)) return;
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
    addScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(extras.ga4Id)}`);
  }
  if (extras.clarityId) {
    window.clarity = window.clarity || function clarity() { (window.clarity.q = window.clarity.q || []).push(arguments); };
    window.clarity('consentv2', { ad_Storage: 'denied', analytics_Storage: 'granted' });
    addScript(`https://www.clarity.ms/tag/${encodeURIComponent(extras.clarityId)}`);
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
