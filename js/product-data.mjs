/**
 * Shared product data helpers (browser-safe: no Node imports).
 * The Supabase `products` table is the source of truth; products.json is the
 * offline fallback. All database text is treated as untrusted.
 */

export const CATEGORIES = Object.freeze({
  'home-kitchen': 'Home & Kitchen',
  kitchen: 'Kitchen',
  cleaning: 'Cleaning',
  'home-decor': 'Home Decor',
  puja: 'Puja',
  'personal-care': 'Personal Care',
  pet: 'Pet',
  bags: 'Bags',
});

export const CATEGORY_ORDER = Object.freeze(Object.keys(CATEGORIES));

export const SLUG_PATTERN = /^[a-z0-9-]+$/;

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatPrice(price) {
  if (price === null || price === undefined || price === '') return 'Price on request';
  const value = Number(price);
  if (!Number.isFinite(value)) return 'Price on request';
  return `₹${value.toLocaleString('en-IN')}`;
}

/** Photos copied to this site by scripts/sync-products.mjs. */
const LOCAL_IMAGE = /^\/assets\/products\/[a-z0-9-]+\.(?:jpg|png|webp)$/;

/** Uploaded photos come in two sizes, named ...-400 and ...-1200. */
export const LARGE_PHOTO = /-1200\.(webp|jpg)$/;

/** The 400 px copy of a photo. Older photos have only one size and are returned unchanged. */
export const smallImage = (url) => String(url ?? '').replace(LARGE_PHOTO, '-400.$1');

/** Accept only absolute https: image URLs, or photos in /assets/products/. */
export function safeImageUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return '';
  try {
    const trimmed = value.trim();
    if (LOCAL_IMAGE.test(trimmed)) return trimmed;
    if (!/^https:\/\//i.test(trimmed)) return '';
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' ? parsed.href : '';
  } catch {
    return '';
  }
}

/** Readable name for any category, including ones added from the dashboard. */
export function categoryLabel(key) {
  return CATEGORIES[key] || String(key).replace(/-/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function normaliseProducts(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const products = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const slug = String(item.slug ?? '');
    const name = String(item.name ?? '').trim();
    const category = String(item.category ?? '');
    if (!SLUG_PATTERN.test(slug) || seen.has(slug)) continue;
    if (!name || !SLUG_PATTERN.test(category)) continue;
    seen.add(slug);
    const rawPrice = item.price === null || item.price === undefined || item.price === '' ? null : Number(item.price);
    const price = Number.isFinite(rawPrice) ? rawPrice : null;
    const sortOrder = Number.isFinite(Number(item.sort_order)) ? Number(item.sort_order) : products.length + 1;
    const images = (Array.isArray(item.images) ? item.images : []).map(safeImageUrl).filter(Boolean);
    const cover = images[0] || safeImageUrl(item.image_url);
    if (!images.length && cover) images.push(cover);
    products.push({
      sku: String(item.sku ?? ''),
      slug,
      name,
      category,
      price,
      image_url: cover || null,
      images,
      description: String(item.description ?? ''),
      featured: item.featured === true || item.featured === 'true',
      sort_order: sortOrder,
    });
  }
  return products.sort((a, b) => a.sort_order - b.sort_order || a.slug.localeCompare(b.slug));
}

/**
 * Only a publishable Supabase key may be used in site.json and sent by fetch.
 * Secret and service-role keys are rejected outright.
 */
export function validateSupabaseConfig(site) {
  const url = String(site?.supabaseUrl ?? '').trim();
  const key = String(site?.supabaseKey ?? '').trim();
  if (!url && !key) return { configured: false, valid: true, url: '', key: '' };
  if (/sb_secret_|service_role/i.test(key)) {
    return { configured: true, valid: false, url, key: '', reason: 'secret or service_role key is not allowed' };
  }
  if (key && !key.startsWith('sb_publishable_')) {
    return { configured: true, valid: false, url, key: '', reason: 'only sb_publishable_ keys are allowed' };
  }
  if (!url || !key) return { configured: true, valid: false, url, key: '', reason: 'both supabaseUrl and supabaseKey are required' };
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') {
      return { configured: true, valid: false, url, key: '', reason: 'supabaseUrl must use https:' };
    }
  } catch {
    return { configured: true, valid: false, url, key: '', reason: 'supabaseUrl is not a valid URL' };
  }
  return { configured: true, valid: true, url: url.replace(/\/+$/, ''), key };
}

/** Read the public products table with apikey only, never Authorization. */
export async function fetchProductsFromSupabase(site, { fetchImpl = fetch } = {}) {
  const config = validateSupabaseConfig(site);
  if (!config.configured) return null;
  if (!config.valid) throw new Error(`Supabase config rejected: ${config.reason}`);
  const endpoint = `${config.url}/rest/v1/products?select=*&order=sort_order`;
  const response = await fetchImpl(endpoint, {
    method: 'GET',
    headers: { apikey: config.key },
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error(`Supabase products request failed: HTTP ${response.status}`);
  const data = await response.json();
  if (!Array.isArray(data)) throw new Error('Supabase products response is not an array');
  return normaliseProducts(data);
}

/** The last good list, kept in the browser so the next page can show it at once. */
const CACHE_KEY = 'tt-products';

function readCache() {
  try {
    const list = JSON.parse(localStorage.getItem(CACHE_KEY));
    return Array.isArray(list) ? normaliseProducts(list) : null;
  } catch {
    return null;
  }
}

function writeCache(list) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(list));
  } catch {
    // Storage blocked or full: the next page simply fetches again.
  }
}

