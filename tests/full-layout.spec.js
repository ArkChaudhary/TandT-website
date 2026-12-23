import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { gotoFull, scrollToProgress } from './helpers.js';

const SCREENSHOT_DIR = path.resolve(process.cwd(), 'docs/clone-screenshots/full');

async function waitForIntroPosterSettled(page) {
  await page.waitForFunction(() => {
    const img = document.querySelector('.intro-media img, .intro-media canvas, .intro-poster');
    return Boolean(img);
  });
}

test.describe('full-motion layout (redesigned)', () => {
  test('intro media fills the viewport behind heading at p=0', async ({ page }) => {
    await gotoFull(page);
    await waitForIntroPosterSettled(page);
    await scrollToProgress(page, 'intro', 0);

    const metrics = await page.evaluate(() => {
      const media = document.querySelector('.intro-media').getBoundingClientRect();
      const heading = document.querySelector('.intro-inner h1').getBoundingClientRect();
      return {
        media: { left: media.left, top: media.top, width: media.width, height: media.height },
        headingCentre: heading.left + heading.width / 2,
        viewport: { width: window.innerWidth, height: window.innerHeight },
        motion: document.documentElement.dataset.motion,
      };
    });

    expect(metrics.motion).toBe('full');
    expect(Math.abs(metrics.media.left)).toBeLessThanOrEqual(2);
    expect(Math.abs(metrics.media.top)).toBeLessThanOrEqual(2);
    expect(Math.abs(metrics.media.width - metrics.viewport.width)).toBeLessThanOrEqual(2);
    expect(Math.abs(metrics.media.height - metrics.viewport.height)).toBeLessThanOrEqual(2);
    expect(Math.abs(metrics.headingCentre - metrics.viewport.width / 2)).toBeLessThan(metrics.viewport.width);
  });

  test('featured cards stay inside viewport on mobile', async ({ page }) => {
    test.skip(page.viewportSize().width !== 390, 'mobile breakpoint only');
    await gotoFull(page);
    await scrollToProgress(page, 'featured', 1);
    const cards = await page.evaluate(() => {
      const vw = window.innerWidth;
      return Array.from(document.querySelectorAll('.featured-card')).slice(0, 6).map((card) => {
        const r = card.getBoundingClientRect();
        return { left: r.left, right: r.right, width: r.width, opacity: getComputedStyle(card).opacity, vw };
      });
    });
    for (const card of cards) {
      expect(card.width).toBeLessThanOrEqual(card.vw + 2);
      expect(card.left).toBeGreaterThanOrEqual(-2);
      expect(card.right).toBeLessThanOrEqual(card.vw + 2);
      expect(Number(card.opacity)).toBeGreaterThan(0.5);
    }
  });

  test('no horizontal scroll', async ({ page }) => {
    await gotoFull(page);
    await waitForIntroPosterSettled(page);
    const metrics = await page.evaluate(() => {
      const viewportWidth = document.documentElement.clientWidth;
      const effectivelyVisible = (el) => {
        for (let node = el; node && node !== document.documentElement; node = node.parentElement) {
          const style = getComputedStyle(node);
          if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false;
        }
        return true;
      };
      const clippedByAncestor = (el) => {
        const rect = el.getBoundingClientRect();
        for (let node = el.parentElement; node && node !== document.documentElement; node = node.parentElement) {
          const style = getComputedStyle(node);
          if (!['hidden', 'clip'].includes(style.overflowX) && !['hidden', 'clip'].includes(style.overflow)) continue;
          const box = node.getBoundingClientRect();
          if (rect.right > box.right + 1 || rect.left < box.left - 1) return true;
        }
        return false;
      };
      const overflow = [];
      for (const el of document.querySelectorAll('body *')) {
        if (!effectivelyVisible(el) || clippedByAncestor(el)) continue;
        const rect = el.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) continue;
        if (rect.right > viewportWidth + 2 || rect.left < -2) overflow.push(String(el.className || el.tagName).slice(0, 60));
      }
      return { scrollWidth: document.documentElement.scrollWidth, viewportWidth, overflow };
    });
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.viewportWidth + 2);
    expect(metrics.overflow).toEqual([]);
  });

  test('save full-mode screenshots at this viewport', async ({ page }) => {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
    await gotoFull(page);
    await waitForIntroPosterSettled(page);
    const size = page.viewportSize();
    const prefix = `${size.width}x${size.height}`;

    await scrollToProgress(page, 'intro', 0);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, `${prefix}-intro-p0.png`) });
    await scrollToProgress(page, 'featured', 1);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, `${prefix}-featured-p1.png`) });
  });
});