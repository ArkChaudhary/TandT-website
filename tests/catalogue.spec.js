import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const products = JSON.parse(fs.readFileSync(path.resolve(root, 'public/config/products.json'), 'utf8'));

function rupees(price) {
  return `₹${price.toLocaleString('en-IN')}`;
}

test.describe('product database and catalogue', () => {
  test('products.json matches the SQL seed and has no images or invented prices', () => {
    const sql = fs.readFileSync(path.resolve(root, 'database/products.sql'), 'utf8');
    expect(products.length).toBe(29);
    for (const product of products) {
      expect(sql).toContain(`'${product.slug}'`);
      expect(product.image_url).toBeNull();
      expect(product.price === null || Number.isInteger(product.price)).toBe(true);
    }
    const site = JSON.parse(fs.readFileSync(path.resolve(root, 'public/config/site.json'), 'utf8'));
    const schema = JSON.parse(fs.readFileSync(path.resolve(root, 'public/config/schema/site.schema.json'), 'utf8'));
    expect(site.supabaseUrl).toBe('');
    expect(site.supabaseKey).toBe('');
    expect(schema.required).toContain('supabaseUrl');
    expect(schema.required).toContain('supabaseKey');
    expect(schema.properties.form.properties.mode.enum).toContain('handoff');
  });

  test('every product has a built page with the right product data', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'one viewport for all 29 product pages');
    for (const product of products) {
      const html = fs.readFileSync(path.resolve(root, 'dist/product', product.slug, 'index.html'), 'utf8');
      expect(html, `dist/product/${product.slug}/index.html exists`).toBeTruthy();
      expect(html).toContain(product.name);
      expect(html).toContain(product.price === null ? 'Price on request' : rupees(product.price));
      expect(html).toContain(`/contact/?product=${product.slug}`);
      expect(html).toContain(`/bulk-orders/?product=${product.slug}`);
      expect(html).not.toContain('<img');
      expect(html).not.toContain('src="/assets/products/');
      const response = await page.goto(`/product/${product.slug}/`);
      expect(response.status(), `GET /product/${product.slug}/`).toBe(200);
      await expect(page.locator('h1')).toHaveText(product.name);
      await expect(page.locator('[data-product-price]').first()).toHaveText(
        product.price === null ? 'Price on request' : rupees(product.price)
      );
    }
  });

  test('shop cards are in the built HTML and show tinted name tiles', async ({ page }) => {
    const html = fs.readFileSync(path.resolve(root, 'dist/shop/index.html'), 'utf8');
    expect(html).toContain('data-product-grid');
    expect(html).toContain('data-product-slug="brass-diya"');
    await page.goto('/shop/');
    await expect(page.locator('.product-card')).toHaveCount(29);
    await expect(page.locator('.product-media img')).toHaveCount(0);
    await expect(page.locator('.product-media__name').first()).toBeVisible();
    const background = await page.locator('.product-media').first().evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(background).not.toBe('rgba(0, 0, 0, 0)');
  });

  test('search, category filter and price sort work on the shop page', async ({ page }) => {
    await page.goto('/shop/');
    await page.locator('[data-catalogue-search]').fill('diya');
    await expect(page.locator('.product-card:visible')).toHaveCount(2);

    await page.locator('[data-catalogue-search]').fill('');
    await page.locator('[data-catalogue-category]').selectOption('cleaning');
    await expect(page.locator('.product-card:visible')).toHaveCount(4);

    await page.locator('[data-catalogue-category]').selectOption('');
    await page.locator('[data-catalogue-sort]').selectOption('asc');
    const firstAsc = await page.locator('.product-card:visible').first();
    await expect(firstAsc.locator('[data-product-name]')).toHaveText('Copper Ball');

    await page.locator('[data-catalogue-sort]').selectOption('desc');
    const firstDesc = await page.locator('.product-card:visible').first();
    await expect(firstDesc.locator('[data-product-name]')).toHaveText('Cat Bag');

    await page.locator('[data-catalogue-search]').fill('no-such-product');
    await expect(page.locator('.product-card:visible')).toHaveCount(0);
    await expect(page.locator('[data-catalogue-empty]')).toBeVisible();
  });

  test('category pages exist for all categories and home-decor includes Puja', async ({ page }) => {
    for (const slug of ['home-kitchen', 'kitchen', 'cleaning', 'home-decor', 'puja', 'personal-care', 'pet', 'bags']) {
      const response = await page.goto(`/category/${slug}/`);
      expect(response.status(), `/category/${slug}/`).toBe(200);
      await expect(page.locator('h1')).toBeVisible();
    }
    await page.goto('/category/home-decor/');
    await expect(page.locator('.product-card:visible')).toHaveCount(2);
    await expect(page.locator('[data-product-slug="loban-daan"]')).toBeVisible();
    await expect(page.locator('[data-product-slug="loota"]')).toBeVisible();
  });

  test('browser refresh uses Supabase when configured and refreshes names and prices', async ({ page }) => {
    await page.route('**/config/site.json', (route) => route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        version: 1,
        company: 'Tusk and Turtle',
        email: 'tuskandturtle@gmail.com',
        phone: '+91 9898987858',
        whatsapp: '919898987858',
        siteUrl: '',
        supabaseUrl: 'https://example.supabase.co',
        supabaseKey: 'sb_publishable_test_key',
        form: { mode: 'handoff', endpoint: '', mockDelayMs: 800, successMessage: 'ok', errorMessage: 'err' },
      }),
    }));
    let requested = '';
    await page.route('**/rest/v1/products*', (route) => {
      requested = route.request().url();
      expect(route.request().headers()['apikey']).toBe('sb_publishable_test_key');
      expect(route.request().headers()['authorization']).toBeUndefined();
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([{
          sku: 'TT-001',
          slug: 'brass-diya',
          name: '<img src=x onerror=alert(1)>Brass Diya',
          category: 'home-kitchen',
          price: 400,
          image_url: 'http://insecure.example/x.jpg',
          description: 'Updated <b>description</b>',
          featured: true,
          sort_order: 1,
        }]),
      });
    });

    await page.goto('/shop/');
    await expect.poll(() => requested).toContain('https://example.supabase.co/rest/v1/products?select=*&order=sort_order');
    await expect(page.locator('.product-card:visible')).toHaveCount(1);
    await expect(page.locator('[data-product-price]')).toHaveText('₹400');
    await expect(page.locator('[data-product-description]')).toHaveText('Updated <b>description</b>');
    await expect(page.locator('.product-media img')).toHaveCount(0);
    await expect(page.locator('[data-product-name]').first()).toHaveText('<img src=x onerror=alert(1)>Brass Diya');
  });

  test('failed Supabase fetch keeps built HTML with no visible error', async ({ page }) => {
    await page.route('**/config/site.json', (route) => route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        version: 1,
        company: 'Tusk and Turtle',
        email: 'tuskandturtle@gmail.com',
        phone: '+91 9898987858',
        whatsapp: '919898987858',
        siteUrl: '',
        supabaseUrl: 'https://example.supabase.co',
        supabaseKey: 'sb_publishable_test_key',
        form: { mode: 'handoff', endpoint: '', mockDelayMs: 800, successMessage: 'ok', errorMessage: 'err' },
      }),
    }));
    await page.route('**/rest/v1/products*', (route) => route.abort());
    await page.goto('/shop/');
    await expect(page.locator('.product-card')).toHaveCount(29);
    await expect(page.locator('[data-product-slug="brass-diya"] [data-product-price]')).toHaveText('₹349');
    expect(await page.locator('body').innerText()).not.toMatch(/error|failed|could not/i);
  });

  test('secret Supabase keys are rejected by site config validation', async ({ page }) => {
    const { validateSupabaseConfig } = await import('../js/product-data.mjs');
    expect(validateSupabaseConfig({ supabaseUrl: 'https://example.supabase.co', supabaseKey: 'sb_secret_nope' }).valid).toBe(false);
    expect(validateSupabaseConfig({ supabaseUrl: 'https://example.supabase.co', supabaseKey: 'service_role_nope' }).valid).toBe(false);
    expect(validateSupabaseConfig({ supabaseUrl: 'https://example.supabase.co', supabaseKey: 'sb_publishable_ok' }).valid).toBe(true);

    await page.route('**/config/site.json', (route) => route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        version: 1,
        company: 'Tusk and Turtle',
        email: 'tuskandturtle@gmail.com',
        phone: '+91 9898987858',
        whatsapp: '919898987858',
        siteUrl: '',
        supabaseUrl: 'https://example.supabase.co',
        supabaseKey: 'sb_secret_should_never_be_used',
        form: { mode: 'handoff', endpoint: '', mockDelayMs: 800, successMessage: 'ok', errorMessage: 'err' },
      }),
    }));
    let called = false;
    await page.route('**/rest/v1/products*', () => { called = true; });
    await page.goto('/shop/');
    await expect(page.locator('.product-card')).toHaveCount(29);
    expect(called).toBe(false);
  });
});
