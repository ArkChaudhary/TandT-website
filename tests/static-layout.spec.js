import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SECTION_IDS = ['intro', 'categories', 'featured', 'why-us', 'about', 'bulk', 'contact-cta'];
const SCREENSHOT_DIR = path.resolve(process.cwd(), 'docs/clone-screenshots/static');

async function waitForLoaderRemoved(page) {
  await page.waitForFunction(() => !document.getElementById('loader'));
}

async function gotoStatic(page, variant) {
  if (variant === 'reduced') {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
  } else {
    await page.goto('/?motion=0');
  }
  await waitForLoaderRemoved(page);
}

async function openNoJsPage(browser, viewport) {
  const context = await browser.newContext({
    baseURL: test.info().project.use?.baseURL ?? 'http://localhost:5173',
    viewport,
    javaScriptEnabled: false,
  });
  const page = await context.newPage();
  await page.goto('/');
  return { context, page };
}

async function expectStaticLayout(page) {
  const metrics = await page.evaluate(() => {
    const viewportWidth = document.documentElement.clientWidth;
    const sectionEls = Array.from(document.querySelectorAll('main > section[id]'));
    const ids = sectionEls.map((s) => s.id);
    const rects = Object.fromEntries(sectionEls.map((s) => {
      const r = s.getBoundingClientRect();
      return [s.id, { top: r.top, height: r.height }];
    }));
    const heights = Object.fromEntries(sectionEls.map((s) => [s.id, s.offsetHeight]));
    const scrollHeight = Math.max(
      document.body.scrollHeight,
      document.documentElement.scrollHeight
    );
    const effectivelyVisible = (el) => {
      for (let node = el; node && node !== document.documentElement; node = node.parentElement) {
        const style = getComputedStyle(node);
        if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false;
      }
      return true;
    };
    const overflow = [];
    for (const el of document.querySelectorAll('body *')) {
      if (!effectivelyVisible(el)) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) continue;
      if (rect.right > viewportWidth + 2 || rect.left < -2) overflow.push(String(el.className || el.tagName));
    }
    const checks = [
      { selector: '#intro', min: 1 },
      { selector: '.category-tile', min: 7 },
      { selector: '.featured-card', min: 6 },
      { selector: '.why-us-point', min: 3 },
      { selector: '#contact-cta .button', min: 2 },
    ].map(({ selector, min }) => ({
      selector,
      min,
      count: document.querySelectorAll(selector).length,
    }));
    return { ids, rects, heights, scrollHeight, viewportHeight: window.innerHeight, overflow, checks };
  });

  expect(metrics.ids).toEqual(SECTION_IDS);
  expect(metrics.scrollHeight).toBeGreaterThan(metrics.viewportHeight * 3);
  for (const id of SECTION_IDS) {
    const top = metrics.rects[id].top;
    expect(top, `#${id} top`).toBeGreaterThanOrEqual(-1);
    expect(top, `#${id} top`).toBeLessThan(metrics.scrollHeight);
    expect(metrics.heights[id], `#${id} height`).toBeGreaterThan(0);
  }
  for (const { selector, min, count } of metrics.checks) {
    expect(count, `${selector} count`).toBeGreaterThanOrEqual(min);
  }
  expect(metrics.overflow).toEqual([]);
}

for (const variant of ['reduced', 'motion0']) {
  test.describe(`static layout (${variant})`, () => {
    test.beforeEach(async ({}, testInfo) => {
      test.skip(testInfo.project.name === 'mobile', 'desktop/tablet viewport checks only');
    });

    test('sections exist, are in flow, and key content exists', async ({ page }) => {
      await gotoStatic(page, variant);
      await expectStaticLayout(page);
    });

    test('save full-page screenshots', async ({ page }, testInfo) => {
      await gotoStatic(page, variant);
      fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
      const name = `${variant}-${testInfo.project.name}`;
      const topPath = path.join(SCREENSHOT_DIR, `${name}-top.png`);
      const fullPath = path.join(SCREENSHOT_DIR, `${name}-full.png`);
      await page.screenshot({ path: topPath });
      await page.screenshot({ path: fullPath, fullPage: true });
      expect(fs.existsSync(topPath)).toBe(true);
      expect(fs.existsSync(fullPath)).toBe(true);
    });
  });
}

test.describe('static layout (no-js)', () => {
  test.beforeEach(async ({}, testInfo) => {
    test.skip(testInfo.project.name === 'mobile', 'desktop/tablet viewport checks only');
  });

  test('all sections are present and visible when JS is disabled', async ({ browser }, testInfo) => {
    const viewport = testInfo.project.use.viewport;
    const { context, page } = await openNoJsPage(browser, viewport);
    try {
      await expectStaticLayout(page);
      await expect(page.locator('#loader')).toBeHidden();
      await expect(page.locator('.category-tile').first()).toBeVisible();
    } finally {
      await context.close();
    }
  });
});