import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { gotoFull, scrollToProgress } from './helpers.js';

const SIX_VIEWPORTS = [
  { label: '1920x1080', width: 1920, height: 1080 },
  { label: '1440x900', width: 1440, height: 900 },
  { label: '1366x650', width: 1366, height: 650 },
  { label: '1280x600', width: 1280, height: 600 },
  { label: '768x1024', width: 768, height: 1024 },
  { label: '390x844', width: 390, height: 844 },
];

const SHOT_VIEWPORTS = SIX_VIEWPORTS.filter((size) => ['1440x900', '1366x650', '390x844'].includes(size.label));
const SHOT_DIR = path.resolve(process.cwd(), 'docs/clone-screenshots/full');

function progressRange(from, to, step) {
  const out = [];
  for (let i = 0; i <= Math.round((to - from) / step); i += 1) out.push(Number((from + i * step).toFixed(2)));
  return out;
}

test.describe('V1 full-mode geometry', () => {
  test.setTimeout(300000);

  test('problem heading lines stay below the header and above the viewport bottom at all six viewports', async ({ page }) => {
    const failures = [];
    for (const size of SIX_VIEWPORTS) {
      await page.setViewportSize({ width: size.width, height: size.height });
      await gotoFull(page);
      for (const p of progressRange(0.05, 0.6, 0.05)) {
        await scrollToProgress(page, 'problem', p);
        const sample = await page.evaluate(() => {
          const headerBottom = document.querySelector('.site-header').getBoundingClientRect().bottom;
          const heading = document.querySelector('#problem-title');
          const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
          const lines = [];
          let node;
          while ((node = walker.nextNode())) {
            if (!node.textContent.trim()) continue;
            const range = document.createRange();
            range.selectNodeContents(node);
            for (const rect of range.getClientRects()) {
              if (rect.width > 0 && rect.height > 0) lines.push({ top: rect.top, bottom: rect.bottom });
            }
          }
          return { headerBottom, viewportHeight: window.innerHeight, lines };
        });
        expect(sample.lines.length, `heading text rects at ${size.label} p=${p}`).toBeGreaterThan(0);
        for (const line of sample.lines) {
          if (line.top < sample.headerBottom - 0.5 || line.bottom > sample.viewportHeight + 0.5) {
            failures.push({ viewport: size.label, p, headerBottom: sample.headerBottom, line });
          }
        }
      }
    }
    expect(failures, 'heading lines outside the allowed vertical band').toEqual([]);
  });

  test('solution cards stay inside the viewport and are not clipped at all six viewports', async ({ page }, testInfo) => {
    const boundsFailures = [];
    const probeFailures = [];
    let ancestorAudit = null;
    for (const size of SIX_VIEWPORTS) {
      await page.setViewportSize({ width: size.width, height: size.height });
      await gotoFull(page);
      for (const p of progressRange(0.3, 0.95, 0.05)) {
        await scrollToProgress(page, 'solution', p);
        const sample = await page.evaluate(() => {
          const headerBottom = document.querySelector('.site-header').getBoundingClientRect().bottom;
          const viewport = { width: window.innerWidth, height: window.innerHeight };
          const cards = Array.from(document.querySelectorAll('.solution-card'));
          const bounds = cards.map((card, index) => {
            const rect = card.getBoundingClientRect();
            return { index, left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom, opacity: Number(getComputedStyle(card).opacity) };
          });
          const probes = [];
          for (const { index, opacity } of bounds) {
            if (opacity <= 0.9) continue;
            const card = cards[index];
            const rect = card.getBoundingClientRect();
            const centreX = (rect.left + rect.right) / 2;
            const centreY = (rect.top + rect.bottom) / 2;
            const ownedAt = (x, y) => document.elementsFromPoint(x, y).some((node) => node === card || card.contains(node));
            let rightEdge = centreX;
            for (let x = centreX; x <= rect.right + 20; x += 2) {
              if (!ownedAt(x, centreY)) break;
              rightEdge = x;
            }
            let leftEdge = centreX;
            for (let x = centreX; x >= rect.left - 20; x -= 2) {
              if (!ownedAt(x, centreY)) break;
              leftEdge = x;
            }
            const points = [
              ['left', leftEdge + 10, centreY],
              ['right', rightEdge - 10, centreY],
              ['centre', centreX, centreY],
            ];
            for (const [name, x, y] of points) {
              const inViewport = x >= 0 && x <= viewport.width && y >= 0 && y <= viewport.height;
              const stack = inViewport ? document.elementsFromPoint(x, y) : [];
              const owned = stack.some((node) => node === card || card.contains(node));
              if (!owned) probes.push({ index, name, x: Math.round(x), y: Math.round(y), inViewport, stack: stack.slice(0, 3).map((node) => `${node.tagName.toLowerCase()}.${node.className || ''}`) });
            }
          }
          return { headerBottom, viewport, bounds, probes };
        });
        for (const card of sample.bounds) {
          if (card.opacity > 0.05 && (card.left < -0.5 || card.right > sample.viewport.width + 0.5)) {
            boundsFailures.push({ viewport: size.label, p, kind: 'horizontal', ...card });
          }
          if (card.opacity > 0.9 && card.top < sample.headerBottom - 0.5) {
            boundsFailures.push({ viewport: size.label, p, kind: 'below-header', headerBottom: sample.headerBottom, ...card });
          }
        }
        for (const probe of sample.probes) probeFailures.push({ viewport: size.label, p, ...probe });
        if (!ancestorAudit && size.label === '1440x900' && p === 0.7) {
          ancestorAudit = await page.evaluate(() => {
            const card = Array.from(document.querySelectorAll('.solution-card')).find((el) => Number(getComputedStyle(el).opacity) > 0.9);
            const found = [];
            let node = card?.parentElement;
            while (node && node !== document.documentElement) {
              const cs = getComputedStyle(node);
              const overflow = `${cs.overflowX}/${cs.overflowY}`;
              const background = cs.backgroundColor;
              const opaque = /^rgba?\([^)]*,\s*1\)$/.test(background) || background === 'rgb(5, 5, 5)';
              if (overflow !== 'visible/visible' || cs.clipPath !== 'none' || cs.maskImage !== 'none' || cs.filter !== 'none' || opaque) {
                found.push({ tag: node.tagName.toLowerCase(), className: String(node.className || ''), overflow, clipPath: cs.clipPath, mask: cs.maskImage, filter: cs.filter, background });
              }
              node = node.parentElement;
            }
            return found;
          });
        }
      }
    }
    testInfo.annotations.push({ type: 'solution-ancestor-audit', description: JSON.stringify(ancestorAudit) });
    expect(boundsFailures, 'cards outside the viewport or above the header').toEqual([]);
    expect(probeFailures, 'card interior points covered by another element').toEqual([]);
  });

  test('refresh V1 screenshots at the requested viewports and progress samples', async ({ page }) => {
    fs.mkdirSync(SHOT_DIR, { recursive: true });
    for (const size of SHOT_VIEWPORTS) {
      await page.setViewportSize({ width: size.width, height: size.height });
      await gotoFull(page);
      for (const p of [0.05, 0.2, 0.5]) {
        await scrollToProgress(page, 'problem', p);
        await page.screenshot({ path: path.join(SHOT_DIR, `problem-p${String(p).replace('.', '')}-${size.label}.png`) });
      }
      for (const p of progressRange(0.3, 0.9, 0.1)) {
        await scrollToProgress(page, 'solution', p);
        await page.screenshot({ path: path.join(SHOT_DIR, `solution-p${String(p).replace('.', '')}-${size.label}.png`) });
      }
    }
  });
});
