/**
 * Back up the Supabase products table and its photos into the site:
 *   public/config/products.json  the list the shop uses when the database is unreachable
 *   public/assets/products/      a copy of every product photo
 * Use: npm run sync-products. If anything fails, the previous backup is left as it was.
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fetchProductsFromSupabase, LARGE_PHOTO, smallImage } from '../js/product-data.mjs';

const root = process.cwd();
const listFile = path.resolve(root, 'public/config/products.json');
const photoDir = path.resolve(root, 'public/assets/products');
const EXTENSIONS = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

const site = JSON.parse(fs.readFileSync(path.resolve(root, 'public/config/site.json'), 'utf8'));
const products = await fetchProductsFromSupabase(site);
if (!products) {
  console.warn('[sync-products] supabaseUrl/supabaseKey are not configured; nothing changed.');
  process.exit(0);
}
// An empty reply usually means a permissions mistake, so never wipe the backup with it.
if (!products.length) throw new Error('[sync-products] the products table returned nothing; backup left as it was');

fs.mkdirSync(photoDir, { recursive: true });
const existing = fs.readdirSync(photoDir);
const wanted = new Set();
const downloads = new Map();

/** Download one file unless a copy is already here, and return its local name. */
async function download(url, name) {
  let file = existing.find((entry) => entry.startsWith(`${name}.`)) || downloads.get(name)?.file;
  if (!file) {
    const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
    if (!response.ok) throw new Error(`[sync-products] HTTP ${response.status} for ${url}`);
    const extension = EXTENSIONS[response.headers.get('content-type')?.split(';')[0]];
    if (!extension) throw new Error(`[sync-products] not a JPG, PNG or WebP photo: ${url}`);
    file = `${name}.${extension}`;
    downloads.set(name, { file, data: Buffer.from(await response.arrayBuffer()) });
  }
  wanted.add(file);
  return file;
}

/** Local path for a photo. Both sizes are copied, keeping the -400 / -1200 naming. */
async function localCopy(url) {
  if (!url.startsWith('https://')) return url; // already local
  const id = createHash('sha256').update(url).digest('hex').slice(0, 24);
  if (!LARGE_PHOTO.test(url)) return `/assets/products/${await download(url, id)}`;
  await download(smallImage(url), `${id}-400`);
  return `/assets/products/${await download(url, `${id}-1200`)}`;
}

for (const product of products) {
  const images = [];
  for (const url of product.images) images.push(await localCopy(url));
  product.images = images;
  product.image_url = images[0] ?? null;
}

// Everything downloaded: now it is safe to write.
for (const { file, data } of downloads.values()) fs.writeFileSync(path.join(photoDir, file), data);
fs.writeFileSync(listFile, `${JSON.stringify(products, null, 2)}\n`, 'utf8');
for (const file of existing) if (!wanted.has(file)) fs.rmSync(path.join(photoDir, file));
console.log(`[sync-products] ${products.length} products, ${wanted.size} photos (${downloads.size} new)`);
