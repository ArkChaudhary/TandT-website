import { test, expect } from '@playwright/test';
import { gotoFull, gotoMotion, waitForRaf } from './helpers.js';

test.describe('navigation', () => {
  test('clicking The Solution scrolls, sets active/hash once, and adds one history entry', async ({ page }) => {
    await page.addInitScript(() => {
      window.__navCalls = { push: [], replace: [] };
      const wrap = (name) => {
        const original = history[name].bind(history);
        history[name] = (...args) => {
          window.__navCalls[name === 'pushState' ? 'push' : 'replace'].push(String(args[2] ?? ''));
          return original(...args);
        };
      };
      wrap('pushState');
      wrap('replaceState');
    });

    await gotoFull(page);
    const beforeLen = await page.evaluate(() => history.length);

    await page.click('.site-nav a[data-section="solution"]');
    await page.waitForFunction(() => window.location.hash === '#solution');
    await page.waitForFunction(() => {
      const section = document.getElementById('solution');
      return Math.abs(section.getBoundingClientRect().top) < 10;
    });

    const state = await page.evaluate(() => {
      const section = document.getElementById('solution');
      const rect = section.getBoundingClientRect();
      const active = Array.from(document.querySelectorAll('.site-nav a[data-section]'))
        .filter((a) => a.getAttribute('aria-current') === 'true')
        .map((a) => a.dataset.section);
      return {
        hash: window.location.hash,
        historyLength: history.length,
        active,
        top: rect.top,
        push: window.__navCalls.push,
        replace: window.__navCalls.replace,
      };
    });

    expect(state.hash).toBe('#solution');
    expect(state.active).toEqual(['solution']);
    expect(state.historyLength).toBe(beforeLen + 1);
    expect(Math.abs(state.top)).toBeLessThan(10);
    expect(state.push.filter((v) => v.endsWith('#solution'))).toHaveLength(1);
    expect(state.replace.filter((v) => v.endsWith('#solution'))).toHaveLength(0);
  });

  test('clicking the link for the current section does not add a history entry', async ({ page }) => {
    await gotoFull(page, '#solution');
    await page.waitForFunction(() => {
      const a = document.querySelector('.site-nav a[data-section="solution"]');
      return a && a.getAttribute('aria-current') === 'true';
    });
    const before = await page.evaluate(() => ({ len: history.length, hash: location.hash }));

    await page.click('.site-nav a[data-section="solution"]');
    await page.waitForTimeout(200);

    const after = await page.evaluate(() => ({ len: history.length, hash: location.hash }));
    expect(after.hash).toBe('#solution');
    expect(after.len).toBe(before.len);
  });

  test('Ctrl+click on a nav link is not intercepted', async ({ page }) => {
    await gotoFull(page);
    // The initial IntersectionObserver callback can replace the empty hash
    // with the active section a frame after the loader settles. Wait for that
    // initial state before taking the baseline, otherwise the assertion races
    // against normal navigation initialisation.
    await page.waitForFunction(() => location.hash !== '');
    const beforeHash = await page.evaluate(() => location.hash);

    const result = await page.evaluate(() => {
      const link = document.querySelector('.site-nav a[data-section="solution"]');
      const event = new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
        button: 0,
        ctrlKey: true,
      });
      const dispatched = link.dispatchEvent(event);
      return { dispatched, defaultPrevented: event.defaultPrevented, hash: location.hash };
    });

    expect(result.defaultPrevented).toBe(false);
    expect(result.hash).toBe(beforeHash);
  });

  test('skip link moves focus to #intro', async ({ page }) => {
    await gotoFull(page, '#solution');
    const skip = page.locator('.skip-link');
    await skip.focus();
    await expect(skip).toBeFocused();
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.activeElement?.id === 'intro');
    const focusedId = await page.evaluate(() => document.activeElement?.id || null);
    expect(focusedId).toBe('intro');
  });

  test('scrolling through sections updates aria-current in order without flicker', async ({ page }) => {
    await gotoFull(page);
    const sections = ['intro', 'problem', 'solution', 'investment', 'why-me', 'get-started'];

    // Build sample scroll positions across the whole page.
    const positions = await page.evaluate((sections) => {
      const maxY = document.documentElement.scrollHeight - window.innerHeight;
      const samples = [];
      for (let i = 0; i < 20; i++) samples.push((i / 19) * maxY);
      // also include section midpoints to ensure we visit each one
      for (const id of sections) {
        const el = document.getElementById(id);
        const top = el.offsetTop;
        const h = el.offsetHeight;
        samples.push(Math.min(maxY, top + Math.max(0, (h - window.innerHeight) / 2)));
      }
      return samples.sort((a, b) => a - b);
    }, sections);

    const seen = [];
    for (const y of positions) {
      await page.evaluate((y) => {
        if (window.__clone?.lenis) window.__clone.lenis.scrollTo(y, { immediate: true, force: true });
        else window.scrollTo(0, y);
      }, y);
      await waitForRaf(page, 3);
      const active = await page.evaluate(() => {
        const a = document.querySelector('.site-nav a[aria-current="true"]');
        return a?.dataset.section || null;
      });
      if (active && seen[seen.length - 1] !== active) seen.push(active);
    }

    // Every section appears in order, and none appears again after a later section.
    const indices = sections.map((id) => seen.indexOf(id));
    for (const idx of indices) expect(idx).toBeGreaterThanOrEqual(0);
    for (let i = 1; i < indices.length; i++) {
      expect(indices[i]).toBeGreaterThan(indices[i - 1]);
    }
    // No duplicates/flicker: seen should be a subsequence with unique entries.
    expect(new Set(seen).size).toBe(seen.length);
  });

  test('reduced-motion mode: no Lenis, instant nav, auto scroll-behavior', async ({ page }) => {
    // No motion override: emulate OS reduced motion so main.js sees reducedMotion=true.
    await gotoMotion(page, { motion: '', reducedMotion: 'reduce' });

    const initial = await page.evaluate(() => ({
      lenis: window.__clone.lenis,
      scrollBehavior: getComputedStyle(document.documentElement).scrollBehavior,
    }));
    expect(initial.lenis).toBeNull();
    expect(initial.scrollBehavior).toBe('auto');

    const beforeY = await page.evaluate(() => window.scrollY);
    await page.click('.site-nav a[data-section="investment"]');
    await waitForRaf(page, 1);
    const after = await page.evaluate(() => {
      const section = document.getElementById('investment');
      return { y: window.scrollY, top: section.getBoundingClientRect().top, hash: location.hash };
    });
    expect(after.y).toBeGreaterThan(beforeY);
    expect(Math.abs(after.top)).toBeLessThan(10);
    expect(after.hash).toBe('#investment');
  });

  test('motion=0 (no OS emulation): nav lands at section top within one frame', async ({ page }) => {
    await gotoMotion(page, { motion: '0' });

    const initial = await page.evaluate(() => ({
      lenis: window.__clone.lenis,
    }));
    expect(initial.lenis).toBeNull();

    await page.click('.site-nav a[data-section="solution"]');
    await waitForRaf(page, 1);
    const after = await page.evaluate(() => {
      const section = document.getElementById('solution');
      return { top: section.getBoundingClientRect().top, hash: location.hash };
    });
    expect(Math.abs(after.top)).toBeLessThan(10);
    expect(after.hash).toBe('#solution');
  });

  test('full mode: Lenis active and scrollBehavior is auto', async ({ page }) => {
    await gotoFull(page);
    const state = await page.evaluate(() => ({
      hasLenis: !!window.__clone.lenis,
      scrollBehavior: getComputedStyle(document.documentElement).scrollBehavior,
    }));
    expect(state.hasLenis).toBe(true);
    expect(state.scrollBehavior).toBe('auto');
  });

  test('destroy() leaves no ticking/observer effects', async ({ page }) => {
    await gotoFull(page);

    await page.evaluate(() => {
      window.__navChanges = 0;
      const navLinks = Array.from(document.querySelectorAll('.site-nav a[data-section]'));
      const obs = new MutationObserver(() => { window.__navChanges += 1; });
      navLinks.forEach((a) => obs.observe(a, { attributes: true, attributeFilter: ['aria-current', 'class'] }));
      window.__navChangeObs = obs;
    });

    // Establish a baseline change, then destroy controllers.
    await page.evaluate(() => {
      window.__clone.navigation.destroy();
      window.__clone.scroll.destroy();
      window.__navChanges = 0;
    });

    await page.evaluate(() => {
      window.scrollTo(0, document.getElementById('solution').offsetTop + 100);
    });
    await waitForRaf(page, 4);
    await page.waitForTimeout(200);

    const changes = await page.evaluate(() => window.__navChanges);
    expect(changes).toBe(0);

    // Cleanup observer
    await page.evaluate(() => window.__navChangeObs.disconnect());
  });
});
