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
    const imports = read('js/page.js').split('\n').filter((line) => line.startsWith('import '));
    expect(imports).toEqual([
      "import { loadSiteConfig } from './loading.js';",
      "import { initHeader } from './header.js';",
    ]);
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

  test('project source files are UTF-8 without BOM', () => {
    const dirs = ['css', 'js', 'templates', 'scripts', 'public/config'];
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
