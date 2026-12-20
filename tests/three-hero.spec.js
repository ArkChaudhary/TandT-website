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

test.describe('T14a Three.js hero scene', () => {
  test.setTimeout(120000);

  test('static mode keeps the poster and never imports a scene module', async ({ page }) => {
    const requests = [];
    page.on('request', (request) => requests.push(request.url()));
    await gotoMotion(page, { motion: '0' });

    expect(await page.locator('canvas.scene-canvas').count()).toBe(0);
    expect(requests.some((url) => url.includes('-scene.js') || url.includes('heat-field.js'))).toBe(false);
    expect(await page.locator('#intro .intro-media img').isVisible()).toBe(true);
  });

  test('full mode adds an aria-hidden canvas after a lazy import', async ({ page }) => {
    const requests = [];
    page.on('request', (request) => requests.push(request.url()));
    await gotoFull(page);
    await waitForHero(page);

    const canvas = page.locator('canvas[data-scene="hero"]');
    await expect(canvas).toHaveAttribute('aria-hidden', 'true');
    await expect(canvas).toHaveAttribute('data-ready', 'true');
    expect(requests.some((url) => url.includes('/src/sections/intro/hero-scene.js'))).toBe(true);
    expect(requests.some((url) => url.includes('three'))).toBe(true);
  });

  test('route-patched hero config reaches the renderer', async ({ page }) => {
    await page.route('**/config/scenes/hero.json', async (route) => {
      const response = await route.fetch();
      const data = await response.json();
      data.params.helix.cardCount = 6;
      await route.fulfill({ response, json: data });
    });
    await gotoFull(page);
    await waitForHero(page);

    const state = await page.evaluate(() => ({
      cardCount: window.__clone.scenes.hero.config.params.helix.cardCount,
      objectCount: window.__clone.scenes.hero.objectCount,
      configErrors: window.__clone.configErrors,
    }));
    expect(state.cardCount).toBe(6);
    expect(state.objectCount).toBe(6);
    expect(state.configErrors).toEqual([]);
  });

  test('an invalid scene field is reported with file and field and keeps the poster', async ({ page }) => {
    await page.route('**/config/scenes/hero.json', async (route) => {
      const response = await route.fetch();
      const data = await response.json();
      data.camera.fov = 'not-a-number';
      await route.fulfill({ response, json: data });
    });
    await gotoFull(page);

    const state = await page.evaluate(() => ({
      errors: window.__clone.configErrors,
      ready: Boolean(window.__clone.scenes.hero?.ready),
      canvasReady: document.querySelector('canvas[data-scene="hero"]')?.dataset.ready ?? null,
      posterVisible: Boolean(document.querySelector('#intro .intro-media img')),
    }));
    expect(state.errors.some((message) =>
      message.includes('/config/scenes/hero.json') && message.includes('/camera/fov'))).toBe(true);
    expect(state.ready).toBe(false);
    expect(state.canvasReady).not.toBe('true');
    expect(state.posterVisible).toBe(true);
  });

  test('the frame loop pauses off screen and on document.hidden, then resumes', async ({ page }) => {
    await gotoFull(page);
    await waitForHero(page);
    await page.waitForTimeout(250);
    const running = await page.evaluate(() => window.__clone.scenes.hero.frameCount);
    expect(running).toBeGreaterThan(0);

    await scrollToProgress(page, 'why-me', 0);
    await page.waitForTimeout(250);
    const away = await page.evaluate(() => ({
      paused: window.__clone.scenes.hero.paused,
      frames: window.__clone.scenes.hero.frameCount,
    }));
    expect(away.paused).toBe(true);
    await page.waitForTimeout(250);
    const stillAway = await page.evaluate(() => window.__clone.scenes.hero.frameCount);
    expect(stillAway).toBe(away.frames);

    await scrollToProgress(page, 'intro', 0);
    await page.waitForTimeout(250);
    const back = await page.evaluate(() => ({
      paused: window.__clone.scenes.hero.paused,
      frames: window.__clone.scenes.hero.frameCount,
    }));
    expect(back.paused).toBe(false);
    expect(back.frames).toBeGreaterThan(away.frames);

    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    const hidden = await page.evaluate(() => window.__clone.scenes.hero.paused);
    expect(hidden).toBe(true);
  });

  test('context loss and missing WebGL fall back without console errors', async ({ page }) => {
    const errors = [];
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    await gotoFull(page);
    await waitForHero(page);
    await page.evaluate(() => {
      const canvas = document.querySelector('canvas[data-scene="hero"]');
      canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
    });
    const lost = await page.evaluate(() => ({
      fallback: window.__clone.scenes.hero.fallback,
      paused: window.__clone.scenes.hero.paused,
      ready: document.querySelector('canvas[data-scene="hero"]').dataset.ready,
      frames: window.__clone.scenes.hero.frameCount,
    }));
    expect(lost.fallback).toBe(true);
    expect(lost.paused).toBe(true);
    expect(lost.ready).toBe('false');
    await page.waitForTimeout(250);
    expect(await page.evaluate(() => window.__clone.scenes.hero.frameCount)).toBe(lost.frames);
    expect(errors).toEqual([]);
  });

  test('a browser without WebGL keeps the poster and skips Three.js', async ({ page }) => {
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function getContext(type, ...args) {
        if (String(type).startsWith('webgl')) return null;
        return original.call(this, type, ...args);
      };
    });
    await gotoFull(page);
    const state = await page.evaluate(() => ({
      fallback: window.__clone.scenes.hero.fallback,
      ready: Boolean(window.__clone.scenes.hero?.ready),
      poster: Boolean(document.querySelector('#intro .intro-media img')),
      errors: window.__clone.configErrors,
    }));
    expect(state.fallback).toBe(true);
    expect(state.ready).toBe(false);
    expect(state.poster).toBe(true);
    expect(state.errors).toEqual([]);
  });

  test('resize recomputes renderer size with DPR capped at 2', async ({ page }) => {
    await gotoFull(page);
    await waitForHero(page);
    await page.setViewportSize({ width: 1280, height: 720 });
    await waitForRaf(page, 3);
    const state = await page.evaluate(() => window.__clone.scenes.hero.size);
    expect(state.width).toBeGreaterThanOrEqual(1278);
    expect(state.width).toBeLessThanOrEqual(1282);
    expect(state.height).toBeGreaterThanOrEqual(718);
    expect(state.height).toBeLessThanOrEqual(722);
    expect(state.dpr).toBeGreaterThanOrEqual(1);
    expect(state.dpr).toBeLessThanOrEqual(2);
  });

  test('save hero scene screenshots for owner visual review', async ({ page }, testInfo) => {
    fs.mkdirSync(SHOT_DIR, { recursive: true });
    for (const size of [
      { label: '1440x900', width: 1440, height: 900 },
      { label: '1366x650', width: 1366, height: 650 },
      { label: '390x844', width: 390, height: 844 },
    ]) {
      await page.setViewportSize({ width: size.width, height: size.height });
      await gotoFull(page);
      await waitForHero(page);
      await scrollToProgress(page, 'intro', 0.1);
      await page.screenshot({
        path: path.join(SHOT_DIR, `hero-p01-${size.label}-${testInfo.project.name}.png`),
      });
    }
  });
});
