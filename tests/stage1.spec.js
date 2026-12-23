import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const read = (rel) => fs.readFileSync(path.resolve(root, rel), 'utf8');

const STAGE1_PAGES = [
  'index.html',
  '404.html',
  'shop/index.html',
  'about/index.html',
  'contact/index.html',
  'bulk-orders/index.html',
  'shipping-returns/index.html',
  'privacy-policy/index.html',
  'terms-and-conditions/index.html',
];

test.describe('stage 1: tokens, fonts, logo, shared chrome, multi-page build', () => {
  test('tokens.css contains the exact palette and is the only CSS file with colour literals', () => {
    const tokens = read('css/tokens.css');
    for (const colour of [
      '#ffffff', '#ecf4d3', '#88ad35', '#698927',
      '#55701f', '#222222', '#454545', '#d1d1d1', '#001219',
    ]) {
      expect(tokens, `token ${colour}`).toContain(colour);
    }

    const cssFiles = fs.readdirSync(path.resolve(root, 'css'))
      .filter((name) => name.endsWith('.css') && name !== 'tokens.css');
    for (const file of cssFiles) {
      const content = read(`css/${file}`);
      expect(content, `no colour literals in css/${file}`).not.toMatch(/#[\da-f]{3,8}\b|rgba?\(|hsla?\(/i);
    }

    for (const page of [...STAGE1_PAGES, 'templates/site-header.html', 'templates/site-footer.html']) {
      const inlineStyles = (read(page).match(/style="[^"]*"/gi) || []).join(' ');
      expect(inlineStyles, `no inline colour literals in ${page}`).not.toMatch(/#[\da-f]{3,8}\b|rgba?\(|hsla?\(/i);
    }
  });

  test('self-hosted Inter and Instrument Sans woff2 fonts and OFL licences exist', () => {
    const fonts = [
      'Inter-latin.woff2', 'Inter-latin-ext.woff2', 'Inter-OFL.txt',
      'InstrumentSans-latin.woff2', 'InstrumentSans-latin-ext.woff2', 'InstrumentSans-OFL.txt',
    ];
    for (const name of fonts) {
      const file = path.resolve(root, 'public/assets/fonts', name);
      expect(fs.existsSync(file), name).toBe(true);
      expect(fs.statSync(file).size, `${name} is non-empty`).toBeGreaterThan(100);
    }

    const tokens = read('css/tokens.css');
    expect(tokens).toContain("font-family: 'Inter'");
    expect(tokens).toContain("font-family: 'Instrument Sans'");

    const manifest = JSON.parse(read('public/config/assets.json'));
    const fontPaths = manifest.assets.filter((a) => a.type === 'font').map((a) => a.path);
    expect(fontPaths).toEqual([
      '/assets/fonts/Inter-latin.woff2',
      '/assets/fonts/Inter-latin-ext.woff2',
      '/assets/fonts/InstrumentSans-latin.woff2',
      '/assets/fonts/InstrumentSans-latin-ext.woff2',
    ]);
  });

  test('site.json and its schema carry the Tusk and Turtle single-source fields', () => {
    const site = JSON.parse(read('public/config/site.json'));
    expect(site.company).toBe('Tusk and Turtle');
    expect(site.email).toBe('tuskandturtle@gmail.com');
    expect(site.phone).toBe('+91 9898987858');
    expect(site.whatsapp).toBe('919898987858');
    expect(site.siteUrl).toBe('');

    const schema = JSON.parse(read('public/config/schema/site.schema.json'));
    for (const key of ['company', 'email', 'phone', 'whatsapp', 'siteUrl']) {
      expect(schema.required).toContain(key);
      expect(schema.properties[key]).toBeDefined();
    }
    expect(schema.properties.form.properties.mode.enum).toEqual(['mock', 'live', 'handoff']);
  });

  test('every HTML entry uses the shared header and footer includes', () => {
    const header = read('templates/site-header.html');
    const footer = read('templates/site-footer.html');
    expect(header).toContain('Tusk <span class="brand-amp">&amp;</span> Turtle');
    expect(header).toContain('href="/bulk-orders/"');
    expect(header).toContain('data-menu-toggle');
    expect(footer).toContain('mailto:tuskandturtle@gmail.com');
    expect(footer).toContain('tel:+919898987858');
    expect(footer).toContain('https://wa.me/919898987858');

    for (const page of STAGE1_PAGES) {
      const html = read(page);
      expect(html, `${page} includes site-header`).toContain('<!-- @include site-header -->');
      expect(html, `${page} includes site-footer`).toContain('<!-- @include site-footer -->');
    }
  });

  test('non-landing entry does not load Lenis, GSAP or Three.js', () => {
    const source = read('js/page.js');
    expect(source).toContain("import { loadSiteConfig } from './loading.js';");
    expect(source).toContain("import { initHeader } from './header.js';");
    expect(source).not.toMatch(/\blenis\b|gsap|three\.js|three\b|initScenes|AnimationEngine/);
  });

  test('every built HTML file contains expanded shared header and footer', () => {
    const dist = path.resolve(root, 'dist');
    for (const page of STAGE1_PAGES) {
      const built = path.resolve(dist, page);
      expect(fs.existsSync(built), `dist/${page} exists`).toBe(true);
      const html = fs.readFileSync(built, 'utf8');
      expect(html, `dist/${page} has header`).toContain('class="site-header"');
      expect(html, `dist/${page} has footer`).toContain('class="site-footer"');
      expect(html, `dist/${page} has no unresolved includes`).not.toContain('@include');
    }
  });

  test('multi-page build preserves page paths and uses the small page entry on inner pages', () => {
    expect(read('index.html')).toContain('/js/main.js');
    for (const page of STAGE1_PAGES.slice(1)) {
      const source = read(page);
      expect(source, `${page} uses the small page entry`).toContain('/js/page.js');
      expect(source, `${page} does not load the landing entry`).not.toContain('/js/main.js');
    }

    for (const page of STAGE1_PAGES) {
      const built = read(`dist/${page}`);
      expect(built, `dist/${page} has no unresolved includes`).not.toContain('@include');
      if (page === 'index.html') {
        expect(built, 'dist/index.html loads the landing bundle').toMatch(/src="\/assets\/index-[^"]+\.js"/);
      } else {
        expect(built, `dist/${page} loads the small page bundle`).toMatch(/src="\/assets\/page-[^"]+\.js"/);
      }
    }

    const distFonts = fs.readdirSync(path.resolve(root, 'dist/assets/fonts'));
    for (const name of ['Inter-latin.woff2', 'Inter-latin-ext.woff2', 'InstrumentSans-latin.woff2', 'InstrumentSans-latin-ext.woff2']) {
      expect(distFonts, `dist/assets/fonts contains ${name}`).toContain(name);
    }
    expect(distFonts.some((name) => name.startsWith('untitled-') || name.startsWith('at-hauss-') || name.startsWith('tronica-'))).toBe(false);
  });

  test('rendered shared header and footer appear on every page', async ({ page }) => {
    for (const pagePath of STAGE1_PAGES) {
      const url = pagePath === 'index.html' ? '/' : `/${pagePath}`;
      await page.goto(url);
      await expect(page.locator('.site-header .brand'), `${url} logo`).toHaveText('Tusk & Turtle');
      await expect(page.locator('.site-header .site-nav a[href="/shop/"]'), `${url} Shop link`).toHaveCount(1);
      await expect(page.locator('.site-header .header-cta'), `${url} Bulk Orders button`).toHaveAttribute('href', '/bulk-orders/');
      await expect(page.locator('.site-footer'), `${url} footer`).toBeVisible();
      await expect(page.locator('.site-footer a[href="mailto:tuskandturtle@gmail.com"]'), `${url} email`).toHaveCount(1);
      await expect(page.locator('.site-footer a[href="tel:+919898987858"]'), `${url} phone`).toHaveCount(1);
      await expect(page.locator('.site-footer a[href="https://wa.me/919898987858"]'), `${url} WhatsApp`).toHaveCount(1);
    }
  });

  test('rendered logo uses Inter and footer year is current', async ({ page }) => {
    const errors = [];
    page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/shop/');
    expect(errors, `console errors on /shop/: ${errors.join('\n')}`).toEqual([]);
    const logo = page.locator('.site-header .brand');
    await expect(logo).toHaveText('Tusk & Turtle');
    const fontFamily = await logo.evaluate((el) => getComputedStyle(el).fontFamily);
    expect(fontFamily).toContain('Inter');
    const year = await page.locator('[data-current-year]').innerText();
    expect(year).toBe(String(new Date().getFullYear()));
  });

  test('mobile menu opens and closes accessibly on an inner page', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    try {
      await page.goto('/shop/');
      const toggle = page.locator('[data-menu-toggle]');
      await expect(toggle).toBeVisible();
      await expect(toggle).toHaveAttribute('aria-expanded', 'false');
      await expect(page.locator('#site-nav')).toBeHidden();

      await toggle.click();
      await expect(toggle).toHaveAttribute('aria-expanded', 'true');
      await expect(page.locator('#site-nav a[href="/about/"]')).toBeVisible();
      await expect(page.locator('.site-header .header-cta')).toBeVisible();

      await page.keyboard.press('Escape');
      await expect(toggle).toHaveAttribute('aria-expanded', 'false');
      await expect(toggle).toBeFocused();
      await expect(page.locator('#site-nav')).toBeHidden();
    } finally {
      await context.close();
    }
  });

  test('content is readable without JavaScript on landing and starter pages', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    try {
      for (const url of ['/', '/shop/', '/about/', '/contact/', '/bulk-orders/', '/404.html']) {
        await page.goto(url);
        await expect(page.locator('#loader'), `${url} loader hidden`).toBeHidden();
        await expect(page.locator('main h1'), `${url} heading`).toBeVisible();
        for (const href of ['/', '/shop/', '/about/', '/contact/']) {
          await expect(page.locator(`.site-header .site-nav a[href="${href}"]`), `${url} ${href} link`).toBeVisible();
        }
        await expect(page.locator('.site-header .header-cta'), `${url} CTA`).toBeVisible();
        await expect(page.locator('.site-footer'), `${url} footer`).toBeVisible();
      }
    } finally {
      await context.close();
    }
  });

  test('Inter and Instrument Sans load in the browser', async ({ page }) => {
    await page.goto('/?motion=0');
    await page.waitForFunction(() => window.__clone !== undefined);
    await page.waitForFunction(() => !document.getElementById('loader'));

    const state = await page.evaluate(async () => {
      await document.fonts.ready;
      return {
        inter: document.fonts.check('400 16px Inter'),
        instrument: document.fonts.check('400 16px "Instrument Sans"'),
        h1Family: getComputedStyle(document.querySelector('h1')).fontFamily,
        bodyFamily: getComputedStyle(document.body).fontFamily,
        missing: window.__clone.assets?.missing || [],
      };
    });
    expect(state.inter).toBe(true);
    expect(state.instrument).toBe(true);
    expect(state.h1Family).toContain('Inter');
    expect(state.bodyFamily).toContain('Instrument Sans');
    expect(state.missing).toEqual([]);
  });

  test('landing entrance animation leaves the new header visible and navigation intact', async ({ page }) => {
    await page.goto('/?motion=1');
    await page.waitForFunction(() => window.__clone !== undefined);
    await page.waitForFunction(() => !document.getElementById('loader'), null, { timeout: 10000 });
    await expect(page.locator('.site-header .brand')).toBeVisible();
    const toggle = page.locator('[data-menu-toggle]');
    if (await toggle.isVisible()) {
      await toggle.click();
      await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    }
    await expect(page.locator('.site-header .site-nav a[href="/shop/"]')).toBeVisible();
    await expect(page.locator('.site-header .header-cta')).toBeVisible();
    await expect.poll(() => page.locator('.site-header .header-cta').evaluate(
      (el) => Number(getComputedStyle(el).opacity)
    ), { timeout: 5000 }).toBe(1);
    expect(await page.evaluate(() => typeof window.__clone.navigation?.destroy)).toBe('function');
  });

  test('fixed header does not intercept pointer events on main content', async ({ page }) => {
    await page.goto('/?motion=0');
    await page.waitForFunction(() => !document.getElementById('loader'));
    const target = page.locator('.intro-inner .hero-actions a[href="/shop/"]');
    await expect(target).toBeVisible();
    const owned = await target.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      const top = document.elementsFromPoint((rect.left + rect.right) / 2, (rect.top + rect.bottom) / 2);
      return top[0] === el || el.contains(top[0]);
    });
    expect(owned).toBe(true);
  });

  test('project source files are UTF-8 without BOM', () => {
    const dirs = ['css', 'js', 'templates', 'scripts', 'public/config', 'tests'];
    const files = [];
    const walk = (dir) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (/\.(css|js|mjs|html|json|txt)$/i.test(entry.name)) files.push(full);
      }
    };
    dirs.forEach((dir) => walk(path.resolve(root, dir)));
    for (const page of STAGE1_PAGES) files.push(path.resolve(root, page));
    for (const file of files) {
      const bytes = fs.readFileSync(file);
      const hasBom = bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf;
      expect(hasBom, `${path.relative(root, file)} has no BOM`).toBe(false);
    }
  });
});
