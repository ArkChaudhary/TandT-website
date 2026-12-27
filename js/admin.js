/** Product dashboard: signs in to Supabase and edits products and photos. */
import { CATEGORIES, categoryLabel, formatPrice, safeImageUrl, smallImage, LARGE_PHOTO, validateSupabaseConfig } from './product-data.mjs';

import { captchaBody, resetCaptcha, checkLock, recordFailure, clearFailures } from './admin-guard.js';
import { initInsights } from './admin-insights.js';
import { makeCopies, photoProblem } from './admin-photos.js';

const BUCKET = 'product-images';
const SESSION_KEY = 'tt-admin-session';
const $ = (selector) => document.querySelector(selector);

const loginView = $('[data-login-view]');
const offlineView = $('[data-offline-view]');
const appView = $('[data-app-view]');
const loginForm = $('[data-login-form]');
const dialog = $('[data-dialog]');
const form = $('[data-product-form]');
const fields = form.elements;

let config;
let session = null;
try { session = JSON.parse(sessionStorage.getItem(SESSION_KEY)); } catch { /* sign in again */ }
let products = [];
let editing = null; // the product being edited, or null for a new one
let photos = []; // { url } already uploaded, or { file, preview } waiting for Save
let dirty = false;
let busy = false;

function flash(text) {
  const box = $('[data-message]');
  box.textContent = text;
  clearTimeout(flash.timer);
  flash.timer = setTimeout(() => { box.textContent = ''; }, 5000);
}

function setSession(data) {
  session = data && {
    access: data.access_token,
    refresh: data.refresh_token,
    expires: Date.now() + data.expires_in * 1000,
  };
  try {
    if (session) sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else sessionStorage.removeItem(SESSION_KEY);
  } catch { /* storage blocked: stay signed in for this page only */ }
}

function showLogin(message = '') {
  setSession(null);
  if (dialog.open) dialog.close();
  appView.hidden = true;
  offlineView.hidden = true;
  insights.reset();
  loginView.hidden = false;
  $('[data-login-error]').textContent = message;
}

async function readError(response) {
  const body = await response.json().catch(() => ({}));
  return body.message || body.msg || body.error_description || body.error || `Request failed (${response.status})`;
}

const requestError = (message, status, code) => Object.assign(new Error(message), { status, code });
const OFFLINE = 'Cannot reach the database. Check your internet connection and try again.';

/** True when the database did not answer properly. This says nothing about the sign-in. */
const isUnreachable = (error) => error.status === 0 || error.status === 408 || error.status === 429 || error.status >= 500;

/** fetch() that reports network failures and error replies with a status. */
async function request(path, options) {
  let response;
  try {
    response = await fetch(`${config.url}${path}`, options);
  } catch {
    throw requestError(OFFLINE, 0);
  }
  if (!response.ok) {
    const body = await response.clone().json().catch(() => ({}));
    throw requestError(await readError(response), response.status, body.error_code || body.error);
  }
  return response;
}

