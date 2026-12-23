/**
 * Generate shop, category and product HTML from the product database
 * (Supabase when configured, otherwise public/config/products.json).
 * Runs automatically before `dev` and `build`. Generated files are git-ignored.
 */
import fs from 'node:fs';
import path from 'node:path';
import {
  CATEGORIES,
  CATEGORY_ORDER,
  escapeHtml,
  fetchProductsFromSupabase,
  normaliseProducts,
  renderProductCard,
  renderProductMedia,
  safeImageUrl,
  formatPrice,
} from '../js/product-data.mjs';

const root = process.cwd();
const read = (rel) => fs.readFileSync(path.resolve(root, rel), 'utf8');
const write = (rel, content) => {
  const full = path.resolve(root, rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content, 'utf8');
};

async function loadProducts(site) {
  try {
    const remote = await fetchProductsFromSupabase(site);
    if (remote && remote.length) {
      console.log(`[catalogue] fetched ${remote.length} products from Supabase`);
      return remote;
    }
  } catch (error) {
    console.warn(`[catalogue] Supabase fetch failed, using products.json: ${error.message}`);
  }
  const fallback = normaliseProducts(JSON.parse(read('public/config/products.json')));
  console.log(`[catalogue] using products.json (${fallback.length} products)`);
  return fallback;
}

function pageUrl(siteUrl, path) {
  const base = String(siteUrl || '').trim().replace(/\/+$/, '');
  if (!base) return '';
  const clean = path.startsWith('/') ? path : `/${path}`;
  return `${base}${clean}`;
}

