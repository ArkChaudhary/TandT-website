/**
 * Rewrite public/config/products.json from the Supabase products table.
 * Use: npm run sync-products
 */
import fs from 'node:fs';
import path from 'node:path';
import { fetchProductsFromSupabase } from '../js/product-data.mjs';

const root = process.cwd();
const site = JSON.parse(fs.readFileSync(path.resolve(root, 'public/config/site.json'), 'utf8'));
const products = await fetchProductsFromSupabase(site);
if (!products) {
  console.warn('[sync-products] supabaseUrl/supabaseKey are not configured; products.json unchanged.');
  process.exit(0);
}
if (!products.length) throw new Error('[sync-products] products table returned no valid products');
const target = path.resolve(root, 'public/config/products.json');
fs.writeFileSync(target, `${JSON.stringify(products, null, 2)}\n`, 'utf8');
console.log(`[sync-products] wrote ${products.length} products to public/config/products.json`);
