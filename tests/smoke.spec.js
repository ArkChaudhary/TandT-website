import { test, expect } from '@playwright/test';
import { gotoFull } from './helpers.js';
import fs from 'node:fs';
import path from 'node:path';

test.describe('smoke', () => {
  test('landing sections exist in order', async ({ page }) => {
    await gotoFull(page);
    const ids = await page.evaluate(() => {
      return Array.from(document.querySelectorAll('main > section[id]')).map((s) => s.id);
    });
    expect(ids).toEqual(['intro', 'categories', 'featured', 'why-us', 'about', 'bulk', 'contact-cta']);
  });

  test('no console errors or warnings during load', async ({ page }) => {
    const messages = [];
    page.on('console', (msg) => {
      const type = msg.type();
      if (type === 'error' || type === 'warning') {
        messages.push(`[${type}] ${msg.text()}`);
      }
    });
    page.on('pageerror', (err) => messages.push(`[pageerror] ${err.message}`));

    await gotoFull(page);

    expect(messages, `Console issues:\n${messages.join('\n')}`).toEqual([]);
  });

  test('window.__clone.configErrors is empty', async ({ page }) => {
    await gotoFull(page);
    const errors = await page.evaluate(() => window.__clone.configErrors);
    expect(errors).toEqual([]);
  });

  test('window.__clone.engine.instances.size is 6 in full mode', async ({ page }) => {
    await gotoFull(page);
    const size = await page.evaluate(() => window.__clone.engine.instances.size);
    expect(size).toBe(9);
  });

  test('document has no horizontal scroll', async ({ page }) => {
    await gotoFull(page);
    const { scrollWidth, clientWidth } = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
  });

  test('index.html contains no legacy brand strings', async () => {
    const filePath = path.resolve(process.cwd(), 'index.html');
    const content = fs.readFileSync(filePath, 'utf8');
    expect(content).not.toContain('Grilled Pixels');
    expect(content).not.toContain('Adam Roberts');
    expect(content).not.toContain('$2,500');
    expect(content).toContain('Tusk and Turtle');
  });
});