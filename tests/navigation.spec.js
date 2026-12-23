import { test, expect } from '@playwright/test';
import { gotoFull, gotoMotion, waitForRaf } from './helpers.js';

const PAGE_LINKS = [
  { label: 'Home', href: '/' },
  { label: 'Shop', href: '/shop/' },
  { label: 'About', href: '/about/' },
  { label: 'Contact', href: '/contact/' },
];

test.describe('shared header navigation', () => {
  test('logo, page links and highlighted Bulk Orders button are present', async ({ page }) => {
    await gotoFull(page);
    await expect(page.locator('.site-header .brand')).toContainText('Tusk');
      await expect(page.locator('.site-header .brand')).toContainText('Turtle');
    await expect(page.locator('.site-header .brand')).toHaveAttribute('href', '/');

    const nav = page.locator('.site-header .site-nav');
    await expect(nav.locator('a')).toHaveCount(PAGE_LINKS.length);
    for (const { label, href } of PAGE_LINKS) {
      const link = nav.locator('a', { hasText: label });
      await expect(link).toHaveAttribute('href', href);
    }

    const cta = page.locator('.site-header .header-cta');
    await expect(cta).toHaveText('Bulk Orders');
    await expect(cta).toHaveAttribute('href', '/bulk-orders/');
  });

  test('current page link gets aria-current="page"', async ({ page }) => {
    for (const { href } of PAGE_LINKS) {
      await page.goto(href);
      await expect(page.locator('.site-header .site-nav a[aria-current="page"]')).toHaveCount(1);
      await expect(page.locator(`.site-header .site-nav a[href="${href}"]`)).toHaveAttribute('aria-current', 'page');
    }
  });

  test('shared header and footer appear on every built starter page', async ({ page }) => {
    for (const href of ['/shop/', '/about/', '/contact/', '/bulk-orders/', '/shipping-returns/', '/privacy-policy/', '/terms-and-conditions/']) {
      await page.goto(href);
      await expect(page.locator('.site-header .brand')).toContainText('Tusk');
      await expect(page.locator('.site-header .brand')).toContainText('Turtle');
      await expect(page.locator('.site-footer')).toBeVisible();
      await expect(page.locator('.site-footer a[href="mailto:tuskandturtle@gmail.com"]')).toBeVisible();
      await expect(page.locator('.site-footer a[href="tel:+919898987858"]')).toBeVisible();
      await expect(page.locator('.site-footer a[href="https://wa.me/919898987858"]')).toBeVisible();
    }
  });

  test('mobile menu toggle opens and closes navigation accessibly', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    try {
      await page.goto('/');
      await expect(page.locator('html')).toHaveAttribute('data-nav', 'ready');
      const toggle = page.locator('[data-menu-toggle]');
      await expect(toggle).toBeVisible();
      await expect(toggle).toHaveAttribute('aria-expanded', 'false');
      await expect(toggle).toHaveAttribute('aria-controls', 'site-nav');
      await expect(page.locator('#site-nav')).toBeHidden();

      await toggle.click();
      await expect(toggle).toHaveAttribute('aria-expanded', 'true');
      await expect(toggle).toHaveAttribute('aria-label', 'Close menu');
      await expect(page.locator('#site-nav a[href="/shop/"]')).toBeVisible();
      await expect(page.locator('.site-header .header-cta')).toBeVisible();

      await page.keyboard.press('Escape');
      await expect(toggle).toHaveAttribute('aria-expanded', 'false');
      await expect(toggle).toBeFocused();
      await expect(page.locator('#site-nav')).toBeHidden();

      await toggle.click();
      await page.setViewportSize({ width: 1440, height: 900 });
      await expect(toggle).toHaveAttribute('aria-expanded', 'false');
      await expect(page.locator('#site-nav a[href="/shop/"]')).toBeVisible();
    } finally {
      await context.close();
    }
  });

  test('without JavaScript all header links are visible and readable', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false });
    const page = await context.newPage();
    try {
      await page.goto('/');
      await expect(page.locator('html')).not.toHaveAttribute('data-nav', 'ready');
      await expect(page.locator('.site-header .brand')).toBeVisible();
      for (const { href } of PAGE_LINKS) {
        await expect(page.locator(`.site-header .site-nav a[href="${href}"]`)).toBeVisible();
      }
      await expect(page.locator('.site-header .header-cta')).toBeVisible();
    } finally {
      await context.close();
    }
  });

  test('skip link moves focus to #intro', async ({ page }) => {
    await gotoFull(page, '#solution');
    const skip = page.locator('.skip-link');
    await skip.focus();
    await expect(skip).toBeFocused();
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.activeElement?.id === 'intro');
    const focusedId = await page.evaluate(() => document.activeElement?.id || null);
    expect(focusedId).toBe('intro');
  });

  test('reduced-motion mode: no Lenis and auto scroll-behavior', async ({ page }) => {
    await gotoMotion(page, { motion: '', reducedMotion: 'reduce' });
    const initial = await page.evaluate(() => ({
      lenis: window.__clone.lenis,
      scrollBehavior: getComputedStyle(document.documentElement).scrollBehavior,
    }));
    expect(initial.lenis).toBeNull();
    expect(initial.scrollBehavior).toBe('auto');
  });

  test('motion=0 (no OS emulation): no Lenis', async ({ page }) => {
    await gotoMotion(page, { motion: '0' });
    expect(await page.evaluate(() => window.__clone.lenis)).toBeNull();
  });

  test('full mode: Lenis active and scrollBehavior is auto', async ({ page }) => {
    await gotoFull(page);
    const state = await page.evaluate(() => ({
      hasLenis: !!window.__clone.lenis,
      scrollBehavior: getComputedStyle(document.documentElement).scrollBehavior,
    }));
    expect(state.hasLenis).toBe(true);
    expect(state.scrollBehavior).toBe('auto');
  });

  test('destroy() leaves no ticking/observer effects', async ({ page }) => {
    await gotoFull(page);

    await page.evaluate(() => {
      window.__navChanges = 0;
      const obs = new MutationObserver(() => { window.__navChanges += 1; });
      obs.observe(document.querySelector('.site-nav'), {
        attributes: true,
        attributeFilter: ['aria-current', 'class'],
      });
      window.__navChangeObs = obs;
    });

    await page.evaluate(() => {
      window.__clone.navigation.destroy();
      window.__clone.scroll.destroy();
      window.__navChanges = 0;
    });

    await page.evaluate(() => {
      window.scrollTo(0, document.getElementById('solution').offsetTop + 100);
    });
    await waitForRaf(page, 4);
    await page.waitForTimeout(200);

    expect(await page.evaluate(() => window.__navChanges)).toBe(0);
    await page.evaluate(() => window.__navChangeObs.disconnect());
  });
});
