import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { gotoFull, scrollToProgress } from './helpers.js';

const SCREENSHOT_DIR = path.resolve(process.cwd(), 'docs/clone-screenshots/full');

// The intro poster has a 1.2s load tween (scale 1.08 -> 1). Wait for its final
// transform before measuring boxes, otherwise a running tween skews the result.
async function waitForIntroPosterSettled(page) {
  await page.waitForFunction(() => {
    const img = document.querySelector('.intro-media img');
    if (!img) return false;
    const transform = getComputedStyle(img).transform;
    return transform === 'none' || transform === 'matrix(1, 0, 0, 1, 0, 0)';
  });
}

test.describe('full-motion layout', () => {
  test('intro poster fills the viewport behind a centred heading at p=0', async ({ page }) => {
    await gotoFull(page);
    await waitForIntroPosterSettled(page);
    await scrollToProgress(page, 'intro', 0);

    const metrics = await page.evaluate(() => {
      const img = document.querySelector('.intro-media img').getBoundingClientRect();
      const heading = document.querySelector('.intro-inner h1').getBoundingClientRect();
      return {
        img: { left: img.left, top: img.top, width: img.width, height: img.height },
        headingCentre: heading.left + heading.width / 2,
        viewport: { width: window.innerWidth, height: window.innerHeight },
        motion: document.documentElement.dataset.motion,
      };
    });

    expect(metrics.motion).toBe('full');
    expect(Math.abs(metrics.img.left)).toBeLessThanOrEqual(2);
    expect(Math.abs(metrics.img.top)).toBeLessThanOrEqual(2);
    expect(Math.abs(metrics.img.width - metrics.viewport.width)).toBeLessThanOrEqual(2);
    expect(Math.abs(metrics.img.height - metrics.viewport.height)).toBeLessThanOrEqual(2);
    expect(Math.abs(metrics.headingCentre - metrics.viewport.width / 2)).toBeLessThanOrEqual(2);
  });

  test('mobile solution cards stay pinned, visible and inside the viewport', async ({ page }) => {
    test.skip(page.viewportSize().width !== 390, 'mobile breakpoint only');
    await gotoFull(page);

    const positions = await page.evaluate(() => ({
      cards: Array.from(document.querySelectorAll('.solution-card')).map((el) => getComputedStyle(el).position),
      container: getComputedStyle(document.querySelector('.solution-cards')).position,
    }));
    expect(positions.container, 'cards container stays pinned').toBe('absolute');
    expect(positions.cards, 'cards stay absolutely positioned in the pinned box').toEqual(
      Array.from({ length: 12 }).fill('absolute')
    );

    const samples = [];
    let anyFullyVisible = false;
    for (const p of [0.5, 0.6, 0.7, 0.8, 0.9]) {
      await scrollToProgress(page, 'solution', p);
      const sample = await page.evaluate(() => {
        const header = document.querySelector('.site-header').getBoundingClientRect();
        const cards = Array.from(document.querySelectorAll('.solution-card'));
        return {
          headerBottom: header.bottom,
          viewportWidth: window.innerWidth,
          viewportHeight: window.innerHeight,
          cards: cards.map((card) => {
            const rect = card.getBoundingClientRect();
            const opacity = Number(getComputedStyle(card).opacity);
            return {
              left: rect.left,
              right: rect.right,
              top: rect.top,
              bottom: rect.bottom,
              width: rect.width,
              opacity,
            };
          }),
        };
      });
      for (const card of sample.cards) {
        expect(card.width, 'card must not be wider than the viewport').toBeLessThanOrEqual(sample.viewportWidth + 2);
      }
      if (sample.cards.some((card) => (
        card.opacity > 0.5
        && card.top >= sample.headerBottom
        && card.bottom <= sample.viewportHeight
        && card.left >= 0
        && card.right <= sample.viewportWidth
      ))) {
        anyFullyVisible = true;
      }
      samples.push(p);
    }
    expect(samples).toEqual([0.5, 0.6, 0.7, 0.8, 0.9]);
    expect(anyFullyVisible, 'at least one card fully inside viewport below header').toBe(true);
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
      // The pinned solution box intentionally clips orbiting cards (matching
      // the reference overflow:hidden). Such clipped boxes are not overflow.
      const clippedByAncestor = (el) => {
        const rect = el.getBoundingClientRect();
        for (let node = el.parentElement; node && node !== document.documentElement; node = node.parentElement) {
          const style = getComputedStyle(node);
          if (!['hidden', 'clip'].includes(style.overflowX)) continue;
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
        if (rect.right > viewportWidth + 1) overflow.push(String(el.className || el.tagName));
      }
      return {
        scrollWidth: document.documentElement.scrollWidth,
        viewportWidth,
        overflow,
      };
    });
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.viewportWidth);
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
    await scrollToProgress(page, 'intro', 0.2);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, `${prefix}-intro-p0.2.png`) });

    for (const p of [0.5, 0.7, 0.9]) {
      await scrollToProgress(page, 'solution', p);
      const file = path.join(SCREENSHOT_DIR, `${prefix}-solution-p${p}.png`);
      await page.screenshot({ path: file });
      expect(fs.existsSync(file), `${file} written`).toBe(true);
    }
  });
});
