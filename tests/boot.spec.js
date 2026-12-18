import { test, expect } from '@playwright/test';

async function gotoAndWaitForLoaderGone(page, url) {
  await page.goto(url);
  await page.waitForFunction(() => window.__clone !== undefined, null, { timeout: 3000 });
  await page.waitForFunction(() => !document.getElementById('loader'), null, { timeout: 3000 });
}

const failureModes = [
  {
    name: 'assets schema request aborted',
    abort: '**/config/schema/assets.schema.json',
    assert: async (page) => {
      const state = await page.evaluate(() => ({
        errors: window.__clone.assets?.errors || [],
        hasLoader: !!document.getElementById('loader'),
      }));
      expect(state.hasLoader).toBe(false);
      expect(state.errors.length).toBeGreaterThan(0);
    },
  },
  {
    name: 'assets manifest request aborted',
    abort: '**/config/assets.json',
    assert: async (page) => {
      const state = await page.evaluate(() => ({
        errors: window.__clone.assets?.errors || [],
        hasLoader: !!document.getElementById('loader'),
      }));
      expect(state.hasLoader).toBe(false);
      expect(state.errors.length).toBeGreaterThan(0);
    },
  },
  {
    name: 'animation manifest request aborted',
    abort: '**/config/manifest.json',
    assert: async (page) => {
      const state = await page.evaluate(() => ({
        configErrors: window.__clone.configErrors || [],
        hasLoader: !!document.getElementById('loader'),
      }));
      expect(state.hasLoader).toBe(false);
      expect(state.configErrors.length).toBeGreaterThan(0);
    },
  },
  {
    name: 'one required image aborted',
    abort: '**/assets/images/hero-poster.webp',
    assert: async (page) => {
      const state = await page.evaluate(() => ({
        missing: (window.__clone.assets?.missing || []).map((m) => m.path),
        hasLoader: !!document.getElementById('loader'),
      }));
      expect(state.hasLoader).toBe(false);
      expect(state.missing).toContain('/assets/images/hero-poster.webp');
    },
  },
];

for (const motion of ['1', '0']) {
  test.describe(`boot failures (motion=${motion})`, () => {
    for (const mode of failureModes) {
      test(`page opens when ${mode.name}`, async ({ page }) => {
        await page.route(mode.abort, (route) => route.abort());
        await gotoAndWaitForLoaderGone(page, `/?motion=${motion}`);
        await mode.assert(page);
      });
    }
  });
}

test('loader bar width is 0 at first frame after navigation', async ({ page }) => {
  await page.addInitScript(() => {
    window.__loaderWidthSamples = [];
    const record = () => {
      const fill = document.querySelector('.loader__fill');
      if (fill) {
        const w = getComputedStyle(fill).width;
        window.__loaderWidthSamples.push(w);
      }
      if (window.__loaderWidthSamples.length < 3) {
        requestAnimationFrame(record);
      }
    };
    document.addEventListener('DOMContentLoaded', () => requestAnimationFrame(record));
  });

  // Also confirm the static HTML has width 0 before JS runs.
  const response = await page.request.get('/?motion=1');
  const html = await response.text();
  expect(html).toContain('class="loader__fill" style="width:0%"');

  await page.goto('/?motion=1');
  await page.waitForFunction(() => window.__clone !== undefined);
  const samples = await page.evaluate(() => window.__loaderWidthSamples);
  expect(samples.length).toBeGreaterThan(0);
  // First observed sample should be 0px (before progress updates).
  expect(samples[0]).toBe('0px');
});

test('with javaScriptEnabled false the six sections are visible and loader is not displayed', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/');

  const loaderDisplay = await page.evaluate(() => {
    const loader = document.getElementById('loader');
    return loader ? getComputedStyle(loader).display : 'missing';
  });
  expect(loaderDisplay).toBe('none');

  const ids = await page.evaluate(() => {
    return Array.from(document.querySelectorAll('main > section[id]')).map((s) => s.id);
  });
  expect(ids).toEqual(['intro', 'problem', 'solution', 'investment', 'why-me', 'get-started']);

  // Basic visibility check (not display:none, not zero box) for each section.
  for (const id of ids) {
    const visible = await page.isVisible(`#${id}`);
    expect(visible, `section #${id} should be visible`).toBe(true);
  }

  await context.close();
});
