/**
 * One-off generator for the starter pages (shop, about, contact, bulk-orders,
 * the three policy pages and 404.html). Run from the repository root with
 * `node scripts/make-starter-pages.mjs` whenever their shared shell or starter
 * copy needs to be regenerated; it is not run automatically by dev or build.
 * Later stage scripts generate the catalogue/category/product pages from
 * products.json. Shared header and footer come from templates/ via the Vite
 * @include plugin.
 */
import fs from 'node:fs';
import path from 'node:path';

function page({ title, description, heading, intro = '', body }) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="description" content="${description}" />
  <title>${title}</title>
  <link rel="stylesheet" href="/css/tokens.css" />
  <link rel="stylesheet" href="/css/base.css" />
  <link rel="stylesheet" href="/css/sections.css" />
  <link rel="stylesheet" href="/css/dialog.css" />
  <link rel="stylesheet" href="/css/site.css" />
</head>
<body>
  <a class="skip-link" href="#main-content">Skip to content</a>
  <!-- @include site-header -->
  <main id="main-content" class="page-main" tabindex="-1">
    <section class="page-hero" aria-labelledby="page-title">
      <div class="container">
        <p class="eyebrow">Tusk and Turtle</p>
        <h1 id="page-title">${heading}</h1>
        ${intro ? `<p>${intro}</p>` : ''}
      </div>
    </section>
    ${body}
  </main>
  <!-- @include site-footer -->
  <script type="module" src="/js/page.js"></script>
