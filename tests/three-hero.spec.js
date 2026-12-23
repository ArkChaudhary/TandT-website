import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { gotoFull, gotoMotion, scrollToProgress, waitForRaf } from './helpers.js';

const SHOT_DIR = path.resolve(process.cwd(), 'docs/clone-screenshots/three');

async function waitForHero(page) {
  await expect.poll(() => page.evaluate(() => Boolean(window.__clone.scenes.hero?.ready)), {
    timeout: 15000,
  }).toBe(true);
}

test.describe('Three.js hero scene (redesigned)', () => {
  test.setTimeout(120000);

  test('static mode keeps the poster and never imports a scene module', async ({ page }) => {
    const requests = [];
    page.on('request', (request) => requests.push(request.url()));
    await gotoMotion(page, { motion: '0' });

    expect(await page.locator('canvas.scene-canvas').count()).toBe(0);
    expect(requests.some((url) => /\/js\/scene-[^/?]+\.js(?:\?|$)/.test(url))).toBe(false);
    await expect(page.locator('#intro .intro-poster')).toBeVisible();
  });

  test('full mode adds an aria-hidden canvas after a lazy import', async ({ page }) => {
    const requests = [];
    page.on('request', (request) => requests.push(request.url()));
    await gotoFull(page);
    await waitForHero(page);

    const canvas = page.locator('canvas[data-scene="hero"]');
    await expect(canvas).toHaveCount(1);
    await expect(canvas).toHaveAttribute('aria-hidden', 'true');
    expect(requests.some((url) => url.includes('/js/scene-hero.js'))).toBe(true);

    const state = await page.evaluate(() => {
      const record = window.__clone.scenes.hero;
      return {
        cardCount: record.cardCount,
        texturesLoaded: record.texturesLoaded,
        frameCount: record.frameCount,
        paused: record.paused,
        ready: record.ready,
      };
    });
    expect(state.ready).toBe(true);
    expect(state.cardCount).toBeGreaterThanOrEqual(1);
    expect(state.texturesLoaded).toBe(state.cardCount);
    expect(state.frameCount).toBeGreaterThan(0);
  });

  test('desktop scroll moves the helix', async ({ page }) => {
    test.skip((page.viewportSize()?.width || 0) < 1024, 'desktop only');
    await gotoFull(page);
    await waitForHero(page);
    await scrollToProgress(page, 'intro', 0);
    await waitForRaf(page, 8);
    const start = await page.evaluate(() => window.__clone.scenes.hero.positionY);
    await scrollToProgress(page, 'intro', 1);
    await waitForRaf(page, 12);
    const end = await page.evaluate(() => window.__clone.scenes.hero.positionY);
    expect(Math.abs(end - start)).toBeGreaterThan(1);
  });
});