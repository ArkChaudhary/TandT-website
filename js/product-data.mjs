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
  const value = Number(price);
  if (!Number.isFinite(value) || value <= 0) return 'Price on request';
  return `₹${value.toLocaleString('en-IN')}`;
}

/** Accept only absolute https: image URLs. */
export function safeImageUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return '';
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'https:' ? parsed.href : '';
  } catch {
    return '';
  }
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
    if (!name || !Object.prototype.hasOwnProperty.call(CATEGORIES, category)) continue;
    seen.add(slug);
    const rawPrice = item.price === null || item.price === undefined || item.price === '' ? null : Number(item.price);
    const price = Number.isInteger(rawPrice) && rawPrice > 0 ? rawPrice : null;
    const sortOrder = Number.isFinite(Number(item.sort_order)) ? Number(item.sort_order) : products.length + 1;
    products.push({
      sku: String(item.sku ?? ''),
      slug,
      name,
      category,
      price,
      image_url: safeImageUrl(item.image_url) || null,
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
  });
  if (!response.ok) throw new Error(`Supabase products request failed: HTTP ${response.status}`);
  const data = await response.json();
  return normaliseProducts(data);
}

/** Plain tinted box with the product name, or an https: image when available. */
export function renderProductMedia(product) {
  const name = escapeHtml(product.name);
  const image = safeImageUrl(product.image_url);
  if (image) {
    return `<div class="product-media" data-product-media><img src="${escapeHtml(image)}" alt="${name}" loading="lazy" data-product-image /><span class="product-media__name visually-hidden" data-product-name>${name}</span></div>`;
  }
  return `<div class="product-media" data-product-media><span class="product-media__name" data-product-name>${name}</span></div>`;
}

/**
 * Product card markup. Only link to a product page that exists in the built
 * output (`builtSlugs`); new database products without a built page stay
 * enquirable but unlinked until the next rebuild.
 */
export function renderProductCard(product, { builtSlugs = null, showCategory = false } = {}) {
  const slug = escapeHtml(product.slug);
  const name = escapeHtml(product.name);
  const category = CATEGORIES[product.category] || product.category;
  const hasPage = !builtSlugs || builtSlugs.has(product.slug);
  const title = hasPage
    ? `<h3 class="product-card__title"><a href="/product/${slug}/" data-product-link>${name}</a></h3>`
    : `<h3 class="product-card__title" data-product-link>${name}</h3>`;
  const description = product.description
    ? `<p class="product-card__description" data-product-description>${escapeHtml(product.description)}</p>`
    : '<p class="product-card__description" data-product-description hidden></p>';
  return `<article class="product-card" data-product-slug="${slug}" data-category="${escapeHtml(product.category)}" data-price="${product.price ?? ''}">
  ${renderProductMedia(product)}
  <div class="product-card__body">
    ${showCategory ? `<p class="product-card__category">${escapeHtml(category)}</p>` : ''}
    ${title}
    <p class="product-price" data-product-price>${escapeHtml(formatPrice(product.price))}</p>
    ${description}
    <div class="product-card__actions">
      <button type="button" class="button button--small" data-add-enquiry="${slug}" aria-label="Add ${name} to enquiry">Add to enquiry</button>
    </div>
  </div>
</article>`;
}

function updateMedia(card, product) {
  const media = card.querySelector('[data-product-media]');
  if (!media) return;
  const image = safeImageUrl(product.image_url);
  const name = escapeHtml(product.name);
  if (image) {
    const existing = media.querySelector('[data-product-image]');
    if (existing) {
      existing.src = image;
      existing.alt = product.name;
    } else {
      media.innerHTML = `<img src="${escapeHtml(image)}" alt="${name}" loading="lazy" data-product-image /><span class="product-media__name visually-hidden" data-product-name>${name}</span>`;
    }
  } else {
    media.innerHTML = `<span class="product-media__name" data-product-name>${name}</span>`;
  }
}

