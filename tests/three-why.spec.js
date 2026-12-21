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
  // Ensure section is visible/unpaused first.
  await page.evaluate(() => {
    const section = document.querySelector('#why-me');
    const y = section.offsetTop - window.innerHeight * 0.2;
    if (window.__clone.lenis) window.__clone.lenis.scrollTo(y, { immediate: true, force: true });
    else window.scrollTo(0, y);
  });
  await page.waitForFunction(() => {
    const s = window.__clone.scenes['why-me'];
    return s && !s.paused && s.frameCount > 0;
  }, null, { timeout: 10000 });

  const before = await page.evaluate(() => window.__clone.scenes['why-me']?.frameCount ?? 0);
  await page.evaluate((p) => {
    const section = document.querySelector('#why-me');
    // top bottom -> bottom top
    const start = section.offsetTop - window.innerHeight;
    const end = section.offsetTop + section.offsetHeight;
    const y = start + p * (end - start);
    if (window.__clone.lenis) window.__clone.lenis.scrollTo(y, { immediate: true, force: true });
    else window.scrollTo(0, y);
  }, progress);
  await page.waitForFunction(
    ({ before, p }) => {
      const s = window.__clone.scenes['why-me'];
      const t = (p - 0.1) / 0.8;
      const smooth = p <= 0.1 ? 0 : p >= 0.9 ? 1 : t * t * (3 - 2 * t);
      const expected = (0.4 + 0.5 * smooth) * Math.PI * 2 * 0.85;
      return s && s.frameCount > before && Math.abs(s.progress - p) < 0.12 && Math.abs(s.angle - expected) < 0.35;
    },
    { before, p: progress },
    { timeout: 10000 }
  );
  await waitForRaf(page, 2);
}

