import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { gotoFull, waitForRaf } from './helpers.js';

const SHOT_DIR = path.resolve(process.cwd(), 'docs/clone-screenshots/three');

async function waitForWhy(page) {
  await expect.poll(() => page.evaluate(() => Boolean(window.__clone.scenes['why-me']?.ready)), {
    timeout: 15000,
  }).toBe(true);
}

async function scrollWhy(page, progress) {
  await page.evaluate((p) => {
    const section = document.querySelector('#why-me');
    const y = section.offsetTop - window.innerHeight + p * 2 * window.innerHeight;
    if (window.__clone.lenis) window.__clone.lenis.scrollTo(y, { immediate: true, force: true });
    else window.scrollTo(0, y);
  }, progress);
  await waitForRaf(page, 3);
}

test.describe('T14b Three.js Why Me scene', () => {
  test.setTimeout(120000);

  test('full mode builds the 3D image column instead of the static logo strip', async ({ page }) => {
    const requests = [];
    page.on('request', (request) => requests.push(request.url()));
    await gotoFull(page);
    await waitForWhy(page);
    await expect.poll(() => page.evaluate(() => window.__clone.scenes['why-me'].texturesLoaded), {
      timeout: 15000,
    }).toBe(12);

    const canvas = page.locator('canvas[data-scene="why-me"]');
    await expect(canvas).toHaveAttribute('aria-hidden', 'true');
    await expect(canvas).toHaveAttribute('data-ready', 'true');
    expect(await page.evaluate(() => window.__clone.scenes['why-me'].objectCount)).toBe(12);
    expect(await page.evaluate(() =>
      getComputedStyle(document.querySelector('#why-me .why-logos')).opacity)).toBe('0');
    expect(requests.some((url) => url.includes('/src/sections/why-me/why-me-scene.js'))).toBe(true);
  });

  test('route-patched Why Me config changes the rendered card count', async ({ page }) => {
    await page.route('**/config/scenes/why-me.json', async (route) => {
      const response = await route.fetch();
      const data = await response.json();
      data.params.imageCount = 6;
      await route.fulfill({ response, json: data });
    });
    await gotoFull(page);
    await waitForWhy(page);

    const state = await page.evaluate(() => ({
      imageCount: window.__clone.scenes['why-me'].config.params.imageCount,
      objectCount: window.__clone.scenes['why-me'].objectCount,
      errors: window.__clone.configErrors,
    }));
    expect(state.imageCount).toBe(6);
    expect(state.objectCount).toBe(6);
    expect(state.errors).toEqual([]);
  });

  test('Why Me scroll progress drives the group tilt', async ({ page }) => {
    await gotoFull(page);
    await waitForWhy(page);
    await scrollWhy(page, 0);
    const start = await page.evaluate(() => window.__clone.scenes['why-me'].rotation);
    await scrollWhy(page, 1);
    const end = await page.evaluate(() => window.__clone.scenes['why-me'].rotation);
    expect(Math.abs(end.x - start.x)).toBeGreaterThan(0.1);
    expect(Math.abs(end.z - start.z)).toBeGreaterThan(0.1);
  });

  test('save Why Me scene screenshots for owner visual review', async ({ page }, testInfo) => {
    fs.mkdirSync(SHOT_DIR, { recursive: true });
    for (const size of [
      { label: '1440x900', width: 1440, height: 900 },
      { label: '1366x650', width: 1366, height: 650 },
      { label: '390x844', width: 390, height: 844 },
    ]) {
      await page.setViewportSize({ width: size.width, height: size.height });
      await gotoFull(page);
      await waitForWhy(page);
      await expect.poll(() => page.evaluate(() => window.__clone.scenes['why-me'].texturesLoaded), {
        timeout: 15000,
      }).toBe(12);
      await scrollWhy(page, 0.5);
      await page.screenshot({
        path: path.join(SHOT_DIR, `why-me-p05-${size.label}-${testInfo.project.name}.png`),
      });
    }
  });
});
