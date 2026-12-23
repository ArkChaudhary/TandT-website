import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SECTION_IDS = ['intro', 'categories', 'featured', 'why-us', 'about', 'bulk', 'contact-cta'];

function readRequiredAssetCount() {
  const manifestPath = path.resolve(process.cwd(), 'public/config/assets.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  return (manifest.assets || []).filter((asset) => asset.required !== false).length;
}

async function gotoAndWaitForLoaderGone(page, url) {
  await page.goto(url);
  await page.waitForFunction(() => window.__clone !== undefined, null, { timeout: 3000 });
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

  const response = await page.request.get('/?motion=1');
  const html = await response.text();
  expect(html).toContain('class="loader__fill" style="width:0%"');

  await page.goto('/?motion=1');
  await page.waitForFunction(() => window.__clone !== undefined);
  const samples = await page.evaluate(() => window.__loaderWidthSamples);
  expect(samples.length).toBeGreaterThan(0);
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

  await page.goto('/?motion=1');
  await page.waitForFunction(() => window.__clone !== undefined, null, { timeout: 3000 });
  await page.waitForFunction(() => !document.getElementById('loader'), null, { timeout: 10000 });

  const seen = await page.evaluate(() => window.__loaderSeenDoneAttached === true);
  expect(seen).toBe(true);
});

test('with javaScriptEnabled false the landing sections are visible and loader is not displayed', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/');

  const loaderDisplay = await page.evaluate(() => {
    const loader = document.getElementById('loader');
    return loader ? getComputedStyle(loader).display : 'missing';
  });
  expect(loaderDisplay).toBe('none');

  await expectSectionsExist(page);

  for (const id of SECTION_IDS) {
    const visible = await page.isVisible(`#${id}`);
    expect(visible, `section #${id} should be visible`).toBe(true);
  }

  await context.close();
});