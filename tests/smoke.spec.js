import { test, expect } from '@playwright/test';
import { gotoFull } from './helpers.js';
import fs from 'node:fs';
import path from 'node:path';

test.describe('smoke', () => {
  test('all six sections exist in order', async ({ page }) => {
    await gotoFull(page);
    const ids = await page.evaluate(() => {
      return Array.from(document.querySelectorAll('main > section[id]')).map((s) => s.id);
    });
    expect(ids).toEqual(['intro', 'problem', 'solution', 'investment', 'why-me', 'get-started']);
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

  test('window.__clone.engine.instances.size is 9 in full mode', async ({ page }) => {
    await gotoFull(page);
    const size = await page.evaluate(() => window.__clone.engine.instances.size);
    // R5 replaced the two odd/even card animations with one orbit animation.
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

  test('index.html contains no mojibake byte sequence (D-24 guard)', async () => {
    // Guards against the reported C3 A2 E2 82 AC ("â€") mojibake sequence.
    const filePath = path.resolve(process.cwd(), 'index.html');
    const content = fs.readFileSync(filePath, 'utf8');
    expect(content).not.toContain('\u00E2\u20AC'); // "â€" as decoded chars (mojibake prefix)
    // Also verify the intended characters are present.
    expect(content).toContain('Tusk and Turtle - Everyday essentials');
    expect(content).toContain('Tusk <span class="brand-amp">&amp;</span> Turtle');
    expect(content).toContain('store\u2019s needs');
    expect(content).toContain('you\u2019ll receive');
  });
});
