import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SECTION_IDS = ['intro', 'problem', 'solution', 'investment', 'why-me', 'get-started'];
const SCREENSHOT_DIR = path.resolve(process.cwd(), 'docs/clone-screenshots/static');

async function waitForLoaderRemoved(page) {
  await page.waitForFunction(() => !document.getElementById('loader'));
}

async function gotoStatic(page, variant) {
  if (variant === 'reduced') {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
  } else {
    // ?motion=0 forces static layout regardless of the OS setting.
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

/** Structural static-layout checks that work with and without page JavaScript. */
async function expectStaticLayout(page) {
  const metrics = await page.evaluate(() => {
    const viewportWidth = document.documentElement.clientWidth;
    const viewportHeight = window.innerHeight;
    const overflow = [];
    for (const el of document.querySelectorAll('body *')) {
      const style = getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) continue;
      // overflow-x: clip hides scrollWidth overflow, so measure real boxes.
      if (rect.right > viewportWidth + 1 || rect.left < -1) {
        overflow.push({
          tag: el.tagName,
          className: String(el.className || ''),
          left: Math.round(rect.left),
          right: Math.round(rect.right),
        });
      }
    }

    const boxes = Array.from(document.querySelectorAll('.solution-card')).map((el) => el.getBoundingClientRect());
    let cardsIntersect = false;
    for (let i = 0; i < boxes.length; i += 1) {
      for (let j = i + 1; j < boxes.length; j += 1) {
        const a = boxes[i];
        const b = boxes[j];
        const overlapX = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        const overlapY = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (overlapX > 1 && overlapY > 1) cardsIntersect = true;
      }
    }

    const hiddenText = [];
    for (const el of document.querySelectorAll('[aria-hidden="true"]')) {
      if (el.id === 'loader') continue;
      const text = (el.innerText || '').trim();
      if (!text) continue;
      const style = getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      hiddenText.push({ tag: el.tagName, className: String(el.className || ''), text: text.slice(0, 80) });
    }

    return {
      scrollHeight: document.documentElement.scrollHeight,
      scrollWidth: document.documentElement.scrollWidth,
      viewportWidth,
      viewportHeight,
      overflow,
      cardCount: boxes.length,
      cardsIntersect,
      hiddenText,
      motionAttribute: document.documentElement.dataset.motion ?? null,
    };
  });

  expect(metrics.cardCount, '12 solution cards in the DOM').toBe(12);
  expect(metrics.cardsIntersect, 'solution cards must form a non-overlapping grid').toBe(false);
  expect(metrics.scrollHeight, 'static page must be shorter than 8 viewport heights').toBeLessThan(8 * metrics.viewportHeight);
  expect(metrics.scrollWidth, 'no horizontal scrollWidth overflow').toBeLessThanOrEqual(metrics.viewportWidth);
  expect(metrics.overflow, 'no visible element extends past the viewport').toEqual([]);
  expect(metrics.hiddenText, 'aria-hidden subtrees must not contain visible text').toEqual([]);
  expect(metrics.motionAttribute, 'static mode must not set data-motion=full').not.toBe('full');

  const groups = [
    { selector: 'h1', min: 1 },
    { selector: 'main h2:not(.visually-hidden)', min: 4 },
    { selector: '.problem-card', min: 5 },
    { selector: '.solution-card', min: 12 },
    { selector: '.investment-inner > p:last-child', min: 1 },
    { selector: '.get-started-inner a.button', min: 1 },
  ];
  for (const { selector, min } of groups) {
    const elements = page.locator(selector);
    const count = await elements.count();
    expect(count, `${selector} count`).toBeGreaterThanOrEqual(min);
    for (let i = 0; i < count; i += 1) {
      const element = elements.nth(i);
      await expect(element, `${selector}[${i}] visible`).toBeVisible();
      const opacity = await element.evaluate((el) => Number(getComputedStyle(el).opacity));
      expect(opacity, `${selector}[${i}] opacity`).toBe(1);
    }
  }
}

test.describe('static layout mode', () => {
  for (const variant of ['reduced', 'motion0']) {
    test(`all structural checks with ${variant} motion`, async ({ page }) => {
      await gotoStatic(page, variant);
      await expectStaticLayout(page);

      const state = await page.evaluate(() => ({
        lenis: window.__clone?.lenis ?? null,
        instances: window.__clone?.engine?.instances?.size ?? null,
      }));
      expect(state.lenis, 'static mode creates no Lenis instance').toBe(null);
      expect(state.instances, 'static mode creates no animations').toBe(0);

      // Navigation still works without the animation engine.
      await page.click('.site-nav a[data-section="solution"]');
      await page.waitForFunction(() => location.hash === '#solution');
      await page.waitForFunction(() => {
        const section = document.getElementById('solution');
        return Math.abs(section.getBoundingClientRect().top) < 10;
      });
      const active = await page.locator('.site-nav a[aria-current="true"]').getAttribute('data-section');
      expect(active).toBe('solution');
    });
  }

  test('all structural checks with JavaScript disabled', async ({ browser, page }) => {
    const viewport = page.viewportSize();
    const { context, noJsPage } = await (async () => {
      const opened = await openNoJsPage(browser, viewport);
      return { context: opened.context, noJsPage: opened.page };
    })();
    try {
      await expectStaticLayout(noJsPage);
      await noJsPage.click('.site-nav a[data-section="solution"]');
      await expect(noJsPage).toHaveURL(/#solution$/);
      await noJsPage.waitForFunction(() => {
        const section = document.getElementById('solution');
        return Math.abs(section.getBoundingClientRect().top) < 10;
      });
    } finally {
      await context.close();
    }
  });

  test('static mode has no console errors or warnings', async ({ page }) => {
    const messages = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error' || msg.type() === 'warning') messages.push(`[${msg.type()}] ${msg.text()}`);
    });
    page.on('pageerror', (err) => messages.push(`[pageerror] ${err.message}`));

    await gotoStatic(page, 'motion0');
    expect(messages, `Console issues:\n${messages.join('\n')}`).toEqual([]);
  });

  test('full mode regression: motion=1 keeps tall scenes and 9 instances', async ({ page }) => {
    await page.goto('/?motion=1');
    await waitForLoaderRemoved(page);
    const state = await page.evaluate((ids) => ({
      motion: document.documentElement.dataset.motion,
      instances: window.__clone.engine.instances.size,
      heights: ids.map((id) => ({
        id,
        ratio: document.getElementById(id).offsetHeight / window.innerHeight,
      })),
    }), SECTION_IDS);
    expect(state.motion).toBe('full');
    expect(state.instances).toBe(9);
    const expected = { intro: 5, problem: 7.4, solution: 7.6, investment: 4, 'why-me': 1, 'get-started': 1 };
    for (const { id, ratio } of state.heights) {
      expect(ratio, `${id} height in viewport units`).toBeCloseTo(expected[id], 2);
    }
  });

  test('save static screenshots of every section at this viewport', async ({ page }) => {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
    await gotoStatic(page, 'motion0');
    const size = page.viewportSize();
    for (const id of SECTION_IDS) {
      const file = path.join(SCREENSHOT_DIR, `${size.width}x${size.height}-${id}.png`);
      await page.locator(`#${id}`).screenshot({ path: file });
      expect(fs.existsSync(file), `${file} written`).toBe(true);
    }
  });
});
