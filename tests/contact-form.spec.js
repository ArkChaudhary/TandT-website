import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const ORIGIN = 'http://localhost:5173';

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
  await page.goto(`/?motion=1${query}`);
  await page.waitForFunction(() => window.__clone?.contactForm);
  await page.waitForFunction(() => !document.getElementById('loader'));
}

async function routeSite(page, data) {
  await page.route('**/config/site.json', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify(data),
  }));
}

async function openDialog(page, selector = '.get-started-inner [data-contact-dialog]') {
  await page.locator(selector).click();
  await expect(page.locator('#contact-dialog')).toHaveJSProperty('open', true);
}

async function fillValid(page) {
  await page.locator('#contact-name').fill('Ada Lovelace');
  await page.locator('#contact-email').fill('ada@example.com');
  await page.locator('#contact-message').fill('I would like to discuss an ecommerce project.');
}

function viewportLabel(page) {
  const { width, height } = page.viewportSize();
  return `${width}x${height}`;
}

function screenshotPath(page, state) {
  const dir = path.resolve(process.cwd(), 'docs/clone-screenshots/contact');
  fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, `${viewportLabel(page)}-${state}.png`);
}

async function installLenisSpies(page) {
  await page.evaluate(() => {
    const lenis = window.__clone?.lenis;
    window.__lenisCalls = [];
    if (!lenis) return;
    const stop = lenis.stop.bind(lenis);
    const start = lenis.start.bind(lenis);
    lenis.stop = () => {
      window.__lenisCalls.push('stop');
      stop();
    };
    lenis.start = () => {
      window.__lenisCalls.push('start');
      start();
    };
  });
}

