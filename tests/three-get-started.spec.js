import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { gotoFull, gotoMotion, scrollToProgress, waitForRaf } from './helpers.js';

const SHOT_DIR = path.resolve(process.cwd(), 'docs/clone-screenshots/three');

async function waitForGetStarted(page) {
  await expect.poll(() => page.evaluate(() => Boolean(window.__clone.scenes['get-started']?.ready)), {
    timeout: 15000,
  }).toBe(true);
}

test.describe('T14c Three.js Get Started heat scene', () => {
  test.setTimeout(120000);

  test('static mode keeps the background and never imports a scene module', async ({ page }) => {
    const requests = [];
    page.on('request', (request) => requests.push(request.url()));
    await gotoMotion(page, { motion: '0' });

    expect(await page.locator('canvas.scene-canvas').count()).toBe(0);
    expect(requests.some((url) => url.includes('-scene.js') || url.includes('heat-field.js'))).toBe(false);
    await expect(page.locator('#get-started .get-started-media')).toBeVisible();
  });

  test('full mode adds an aria-hidden heat canvas after a lazy import', async ({ page }) => {
    const requests = [];
    const errors = [];
    page.on('request', (request) => requests.push(request.url()));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    await gotoFull(page);
    await waitForGetStarted(page);

    const canvas = page.locator('canvas[data-scene="get-started"]');
    await expect(canvas).toHaveAttribute('aria-hidden', 'true');
    await expect(canvas).toHaveAttribute('data-ready', 'true');
    expect(requests.some((url) => url.includes('/src/sections/get-started/get-started-scene.js'))).toBe(true);
    expect(requests.some((url) => url.includes('three'))).toBe(true);
    expect(errors).toEqual([]);
  });

  test('route-patched heat config changes the simulation grid', async ({ page }) => {
    await page.route('**/config/scenes/get-started.json', async (route) => {
      const response = await route.fetch();
      const data = await response.json();
      data.params.gridDesktop = 5;
      data.params.gridMobile = 5;
      await route.fulfill({ response, json: data });
    });
    await gotoFull(page);
    await waitForGetStarted(page);

    const state = await page.evaluate(() => {
      const scene = window.__clone.scenes['get-started'];
      const rect = document.querySelector('#get-started .get-started-media').getBoundingClientRect();
      return {
        gridDesktop: scene.config.params.gridDesktop,
        grid: scene.grid,
        expectedWidth: Math.max(
          scene.config.params.minGridWidth,
          Math.floor(rect.width / scene.config.params.gridDesktop)
        ),
        errors: window.__clone.configErrors,
      };
    });
    expect(state.gridDesktop).toBe(5);
    expect(state.grid.w).toBe(state.expectedWidth);
    expect(state.errors).toEqual([]);
  });

  test('an invalid heat field is reported with file and field and keeps the background', async ({ page }) => {
    await page.route('**/config/scenes/get-started.json', async (route) => {
      const response = await route.fetch();
      const data = await response.json();
      data.params.gridDesktop = 'ten';
      await route.fulfill({ response, json: data });
    });
    await gotoFull(page);

    const state = await page.evaluate(() => ({
      errors: window.__clone.configErrors,
      ready: Boolean(window.__clone.scenes['get-started']?.ready),
      canvasReady: document.querySelector('canvas[data-scene="get-started"]')?.dataset.ready ?? null,
      background: Boolean(document.querySelector('#get-started .get-started-media')),
    }));
    expect(state.errors.some((message) =>
      message.includes('/config/scenes/get-started.json') && message.includes('/params/gridDesktop'))).toBe(true);
    expect(state.ready).toBe(false);
    expect(state.canvasReady).not.toBe('true');
    expect(state.background).toBe(true);
  });

  test('pointer movement steers the heat field with a 16-point tail', async ({ page }) => {
    await gotoFull(page);
    await waitForGetStarted(page);
    await scrollToProgress(page, 'get-started', 0);
    await expect.poll(() => page.evaluate(() => window.__clone.scenes['get-started'].pointerListening), {
      timeout: 15000,
    }).toBe(true);

    const rect = await page.locator('#get-started').boundingBox();
    for (let index = 0; index < 12; index += 1) {
      await page.evaluate(({ x, y }) => {
        window.dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y, bubbles: true }));
      }, {
        x: rect.x + rect.width * (0.35 + index * 0.04),
        y: rect.y + rect.height * 0.55,
      });
      await waitForRaf(page, 2);
    }

    const state = await page.evaluate(() => {
      const scene = window.__clone.scenes['get-started'];
      return {
        mx: scene.mx,
        my: scene.my,
        energy: scene.energy,
        tailLength: scene.tailLength,
        heatMax: scene.heatMax,
        pointer: scene.pointerState,
      };
    });
    expect(state.pointer.hasPoint).toBe(true);
    expect(state.mx).toBeGreaterThan(0.65);
    expect(state.my).toBeGreaterThan(0.2);
    expect(state.energy).toBeGreaterThan(0);
    expect(state.tailLength).toBe(48);
    expect(state.heatMax).toBeGreaterThan(0);
  });

  test('CTA pointerenter and pointerleave drive calm mode', async ({ page }) => {
    await gotoFull(page);
    await waitForGetStarted(page);
    await scrollToProgress(page, 'get-started', 0);

    const cta = page.locator('#get-started .button[data-contact-dialog]');
    await cta.dispatchEvent('pointerenter');
    await expect.poll(() => page.evaluate(() => window.__clone.scenes['get-started'].calmTarget), {
      timeout: 5000,
    }).toBe(1);
    await waitForRaf(page, 30);
    const calm = await page.evaluate(() => window.__clone.scenes['get-started'].calm);

    await cta.dispatchEvent('pointerleave');
    await expect.poll(() => page.evaluate(() => window.__clone.scenes['get-started'].calmTarget), {
      timeout: 5000,
    }).toBe(0);
    await waitForRaf(page, 30);
    const after = await page.evaluate(() => window.__clone.scenes['get-started'].calm);

    expect(calm).toBeGreaterThan(0);
    expect(after).toBeLessThan(calm);
  });

  test('offscreen pause stops frames and detaches the pointer listener', async ({ page }) => {
    await gotoFull(page);
    await waitForGetStarted(page);
    await scrollToProgress(page, 'get-started', 0);
    await expect.poll(() => page.evaluate(() => window.__clone.scenes['get-started'].pointerListening), {
      timeout: 15000,
    }).toBe(true);
    await page.waitForTimeout(250);
    const running = await page.evaluate(() => window.__clone.scenes['get-started'].frameCount);
    expect(running).toBeGreaterThan(0);

    await scrollToProgress(page, 'intro', 0);
    await page.waitForTimeout(250);
    const away = await page.evaluate(() => ({
      paused: window.__clone.scenes['get-started'].paused,
      listening: window.__clone.scenes['get-started'].pointerListening,
      frames: window.__clone.scenes['get-started'].frameCount,
    }));
    expect(away.paused).toBe(true);
    expect(away.listening).toBe(false);
    await page.waitForTimeout(250);
    expect(await page.evaluate(() => window.__clone.scenes['get-started'].frameCount)).toBe(away.frames);

    await scrollToProgress(page, 'get-started', 0);
    await expect.poll(() => page.evaluate(() => window.__clone.scenes['get-started'].pointerListening), {
      timeout: 15000,
    }).toBe(true);
    const back = await page.evaluate(() => ({
      paused: window.__clone.scenes['get-started'].paused,
      frames: window.__clone.scenes['get-started'].frameCount,
    }));
    expect(back.paused).toBe(false);
    expect(back.frames).toBeGreaterThan(away.frames);
  });

  test('a browser without WebGL keeps the static background and skips Three.js', async ({ page }) => {
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function getContext(type, ...args) {
        if (String(type).startsWith('webgl')) return null;
        return original.call(this, type, ...args);
      };
    });
    await gotoFull(page);

    const state = await page.evaluate(() => ({
      fallback: window.__clone.scenes['get-started']?.fallback,
      ready: Boolean(window.__clone.scenes['get-started']?.ready),
      background: Boolean(document.querySelector('#get-started .get-started-media')),
      errors: window.__clone.configErrors,
    }));
    expect(state.fallback).toBe(true);
    expect(state.ready).toBe(false);
    expect(state.background).toBe(true);
    expect(state.errors).toEqual([]);
  });

  test('save Get Started scene screenshots for owner visual review', async ({ page }, testInfo) => {
    fs.mkdirSync(SHOT_DIR, { recursive: true });
    for (const size of [
      { label: '1440x900', width: 1440, height: 900 },
      { label: '1366x650', width: 1366, height: 650 },
      { label: '390x844', width: 390, height: 844 },
    ]) {
      await page.setViewportSize({ width: size.width, height: size.height });
      await gotoFull(page);
      await waitForGetStarted(page);
      await scrollToProgress(page, 'get-started', 0);
      await expect.poll(() => page.evaluate(() => window.__clone.scenes['get-started'].pointerListening), {
        timeout: 15000,
      }).toBe(true);
      await page.mouse.move(size.width * 0.62, size.height * 0.58);
      await waitForRaf(page, 30);
      await page.screenshot({
        path: path.join(SHOT_DIR, `get-started-p00-${size.label}-${testInfo.project.name}.png`),
      });
    }
  });
});