function updateCard(card, product, builtSlugs) {
  card.dataset.category = product.category;
  card.dataset.price = product.price == null ? '' : String(product.price);
  updateMedia(card, product);
  const title = card.querySelector('.product-card__title');
  if (title) {
    const hasPage = !builtSlugs || builtSlugs.has(product.slug);
    const name = escapeHtml(product.name);
    if (hasPage) {
      title.innerHTML = `<a href="/product/${escapeHtml(product.slug)}/" data-product-link>${name}</a>`;
    } else {
      title.textContent = product.name;
    }
  }
  const price = card.querySelector('[data-product-price]');
  if (price) price.textContent = formatPrice(product.price);
  const description = card.querySelector('[data-product-description]');
  if (description) {
    description.textContent = product.description || '';
    description.hidden = !product.description;
  }
  const add = card.querySelector('[data-add-enquiry]');
  if (add) add.setAttribute('aria-label', `Add ${product.name} to enquiry`);
  const category = card.querySelector('.product-card__category');
  if (category) category.textContent = CATEGORIES[product.category] || product.category;
}

/** Read the offline fallback catalogue. */
export async function loadFallbackProducts(fetchImpl = fetch) {
  try {
    const response = await fetchImpl('/config/products.json', { cache: 'no-cache' });
    if (!response.ok) return [];
    return normaliseProducts(await response.json());
  } catch {
    return [];
  }
}

/**
 * Resolve the live catalogue (Supabase when configured, otherwise
 * products.json). Never throws for a failed database read.
 */
export async function loadCatalogue({
  fetchImpl = fetch,
  siteConfig = null,
} = {}) {
  let site = siteConfig;
  if (!site) {
    try {
      const response = await fetchImpl('/config/site.json', { cache: 'no-cache' });
      if (response.ok) site = await response.json();
    } catch {
      // Fall back to products.json on site config failure.
    }
  }
  try {
    const remote = await fetchProductsFromSupabase(site, { fetchImpl });
    if (remote && remote.length) return { products: remote, source: 'supabase' };
  } catch (error) {
    console.warn('[products] using built catalogue:', error.message);
  }
  return { products: await loadFallbackProducts(fetchImpl), source: 'json' };
}

/**
 * Refresh built HTML from live database data without ever showing an error.
 * Keeps the built content when the fetch fails or Supabase is not configured.
 */
export async function refreshProductsFromDatabase({
  fetchImpl = fetch,
  siteConfig = null,
  showCategory = false,
  products: providedProducts = null,
  source: providedSource = null,
} = {}) {
  let products = providedProducts;
  let source = providedSource || (providedProducts ? 'provided' : 'unknown');
  if (!products) {
    const result = await loadCatalogue({ fetchImpl, siteConfig });
    products = result.products;
    source = result.source;
  }
  // Always emit so enquiry/forms can resolve names, but only rebuild DOM when
  // the data came from the live Supabase table.
  const shouldRefreshDom = source === 'supabase';
  document.dispatchEvent(new CustomEvent('products:updated', {
    detail: { products, source },
  }));
  if (!shouldRefreshDom || !products || !products.length) return false;

  const bySlug = new Map(products.map((product) => [product.slug, product]));
  const builtSlugs = new Set(
    Array.from(document.querySelectorAll('[data-built-slugs]')).flatMap((el) => {
      try {
        const data = JSON.parse(el.textContent || '[]');
        return Array.isArray(data) ? data : [];
      } catch {
        return [];
      }
    })
  );
  if (builtSlugs.size === 0) {
    document.querySelectorAll('[data-product-slug]').forEach((card) => builtSlugs.add(card.dataset.productSlug));
  }

  // Refresh individual named/price/image/description data wherever it appears.
  document.querySelectorAll('[data-product-slug]').forEach((card) => {
    const product = bySlug.get(card.dataset.productSlug);
    if (product) updateCard(card, product, builtSlugs);
  });

  // Rebuild the product list on shop and category pages so additions/removals show.
  const grid = document.querySelector('[data-product-grid]');
  if (grid) {
    const pageCategory = grid.dataset.gridCategory || '';
    const list = pageCategory
      ? products.filter((product) => product.category === pageCategory)
      : products;
    grid.innerHTML = list.map((product) => renderProductCard(product, { builtSlugs, showCategory })).join('');
    const count = document.querySelector('[data-product-count]');
    if (count) count.textContent = String(list.length);
    document.dispatchEvent(new CustomEvent('catalogue:rendered', { detail: { products: list } }));
  }
  return true;
}
