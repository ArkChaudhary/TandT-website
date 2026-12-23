import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { gotoFull, scrollToProgress, waitForRaf } from './helpers.js';

const CONFIG_DIR = path.resolve(process.cwd(), 'public/config/animations');
const featuredConfig = JSON.parse(fs.readFileSync(path.join(CONFIG_DIR, 'featured.json'), 'utf8'));

function requireDesktop(page) {
  test.skip(page.viewportSize().width !== 1440, 'desktop geometry check');
}

test.describe('animation values (redesigned)', () => {
  test('category cards become visible at settle progress', async ({ page }) => {
    await gotoFull(page);
    await scrollToProgress(page, 'categories', 0.9);
    const visible = await page.evaluate(() => {
      return Array.from(document.querySelectorAll('.category-tile')).filter((el) => {
        const r = el.getBoundingClientRect();
        return getComputedStyle(el).opacity > 0.9 && r.width > 20 && r.height > 20;
      }).length;
    });
    expect(visible).toBeGreaterThanOrEqual(7);
  });

  test('featured cards become visible at settle progress', async ({ page }) => {
    await gotoFull(page);
    await scrollToProgress(page, 'featured', 1);
    const visible = await page.evaluate(() => {
      return Array.from(document.querySelectorAll('.featured-card')).filter((el) => {
        const r = el.getBoundingClientRect();
        return getComputedStyle(el).opacity > 0.9 && r.width > 20 && r.height > 20;
      }).length;
    });
    expect(visible).toBeGreaterThanOrEqual(6);
  });

  test('featured lines config is present and non-orbit', async () => {
    const lines = featuredConfig.animations.find((a) => a.id === 'featured-lines');
    expect(lines).toBeTruthy();
    expect(lines.type).toBe('stages');
  });
});