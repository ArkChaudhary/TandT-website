import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const ORIGIN = 'http://localhost:5173';
const SITE = {
  version: 1,
  company: 'I am Available',
  email: 'hello@example.com',
  phone: '+91 0000000000',
  whatsapp: '910000000000',
  siteUrl: '',
  supabaseUrl: '',
  supabaseKey: '',
  form: {
    mode: 'handoff',
    endpoint: '',
    mockDelayMs: 800,
    successMessage: '',
    errorMessage: 'Something went wrong. Please try again.',
  },
};

function watchNetwork(page) {
  const consoleErrors = [];
  const external = [];
  const posts = [];
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('request', (request) => {
    if (request.method() === 'POST') posts.push(request.url());
    let url;
    try {
      url = new URL(request.url());
    } catch {
      return;
    }
    if (!['http:', 'https:'].includes(url.protocol)) return;
    if (url.origin !== ORIGIN) external.push(request.url());
  });
  return { consoleErrors, external, posts };
}

async function gotoContact(page, query = '') {
  await page.goto(`/contact/${query}`);
  await page.waitForFunction(() => window.__site?.contactForm);
}

async function gotoBulk(page, query = '') {
  await page.goto(`/bulk-orders/${query}`);
  await page.waitForFunction(() => window.__site?.contactForm);
}

async function routeSite(page, data) {
  await page.route('**/config/site.json', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify(data),
  }));
}

async function fillContact(page) {
  await page.locator('#contact-name').fill('Ada Lovelace');
  await page.locator('#contact-email').fill('ada@example.com');
  await page.locator('#contact-message').fill('I would like to order a Brass Diya.');
}

function decodeParam(url, name) {
  return new URL(url).searchParams.get(name) || '';
}

