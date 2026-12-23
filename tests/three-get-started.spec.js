import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { gotoFull, gotoMotion, scrollToProgress, waitForRaf } from './helpers.js';

const SHOT_DIR = path.resolve(process.cwd(), 'docs/clone-screenshots/three');

async function waitForContactCta(page) {
  await expect.poll(() => page.evaluate(() => Boolean(window.__clone.scenes['contact-cta']?.ready)), {
    timeout: 15000,
  }).toBe(true);
}

test.describe('Three.js contact CTA scene (redesigned)', () => {
  test.setTimeout(120000);

  test('static mode keeps the background and never imports a scene module', async ({ page }) => {
    const requests = [];
    page.on('request', (request) => requests.push(request.url()));
    await gotoMotion(page, { motion: '0' });

    expect(await page.locator('canvas.scene-canvas').count()).toBe(0);
    expect(requests.some((url) => /\/js\/scene-[^/?]+\.js(?:\?|$)/.test(url))).toBe(false);
    await expect(page.locator('#contact-cta .contact-cta-media')).toBeVisible();
  });

  test('full mode adds an aria-hidden heat canvas after a lazy import', async ({ page }) => {
    const requests = [];
    page.on('request', (request) => requests.push(request.url()));
    await gotoFull(page);
    await waitForContactCta(page);

    const canvas = page.locator('canvas[data-scene="contact-cta"]');
    await expect(canvas).toHaveCount(1);
    await expect(canvas).toHaveAttribute('aria-hidden', 'true');
    expect(requests.some((url) => url.includes('/js/scene-contact-cta.js'))).toBe(true);
  });

  test('pointer activity raises heat while visible', async ({ page }) => {
    await gotoFull(page);
    await waitForContactCta(page);
    await scrollToProgress(page, 'contact-cta', 0);
    await expect.poll(() => page.evaluate(() => window.__clone.scenes['contact-cta'].pointerListening), {
      timeout: 5000,
    }).toBe(true);

    const rect = await page.locator('#contact-cta').boundingBox();
    const baseY = (rect?.y ?? 0) + (rect?.height ?? 0) * 0.65;
    const baseX = (rect?.x ?? 0) + (rect?.width ?? 0) * 0.5;
    await page.mouse.move(baseX, baseY);
    for (let i = 0; i < 18; i += 1) {
      await page.mouse.move(baseX + (i % 2 === 0 ? 180 : -180), baseY - i * 6);
    }
    await waitForRaf(page, 20);

    const state = await page.evaluate(() => {
      const scene = window.__clone.scenes['contact-cta'];
      return { pointerListening: scene.pointerListening, heatMax: scene.heatMax, frameCount: scene.frameCount };
    });
    expect(state.pointerListening).toBe(true);
    expect(state.frameCount).toBeGreaterThan(0);
    expect(state.heatMax).toBeGreaterThan(0);
  });
});