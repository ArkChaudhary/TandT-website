import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SECTION_IDS = ['intro', 'problem', 'solution', 'investment', 'why-me', 'get-started'];

function readRequiredAssetCount() {
  const manifestPath = path.resolve(process.cwd(), 'public/config/assets.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  return (manifest.assets || []).filter((asset) => asset.required !== false).length;
}

async function gotoAndWaitForLoaderGone(page, url) {
  await page.goto(url);
  await page.waitForFunction(() => window.__clone !== undefined, null, { timeout: 3000 });
  // loadAssets allows up to 6000ms for required assets before continuing.
  await page.waitForFunction(() => !document.getElementById('loader'), null, { timeout: 10000 });
}

async function expectSectionsExist(page) {
  const ids = await page.evaluate(() => {
    return Array.from(document.querySelectorAll('main > section[id]')).map((s) => s.id);
  });
  expect(ids).toEqual(SECTION_IDS);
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
      await expectSectionsExist(page);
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
      await expectSectionsExist(page);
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
      await expectSectionsExist(page);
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
      await expectSectionsExist(page);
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

    test('aborted required font is reported and page still opens', async ({ page }) => {
      await page.route('**/assets/fonts/Inter-latin.woff2', (route) => route.abort());
      await gotoAndWaitForLoaderGone(page, `/?motion=${motion}`);
      const state = await page.evaluate(() => ({
        missing: (window.__clone.assets?.missing || []).map((m) => m.path),
        hasLoader: !!document.getElementById('loader'),
      }));
      expect(state.hasLoader).toBe(false);
      expect(state.missing).toContain('/assets/fonts/Inter-latin.woff2');
      await expectSectionsExist(page);
    });

    test('optional assets do not gate loader completion', async ({ page }) => {
      const expectedRequired = readRequiredAssetCount();
      await page.route('**/assets/images/ecommerce-*.png', async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 4000));
        await route.continue();
      });

      await gotoAndWaitForLoaderGone(page, `/?motion=${motion}`);
      const state = await page.evaluate(() => ({
        total: window.__clone.assets?.total,
        hasLoader: !!document.getElementById('loader'),
      }));
      expect(state.hasLoader).toBe(false);
      expect(state.total).toBe(expectedRequired);
      await expectSectionsExist(page);
    });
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

test('loader gets loader--done class while still attached before removal', async ({ page }) => {
  await page.addInitScript(() => {
    window.__loaderSeenDoneAttached = false;
    const observe = () => {
      const loader = document.getElementById('loader');
      if (!loader) {
        requestAnimationFrame(observe);
        return;
      }
      const check = () => {
        const el = document.getElementById('loader');
        if (el && el.classList.contains('loader--done')) {
          window.__loaderSeenDoneAttached = true;
        }
      };
      const mo = new MutationObserver(check);
      mo.observe(loader, { attributes: true, attributeFilter: ['class'] });
      check();
      requestAnimationFrame(check);
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', observe);
    } else {
      observe();
    }
  });

  await page.route('**/assets/images/hero-poster.webp', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 300));
    await route.continue();
  });

  await page.goto('/?motion=1');
  await page.waitForFunction(() => window.__clone !== undefined, null, { timeout: 3000 });
  await page.waitForFunction(() => !document.getElementById('loader'), null, { timeout: 3000 });

  const seen = await page.evaluate(() => window.__loaderSeenDoneAttached === true);
  expect(seen).toBe(true);
});

test('undeclared font family is reported and page still opens', async ({ page }) => {
  const manifestPath = path.resolve(process.cwd(), 'public/config/assets.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const patched = {
    ...manifest,
    assets: [
      ...(manifest.assets || []),
      {
        path: '/assets/fonts/Inter-latin-ext.woff2',
        type: 'font',
        required: true,
        family: 'doesNotExist',
        weight: '400',
        style: 'normal',
      },
    ],
  };

  await page.route('**/config/assets.json', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(patched),
    });
  });

  await gotoAndWaitForLoaderGone(page, '/?motion=1');

  const state = await page.evaluate(() => ({
    hasLoader: !!document.getElementById('loader'),
    missing: (window.__clone.assets?.missing || []).map((m) => ({ path: m.path, message: m.message })),
  }));

  expect(state.hasLoader).toBe(false);
  expect(state.missing.some((m) => m.message.includes('font not declared or not loaded'))).toBe(true);
  await expectSectionsExist(page);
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

  await expectSectionsExist(page);

  // Basic visibility check (not display:none, not zero box) for each section.
  for (const id of SECTION_IDS) {
    const visible = await page.isVisible(`#${id}`);
    expect(visible, `section #${id} should be visible`).toBe(true);
  }

  await context.close();
});