test.describe('T14b/H2 Three.js Why Me scene', () => {
  test.setTimeout(120000);

  test('full mode builds the 3D image column instead of the static logo strip', async ({ page }) => {
    const requests = [];
    page.on('request', (request) => requests.push(request.url()));
    await gotoFull(page);
    await waitForWhy(page);

    const state = await page.evaluate(() => ({
      canvas: Boolean(document.querySelector('canvas[data-scene="why-me"]')),
      logosOpacity: window.getComputedStyle(document.querySelector('.why-logos')).opacity,
      ready: Boolean(window.__clone.scenes['why-me']?.ready),
      itemCount: window.__clone.scenes['why-me']?.itemCount ?? window.__clone.scenes['why-me']?.objectCount,
    }));
    expect(state.canvas).toBe(true);
    expect(state.logosOpacity).toBe('0');
    expect(state.ready).toBe(true);
    expect(state.itemCount).toBe(12);
    expect(requests.some((url) => url.includes('/src/sections/why-me/why-me-scene.js'))).toBe(true);
  });

  test('Why Me items orbit on an XZ ring at equal distance from the vertical axis', async ({ page }) => {
    await gotoFull(page);
    await waitForWhy(page);
    await scrollWhy(page, 0.5);

    const state = await page.evaluate(() => {
      const scene = window.__clone.scenes['why-me'];
      const items = scene.items;
      const cx = 0.12;
      const distances = items.map((item) => Math.hypot(item.x - cx, item.z));
      const ys = items.map((item) => item.y - 0.06);
      return {
        count: scene.itemCount,
        minD: Math.min(...distances),
        maxD: Math.max(...distances),
        minY: Math.min(...ys),
        maxY: Math.max(...ys),
      };
    });

    expect(state.count).toBe(12);
    const spread = (state.maxD - state.minD) / ((state.maxD + state.minD) / 2);
    expect(spread).toBeLessThan(0.01);
    expect(state.maxY - state.minY).toBeLessThan(0.6);
  });

  test('orbit angle changes monotonically with progress and items pass in front and behind', async ({ page }) => {
    await gotoFull(page);
    await waitForWhy(page);

    const samples = [];
    for (const progress of [0.2, 0.4, 0.6, 0.8]) {
      await scrollWhy(page, progress);
      samples.push(await page.evaluate(() => {
        const scene = window.__clone.scenes['why-me'];
        const items = scene.items;
        const first = items[0] || { x: 0.12, z: 0 };
        // Orbit position angle around heading center (cx=0.12, cy=0.06) in XZ.
        const orbitAngle = Math.atan2(first.x - 0.12, first.z);
        return {
          progress: scene.progress,
          angle: scene.angle,
          orbitAngle,
          hasFront: items.some((item) => item.z > 0.05),
          hasBack: items.some((item) => item.z < -0.05),
        };
      }));
    }

    expect(samples[0].progress).toBeCloseTo(0.2, 1);
    expect(samples[1].progress).toBeCloseTo(0.4, 1);
    expect(samples[2].progress).toBeCloseTo(0.6, 1);
    expect(samples[3].progress).toBeCloseTo(0.8, 1);
    // Exposed angle is monotonic with progress (recovered scroll-driven phase).
    for (let i = 1; i < samples.length; i += 1) {
      expect(samples[i].angle).toBeGreaterThan(samples[i - 1].angle);
    }
    // Actual rendered orbit position changes across the sampled scroll range.
    const distinct = new Set(samples.map((s) => s.orbitAngle.toFixed(2)));
    expect(distinct.size).toBeGreaterThan(1);
    for (const sample of samples) {
      expect(sample.hasFront).toBe(true);
      expect(sample.hasBack).toBe(true);
    }
  });

  test('route-patched why-me config changes item count and radius', async ({ page }) => {
    await page.route('**/config/scenes/why-me.json', async (route) => {
      const response = await route.fetch();
      const data = await response.json();
      data.params.imageCount = 8;
      data.params.radiusX = 3.1;
      data.params.radiusZ = 3.1;
      data.images = data.images.slice(0, 8);
      await route.fulfill({ response, json: data });
    });
    await gotoFull(page);
    await waitForWhy(page);
    await scrollWhy(page, 0.5);

    const state = await page.evaluate(() => {
      const scene = window.__clone.scenes['why-me'];
      const cx = 0.12;
      const distances = scene.items.map((item) => Math.hypot(item.x - cx, item.z));
      return {
        itemCount: scene.itemCount,
        radius: scene.radius,
        avgDistance: distances.reduce((a, b) => a + b, 0) / distances.length,
        configErrors: window.__clone.configErrors,
      };
    });

    expect(state.itemCount).toBe(8);
    expect(state.radius).toBeCloseTo(3.1, 1);
    expect(state.avgDistance).toBeGreaterThan(2.6);
    expect(state.configErrors).toEqual([]);
  });

  test('Why Me scene pauses off screen and on hidden document, then resumes', async ({ page }) => {
    await gotoFull(page);
    await waitForWhy(page);
    await scrollWhy(page, 0.5);
    await page.waitForTimeout(250);
    const running = await page.evaluate(() => window.__clone.scenes['why-me'].frameCount);
    expect(running).toBeGreaterThan(0);

    await page.evaluate(() => {
      const y = document.querySelector('#intro').offsetTop;
      if (window.__clone.lenis) window.__clone.lenis.scrollTo(y, { immediate: true, force: true });
      else window.scrollTo(0, y);
    });
    await waitForRaf(page, 3);
    await page.waitForTimeout(250);
    const away = await page.evaluate(() => ({
      paused: window.__clone.scenes['why-me'].paused,
      frames: window.__clone.scenes['why-me'].frameCount,
    }));
    expect(away.paused).toBe(true);
    await page.waitForTimeout(250);
    expect(await page.evaluate(() => window.__clone.scenes['why-me'].frameCount)).toBe(away.frames);

    await scrollWhy(page, 0.5);
    await page.waitForTimeout(250);
    const back = await page.evaluate(() => ({
      paused: window.__clone.scenes['why-me'].paused,
      frames: window.__clone.scenes['why-me'].frameCount,
    }));
    expect(back.paused).toBe(false);
    expect(back.frames).toBeGreaterThan(away.frames);

    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(await page.evaluate(() => window.__clone.scenes['why-me'].paused)).toBe(true);
  });

  test('Why Me WebGL context loss falls back without console errors', async ({ page }) => {
    const errors = [];
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    await gotoFull(page);
    await waitForWhy(page);
    await page.evaluate(() => {
      document.querySelector('canvas[data-scene="why-me"]').dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
    });
    const lost = await page.evaluate(() => ({
      fallback: window.__clone.scenes['why-me'].fallback,
      ready: document.querySelector('canvas[data-scene="why-me"]').dataset.ready,
    }));
    expect(lost.fallback).toBe(true);
    expect(lost.ready).toBe('false');
    expect(errors).toEqual([]);
  });

  test('save Why Me scene screenshots for owner visual review', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'screenshots captured once on desktop');
    fs.mkdirSync(SHOT_DIR, { recursive: true });
    for (const size of [
      { label: '1440x900', width: 1440, height: 900 },
      { label: '390x844', width: 390, height: 844 },
    ]) {
      await page.setViewportSize({ width: size.width, height: size.height });
      for (const progress of [0.2, 0.5, 0.8]) {
        await gotoFull(page);
        await waitForWhy(page);
        await scrollWhy(page, progress);
        await waitForRaf(page, 6);
        await page.screenshot({
          path: path.join(
            SHOT_DIR,
            `why-me-p${String(Math.round(progress * 100)).padStart(2, '0')}-${size.label}.png`
          ),
        });
      }
    }
  });
});