test.describe('handoff enquiry forms', () => {
  test('default config is handoff and forms never claim to have sent a message', async ({ page }) => {
    const watcher = watchNetwork(page);
    await gotoContact(page);

    const config = await page.evaluate(() => window.__site.contactForm.config);
    expect(config.mode).toBe('handoff');
    expect(config.endpoint).toBe('');
    expect(await page.locator('#contact-dialog').count()).toBe(0);
    expect(watcher.consoleErrors).toEqual([]);
    expect(watcher.external).toEqual([]);

    const html = fs.readFileSync(path.resolve(process.cwd(), 'dist/contact/index.html'), 'utf8');
    expect(html).not.toMatch(/message sent|message has been received/i);
  });

  test('contact validation shows accessible errors and focuses first invalid field', async ({ page }) => {
    await gotoContact(page);

    await page.locator('#contact-email').focus();
    await page.locator('#contact-email').fill('not-an-email');
    await page.locator('#contact-name').focus();
    await expect(page.locator('[data-error-for="email"]')).toHaveText('Please enter a valid email address.');
    await expect(page.locator('#contact-email')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#contact-email')).toHaveAttribute('aria-describedby', 'contact-email-error contact-method-error');

    // Clear the invalid email so submit checks the "provide email or phone" rule.
    await page.locator('#contact-email').fill('');
    await page.locator('[data-enquiry-submit]').click();
    await expect(page.locator('[data-error-for="name"]')).toHaveText('Please enter your name.');
    await expect(page.locator('[data-error-for="contact-method"]')).toHaveText('Please enter an email address or a phone number.');
    await expect(page.locator('[data-error-for="message"]')).toHaveText('Please enter at least 10 characters.');
    await expect(page.locator('#contact-name')).toBeFocused();

    await page.locator('#contact-name').fill('Ada Lovelace');
    await page.locator('#contact-email').fill('not-an-email');
    await page.locator('#contact-phone').fill('abc');
    await page.locator('#contact-message').fill('too short');
    await page.locator('[data-enquiry-submit]').click();
    await expect(page.locator('[data-error-for="email"]')).toHaveText('Please enter a valid email address.');
    await expect(page.locator('[data-error-for="phone"]')).toHaveText('Please enter a valid phone number.');
    await expect(page.locator('[data-error-for="message"]')).toHaveText('Please enter at least 10 characters.');
    await expect(page.locator('#contact-email')).toBeFocused();

    await expect(page.locator('[data-handoff-panel]')).toBeHidden();
  });

  test('valid contact submit offers encoded WhatsApp and email links with no network requests', async ({ page }) => {
    const watcher = watchNetwork(page);
    await gotoContact(page);
    await fillContact(page);
    await page.locator('[data-enquiry-submit]').click();

    await expect(page.locator('#contact-form')).toHaveAttribute('data-state', 'handoff');
    await expect(page.locator('[data-handoff-panel]')).toBeVisible();
    await expect(page.locator('[data-handoff-panel]')).not.toContainText(/message sent|has been received/i);
    const whatsapp = await page.locator('[data-whatsapp-link]').getAttribute('href');
    const email = await page.locator('[data-email-link]').getAttribute('href');
    expect(whatsapp).toMatch(/^https:\/\/wa\.me\/910000000000\?text=/);
    expect(email).toMatch(/^mailto:(hello%40example\.com|hello@example\.com|arkchaudhary%40gmail\.com|arkchaudhary@gmail\.com)\?subject=/);
    const waText = decodeParam(whatsapp, 'text');
    const body = decodeParam(email, 'body');
    expect(waText).toContain('Name: Ada Lovelace');
    expect(waText).toContain('Email: ada@example.com');
    expect(waText).toContain('I would like to order a Brass Diya.');
    expect(body).toBe(waText);
    expect(watcher.external).toEqual([]);
    expect(watcher.posts).toEqual([]);
    expect(watcher.consoleErrors).toEqual([]);
    await expect(page.locator('[data-handoff-panel] a[href="mailto:hello@example.com"]')).toBeVisible();
    await expect(page.locator('[data-handoff-panel] a[href="tel:+910000000000"]')).toBeVisible();
  });

  test('phone-only contact is accepted and prefill ignores unknown product slugs', async ({ page }) => {
    await gotoContact(page, '?product=brass-diya');
    await expect(page.locator('#contact-message')).toHaveValue('I would like to enquire about Brass Diya.');

    await gotoContact(page, '?product=does-not-exist');
    await expect(page.locator('#contact-message')).toHaveValue('');

    await page.locator('#contact-name').fill('Ada Lovelace');
    await page.locator('#contact-phone').fill('+91 98989 87858');
    await page.locator('#contact-message').fill('Please share availability and pricing.');
    await page.locator('[data-enquiry-submit]').click();
    await expect(page.locator('#contact-form')).toHaveAttribute('data-state', 'handoff');
    const body = decodeParam(await page.locator('[data-email-link]').getAttribute('href'), 'body');
    expect(body).toContain('Phone: +91 98989 87858');
  });

  test('filled honeypot silently does nothing', async ({ page }) => {
    const watcher = watchNetwork(page);
    await gotoContact(page);
    await page.locator('#contact-website').evaluate((el) => { el.value = 'spam.example'; });
    await page.locator('[data-enquiry-submit]').click();
    await expect(page.locator('[data-handoff-panel]')).toBeHidden();
    await expect(page.locator('[data-error-for="name"]')).toBeEmpty();
    expect(watcher.external).toEqual([]);
    expect(watcher.posts).toEqual([]);
  });

  test('long messages offer a Copy message button instead of links', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await gotoContact(page);
    await page.locator('#contact-name').fill('Ada Lovelace');
    await page.locator('#contact-email').fill('ada@example.com');
    await page.locator('#contact-message').fill('Long message: ' + 'x'.repeat(1700));
    await page.locator('[data-enquiry-submit]').click();

    await expect(page.locator('#contact-form')).toHaveAttribute('data-state', 'handoff');
    await expect(page.locator('[data-whatsapp-link]')).toBeHidden();
    await expect(page.locator('[data-email-link]')).toBeHidden();
    await expect(page.locator('[data-handoff-copy]')).toBeVisible();
    await page.locator('[data-copy-message]').click();
    await expect(page.locator('[data-copy-status]')).toContainText('Message copied');
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied).toContain('x'.repeat(1700));
  });

  test('enquiry list persists, updates the header count and drives bulk rows', async ({ page }) => {
    await page.goto('/shop/');
    await page.locator('[data-add-enquiry="brass-diya"]').click();
    await expect(page.locator('[data-enquiry-count-value]')).toHaveText('1');
    await page.locator('[data-add-enquiry="copper-ball"]').click();
    await expect(page.locator('[data-enquiry-count-value]')).toHaveText('2');

    await page.reload();
    await expect(page.locator('[data-enquiry-count-value]')).toHaveText('2');

    await gotoBulk(page);
    await expect(page.locator('[data-enquiry-row]')).toHaveCount(2);
    await expect(page.locator('[data-enquiry-row="brass-diya"] [data-enquiry-name]')).toHaveText('Brass Diya');
    await page.locator('[data-enquiry-row="brass-diya"] [data-enquiry-qty]').fill('3');
    await expect(page.locator('[data-enquiry-count-value]')).toHaveText('4');
    await page.locator('[data-enquiry-remove="copper-ball"]').click();
    await expect(page.locator('[data-enquiry-row]')).toHaveCount(1);
    await expect(page.locator('[data-enquiry-count-value]')).toHaveText('3');

    await page.locator('#bulk-name').fill('Ada Lovelace');
    await page.locator('#bulk-customer-type').selectOption('Retailer');
    await page.locator('#bulk-email').fill('ada@example.com');
    await page.locator('#bulk-location').fill('Mumbai');
    await page.locator('[data-enquiry-submit]').click();
    await expect(page.locator('#bulk-form')).toHaveAttribute('data-state', 'handoff');
    const body = decodeParam(await page.locator('[data-email-link]').getAttribute('href'), 'body');
    expect(body).toContain('Customer type: Retailer');
    expect(body).toContain('Delivery location: Mumbai');
    expect(body).toContain('- 3 x Brass Diya');
  });

  test('bulk form validates product rows and prefills from a valid product link', async ({ page }) => {
    await gotoBulk(page, '?product=brass-diya');
    await expect(page.locator('[data-enquiry-row="brass-diya"]')).toBeVisible();
    await page.locator('[data-enquiry-row="brass-diya"] [data-enquiry-qty]').fill('0');
    await page.locator('#bulk-name').fill('Ada Lovelace');
    await page.locator('#bulk-customer-type').selectOption('Business');
    await page.locator('#bulk-email').fill('ada@example.com');
    await page.locator('#bulk-location').fill('Pune');
    await page.locator('[data-enquiry-submit]').click();
    await expect(page.locator('[data-error-for="products"]')).toHaveText(
      'Add at least one product with a whole-number quantity of 1 or more.'
    );
    await expect(page.locator('[data-handoff-panel]')).toBeHidden();

    await page.locator('[data-enquiry-row="brass-diya"] [data-enquiry-qty]').fill('2');
    await page.locator('[data-enquiry-submit]').click();
    await expect(page.locator('#bulk-form')).toHaveAttribute('data-state', 'handoff');
    expect(decodeParam(await page.locator('[data-email-link]').getAttribute('href'), 'body')).toContain('- 2 x Brass Diya');

    await page.goto('/bulk-orders/');
    await page.evaluate(() => localStorage.removeItem('tt-enquiry-list'));
    await page.goto('/bulk-orders/?product=unknown-slug');
    await expect(page.locator('[data-enquiry-row]')).toHaveCount(0);
  });

  test('live mode with an empty endpoint reports a config error and sends nothing', async ({ page }) => {
    const watcher = watchNetwork(page);
    await routeSite(page, {
      ...SITE,
      form: {
        ...SITE.form,
        mode: 'live',
        endpoint: '',
        errorMessage: 'Contact form is not configured.',
      },
    });
    await gotoContact(page);

    const errors = await page.evaluate(() => (window.__site?.configErrors || window.__clone?.configErrors || []));
    expect(errors.some((message) => (
      message.includes('/config/site.json /form/endpoint') && message.includes('no request will be sent')
    ))).toBe(true);

    await fillContact(page);
    await page.locator('[data-enquiry-submit]').click();
    await expect(page.locator('[data-enquiry-status]')).toHaveText('Contact form is not configured.');
    expect(watcher.external).toEqual([]);
    expect(watcher.posts).toEqual([]);
  });

  test('an invalid site config mode falls back to handoff', async ({ page }) => {
    await routeSite(page, {
      ...SITE,
      form: { ...SITE.form, mode: 'bogus' },
    });
    await gotoContact(page);

    const errors = await page.evaluate(() => (window.__site?.configErrors || window.__clone?.configErrors || []));
    expect(errors.some((message) => message.includes('/config/site.json /form/mode'))).toBe(true);
    expect(await page.evaluate(() => window.__site.contactForm.config.mode)).toBe('handoff');

    await fillContact(page);
    await page.locator('[data-enquiry-submit]').click();
    await expect(page.locator('#contact-form')).toHaveAttribute('data-state', 'handoff');
  });
});
