import { test, expect } from '@playwright/test';

/** Phase 1: the shop keeps working when the database is paused. */
const product = (name, images = []) => ({
  sku: 'TT-001', slug: 'brass-diya', name, category: 'home-kitchen', price: 349,
  image_url: images[0] ?? null, images, featured: true, sort_order: 1,
});
const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhWpiAQAAAABJRU5ErkJggg==', 'base64');

async function backup(page) {
  await page.route('**/config/products.json', (route) => route.fulfill({ json: [product('Saved Diya', ['/assets/products/abc.png'])] }));
  await page.route('**/assets/products/abc.png', (route) => route.fulfill({ contentType: 'image/png', body: PIXEL }));
}
const down = (route) => route.abort('internetdisconnected');
const loaded = (image) => image.evaluate((element) => element.decode().then(() => element.naturalWidth));

test('with the database unreachable, the saved list and its photos are shown', async ({ page }) => {
  await backup(page);
  await page.route('**/*.supabase.co/**', down);
  await page.goto('/shop/');
  await expect(page.locator('.product-card__title')).toHaveText('Saved Diya');
  expect(await loaded(page.locator('.product-media img'))).toBe(1);
  await page.goto('/product/?p=brass-diya');
  await expect(page.locator('h1')).toHaveText('Saved Diya');
  expect(await loaded(page.locator('[data-product-media] img'))).toBe(1);
});

for (const [name, url, title] of [
  ['shop', '/shop/', '.product-card__title'],
  ['product page', '/product/?p=brass-diya', 'h1'],
  ['home page', '/', '[data-featured-products] .product-card__title'],
]) {
  test(`${name} shows the cached list at once, then the fresh one`, async ({ page }) => {
    await page.addInitScript((list) => localStorage.setItem('tt-products', JSON.stringify(list)), [product('Cached Diya')]);
    let answer;
    const held = new Promise((resolve) => { answer = resolve; });
    await page.route('**/rest/v1/products*', async (route) => {
      await held;
      await route.fulfill({ json: [product('Fresh Diya')] });
    });
    await page.goto(url);
    await expect(page.locator(title)).toHaveText('Cached Diya');
    answer();
    await expect(page.locator(title)).toHaveText('Fresh Diya');
    await expect(page.locator(title)).toBeVisible();
  });
}

test('a stale cache does not drop items from the enquiry list', async ({ page }) => {
  await page.addInitScript((list) => {
    localStorage.setItem('tt-products', JSON.stringify(list));
    localStorage.setItem('tt-enquiry-list', JSON.stringify([{ slug: 'new-item', quantity: 2 }]));
  }, [product('Cached Diya')]);
  await page.route('**/rest/v1/products*', (route) => route.fulfill({
    json: [product('Cached Diya'), { ...product('New Item'), slug: 'new-item', sku: 'TT-002' }],
  }));
  await page.goto('/shop/');
  await expect(page.locator('.product-card')).toHaveCount(2);
  expect(await page.evaluate(() => localStorage.getItem('tt-enquiry-list'))).toContain('new-item');
});
