import { defineConfig } from 'vite';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const ignoredDirs = new Set([
  '.git',
  'node_modules',
  'dist',
  'docs',
  'public',
  'scripts',
  'templates',
  'test-results',
  'tests',
]);

function readTemplate(name) {
  return fs.readFileSync(path.resolve(root, 'templates', name), 'utf8');
}

function readSiteUrl() {
  try {
    const site = JSON.parse(fs.readFileSync(path.resolve(root, 'public/config/site.json'), 'utf8'));
    return String(site.siteUrl || '').trim().replace(/\/+$/, '');
  } catch {
    return '';
  }
}

/** Insert shared header/footer templates, generated snippets and canonical URLs. */
function htmlIncludes() {
  return {
    name: 'html-includes',
    transformIndexHtml(html, ctx) {
      let featured = '';
      try {
        featured = fs.readFileSync(path.resolve(root, 'scripts/.generated/featured-products.html'), 'utf8');
      } catch {
        // Generated before dev/build; an empty snippet keeps the build running.
      }
      let result = html
        .replace(/<!--\s*@include\s+site-header\s*-->/g, readTemplate('site-header.html'))
        .replace(/<!--\s*@include\s+site-footer\s*-->/g, readTemplate('site-footer.html'))
        .replace(/<!--\s*@include\s+featured-products\s*-->/g, featured);
      const base = readSiteUrl();
      if (base && !result.includes('rel="canonical"')) {
        const cleanPath = String(ctx?.path || '').replace(/^\/+/, '').replace(/(?:^|\/)index\.html$/, '').replace(/\/+$/, '');
        const escapeAttr = (value) => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
        const canonical = escapeAttr(`${base}/${cleanPath ? `${cleanPath}/` : ''}`);
        result = result.replace(
          '<meta name="description"',
          `<link rel="canonical" href="${canonical}" />\n  <meta property="og:url" content="${canonical}" />\n  <meta name="description"`,
        );
      }
      return result;
    },
  };
}

/**
 * Every HTML file in the site root is a Vite build input, preserving its
 * directory path in dist/ (for example shop/index.html -> dist/shop/index.html).
 */
function collectHtmlInputs() {
  const inputs = {};
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (!ignoredDirs.has(entry.name)) walk(path.join(dir, entry.name));
      } else if (entry.isFile() && entry.name.endsWith('.html')) {
        const abs = path.join(dir, entry.name);
        const rel = path.relative(root, abs).replace(/\\/g, '/');
        const key = rel.replace(/\.html$/, '');
        inputs[key] = abs;
      }
    }
  };
  walk(root);
  return inputs;
}

export default defineConfig({
  plugins: [
    htmlIncludes(),
    {
      name: 'reload-config-and-templates',
      configureServer(server) {
        server.watcher.add('public/config');
        server.watcher.add('templates');
        const trigger = (file) => {
          const normalized = file.replace(/\\/g, '/');
          if (
            (normalized.includes('/public/config/') && normalized.endsWith('.json')) ||
            normalized.includes('/templates/') ||
            normalized.endsWith('.html')
          ) {
            server.ws.send({ type: 'full-reload' });
          }
        };
        server.watcher.on('change', trigger);
        server.watcher.on('add', trigger);
        server.watcher.on('unlink', trigger);
      },
    },
  ],
  build: {
    chunkSizeWarningLimit: 600,
    rolldownOptions: {
      input: collectHtmlInputs(),
      output: {
        codeSplitting: {
          groups: [
            { name: 'three', test: /node_modules[\\/]three/ },
          ],
        },
      },
    },
  },
});