test.describe('contact form and Schedule a Call dialog', () => {
  test('default config is mock and CTAs keep the no-JS href', async ({ page }) => {
    const watcher = watchNetwork(page);
    await gotoContact(page);

    const config = await page.evaluate(() => window.__clone.contactForm.config);
    expect(config.mode).toBe('mock');
    expect(config.endpoint).toBe('');
    expect(config.mockDelayMs).toBe(800);

    const ctas = page.locator('a[data-contact-dialog]');
    await expect(ctas).toHaveCount(1);
    await expect(ctas.first()).toHaveAttribute('href', '#get-started');
    await expect(page.locator('#contact-dialog')).toHaveJSProperty('open', false);
    expect(watcher.consoleErrors).toEqual([]);
    expect(watcher.external).toEqual([]);
  });

  test('plain CTA click opens a native modal, focuses name and stops Lenis', async ({ page }) => {
    await gotoContact(page);
    await installLenisSpies(page);
    await openDialog(page);

    await expect(page.locator('#contact-dialog')).toHaveJSProperty('open', true);
    await expect(page.locator('#contact-name')).toBeFocused();

    await page.keyboard.press('Escape');
    await expect(page.locator('#contact-dialog')).toHaveJSProperty('open', false);
    if (await page.evaluate(() => Boolean(window.__clone.lenis))) {
      await page.waitForFunction(() => window.__lenisCalls.includes('start'));
    }
    const calls = await page.evaluate(() => window.__lenisCalls);
    if (await page.evaluate(() => Boolean(window.__clone.lenis))) {
      expect(calls).toContain('stop');
      expect(calls).toContain('start');
    }
  });

  test('modified clicks follow the navigation rules and are not hijacked', async ({ page }) => {
    await gotoContact(page);
    const prevented = await page.locator('.get-started-inner [data-contact-dialog]').evaluate((el) => {
      const event = new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
        button: 0,
        ctrlKey: true,
      });
      el.dispatchEvent(event);
      return event.defaultPrevented;
    });
    expect(prevented).toBe(false);
    await expect(page.locator('#contact-dialog')).toHaveJSProperty('open', false);
  });

  test('validation on blur and submit shows accessible errors and focuses the first invalid field', async ({ page }) => {
    await gotoContact(page);
    await openDialog(page);

    await page.locator('#contact-email').focus();
    await page.locator('#contact-name').focus();
    await expect(page.locator('[data-error-for="email"]')).toHaveText('Please enter your email address.');
    await expect(page.locator('#contact-email')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#contact-email')).toHaveAttribute('aria-describedby', 'contact-email-error');

    await page.locator('[data-contact-submit]').click();
    await expect(page.locator('[data-error-for="name"]')).toHaveText('Please enter your name.');
    await expect(page.locator('[data-error-for="message"]')).toHaveText('Please enter at least 10 characters.');
    await expect(page.locator('#contact-name')).toBeFocused();

    await page.locator('#contact-name').fill('Ada Lovelace');
    await page.locator('#contact-email').fill('not-an-email');
    await page.locator('#contact-message').fill('too short');
    await page.locator('[data-contact-submit]').click();
    await expect(page.locator('[data-error-for="email"]')).toHaveText('Please enter a valid email address.');
    await expect(page.locator('[data-error-for="message"]')).toHaveText('Please enter at least 10 characters.');
    await expect(page.locator('#contact-email')).toBeFocused();
  });

  test('mock mode shows sending then success without external requests or console errors', async ({ page }) => {
    const watcher = watchNetwork(page);
    await gotoContact(page);
    await openDialog(page);
    await fillValid(page);
    await page.locator('[data-contact-submit]').click();

    await expect(page.locator('#contact-form')).toHaveAttribute('data-state', 'sending');
    await expect(page.locator('[data-contact-submit]')).toBeDisabled();
    await expect(page.locator('#contact-form')).toHaveAttribute('aria-busy', 'true');

    await expect(page.locator('#contact-form')).toHaveAttribute('data-state', 'success');
    await expect(page.locator('#contact-status')).toHaveText('Thanks - your message has been received.');
    await expect(page.locator('[data-contact-submit]')).toBeEnabled();
    expect(watcher.external).toEqual([]);
    expect(watcher.posts).toEqual([]);
    expect(watcher.consoleErrors).toEqual([]);
  });

  test('?formfail=1 shows the error state and retry', async ({ page }) => {
    const watcher = watchNetwork(page);
    await gotoContact(page, '&formfail=1');
    await openDialog(page);
    await fillValid(page);
    await page.locator('[data-contact-submit]').click();

    await expect(page.locator('#contact-form')).toHaveAttribute('data-state', 'error');
    await expect(page.locator('#contact-status')).toHaveText('Something went wrong. Please try again.');
    await expect(page.locator('[data-contact-retry]')).toBeVisible();
    await expect(page.locator('[data-contact-retry]')).toBeFocused();

    await page.locator('[data-contact-retry]').click();
    await expect(page.locator('#contact-form')).toHaveAttribute('data-state', 'sending');
    await expect(page.locator('#contact-form')).toHaveAttribute('data-state', 'error');
    expect(watcher.external).toEqual([]);
    expect(watcher.posts).toEqual([]);
  });

  test('filled honeypot silently succeeds without validation or sending', async ({ page }) => {
    const watcher = watchNetwork(page);
    await gotoContact(page);
    await openDialog(page);
    await page.locator('#contact-website').evaluate((el) => { el.value = 'spam.example'; });

    await page.locator('[data-contact-submit]').click();
    await expect(page.locator('#contact-form')).toHaveAttribute('data-state', 'success');
    await expect(page.locator('#contact-status')).toHaveText('Thanks - your message has been received.');
    await expect(page.locator('[data-error-for="name"]')).toBeEmpty();
    await expect(page.locator('[data-error-for="email"]')).toBeEmpty();
    await expect(page.locator('[data-error-for="message"]')).toBeEmpty();
    expect(watcher.external).toEqual([]);
    expect(watcher.posts).toEqual([]);
  });

  test('Escape closes the dialog, traps focus and returns it to the opening link', async ({ page }) => {
    await gotoContact(page);
    const trigger = page.locator('.get-started-inner [data-contact-dialog]');
    await openDialog(page);
    await expect(page.locator('#contact-name')).toBeFocused();

    for (let i = 0; i < 4; i += 1) {
      await page.keyboard.press('Tab');
      const inside = await page.evaluate(() => (
        document.getElementById('contact-dialog').contains(document.activeElement)
      ));
      expect(inside).toBe(true);
    }

    await page.keyboard.press('Escape');
    await expect(page.locator('#contact-dialog')).toHaveJSProperty('open', false);
    const returned = await trigger.evaluate((el) => el === document.activeElement);
    expect(returned).toBe(true);
  });

  test('dialog works in static/reduced-motion mode without Lenis', async ({ page }) => {
    const watcher = watchNetwork(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/?motion=0');
    await page.waitForFunction(() => window.__clone?.contactForm);
    await page.waitForFunction(() => !document.getElementById('loader'));

    expect(await page.evaluate(() => window.__clone.lenis)).toBeNull();
    await openDialog(page);
    await fillValid(page);
    await page.locator('[data-contact-submit]').click();
    await expect(page.locator('#contact-form')).toHaveAttribute('data-state', 'success');
    expect(watcher.consoleErrors).toEqual([]);
    expect(watcher.external).toEqual([]);
  });

  test('live mode with an empty endpoint reports a config error and sends nothing', async ({ page }) => {
    const watcher = watchNetwork(page);
    await routeSite(page, {
      version: 1,
      company: 'Tusk and Turtle',
      email: 'tuskandturtle@gmail.com',
      phone: '+91 9898987858',
      whatsapp: '919898987858',
      siteUrl: '',
      form: {
        mode: 'live',
        endpoint: '',
        mockDelayMs: 800,
        successMessage: 'Unexpected success',
        errorMessage: 'Contact form is not configured.',
      },
    });
    await gotoContact(page);

    const errors = await page.evaluate(() => window.__clone.configErrors);
    expect(errors.some((message) => (
      message.includes('/config/site.json /form/endpoint') && message.includes('no request will be sent')
    ))).toBe(true);

    await openDialog(page);
    await fillValid(page);
    await page.locator('[data-contact-submit]').click();
    await expect(page.locator('#contact-status')).toHaveText('Contact form is not configured.');
    expect(watcher.external).toEqual([]);
    expect(watcher.posts).toEqual([]);
  });

  test('an invalid site config is validated and falls back to mock defaults', async ({ page }) => {
    await routeSite(page, {
      version: 1,
      company: 'Tusk and Turtle',
      email: 'tuskandturtle@gmail.com',
      phone: '+91 9898987858',
      whatsapp: '919898987858',
      siteUrl: '',
      form: {
        mode: 'bogus',
        endpoint: '',
        mockDelayMs: 800,
        successMessage: 'ok',
        errorMessage: 'bad',
      },
    });
    await gotoContact(page);

    const errors = await page.evaluate(() => window.__clone.configErrors);
    expect(errors.some((message) => message.includes('/config/site.json /form/mode'))).toBe(true);
    const config = await page.evaluate(() => window.__clone.contactForm.config);
    expect(config.mode).toBe('mock');

    await openDialog(page);
    await fillValid(page);
    await page.locator('[data-contact-submit]').click();
    await expect(page.locator('#contact-form')).toHaveAttribute('data-state', 'success');
  });

  test('saves dialog state screenshots for owner visual review', async ({ page }) => {
    await gotoContact(page);
    await openDialog(page);
    await page.locator('#contact-dialog').screenshot({ path: screenshotPath(page, 'dialog-idle') });

    await page.locator('[data-contact-submit]').click();
    await page.locator('#contact-dialog').screenshot({ path: screenshotPath(page, 'dialog-validation') });

    await fillValid(page);
    await page.locator('[data-contact-submit]').click();
    await expect(page.locator('#contact-form')).toHaveAttribute('data-state', 'success');
    await page.locator('#contact-dialog').screenshot({ path: screenshotPath(page, 'dialog-success') });

    await gotoContact(page, '&formfail=1');
    await openDialog(page);
    await fillValid(page);
    await page.locator('[data-contact-submit]').click();
    await expect(page.locator('#contact-form')).toHaveAttribute('data-state', 'error');
    await page.locator('#contact-dialog').screenshot({ path: screenshotPath(page, 'dialog-error') });
  });
});
