import { test, expect } from '@playwright/test';

/** Phase 6: photos are uploaded in two sizes and the shop downloads the small one. */
const STORE = '/storage/v1/object/product-images/';
const product = (images) => ({
  sku: 'TT-001', slug: 'brass-diya', name: 'Brass Diya', category: 'puja', price: 1,
  image_url: images[0] ?? null, images, description: '', featured: false, sort_order: 1,
});

/** A fake Supabase that records uploads, deletes and saved rows. */
async function admin(page, images = []) {
  const log = { uploads: [], deletes: [], rows: [product(images)], photo: null };
  await page.addInitScript(() => {
    sessionStorage.setItem('tt-admin-session', JSON.stringify({ access: 'a', refresh: 'r', expires: Date.now() + 3600e3 }));
    const real = window.fetch;
    window.sizes = [];
    window.fetch = async (url, options) => {
      if (options?.body instanceof Blob) {
        const bitmap = await createImageBitmap(options.body);
        window.sizes.push([Math.max(bitmap.width, bitmap.height), options.body.type]);
      }
      return real(url, options);
    };
  });
  await page.route('**/config/extras.json', (route) => route.fulfill({ json: {} }));
  await page.route('**/*.supabase.co/**', async (route) => {
    const request = route.request();
    const url = request.url();
    if (url.includes(STORE)) {
      (request.method() === 'DELETE' ? log.deletes : log.uploads).push(url.split(STORE)[1]);
      return route.fulfill({ json: {} });
    }
    if (url.includes('/object/public/')) return route.fulfill({ contentType: 'image/png', body: log.photo, headers: { 'access-control-allow-origin': '*' } });
    if (request.method() === 'GET') return route.fulfill({ json: log.rows });
    log.rows = [{ ...log.rows[0], ...request.postDataJSON() }];
    return route.fulfill({ json: log.rows });
  });
  log.photo = await bigPhoto(page); // made before the dashboard asks for any photo
  await page.goto('/admin/');
  await expect(page.locator('[data-app-view]')).toBeVisible();
  return log;
}

/** A 2000 x 1500 photo made in the browser. */
const bigPhoto = async (page) => Buffer.from(await page.evaluate(() => {
  const canvas = document.createElement('canvas');
  canvas.width = 2000; canvas.height = 1500;
  const context = canvas.getContext('2d');
  context.fillStyle = '#a63'; context.fillRect(0, 0, 2000, 1500);
  return canvas.toDataURL('image/jpeg').split(',')[1];
}), 'base64');

for (const [name, type, extension, noWebp] of [['WebP', 'image/webp', 'webp', false], ['JPEG without WebP support', 'image/jpeg', 'jpg', true]]) {
  test(`saving a photo uploads 400 and 1200 px copies as ${name}`, async ({ page }) => {
    if (noWebp) {
      await page.addInitScript(() => {
        const real = HTMLCanvasElement.prototype.toBlob;
        HTMLCanvasElement.prototype.toBlob = function toBlob(done, type_, quality) {
          real.call(this, done, type_ === 'image/webp' ? 'image/png' : type_, quality);
        };
      });
    }
    const log = await admin(page);
    await page.getByRole('button', { name: 'Edit Brass Diya' }).click();
    await page.locator('[data-files]').setInputFiles({ name: 'a.jpg', mimeType: 'image/jpeg', buffer: await bigPhoto(page) });
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.locator('[data-dialog]')).toBeHidden();
    expect(await page.evaluate(() => window.sizes)).toEqual([[400, type], [1200, type]]);
    expect(log.uploads[0]).toMatch(new RegExp(`^brass-diya/.+-400\\.${extension}$`));
    expect(log.uploads[1]).toBe(log.uploads[0].replace('-400.', '-1200.'));
    expect(log.rows[0].image_url).toContain(log.uploads[1]);
  });
}

test('a HEIC photo is refused with a clear message', async ({ page }) => {
  await admin(page);
  await page.getByRole('button', { name: 'Edit Brass Diya' }).click();
  await page.locator('[data-files]').setInputFiles({ name: 'IMG_1.HEIC', mimeType: 'image/heic', buffer: Buffer.from('x') });
  await expect(page.locator('[data-form-error]')).toContainText('HEIC');
  await expect(page.locator('[data-photos] li')).toHaveCount(0);
});

test('old photos are converted once, and deleting a product removes both sizes', async ({ page }) => {
  const old = 'https://fzloswsijusflkckfmbt.supabase.co/storage/v1/object/public/product-images/brass-diya/old.png';
  const log = await admin(page, [old]);
  page.on('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Make 1 old photo faster' }).click();
  await expect(page.locator('[data-message]')).toHaveText('All photos converted.');
  await expect(page.locator('[data-convert]')).toBeHidden();
  expect(log.uploads).toHaveLength(2);
  expect(log.deletes).toEqual(['brass-diya/old.png']);
  await expect(page.locator('.admin-thumb')).toHaveAttribute('src', /-400\.webp$/);
  log.deletes.length = 0;
  await page.route('**/rest/v1/products?sku*', (route) => {
    const rows = log.rows;
    log.rows = [];
    return route.fulfill({ json: rows });
  });
  await page.getByRole('button', { name: 'Delete Brass Diya' }).click();
  await expect.poll(() => log.deletes.length).toBe(2);
  expect(log.deletes.map((file) => file.match(/-(\d+)\./)[1]).sort()).toEqual(['1200', '400']);
});

test('the shop grid downloads only the small copies', async ({ page }) => {
  const large = 'https://example.supabase.co/storage/v1/object/public/product-images/brass-diya/x-1200.webp';
  const asked = [];
  await page.route('**/*.supabase.co/**', (route) => {
    if (route.request().url().includes('/rest/')) return route.fulfill({ json: [product([large])] });
    asked.push(route.request().url());
    return route.fulfill({ status: 404 });
  });
  await page.goto('/shop/');
  await expect(page.locator('.product-media img')).toHaveAttribute('src', large.replace('-1200', '-400'));
  await expect.poll(() => asked.length).toBeGreaterThan(0);
  expect(asked.filter((url) => url.includes('-1200'))).toEqual([]);
});