</body>
</html>
`;
}

const pages = [
  {
    file: 'shop/index.html',
    title: 'Shop - Tusk and Turtle',
    description: 'Browse everyday products from Tusk and Turtle. Search, filter by category and sort by price.',
    heading: 'Shop',
    intro: 'Browse our range of everyday products. To order, open a product and send an enquiry.',
    body: `
    <section class="page-section">
      <div class="container">
        <p class="notice">The product catalogue will be available here in the next update.</p>
      </div>
    </section>`,
  },
  {
    file: 'about/index.html',
    title: 'About - Tusk and Turtle',
    description: 'Learn about Tusk and Turtle, an independent seller of everyday essentials for individual and bulk buyers.',
    heading: 'About',
    intro: 'A direct connection to everyday products.',
    body: `
    <section class="page-section">
      <div class="container">
        <div class="page-content">
          <p>Tusk and Turtle is an independent seller of everyday essentials serving individual and bulk buyers. Browse the catalogue and contact us directly to enquire.</p>
        </div>
      </div>
    </section>`,
  },
  {
    file: 'contact/index.html',
    title: 'Contact - Tusk and Turtle',
    description: 'Contact Tusk and Turtle by email, phone or WhatsApp, or send an enquiry.',
    heading: 'Contact',
    intro: 'Have a question or want to place an order? Get in touch and we will respond directly.',
    body: `
    <section class="page-section">
      <div class="container">
        <div class="two-col">
          <div>
            <h2>Contact details</h2>
            <ul class="contact-list">
              <li><strong>Email:</strong> <a href="mailto:tuskandturtle@gmail.com">tuskandturtle@gmail.com</a></li>
              <li><strong>Phone:</strong> <a href="tel:+919898987858">+91 9898987858</a></li>
              <li><strong>WhatsApp:</strong> <a href="https://wa.me/919898987858" target="_blank" rel="noopener noreferrer">Message us on WhatsApp</a></li>
            </ul>
          </div>
          <div>
            <h2>Send an enquiry</h2>
            <p class="notice">The enquiry form will be available here in the next update. In the meantime, please contact us by email or WhatsApp.</p>
          </div>
        </div>
      </div>
    </section>`,
  },
  {
    file: 'bulk-orders/index.html',
    title: 'Bulk Orders - Tusk and Turtle',
    description: 'Request a bulk quote from Tusk and Turtle for retailers, resellers, businesses and institutions.',
    heading: 'Bulk orders',
    intro: 'Buying in quantity? Tell us what you need and we will get back to you with a quotation.',
    body: `
    <section class="page-section">
      <div class="container">
        <div class="page-content">
          <h2>How it works</h2>
          <ol class="steps-list">
            <li>Browse the catalogue and choose the products you need.</li>
            <li>Send us your product list and quantities.</li>
            <li>We will respond with a quotation and next steps.</li>
          </ol>
          <p class="notice">The bulk enquiry form will be available here in the next update. For now, please email <a href="mailto:tuskandturtle@gmail.com">tuskandturtle@gmail.com</a> or message us on <a href="https://wa.me/919898987858" target="_blank" rel="noopener noreferrer">WhatsApp</a> with your requirements.</p>
        </div>
      </div>
    </section>`,
  },
  {
    file: 'shipping-returns/index.html',
    title: 'Shipping & Returns - Tusk and Turtle',
    description: 'Shipping and returns information for Tusk and Turtle.',
    heading: 'Shipping & Returns',
    body: `
    <section class="page-section">
      <div class="container">
        <div class="page-content">
          <p class="policy-note">Draft: content to follow.</p>
          <h2>Shipping</h2>
          <p>Draft: content to follow.</p>
          <h2>Returns</h2>
          <p>Draft: content to follow.</p>
        </div>
      </div>
    </section>`,
  },
  {
    file: 'privacy-policy/index.html',
    title: 'Privacy Policy - Tusk and Turtle',
    description: 'Privacy policy for Tusk and Turtle.',
    heading: 'Privacy Policy',
    body: `
    <section class="page-section">
      <div class="container">
        <div class="page-content">
          <p class="policy-note">Draft: content to follow.</p>
          <h2>Information we collect</h2>
          <p>Draft: content to follow.</p>
          <h2>How we use information</h2>
          <p>Draft: content to follow.</p>
          <h2>Contact</h2>
          <p>Draft: content to follow.</p>
        </div>
      </div>
    </section>`,
  },
  {
    file: 'terms-and-conditions/index.html',
    title: 'Terms & Conditions - Tusk and Turtle',
    description: 'Terms and conditions for Tusk and Turtle.',
    heading: 'Terms & Conditions',
    body: `
    <section class="page-section">
      <div class="container">
        <div class="page-content">
          <p class="policy-note">Draft: content to follow.</p>
          <h2>General</h2>
          <p>Draft: content to follow.</p>
          <h2>Orders and enquiries</h2>
          <p>Draft: content to follow.</p>
          <h2>Contact</h2>
          <p>Draft: content to follow.</p>
        </div>
      </div>
    </section>`,
  },
];

for (const p of pages) {
  const full = path.resolve(process.cwd(), p.file);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, page(p), 'utf8');
  console.log('wrote', p.file);
}

const notFound = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="description" content="Page not found - Tusk and Turtle." />
  <title>Page not found - Tusk and Turtle</title>
  <link rel="stylesheet" href="/css/tokens.css" />
  <link rel="stylesheet" href="/css/base.css" />
  <link rel="stylesheet" href="/css/sections.css" />
  <link rel="stylesheet" href="/css/dialog.css" />
  <link rel="stylesheet" href="/css/site.css" />
</head>
<body>
  <a class="skip-link" href="#main-content">Skip to content</a>
  <!-- @include site-header -->
  <main id="main-content" class="page-main" tabindex="-1">
    <section class="page-hero" aria-labelledby="page-title">
      <div class="container">
        <p class="eyebrow">404</p>
        <h1 id="page-title">Page not found</h1>
        <p>The page you are looking for does not exist or has moved.</p>
        <div class="hero-actions">
          <a class="button" href="/">Go to Home</a>
          <a class="button button--secondary" href="/shop/">Browse Shop</a>
        </div>
      </div>
    </section>
  </main>
  <!-- @include site-footer -->
  <script type="module" src="/js/page.js"></script>
</body>
</html>
`;
fs.writeFileSync(path.resolve(process.cwd(), '404.html'), notFound, 'utf8');
console.log('wrote 404.html');
