import { test, expect } from '@playwright/test';

/** Phase 7: from a product to a filled message, ending in the tear-off slip. */
const PHONE = '919812345678';
const rows = [
  { sku: 'TT-001', slug: 'brass-diya', name: 'Brass Diya', category: 'puja', price: 349, images: [], featured: true, sort_order: 1 },
  { sku: 'TT-002', slug: 'loota', name: 'Loota', category: 'puja', price: null, images: [], featured: false, sort_order: 2 },
];

test.beforeEach(async ({ page }) => {
  await page.route('**/*.supabase.co/**', (route) => (route.request().url().includes('/products')
    ? route.fulfill({ json: rows }) : route.fulfill({ json: {} })));
  await page.route('**/config/site.json', async (route) => {
    const response = await route.fetch();
    await route.fulfill({ json: { ...(await response.json()), whatsapp: `+91 ${PHONE.slice(2)}`, email: 'shop@example.com' } });
  });
  await page.addInitScript(() => {
    localStorage.setItem('tt-consent', 'no');
    window.opened = [];
    window.open = (url) => { window.opened.push(url); return {}; };
  });
});

const opened = (page) => page.evaluate(() => window.opened);
const message = (url) => new URL(url).searchParams.get('text');

async function toSlip(page, { name = '', area = '' } = {}) {
  await page.goto('/product/?p=brass-diya');
  await expect(page.locator('h1')).toHaveText('Brass Diya');
  await page.getByRole('button', { name: 'Order now' }).click();
  await page.getByLabel('Your name (optional)').fill(name);
  await page.getByLabel('Your area (optional)').fill(area);
  await page.getByRole('button', { name: 'Make my order slip' }).click();
}

test('product page to a filled WhatsApp message', async ({ page }) => {
  await page.goto('/product/?p=brass-diya');
  await page.getByRole('button', { name: 'One more' }).click();
  await page.getByRole('button', { name: 'Order now' }).click();
  await page.getByLabel('Your name (optional)').fill('Asha');
  await page.getByRole('button', { name: 'Make my order slip' }).click();
  await expect(page.locator('.cart')).toContainText('Nothing is sent until you press send in WhatsApp.');
  expect(await opened(page)).toEqual([]);
  await page.getByRole('button', { name: 'Send on WhatsApp' }).press('Enter');
  const [url] = await opened(page);
  expect(url).toContain(`https://wa.me/${PHONE}?text=`);
  expect(message(url)).toContain('- 2 x Brass Diya');
  expect(message(url)).toContain('Name: Asha');
  expect(message(url)).toMatch(/Order ref: IA-\d{6}-[0-9A-Z]{4}/);
  await expect(page.getByRole('link', { name: 'Open it here' })).toHaveAttribute('href', url);
});

test('pulling the stub far enough opens the app; a small pull does not', async ({ page }) => {
  await toSlip(page);
  const stub = page.locator('[data-tear]');
  await stub.scrollIntoViewIfNeeded();
  await page.waitForTimeout(600);
  const box = await stub.boundingBox();
  const pull = async (distance) => {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + distance, { steps: 5 });
    await page.mouse.up();
  };
  await pull(20);
  expect(await opened(page)).toHaveLength(0);
  await pull(120);
  expect(await opened(page)).toHaveLength(1);
});

test('copy puts the order on the clipboard', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await toSlip(page, { area: 'Pune' });
  await page.getByLabel('Copy').check();
  await page.getByRole('button', { name: 'Copy order' }).click();
  await expect(page.locator('[data-after]')).toContainText('Copied');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('Area: Pune');
});

test('name is remembered and the same order can be repeated', async ({ page }) => {
  await toSlip(page, { name: 'Asha' });
  await expect(page.getByRole('button', { name: 'I have sent it, clear my list' })).toBeHidden();
  await page.getByRole('button', { name: 'Send on WhatsApp' }).click();
  await page.getByRole('button', { name: 'I have sent it, clear my list' }).click();
  await expect(page.locator('.cart')).toContainText('Your list is empty.');
  await page.reload();
  await page.locator('[data-enquiry-link]').click();
  await page.getByRole('button', { name: 'Order the same again' }).click();
  await page.getByRole('button', { name: 'Order these' }).click();
  await expect(page.getByLabel('Your name (optional)')).toHaveValue('Asha');
});

test('steppers change the quantity and a removed item can be restored', async ({ page }) => {
  await page.goto('/shop/');
  await page.getByRole('button', { name: 'Add Brass Diya to enquiry' }).click();
  await page.locator('[data-enquiry-link]').click();
  const cart = page.locator('.cart');
  await cart.getByRole('button', { name: 'One more Brass Diya' }).click();
  await expect(cart.getByLabel('Quantity of Brass Diya')).toHaveValue('2');
  await cart.getByRole('button', { name: 'Remove' }).click();
  await expect(cart).toContainText('Removed Brass Diya.');
  await cart.getByRole('button', { name: 'Undo' }).click();
  await expect(cart.getByLabel('Quantity of Brass Diya')).toHaveValue('2');
});

test('the order bar shows count and total on phones only', async ({ page }, testInfo) => {
  await page.goto('/shop/');
  await page.getByRole('button', { name: 'Add Brass Diya to enquiry' }).click();
  const bar = page.locator('.order-bar');
  if (testInfo.project.name === 'mobile') await expect(bar).toContainText('1 item · ₹349');
  else await expect(bar).toBeHidden();
});

test('a bulk enquiry ends in the same slip', async ({ page }) => {
  await page.goto('/bulk-orders/?product=loota');
  await page.locator('#bulk-name').fill('Ada');
  await page.locator('#bulk-customer-type').selectOption('Retailer');
  await page.locator('#bulk-email').fill('ada@example.com');
  await page.locator('#bulk-location').fill('Pune');
  await page.locator('#bulk-form [data-enquiry-submit]').click();
  await expect(page.locator('[data-handoff-links]')).toBeHidden();
  await page.locator('.handoff-panel').getByRole('button', { name: 'Send on WhatsApp' }).click();
  const [url] = await opened(page);
  expect(message(url)).toContain('- 1 x Loota');
  expect(message(url)).toMatch(/Ref: IA-/);
});
