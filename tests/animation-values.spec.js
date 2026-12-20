import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { gotoFull, scrollToProgress, waitForRaf } from './helpers.js';

const CONFIG_DIR = path.resolve(process.cwd(), 'public/config/animations');
const solutionConfig = JSON.parse(fs.readFileSync(path.join(CONFIG_DIR, 'solution.json'), 'utf8'));
const problemConfig = JSON.parse(fs.readFileSync(path.join(CONFIG_DIR, 'problem.json'), 'utf8'));

const solutionCards = solutionConfig.animations.find((a) => a.id === 'solution-cards');
const problemCards = problemConfig.animations.find((a) => a.id === 'problem-cards');
const problemWords = problemConfig.animations.find((a) => a.id === 'problem-words');

function requireDesktop(page) {
  test.skip(page.viewportSize().width !== 1440, 'desktop geometry check');
}

function matrixParts(transform) {
  if (!transform || transform === 'none') return [1, 0, 0, 1, 0, 0];
  const match = transform.match(/matrix3d\(([^)]+)\)/) || transform.match(/matrix\(([^)]+)\)/);
  if (!match) return [1, 0, 0, 1, 0, 0];
  return match[1].split(',').map((part) => Number(part.trim()));
}

function translateX(transform) {
  const values = matrixParts(transform);
  return values.length === 16 ? values[12] : values[4];
}

async function orbitTranslateX(page, index = 0) {
  const transform = await transformOf(page, '.solution-card', index);
  const width = await page.evaluate((i) => document.querySelectorAll('.solution-card')[i].offsetWidth, index);
  // GSAP combines x with xPercent:-50, so the matrix translation includes -w/2.
  return translateX(transform) + width / 2;
}

function translateY(transform) {
  const values = matrixParts(transform);
  return values.length === 16 ? values[13] : values[5];
}

function scaleX(transform) {
  return matrixParts(transform)[0];
}

async function transformOf(page, selector, index = 0) {
  return page.evaluate(({ selector, index }) => {
    const el = document.querySelectorAll(selector)[index];
    if (!el) throw new Error(`Element not found: ${selector}[${index}]`);
    return getComputedStyle(el).transform;
  }, { selector, index });
}

async function readConfig(name) {
  return JSON.parse(fs.readFileSync(path.join(CONFIG_DIR, name), 'utf8'));
}

async function routeJson(page, pattern, data) {
  await page.route(pattern, (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify(data),
  }));
}

async function bootWithConfigError(page) {
  await page.goto('/?motion=1');
  await page.waitForFunction(() => window.__clone !== undefined);
  await page.waitForFunction(() => !document.getElementById('loader'), null, { timeout: 5000 });
}

