import { CATEGORIES, createProductCard, formatPrice, safeImageUrl } from './product-data.mjs';

function renderProduct(product, products) {
  const root = document.querySelector('[data-product-page]');
  if (!root) return;

  const content = root.querySelector('[data-product-content]');
  const notFound = root.querySelector('[data-product-not-found]');
  const media = root.querySelector('[data-product-media]');
  const relatedGrid = root.querySelector('[data-related-products]');
  const categoryLabel = CATEGORIES[product.category] || product.category;

  if (content) content.hidden = false;
  if (notFound) notFound.hidden = true;
  document.title = `${product.name} - Tusk and Turtle`;
  const summary = product.description || `${product.name}, ${formatPrice(product.price)}. Enquire with Tusk and Turtle.`;
  document.querySelector('meta[name="description"]')?.setAttribute('content', summary);
  document.querySelector('meta[property="og:title"]')?.setAttribute('content', document.title);
  document.querySelector('meta[property="og:description"]')?.setAttribute('content', summary);
  let canonical = document.querySelector('link[rel="canonical"]');
  if (!canonical) {
    canonical = document.head.appendChild(document.createElement('link'));
    canonical.rel = 'canonical';
  }
  canonical.href = `${location.origin}/product/?p=${encodeURIComponent(product.slug)}`;
  root.querySelectorAll('[data-product-name]').forEach((element) => { element.textContent = product.name; });
  root.querySelectorAll('[data-product-price]').forEach((element) => { element.textContent = formatPrice(product.price); });

  const categoryLinks = root.querySelectorAll('[data-product-category]');
  categoryLinks.forEach((link) => {
    link.textContent = categoryLabel;
    link.href = `/shop/?category=${encodeURIComponent(product.category)}`;
  });

  if (media) {
    media.replaceChildren();
    const imageUrl = safeImageUrl(product.image_url);
    if (imageUrl) {
      const image = document.createElement('img');
      image.src = imageUrl;
      image.alt = product.name;
      image.loading = 'lazy';
      media.appendChild(image);
    } else {
      const name = document.createElement('span');
      name.className = 'product-media__name';
      name.textContent = product.name;
      media.appendChild(name);
    }
  }

  const description = root.querySelector('[data-product-description-section]');
  const descriptionText = root.querySelector('[data-product-description]');
  if (descriptionText) descriptionText.textContent = product.description;
  if (description) description.hidden = !product.description;

  const sku = root.querySelector('[data-product-sku]');
  if (sku) {
    sku.textContent = product.sku ? `SKU: ${product.sku}` : '';
    sku.hidden = !product.sku;
  }

  const slug = encodeURIComponent(product.slug);
  const enquireLink = root.querySelector('[data-enquire-link]');
  if (enquireLink) enquireLink.href = `/contact/?product=${slug}`;
  const bulkLink = root.querySelector('[data-bulk-link]');
  if (bulkLink) bulkLink.href = `/bulk-orders/?product=${slug}`;
  const addButton = root.querySelector('[data-add-enquiry]');
  if (addButton) {
    addButton.dataset.addEnquiry = product.slug;
    addButton.dataset.slug = product.slug;
    addButton.setAttribute('aria-label', `Add ${product.name} to enquiry`);
  }

  const related = products
    .filter((item) => item.category === product.category && item.slug !== product.slug)
    .slice(0, 4);
  if (relatedGrid) {
    relatedGrid.replaceChildren(...related.map((item) => createProductCard(item)));
    const relatedSection = relatedGrid.closest('[data-related-section]');
    if (relatedSection) relatedSection.hidden = related.length === 0;
  }
}

export function initProductPage(products, error = null) {
  const root = document.querySelector('[data-product-page]');
  if (!root) return;

  const content = root.querySelector('[data-product-content]');
  const notFound = root.querySelector('[data-product-not-found]');
  const messageContainer = root.querySelector('[data-product-not-found-content]');
  const requestedSlug = new URLSearchParams(location.search).get('p') || '';
  const product = Array.isArray(products)
    ? products.find((item) => item.slug === requestedSlug)
    : null;

  if (error || !Array.isArray(products)) {
    if (content) content.hidden = true;
    if (notFound) notFound.hidden = false;
    if (messageContainer) showShopMessage(messageContainer, 'This product could not be loaded.');
    return;
  }

  if (!product) {
    if (content) content.hidden = true;
    if (notFound) notFound.hidden = false;
    if (messageContainer) showShopMessage(messageContainer, 'Product not found.');
    return;
  }

  renderProduct(product, products);
}

function showShopMessage(container, messageText) {
  container.replaceChildren();
  const message = document.createElement('p');
  message.textContent = messageText;
  const link = document.createElement('a');
  link.href = '/shop/';
  link.textContent = 'Browse the shop';
  container.append(message, link);
}
