/**
 * Shared test helpers for Playwright specs.
 * Use with ?motion=1 so full-motion mode is deterministic regardless of OS setting.
 */

export async function gotoFull(page, hash = '') {
  const url = `/?motion=1${hash}`;
  await page.goto(url);
  await page.waitForFunction(() => window.__clone !== undefined);
  await page.waitForFunction(() => {
    const loader = document.getElementById('loader');
    return !!loader && loader.classList.contains('loader--done');
  });
}

export async function scrollToProgress(page, sectionId, p) {
  const y = await page.evaluate(({ sectionId, p }) => {
    const section = document.getElementById(sectionId);
    if (!section) throw new Error(`Section not found: ${sectionId}`);
    const top = section.offsetTop;
    const height = section.offsetHeight;
    return top + p * (height - window.innerHeight);
  }, { sectionId, p });

  await page.evaluate((y) => {
    if (window.__clone?.lenis) {
      window.__clone.lenis.scrollTo(y, { immediate: true, force: true });
    } else {
      window.scrollTo(0, y);
    }
  }, y);

  // Wait two animation frames so scroll-driven updates settle.
  await page.evaluate(() => new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(resolve));
  }));
}

export async function computed(page, selector, prop) {
  return page.evaluate(({ selector, prop }) => {
    const el = document.querySelector(selector);
    if (!el) throw new Error(`Element not found: ${selector}`);
    return getComputedStyle(el)[prop];
  }, { selector, prop });
}