test.describe('animation values and engine contract', () => {
  test('problem words reveal only inside trigger.window [0, 0.28]', async ({ page }) => {
    requireDesktop(page);
    await gotoFull(page);

    await scrollToProgress(page, 'problem', 0);
    const atStart = await page.evaluate(() => Array.from(
      document.querySelectorAll('[data-anim="problem-words"] > div')
    ).map((el) => Number(getComputedStyle(el).opacity)));
    expect(atStart.length).toBeGreaterThan(0);
    expect(atStart.every((value) => value === 0)).toBe(true);

    await scrollToProgress(page, 'problem', 0.28);
    const atEnd = await page.evaluate(() => Array.from(
      document.querySelectorAll('[data-anim="problem-words"] > div')
    ).map((el) => Number(getComputedStyle(el).opacity)));
    expect(atEnd.every((value) => value === 1)).toBe(true);

    // With the exact .backup formula (window 0.28/n) and 18 split words,
    // p=0.14 is the boundary where word 9 starts: it is still 0 there. A tiny
    // step into that word's ramp is where a partial opacity must exist.
    await scrollToProgress(page, 'problem', 0.144);
    const partial = await page.evaluate(() => Array.from(
      document.querySelectorAll('[data-anim="problem-words"] > div')
    ).map((el) => Number(getComputedStyle(el).opacity)));
    expect(partial.some((value) => value > 0 && value < 1)).toBe(true);
    expect(problemWords.trigger.window).toEqual([0, 0.28]);
    expect(problemWords.wordRamp).toBe(0.62);
    expect(problemWords.estimated).toBe(false);
  });

  test('problem wrapper holds blur/scale until 0.66 and reaches the A-06 values at 0.86', async ({ page }) => {
    requireDesktop(page);
    await gotoFull(page);

    const read = () => page.evaluate(() => {
      const el = document.querySelector('[data-anim="problem-wrapper"]');
      const style = getComputedStyle(el);
      return {
        opacity: Number(style.opacity),
        filter: style.filter,
        transform: style.transform,
      };
    });

    await scrollToProgress(page, 'problem', 0.5);
    const held = await read();
    expect(held.opacity).toBe(1);
    expect(['none', 'blur(0px)']).toContain(held.filter);
    expect(scaleX(held.transform)).toBeCloseTo(1, 3);

    await scrollToProgress(page, 'problem', 0.86);
    const blurred = await read();
    expect(blurred.filter).toBe('blur(18px)');
    expect(scaleX(blurred.transform)).toBeCloseTo(0.97, 3);
    expect(blurred.opacity).toBeCloseTo(1, 3);

    const wrapper = problemConfig.animations.find((a) => a.id === 'problem-wrapper');
    expect(wrapper.stages.find((stage) => stage.id === 'gone').estimated).toBe(true);
  });

  test('solution lines use transformPerspective and produce a matrix3d roll', async ({ page }) => {
    requireDesktop(page);
    await gotoFull(page);
    await scrollToProgress(page, 'solution', 0.1);

    const transform = await transformOf(page, '.solution-line');
    expect(transform).toMatch(/^matrix3d\(/);
    const perspectiveZ = matrixParts(transform)[14];
    expect(perspectiveZ).toBeGreaterThan(0);

    const lineConfig = solutionConfig.animations.find((a) => a.id === 'solution-lines');
    expect(lineConfig.trigger.window).toEqual([0, 0.52]);
    expect(lineConfig.stages[0].values.transformPerspective).toBe('roll:radius');
  });

  test('solution cards follow the exact staggered orbit formula', async ({ page }) => {
    requireDesktop(page);
    await gotoFull(page);

    const orbit = solutionCards.orbit;
    const count = await page.locator('.solution-card').count();
    expect(count).toBe(12);
    const span = 1 + (count - 1) * orbit.stagger;
    const startFor = (index) => orbit.window[0]
      + ((orbit.stagger * index) / span) * (orbit.window[1] - orbit.window[0]);
    const midFor = (index) => orbit.window[0]
      + (((0.5 + orbit.stagger * index) / span)) * (orbit.window[1] - orbit.window[0]);

    expect(startFor(0)).not.toBeCloseTo(startFor(1), 6);
    expect(startFor(11)).toBeGreaterThan(startFor(0));

    await scrollToProgress(page, 'solution', 0);
    const atStart = await page.evaluate(() => Array.from(document.querySelectorAll('.solution-card'))
      .map((el) => ({
        x: getComputedStyle(el).transform,
        offset: el.offsetWidth / 2,
        opacity: Number(getComputedStyle(el).opacity),
      })));
    for (const card of atStart.filter((item) => item.opacity > 0)) {
      expect(Math.abs(translateX(card.x) + card.offset)).toBeLessThanOrEqual(1);
    }

    await scrollToProgress(page, 'solution', 1);
    const atEnd = await page.evaluate(() => Array.from(document.querySelectorAll('.solution-card'))
      .map((el) => ({
        x: getComputedStyle(el).transform,
        offset: el.offsetWidth / 2,
        opacity: Number(getComputedStyle(el).opacity),
      })));
    for (const card of atEnd.filter((item) => item.opacity > 0)) {
      expect(Math.abs(translateX(card.x) + card.offset)).toBeLessThanOrEqual(1);
    }

    const viewportWidth = page.viewportSize().width;
    // At local=0.5, sin(pi*0.5)^xPower is 1, so x equals the raw amplitude.
    const amplitude = Math.min(orbit.xRatio * viewportWidth, orbit.xMax);
    for (const index of [0, 1]) {
      await scrollToProgress(page, 'solution', midFor(index));
      const x = await orbitTranslateX(page, index);
      const opacity = await page.evaluate((i) => Number(getComputedStyle(
        document.querySelectorAll('.solution-card')[i]
      ).opacity), index);
      expect(opacity).toBe(1);
      const sign = index % 2 === 0 ? -1 : 1;
      expect(x).toBeCloseTo(sign * amplitude, 1);
    }
  });

  test('lazy xVw and orbit x recompute after a viewport resize', async ({ page }) => {
    requireDesktop(page);
    await gotoFull(page);

    // p=0.14 is inside the first problem-card segment, where xVw is non-zero.
    // (At p=0.5 the card is in its hold segment with x=0 at every width.)
    await scrollToProgress(page, 'problem', 0.14);
    const problemBefore = await transformOf(page, '.problem-card');
    const expectedBefore = (problemCards.stages[0].values.xVw / 100)
      * (1 - 0.14 / problemCards.stages[1].progress) * 1440;
    expect(Math.abs(translateX(problemBefore) - expectedBefore)).toBeLessThanOrEqual(1);

    const orbit = solutionCards.orbit;
    const count = 12;
    const span = 1 + (count - 1) * orbit.stagger;
    const mid = orbit.window[0] + (0.5 / span) * (orbit.window[1] - orbit.window[0]);
    await scrollToProgress(page, 'solution', mid);
    const orbitBefore = await orbitTranslateX(page);
    expect(orbitBefore).toBeCloseTo(-Math.min(orbit.xRatio * 1440, orbit.xMax), 1);

    await page.setViewportSize({ width: 1920, height: 900 });
    await waitForRaf(page, 3);
    await page.waitForTimeout(400);
    await scrollToProgress(page, 'problem', 0.14);
    const problemAfter = await transformOf(page, '.problem-card');
    const expectedAfter = (problemCards.stages[0].values.xVw / 100)
      * (1 - 0.14 / problemCards.stages[1].progress) * 1920;
    expect(Math.abs(translateX(problemAfter) - expectedAfter)).toBeLessThanOrEqual(1);

    await scrollToProgress(page, 'solution', mid);
    const orbitAfter = await orbitTranslateX(page);
    expect(orbitAfter).toBeCloseTo(-Math.min(orbit.xRatio * 1920, orbit.xMax), 1);
  });

  test('scrubbed values match going forward and backward', async ({ page }) => {
    requireDesktop(page);
    await gotoFull(page);

    await scrollToProgress(page, 'problem', 0.14);
    await scrollToProgress(page, 'problem', 0.35);
    const forward = await transformOf(page, '.problem-card');

    await scrollToProgress(page, 'problem', 0.8);
    await scrollToProgress(page, 'problem', 0.35);
    const backward = await transformOf(page, '.problem-card');

    expect(Math.abs(translateX(forward) - translateX(backward))).toBeLessThanOrEqual(0.5);
    expect(Math.abs(translateY(forward) - translateY(backward))).toBeLessThanOrEqual(0.5);
  });

  test('a missing section id is a config error naming path and field', async ({ page }) => {
    const config = await readConfig('intro.json');
    config.section = 'section-that-does-not-exist';
    await routeJson(page, '**/config/animations/intro.json', config);

    const messages = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') messages.push(msg.text());
    });
    await bootWithConfigError(page);

    const errors = await page.evaluate(() => window.__clone.configErrors);
    expect(errors.some((message) => message.includes('/config/animations/intro.json /section'))).toBe(true);
    expect(messages.some((message) => message.includes('section-that-does-not-exist'))).toBe(true);
  });

  test('duplicate animation ids across files are a config error', async ({ page }) => {
    const intro = await readConfig('intro.json');
    const problem = await readConfig('problem.json');
    intro.animations[0].id = 'duplicate-check';
    problem.animations[0].id = 'duplicate-check';
    await routeJson(page, '**/config/animations/intro.json', intro);
    await routeJson(page, '**/config/animations/problem.json', problem);
    await bootWithConfigError(page);

    const errors = await page.evaluate(() => window.__clone.configErrors);
    expect(errors.some((message) => message.includes('duplicate animation id "duplicate-check"'))).toBe(true);
    expect(errors.some((message) => message.includes('/config/animations/problem.json /animations/0/id'))).toBe(true);
  });

  test('a selector with no match is a warning naming id and selector', async ({ page }) => {
    const config = await readConfig('intro.json');
    config.animations[0].target = "[data-anim='not-in-the-dom']";
    await routeJson(page, '**/config/animations/intro.json', config);
    await bootWithConfigError(page);

    const warnings = await page.evaluate(() => window.__clone.configWarnings);
    expect(warnings.some((message) => (
      message.includes('/animations/0/target')
      && message.includes('intro-hero-fade')
      && message.includes('not-in-the-dom')
    ))).toBe(true);
  });

  test('type: stages without stages fails schema validation', async ({ page }) => {
    const config = await readConfig('intro.json');
    config.animations[0].type = 'stages';
    delete config.animations[0].stages;
    await routeJson(page, '**/config/animations/intro.json', config);
    await bootWithConfigError(page);

    const errors = await page.evaluate(() => window.__clone.configErrors);
    expect(errors.some((message) => (
      message.includes('/config/animations/intro.json /animations/0')
      && message.includes("must have required property 'stages'")
    ))).toBe(true);
  });
});