/** The list published with the site. Its photos are local, so it works without the database. */
async function fetchSavedList() {
  const response = await fetch('/config/products.json');
  if (!response.ok) throw new Error('Product list unavailable');
  const saved = await response.json();
  if (!Array.isArray(saved)) throw new Error('Saved product list is invalid');
  return normaliseProducts(saved);
}

/** Lists known to be up to date. A cached or backup list may be missing new products. */
const currentLists = new WeakSet();
export const isCurrentList = (list) => currentLists.has(list);

/** Database first, then the saved list. */
async function fetchProductList() {
  let site = {};
  try {
    const response = await fetch('/config/site.json');
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    site = await response.json();
  } catch (error) {
    console.warn('[products] site config unavailable; using the saved list', error);
  }

  try {
    const remote = await fetchProductsFromSupabase(site);
    if (remote) {
      currentLists.add(remote); // an empty list means every product was deleted
      return remote;
    }
  } catch (error) {
    console.warn('[products] database unavailable; using the saved list', error);
    return fetchSavedList();
  }

  // No database is configured, so the saved list is the real one.
  const saved = await fetchSavedList();
  currentLists.add(saved);
  return saved;
}

let productsPromise;
let newerList = null;
const listeners = new Set();

/** Fetch after a cached list was handed out, and tell the page if anything changed. */
async function refresh(cached) {
  try {
    const fresh = await fetchProductList();
    writeCache(fresh);
    // Announce a current list even when unchanged, so removed items get cleaned up.
    if (!isCurrentList(fresh) && JSON.stringify(fresh) === JSON.stringify(cached)) return;
    newerList = fresh;
    productsPromise = Promise.resolve(fresh);
    listeners.forEach((listener) => listener(fresh));
  } catch (error) {
    console.warn('[products] could not refresh the product list', error);
  }
}

/**
 * Return the shared product list for this page. A returning visitor gets the
 * cached list at once; use onProductsRefreshed() to hear about changes.
 */
export function loadProducts() {
  if (productsPromise) return productsPromise;
  const cached = readCache();
  if (cached?.length) {
    productsPromise = Promise.resolve(cached);
    refresh(cached);
  } else {
    productsPromise = fetchProductList().then((list) => {
      writeCache(list);
      return list;
    });
  }
  return productsPromise;
}

/** Call listener with the newer list, including one that has already arrived. */
export function onProductsRefreshed(listener) {
  listeners.add(listener);
  if (newerList) listener(newerList);
}

function createProductMedia(product, { detail = false } = {}) {
  const media = document.createElement('div');
  media.className = detail ? 'product-media product-media--detail' : 'product-media';
  media.dataset.productMedia = '';
  const imageUrl = safeImageUrl(product.image_url);
  if (imageUrl) {
    const image = document.createElement('img');
    image.src = smallImage(imageUrl);
    image.alt = product.name;
    image.loading = 'lazy';
    media.appendChild(image);
  } else {
    const name = document.createElement('span');
    name.className = 'product-media__name';
    name.textContent = product.name;
    media.appendChild(name);
  }
  return media;
}

/** Create the shared product card using DOM APIs so database text stays inert. */
export function createProductCard(product, { showCategory = false, featured = false } = {}) {
  const card = document.createElement('article');
  card.className = featured ? 'product-card featured-card' : 'product-card';
  card.dataset.productSlug = product.slug;
  card.dataset.category = product.category;
  card.dataset.price = product.price == null ? '' : String(product.price);
  if (featured) card.dataset.anim = 'featured-card';
  card.appendChild(createProductMedia(product));

  const body = document.createElement('div');
  body.className = 'product-card__body';
  if (showCategory) {
    const category = document.createElement('p');
    category.className = 'product-card__category';
    category.textContent = categoryLabel(product.category);
    body.appendChild(category);
  }

  const title = document.createElement('h3');
  title.className = 'product-card__title';
  const link = document.createElement('a');
  link.href = `/product/?p=${encodeURIComponent(product.slug)}`;
  link.dataset.productLink = '';
  link.textContent = product.name;
  title.appendChild(link);
  body.appendChild(title);

  const price = document.createElement('p');
  price.className = 'product-price';
  price.dataset.productPrice = '';
  price.textContent = formatPrice(product.price);
  body.appendChild(price);

  const description = document.createElement('p');
  description.className = 'product-card__description';
  description.dataset.productDescription = '';
  description.textContent = product.description;
  description.hidden = !product.description;
  body.appendChild(description);

  const actions = document.createElement('div');
  actions.className = 'product-card__actions';
  const add = document.createElement('button');
  add.type = 'button';
  add.className = 'button button--small';
  add.dataset.addEnquiry = product.slug;
  add.dataset.slug = product.slug;
  add.textContent = 'Add to enquiry';
  add.setAttribute('aria-label', `Add ${product.name} to enquiry`);
  actions.appendChild(add);
  body.appendChild(actions);

  card.appendChild(body);
  return card;
}