async function signIn(grant, body) {
  const response = await request(`/auth/v1/token?grant_type=${grant}`, {
    method: 'POST',
    headers: { apikey: config.key, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  setSession(await response.json().catch(() => { throw requestError(OFFLINE, 0); }));
}

/** fetch() with the signed-in user's token, renewing it when it is about to expire. */
async function api(path, options = {}) {
  if (!session) throw new Error('Please sign in.');
  if (Date.now() > session.expires - 60000) {
    try {
      await signIn('refresh_token', { refresh_token: session.refresh });
    } catch (error) {
      if (isUnreachable(error)) throw error; // keep the session and try again later
      showLogin('Your sign-in expired. Please sign in again.');
      throw new Error('Signed out.');
    }
  }
  return request(path, {
    ...options,
    headers: { apikey: config.key, Authorization: `Bearer ${session.access}`, ...options.headers },
  });
}

/** Change rows. Supabase returns an empty list when this login is not allowed to. */
async function write(method, query, body) {
  const response = await api(`/rest/v1/products${query}`, {
    method,
    headers: { 'Content-Type': 'application/json', Prefer: 'return=representation' },
    body: body && JSON.stringify(body),
  });
  if (!(await response.json()).length) {
    throw new Error('Nothing changed. This login may not have edit permission, or the product was already removed.');
  }
}

async function loadList() {
  const response = await api('/rest/v1/products?select=*&order=sort_order,sku');
  products = await response.json();
  renderFilters();
  renderList();
  renderConvert();
}

const photosOf = (product) => {
  const list = product.images?.length ? product.images : [product.image_url];
  return list.filter((url) => safeImageUrl(url));
};

const categoryKeys = () => [...new Set([...Object.keys(CATEGORIES), ...products.map((p) => p.category)])];

function renderFilters() {
  const filter = $('[data-filter]');
  const chosen = filter.value;
  filter.replaceChildren(new Option('All categories', ''), ...categoryKeys().map((key) => new Option(categoryLabel(key), key)));
  filter.value = chosen;
  if (filter.selectedIndex < 0) filter.value = '';
}

function button(text, label, onClick, className = 'button button--secondary') {
  const element = document.createElement('button');
  element.type = 'button';
  element.className = className;
  element.textContent = text;
  element.setAttribute('aria-label', label);
  element.addEventListener('click', onClick);
  return element;
}

function renderList() {
  const term = $('[data-search]').value.trim().toLowerCase();
  const category = $('[data-filter]').value;
  const shown = products.filter((p) => (!category || p.category === category)
    && (!term || `${p.name} ${p.sku}`.toLowerCase().includes(term)));
  $('[data-count]').textContent = `${shown.length} of ${products.length}`;
  $('[data-list]').replaceChildren(...shown.map((product) => {
    const row = document.createElement('li');
    const [cover] = photosOf(product);
    const image = document.createElement(cover ? 'img' : 'span');
    image.className = 'admin-thumb';
    if (cover) { image.src = smallImage(cover); image.alt = ''; image.loading = 'lazy'; }
    const info = document.createElement('div');
    info.className = 'admin-info';
    const name = document.createElement('strong');
    name.textContent = product.name;
    const detail = document.createElement('span');
    detail.textContent = [formatPrice(product.price), categoryLabel(product.category), product.sku, product.featured ? 'Featured' : '']
      .filter(Boolean).join(' · ');
    info.append(name, detail);
    row.append(image, info,
      button('Edit', `Edit ${product.name}`, () => openForm(product)),
      button('Delete', `Delete ${product.name}`, () => removeProduct(product)));
    return row;
  }));
}

function renderPhotos() {
  const move = (from, to) => {
    photos.splice(to, 0, ...photos.splice(from, 1));
    dirty = true;
    renderPhotos();
  };
  $('[data-photos]').replaceChildren(...photos.map((photo, index) => {
    const item = document.createElement('li');
    const image = document.createElement('img');
    image.src = photo.url ? smallImage(photo.url) : photo.preview;
    image.alt = `Photo ${index + 1}`;
    const controls = document.createElement('div');
    const earlier = button('←', `Move photo ${index + 1} earlier`, () => move(index, index - 1), '');
    const later = button('→', `Move photo ${index + 1} later`, () => move(index, index + 1), '');
    earlier.disabled = index === 0;
    later.disabled = index === photos.length - 1;
    const remove = button('✕', `Remove photo ${index + 1}`, () => {
      photos.splice(index, 1);
      dirty = true;
      renderPhotos();
    }, '');
    controls.append(earlier, later, remove);
    item.append(image, controls);
    return item;
  }));
}

function openForm(product = null) {
  if (busy) return flash('Please wait until the photos are finished.');
  editing = product;
  form.reset();
  $('[data-dialog-title]').textContent = product ? 'Edit product' : 'Add product';
  $('[data-form-error]').textContent = '';
  fields.category.replaceChildren(
    new Option('Choose a category', ''),
    ...categoryKeys().map((key) => new Option(categoryLabel(key), key)),
    new Option('+ New category', '__new__'),
  );
  fields.name.value = product?.name ?? '';
  fields.price.value = product?.price ?? '';
  fields.category.value = product?.category ?? '';
  fields.description.value = product?.description ?? '';
  fields.featured.checked = Boolean(product?.featured);
  fields.sort_order.value = product?.sort_order ?? Math.max(0, ...products.map((p) => p.sort_order)) + 1;
  $('[data-new-category]').hidden = true;
  photos = product ? photosOf(product).map((url) => ({ url })) : [];
  dirty = false;
  renderPhotos();
  dialog.showModal();
}

function closeForm() {
  if (busy || (dirty && !window.confirm('Discard your changes?'))) return;
  dialog.close();
}

const slugify = (text) => text.toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

const storagePrefix = () => `${config.url}/storage/v1/object/public/${BUCKET}/`;
const removeFile = (url) => api(`/storage/v1/object/${BUCKET}/${url.slice(storagePrefix().length)}`, { method: 'DELETE' })
  .catch((error) => console.warn('[admin] photo not deleted', error));

/** Upload both sizes and return the address of the large one; the small one's name follows from it. */
async function upload(file, slug) {
  const [small, large] = await makeCopies(file);
  const extension = large.type === 'image/webp' ? 'webp' : 'jpg';
  const base = `${slug}/${crypto.randomUUID()}`;
  const put = (blob, path) => api(`/storage/v1/object/${BUCKET}/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': blob.type, 'cache-control': 'max-age=31536000' },
    body: blob,
  });
  const url = `${storagePrefix()}${base}-1200.${extension}`;
  await put(small, `${base}-400.${extension}`);
  try {
    await put(large, `${base}-1200.${extension}`);
  } catch (error) {
    await removeFile(smallImage(url));
    throw error;
  }
  return url;
}

/** Delete stored files that no product uses any more. A failure only leaves an unused file. */
async function discard(urls) {
  const inUse = new Set(products.flatMap(photosOf));
  for (const url of urls) {
    if (!url.startsWith(storagePrefix()) || inUse.has(url)) continue;
    for (const file of new Set([url, smallImage(url)])) await removeFile(file);
  }
}

function showProgress(name, done, total, text) {
  const box = $(`[data-progress="${name}"]`);
  box.hidden = !total;
  const bar = box.querySelector('progress');
  bar.max = total || 1;
  bar.value = done;
  box.querySelector('span').textContent = text || '';
}

/* Photos uploaded before there were two sizes. */
const needsCopies = (url) => url.startsWith(storagePrefix()) && !LARGE_PHOTO.test(url);
const unconverted = () => products.flatMap(photosOf).filter(needsCopies).length;

function renderConvert() {
  const convert = $('[data-convert]');
  const count = unconverted();
  convert.hidden = !count;
  convert.textContent = `Make ${count} old photo${count === 1 ? '' : 's'} faster`;
}

async function convertPhotos() {
  if (busy || !window.confirm('Make small and large copies of your old photos, then remove the old files? Keep this page open until it finishes.')) return;
  busy = true;
  $('[data-convert]').disabled = true;
  let done = 0;
  let failed = 0;
  try {
    await loadList();
    const total = unconverted();
    for (const product of products.filter((p) => photosOf(p).some(needsCopies))) {
      const images = [];
      const uploaded = [];
      const replaced = [];
      try {
        for (const url of photosOf(product)) {
          if (!needsCopies(url)) { images.push(url); continue; }
          showProgress('convert', done, total, `Converting ${product.name}…`);
          const response = await fetch(url, { cache: 'reload' });
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          const copy = await upload(await response.blob(), product.slug);
          uploaded.push(copy);
          replaced.push(url);
          images.push(copy);
          done += 1;
        }
        await write('PATCH', `?sku=eq.${encodeURIComponent(product.sku)}`, { images, image_url: images[0] });
        await loadList();
        await discard(replaced);
      } catch (error) {
        console.warn('[admin] photos not converted', product.name, error);
        failed += 1;
        await discard(uploaded);
      }
    }
    flash(failed ? `${failed} product(s) could not be converted. Press the button again to retry.` : 'All photos converted.');
  } catch (error) {
    flash(error.message);
  } finally {
    busy = false;
    $('[data-convert]').disabled = false;
    showProgress('convert', 0, 0);
    renderConvert();
  }
}

async function save(event) {
  event.preventDefault();
  if (busy) return;
  const errorBox = $('[data-form-error]');
  const name = fields.name.value.trim();
  const price = fields.price.value.trim() === '' ? null : Number(fields.price.value);
  const category = fields.category.value === '__new__' ? slugify(fields.newCategory.value) : fields.category.value;
  errorBox.textContent = '';
  if (!name) errorBox.textContent = 'Enter a product name.';
  else if (fields.price.validity.badInput || (price !== null && !(Number.isInteger(price) && price > 0))) {
    errorBox.textContent = 'Price must be a whole number above 0, or empty.';
  } else if (!category) errorBox.textContent = 'Choose a category.';
  if (errorBox.textContent) return;

  busy = true;
  const saveButton = $('[data-save]');
  saveButton.disabled = true;
  saveButton.textContent = 'Saving…';
  const uploaded = [];
  try {
    await loadList(); // fresh list, so new codes do not clash
    let slug = editing?.slug;
    let sku = editing?.sku;
    if (!editing) {
      const base = slugify(name) || 'product';
      slug = base;
      for (let n = 2; products.some((p) => p.slug === slug); n += 1) slug = `${base}-${n}`;
      const highest = Math.max(0, ...products.map((p) => Number(/^TT-(\d+)$/.exec(p.sku)?.[1] || 0)));
      sku = `TT-${String(highest + 1).padStart(3, '0')}`;
    }
    const images = [];
    const total = photos.filter((photo) => !photo.url).length;
    for (const photo of photos) {
      if (photo.url) images.push(photo.url);
      else {
        showProgress('save', uploaded.length, total, `Uploading photo ${uploaded.length + 1} of ${total}…`);
        const url = await upload(photo.file, slug);
        uploaded.push(url);
        images.push(url);
      }
    }
    const row = {
      name,
      price,
      category,
      description: fields.description.value.trim(),
      featured: fields.featured.checked,
      sort_order: Math.trunc(Number(fields.sort_order.value) || 0),
      image_url: images[0] ?? null,
      images,
    };
    const before = editing ? photosOf(editing) : [];
    if (editing) await write('PATCH', `?sku=eq.${encodeURIComponent(sku)}`, row);
    else await write('POST', '', { ...row, sku, slug });
    uploaded.length = 0;
    dialog.close();
    await loadList();
    await discard(before.filter((url) => !images.includes(url)));
    flash(`Saved "${name}". Reload the shop to see it.`);
  } catch (error) {
    await discard(uploaded);
    if (dialog.open) errorBox.textContent = error.message;
    else flash(error.message);
  } finally {
    busy = false;
    saveButton.disabled = false;
    saveButton.textContent = 'Save';
    showProgress('save', 0, 0);
  }
}

async function removeProduct(product) {
  if (busy) return flash('Please wait until the photos are finished.');
  if (!window.confirm(`Delete "${product.name}" and its photos? This cannot be undone.`)) return;
  try {
    await write('DELETE', `?sku=eq.${encodeURIComponent(product.sku)}`);
    await loadList();
    await discard(photosOf(product));
    flash(`Deleted "${product.name}".`);
  } catch (error) {
    flash(error.message);
  }
}

const insights = initInsights({ api, getProducts: () => products });

function showTab(name) {
  document.querySelectorAll('[data-panel]').forEach((panel) => { panel.hidden = panel.dataset.panel !== name; });
  document.querySelectorAll('[data-tab]').forEach((tab) => {
    if (tab.dataset.tab === name) tab.setAttribute('aria-current', 'page');
    else tab.removeAttribute('aria-current');
  });
  appView.classList.toggle('admin-main--wide', name === 'analytics');
  history.replaceState(null, '', name === 'analytics' ? '#analytics' : location.pathname + location.search);
  if (name === 'analytics') insights.show();
}
document.querySelectorAll('[data-tab]').forEach((tab) => tab.addEventListener('click', () => showTab(tab.dataset.tab)));

/** Keep the session and let the owner try again. */
function showProblem(message) {
  loginView.hidden = true;
  appView.hidden = true;
  offlineView.hidden = false;
  $('[data-offline-error]').textContent = message;
}

async function openApp() {
  try {
    await loadList();
  } catch (error) {
    if (!session) return; // the sign-in was rejected and the login form is showing
    if (error.status === 401 || error.status === 403) throw error;
    showProblem(error.message);
    return;
  }
  loginView.hidden = true;
  offlineView.hidden = true;
  appView.hidden = false;
  showTab(location.hash === '#analytics' ? 'analytics' : 'products');
}

loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  $('[data-login-error]').textContent = '';
  const submit = loginForm.querySelector('button');
  submit.disabled = true;
  try {
    checkLock();
    await signIn('password', { email: loginForm.elements.email.value.trim(), password: loginForm.elements.password.value, ...captchaBody() })
      .catch((error) => {
        // Only a rejected password counts towards the lock.
        if (error.code === 'invalid_credentials' || /invalid login credentials/i.test(error.message)) recordFailure();
        throw error;
      });
    clearFailures();
    loginForm.reset();
    await openApp();
  } catch (error) {
    $('[data-login-error]').textContent = error.message;
  } finally {
    submit.disabled = false;
    resetCaptcha();
  }
});
$('[data-sign-out]').addEventListener('click', async () => {
  await api('/auth/v1/logout?scope=local', { method: 'POST' }).catch(() => {});
  showLogin();
});
$('[data-add]').addEventListener('click', () => openForm());
$('[data-convert]').addEventListener('click', convertPhotos);
window.addEventListener('beforeunload', (event) => { if (busy) event.preventDefault(); });
$('[data-search]').addEventListener('input', renderList);
$('[data-filter]').addEventListener('change', renderList);
$('[data-cancel]').addEventListener('click', closeForm);
dialog.addEventListener('cancel', (event) => { event.preventDefault(); closeForm(); });
form.addEventListener('submit', save);
form.addEventListener('input', () => {
  dirty = true;
  $('[data-new-category]').hidden = fields.category.value !== '__new__';
});
$('[data-files]').addEventListener('change', (event) => {
  const files = Array.from(event.target.files);
  $('[data-form-error]').textContent = files.map(photoProblem).filter(Boolean).join(' ');
  photos.push(...files.filter((file) => !photoProblem(file)).map((file) => ({ file, preview: URL.createObjectURL(file) })));
  event.target.value = '';
  dirty = true;
  renderPhotos();
});

async function start() {
  if (!config) {
    let site;
    try {
      const response = await fetch('/config/site.json', { cache: 'no-store' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      site = await response.json();
    } catch {
      showProblem('Cannot load the site settings. Check your internet connection and try again.');
      return;
    }
    const checked = validateSupabaseConfig(site);
    if (!checked.configured || !checked.valid) {
      showLogin(checked.reason || 'Supabase is not set up in site.json.');
      loginForm.querySelector('button').disabled = true;
      return;
    }
    config = checked;
  }
  if (!session) return showLogin();
  try {
    await openApp();
  } catch (error) {
    showLogin(error.message);
  }
}

$('[data-retry]').addEventListener('click', async (event) => {
  const retry = event.currentTarget;
  retry.disabled = true;
  retry.textContent = 'Trying…';
  await start();
  retry.disabled = false;
  retry.textContent = 'Retry';
});
$('[data-offline-sign-out]').addEventListener('click', () => showLogin());

start();
