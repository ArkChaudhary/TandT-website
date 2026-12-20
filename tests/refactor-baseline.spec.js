import { test, expect } from '@playwright/test';
import { gotoFull, gotoMotion, scrollToProgress, waitForRaf } from './helpers.js';

const SECTIONS = [
  { id: 'intro', full: [0, 0.2] },
  { id: 'problem', full: [0.2, 0.5] },
  { id: 'solution', full: [0.5, 0.7] },
  { id: 'investment', full: [0.5] },
  { id: 'why-me', full: [0.5] },
  { id: 'get-started', full: [0.5] },
];

test.describe('refactor baseline (S1 safety net)', () => {
  test.skip(({ viewport }) => viewport?.width === 768, 'baseline only at 390x844 and 1440x900');

  test('static mode section screenshots', async ({ page }, testInfo) => {
    await gotoMotion(page, { motion: '0' });
    for (const section of SECTIONS) {
      await expect(page.locator(`#${section.id}`)).toHaveScreenshot(
        `${section.id}-static-${testInfo.project.name}.png`,
        { mask: [page.locator('canvas')], animations: 'disabled' }
      );
    }
  });

  test('full mode section screenshots at fixed progress', async ({ page }, testInfo) => {
    for (const section of SECTIONS) {
      for (const progress of section.full) {
        await gotoFull(page);
        await scrollToProgress(page, section.id, progress);
        await waitForRaf(page, 4);
        const label = String(progress).replace('.', '');
        await expect(page.locator(`#${section.id}`)).toHaveScreenshot(
          `${section.id}-full-p${label}-${testInfo.project.name}.png`,
          { mask: [page.locator('canvas')], animations: 'disabled' }
        );
      }
    }
  });
});
