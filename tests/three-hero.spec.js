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

test.describe('T14a/H1 Three.js hero scene', () => {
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
      cardCount: window.__clone.scenes.hero.cardCount,
      objectCount: window.__clone.scenes.hero.objectCount,
      configErrors: window.__clone.configErrors,
    }));
    expect(state.cardCount).toBe(6);
    expect(state.objectCount).toBe(6);
    expect(state.configErrors).toEqual([]);
  });

  test('hero exposes cardCount, rotationY, positionY and progress', async ({ page }) => {
    await gotoFull(page);
    await waitForHero(page);

    const state = await page.evaluate(() => {
      const hero = window.__clone.scenes.hero;
      return {
        cardCount: hero.cardCount,
        hasRotationY: typeof hero.rotationY === 'number',
        hasPositionY: typeof hero.positionY === 'number',
        hasProgress: typeof hero.progress === 'number',
        texturesLoaded: hero.texturesLoaded,
      };
    });
    expect(state.cardCount).toBe(12);
    expect(state.hasRotationY).toBe(true);
    expect(state.hasPositionY).toBe(true);
    expect(state.hasProgress).toBe(true);
    expect(state.texturesLoaded).toBe(10);
  });

  test('hero scroll progress drives a monotonic rise and rotation', async ({ page }) => {
    await gotoFull(page);
    await waitForHero(page);

    const samples = [];
    for (const progress of [0, 0.25, 0.5]) {
      await scrollToProgress(page, 'intro', progress);
      await waitForRaf(page, 3);
      samples.push(await page.evaluate((progress) => {
        const hero = window.__clone.scenes.hero;
        return {
          progress: hero.progress,
          positionY: hero.positionY,
          rotationY: hero.rotationY,
          expected: progress,
        };
      }, progress));
    }

    expect(samples[0].progress).toBeCloseTo(0, 1);
    expect(samples[1].progress).toBeCloseTo(0.25, 1);
    expect(samples[2].progress).toBeCloseTo(0.5, 1);
    expect(samples[0].positionY).toBeLessThan(samples[1].positionY);
    expect(samples[1].positionY).toBeLessThan(samples[2].positionY);
    expect(samples[0].rotationY).toBeLessThan(samples[1].rotationY);
    expect(samples[1].rotationY).toBeLessThan(samples[2].rotationY);
    expect(samples[1].rotationY).toBeCloseTo(samples[1].progress * 11.9380520837, 1);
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
    test.skip(testInfo.project.name !== 'desktop', 'screenshots captured once on desktop');
    fs.mkdirSync(SHOT_DIR, { recursive: true });
    for (const size of [
      { label: '1440x900', width: 1440, height: 900 },
      { label: '390x844', width: 390, height: 844 },
    ]) {
      await page.setViewportSize({ width: size.width, height: size.height });
      for (const progress of [0, 0.1, 0.2, 0.35]) {
        await gotoFull(page);
        await waitForHero(page);
        await scrollToProgress(page, 'intro', progress);
        await waitForRaf(page, 4);
        await page.screenshot({
          path: path.join(
            SHOT_DIR,
            `hero-p${String(Math.round(progress * 100)).padStart(2, '0')}-${size.label}.png`
          ),
        });
      }
    }
  });
});
