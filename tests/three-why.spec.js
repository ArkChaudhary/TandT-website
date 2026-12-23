import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { gotoFull, waitForRaf } from './helpers.js';

const SHOT_DIR = path.resolve(process.cwd(), 'docs/clone-screenshots/three');

async function waitForAbout(page) {
  await expect.poll(() => page.evaluate(() => Boolean(window.__clone.scenes.about?.ready)), {
    timeout: 15000,
  }).toBe(true);
}

async function scrollAbout(page) {
  await page.evaluate(() => {
    const section = document.querySelector('#about');
    const y = section.offsetTop - window.innerHeight * 0.2;
    if (window.__clone.lenis) window.__clone.lenis.scrollTo(y, { immediate: true, force: true });
    else window.scrollTo(0, y);
  });
  await page.waitForFunction(() => {
    const s = window.__clone.scenes.about;
    return s && !s.paused && s.frameCount > 0;
  }, null, { timeout: 10000 });
}

test.describe('Three.js about scene (redesigned)', () => {
  test.setTimeout(120000);

  test('full mode adds an aria-hidden canvas and advances frames', async ({ page }) => {
    const requests = [];
    page.on('request', (request) => requests.push(request.url()));
    await gotoFull(page);
    await waitForAbout(page);
    await scrollAbout(page);

    const canvas = page.locator('canvas[data-scene="about"]');
    await expect(canvas).toHaveCount(1);
    await expect(canvas).toHaveAttribute('aria-hidden', 'true');
    expect(requests.some((url) => url.includes('/js/scene-about.js'))).toBe(true);

    const before = await page.evaluate(() => window.__clone.scenes.about.frameCount);
    await waitForRaf(page, 8);
    const after = await page.evaluate(() => window.__clone.scenes.about.frameCount);
    expect(after).toBeGreaterThan(before);
  });

  test('about scene exposes item count', async ({ page }) => {
    await gotoFull(page);
    await waitForAbout(page);
    const state = await page.evaluate(() => {
      const s = window.__clone.scenes.about;
      return { itemCount: s.itemCount ?? s.objectCount, ready: s.ready };
    });
    expect(state.ready).toBe(true);
    expect(state.itemCount).toBeGreaterThan(0);
  });
});