function shell({ title, description, body, jsonLd = '', canonical = '', ogType = 'website', image = '' }) {
  const canonicalTag = canonical ? `  <link rel="canonical" href="${escapeHtml(canonical)}" />\n` : '';
  const ogUrl = canonical ? `  <meta property="og:url" content="${escapeHtml(canonical)}" />\n` : '';
  const ogImage = image ? `  <meta property="og:image" content="${escapeHtml(image)}" />\n` : '';
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="description" content="${escapeHtml(description)}" />
${canonicalTag}  <meta property="og:type" content="${escapeHtml(ogType)}" />
  <meta property="og:site_name" content="Tusk and Turtle" />
  <meta property="og:title" content="${escapeHtml(title)}" />
  <meta property="og:description" content="${escapeHtml(description)}" />
${ogUrl}${ogImage}  <title>${escapeHtml(title)}</title>
  <link rel="stylesheet" href="/css/tokens.css" />
  <link rel="stylesheet" href="/css/base.css" />
  <link rel="stylesheet" href="/css/sections.css" />
  <link rel="stylesheet" href="/css/dialog.css" />
  <link rel="stylesheet" href="/css/site.css" />
  ${jsonLd}
</head>
<body>
  <a class="skip-link" href="#main-content">Skip to content</a>
  <!-- @include site-header -->
  <main id="main-content" class="page-main" tabindex="-1">
${body}
  </main>
  <!-- @include site-footer -->
  <script type="module" src="/js/page.js"></script>
</body>
</html>
`;
}

function controlBar({ categories = true, category = '' }) {
  return `      <div class="catalogue-controls">
        <div class="field">
          <label for="catalogue-search">Search products</label>
          <input id="catalogue-search" type="search" name="search" placeholder="Search by name or category" data-catalogue-search autocomplete="off" />
        </div>
        ${categories ? `<div class="field">
          <label for="catalogue-category">Category</label>
          <select id="catalogue-category" name="category" data-catalogue-category>
            <option value="">All categories</option>
            ${CATEGORY_ORDER.map((slug) => `<option value="${slug}">${escapeHtml(CATEGORIES[slug])}</option>`).join('\n            ')}
          </select>
        </div>` : ''}
        <div class="field">
          <label for="catalogue-sort">Sort by price</label>
          <select id="catalogue-sort" name="sort" data-catalogue-sort>
            <option value="default">Default order</option>
            <option value="asc">Price: low to high</option>
            <option value="desc">Price: high to low</option>
          </select>
        </div>
      </div>
      <p class="catalogue-count"><span data-product-count></span> products</p>`;
}

function builtSlugsScript(products) {
  const json = JSON.stringify(products.map((p) => p.slug)).replace(/</g, '\\u003c');
  return `      <script type="application/json" data-built-slugs>${json}</script>`;
}

function generateShop(products, site) {
  const body = `    <section class="page-hero" aria-labelledby="page-title">
      <div class="container">
        <p class="eyebrow">Tusk and Turtle</p>
        <h1 id="page-title">Shop</h1>
        <p>Browse our range of everyday products. To order, open a product and send an enquiry.</p>
      </div>
    </section>
    <section class="page-section">
      <div class="container">
${controlBar({ categories: true })}
        <div class="product-grid" data-product-grid data-grid-category="">
${products.map((product) => renderProductCard(product, { showCategory: true })).join('\n')}
        </div>
        <p class="catalogue-empty" data-catalogue-empty hidden>No products match your search.</p>
${builtSlugsScript(products)}
      </div>
    </section>`;
  write('shop/index.html', shell({
    title: 'Shop - Tusk and Turtle',
    description: 'Browse everyday products from Tusk and Turtle. Search, filter by category and sort by price.',
    body,
    canonical: pageUrl(site.siteUrl, '/shop/'),
  }));
}

function categoryProducts(products, slug) {
  // The Home Decor & Puja landing tile links to /category/home-decor/,
  // so that page also lists Puja products.
  if (slug === 'home-decor') {
    return products.filter((p) => p.category === 'home-decor' || p.category === 'puja');
  }
  return products.filter((p) => p.category === slug);
}

function generateCategories(products, site) {
  for (const slug of CATEGORY_ORDER) {
    const label = CATEGORIES[slug];
    const heading = slug === 'home-decor' ? 'Home Decor & Puja' : label;
    const list = categoryProducts(products, slug);
    const body = `    <section class="page-hero" aria-labelledby="page-title">
      <div class="container">
        <p class="eyebrow"><a href="/shop/">Shop</a> / ${escapeHtml(label)}</p>
        <h1 id="page-title">${escapeHtml(heading)}</h1>
        <p>Everyday products in ${escapeHtml(heading.toLowerCase())}. Open a product to enquire, or add items to your enquiry list.</p>
      </div>
    </section>
    <section class="page-section">
      <div class="container">
${controlBar({ categories: true, category: slug })}
        <div class="product-grid" data-product-grid data-grid-category="${slug === 'home-decor' ? 'home-decor,puja' : slug}">
${list.map((product) => renderProductCard(product)).join('\n')}
        </div>
        <p class="catalogue-empty" data-catalogue-empty hidden>No products match your search.</p>
${builtSlugsScript(products)}
      </div>
    </section>`;
    write(`category/${slug}/index.html`, shell({
      title: `${heading} - Tusk and Turtle`,
      description: `Browse ${heading.toLowerCase()} products from Tusk and Turtle and send an enquiry directly.`,
      body,
      canonical: pageUrl(site.siteUrl, `/category/${slug}/`),
    }));
  }
}

function generateProducts(products, site) {
  const builtSlugs = new Set(products.map((p) => p.slug));
  for (const product of products) {
    const image = safeImageUrl(product.image_url);
    const media = image
      ? `<img src="${escapeHtml(image)}" alt="${escapeHtml(product.name)}" data-product-image />`
      : `<span class="product-media__name" data-product-name>${escapeHtml(product.name)}</span>`;
    const description = product.description
      ? `<section class="page-section" data-product-description><div class="container page-content"><h2>Description</h2><p>${escapeHtml(product.description)}</p></div></section>`
      : '';
    const related = products.filter((p) => p.category === product.category && p.slug !== product.slug).slice(0, 4);
    const canonical = pageUrl(site.siteUrl, `/product/${product.slug}/`);
    const structured = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.name,
      description: product.description || `${product.name} from ${CATEGORIES[product.category]} by Tusk and Turtle.`,
      category: CATEGORIES[product.category],
      sku: product.sku || undefined,
      brand: { '@type': 'Brand', name: 'Tusk and Turtle' },
      ...(image ? { image } : {}),
      ...(canonical ? { url: canonical } : {}),
      ...(product.price ? { offers: { '@type': 'Offer', priceCurrency: 'INR', price: product.price, availability: 'https://schema.org/InStock', ...(canonical ? { url: canonical } : {}) } } : {}),
    };
    const body = `    <section class="page-hero" aria-labelledby="page-title">
      <div class="container">
        <p class="eyebrow"><a href="/category/${escapeHtml(product.category)}/">${escapeHtml(CATEGORIES[product.category])}</a></p>
        <h1 id="page-title" data-product-name>${escapeHtml(product.name)}</h1>
        <p class="product-detail__price" data-product-price>${escapeHtml(formatPrice(product.price))}</p>
        <div class="hero-actions">
          <a class="button" href="/contact/?product=${escapeHtml(product.slug)}">Enquire to Order</a>
          <a class="button button--secondary" href="/bulk-orders/?product=${escapeHtml(product.slug)}">Request Bulk Pricing</a>
          <button type="button" class="button button--outline" data-add-enquiry="${escapeHtml(product.slug)}" aria-label="Add ${escapeHtml(product.name)} to enquiry">Add to enquiry</button>
        </div>
      </div>
    </section>
    <section class="page-section">
      <div class="container product-detail">
        <div class="product-media product-media--detail" data-product-media>${media}</div>
        <div class="product-detail__info page-content">
          <h2>${escapeHtml(product.name)}</h2>
          <p class="muted">Category: <a href="/category/${escapeHtml(product.category)}/">${escapeHtml(CATEGORIES[product.category])}</a></p>
          <p class="product-detail__price" data-product-price>${escapeHtml(formatPrice(product.price))}</p>
          ${product.sku ? `<p class="muted">SKU: ${escapeHtml(product.sku)}</p>` : ''}
        </div>
      </div>
    </section>
${description}
    ${related.length ? `<section class="page-section">
      <div class="container">
        <h2>Related products</h2>
        <div class="product-grid">
${related.map((item) => renderProductCard(item, { builtSlugs })).join('\n')}
        </div>
      </div>
    </section>` : ''}
${builtSlugsScript(products)}`;
    write(`product/${product.slug}/index.html`, shell({
      title: `${product.name} - Tusk and Turtle`,
      description: `${product.name} from ${CATEGORIES[product.category]}. ${formatPrice(product.price)}. Enquire directly with Tusk and Turtle.`,
      body,
      canonical,
      ogType: 'product',
      image,
      jsonLd: `<script type="application/ld+json">${JSON.stringify(structured).replace(/</g, '\\u003c')}</script>`,
    }));
  }
}

function generateIncludes(products) {
  const featured = products.filter((product) => product.featured).slice(0, 6);
  const cards = featured.map((product) => `<a class="featured-card" href="/product/${escapeHtml(product.slug)}/" data-product-slug="${escapeHtml(product.slug)}" data-anim="featured-card">
        ${renderProductMedia(product)}
        <span class="featured-card__body">
          <span class="featured-card__name" data-product-name>${escapeHtml(product.name)}</span>
          <span class="product-price" data-product-price>${escapeHtml(formatPrice(product.price))}</span>
        </span>
      </a>`).join('\n      ');
  write('scripts/.generated/featured-products.html', cards);
  // Canvas name tiles for the hero helix and About ring (Stage 4).
  const tiles = Array.from({ length: 12 }, (_, index) => {
    const product = products[index % Math.max(products.length, 1)];
    return product ? { name: product.name, image_url: product.image_url } : { name: 'Tusk and Turtle', image_url: null };
  });
  write('public/config/tiles.json', `${JSON.stringify(tiles, null, 2)}\n`);
}

const site = JSON.parse(read('public/config/site.json'));
const products = await loadProducts(site);
generateShop(products, site);
generateCategories(products, site);
generateProducts(products, site);
generateIncludes(products);

function generateSitemap(products, site) {
  const base = String(site.siteUrl || '').trim().replace(/\/+$/, '');
  if (!base) {
    console.log('[catalogue] siteUrl not set; skipping sitemap.xml');
    return;
  }
  const staticPaths = ['/', '/shop/', '/about/', '/contact/', '/bulk-orders/', '/privacy-policy/', '/terms-and-conditions/', '/shipping-returns/'];
  const urls = [
    ...staticPaths,
    ...CATEGORY_ORDER.map((slug) => `/category/${slug}/`),
    ...products.map((p) => `/product/${p.slug}/`),
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${escapeHtml(base + u)}</loc></url>`).join('\n')}\n</urlset>\n`;
  write('public/sitemap.xml', xml);
  console.log(`[catalogue] generated sitemap.xml (${urls.length} URLs)`);
}
generateSitemap(products, site);
console.log(`[catalogue] generated shop, ${CATEGORY_ORDER.length} categories and ${products.length} product pages`);
