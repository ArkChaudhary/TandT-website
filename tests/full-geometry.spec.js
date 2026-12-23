import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { gotoFull, scrollToProgress } from './helpers.js';

const SIX_VIEWPORTS = [
  { label: '1920x1080', width: 1920, height: 1080 },
  { label: '1440x900', width: 1440, height: 900 },
  { label: '1366x768', width: 1366, height: 768 },
  { label: '1280x720', width: 1280, height: 720 },
  { label: '768x1024', width: 768, height: 1024 },
  { label: '390x844', width: 390, height: 844 },
];

test.describe('Landing layout geometry', () => {
  test.setTimeout(300000);

  test('no visible horizontal overflow at required viewports', async ({ page }) => {
    const failures = [];
    for (const size of SIX_VIEWPORTS) {
      await page.setViewportSize({ width: size.width, height: size.height });
      await gotoFull(page);
      const overflow = await page.evaluate(() => {
        const viewportWidth = document.documentElement.clientWidth;
        const isVisible = (el) => {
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
        return Array.from(document.querySelectorAll('body *'))
          .filter((el) => isVisible(el) && !clippedByAncestor(el))
          .map((el) => ({ rect: el.getBoundingClientRect(), tag: el.tagName.toLowerCase(), cls: (el.className && el.className.toString ? el.className.toString() : '').slice(0, 60) }))
          .filter(({ rect }) => rect.width > 0 && rect.height > 0 && (rect.right > viewportWidth + 2 || rect.left < -2))
          .slice(0, 8)
          .map(({ tag, cls, rect }) => `${tag}.${cls} left=${rect.left.toFixed(1)} right=${rect.right.toFixed(1)}`);
      });
      if (overflow.length) failures.push(`${size.label}: ${overflow.join(' | ')}`);
    }
    expect(failures, failures.join('\n')).toEqual([]);
  });

  test('featured cards remain inside viewport and clickable after settling', async ({ page }) => {
    for (const size of SIX_VIEWPORTS) {
      await page.setViewportSize({ width: size.width, height: size.height });
      await gotoFull(page);
      await scrollToProgress(page, 'featured', 1);
      const bad = await page.evaluate((label) => {
        const viewportWidth = document.documentElement.clientWidth;
        return Array.from(document.querySelectorAll('.featured-card')).slice(0, 6).map((card, index) => {
          const r = card.getBoundingClientRect();
          const style = getComputedStyle(card);
          const visible = Number(style.opacity) > 0.9 && r.width > 20 && r.height > 20;
          const inside = r.left >= -2 && r.right <= viewportWidth + 2;
          return { label, index, visible, inside, left: r.left, right: r.right, width: r.width, opacity: style.opacity };
        }).filter((item) => !item.visible || !item.inside);
      }, size.label);
      expect(bad, JSON.stringify(bad)).toEqual([]);
    }
  });

  test('primary CTAs are keyboard focusable', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await gotoFull(page);
    const hrefs = ['/shop/', '/bulk-orders/', '/contact/'];
    for (const href of hrefs) {
      const locator = page.locator(`a[href="${href}"]`).first();
      await expect(locator, href).toBeVisible();
      await locator.focus();
      await expect(locator, href).toBeFocused();
    }
  });
});