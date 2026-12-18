import Ajv from 'ajv';
import { loadJson, formatValidationErrors } from './config-loader.js';

const ajv = new Ajv({ allErrors: true, strict: false });

function fontDescriptor(asset) {
  const style = asset.style && asset.style !== 'normal' ? `${asset.style} ` : '';
  const weight = asset.weight ?? '400';
  const family = asset.family ? `"${asset.family}"` : null;
  if (!family) return null;
  return `${style}${weight} 16px ${family}`.trim();
}

async function confirmFont(asset) {
  const descriptor = fontDescriptor(asset);
  if (!descriptor || !document.fonts?.load) return;
  // Load a small probe; the font file itself was already fetched/cached.
  const loaded = await document.fonts.load(descriptor, 'BESbswy');
  if (!Array.isArray(loaded) || loaded.length === 0) {
    throw new Error(`font not declared or not loaded (${descriptor})`);
  }
}

function loadOne(asset) {
  if (asset.type === 'image') {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve();
      image.onerror = () => reject(new Error('image could not be decoded'));
      image.src = asset.path;
    });
  }

  // Fonts are declared in CSS; fetch confirms the file is served, then
  // document.fonts.load confirms the face is actually usable.
  return fetch(asset.path, { cache: 'force-cache' })
    .then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
    })
    .then(() => confirmFont(asset));
}

function emptyResult(errors = []) {
  return {
    total: 0,
    loaded: 0,
    failed: 0,
    missing: [],
    errors,
    timedOut: false,
    done: true,
    optional: [],
  };
}

function loadOptionalAssets(assets) {
  (assets || []).forEach((asset) => {
    Promise.resolve()
      .then(() => loadOne(asset))
      .catch((error) => {
        console.warn(`[assets] optional ${asset.path}: ${error.message}`);
      });
  });
}

/**
 * Load required assets listed in the manifest. Always resolves: missing assets
 * and timeouts are reported in the result, never thrown, so the page still opens.
 * Optional assets are returned in `result.optional` for deferred loading.
 */
export async function loadAssets(manifestPath = '/config/assets.json', onProgress = () => {}) {
  try {
    let manifest;
    try {
      manifest = await loadJson(manifestPath);
    } catch (error) {
      const failed = emptyResult([error.message]);
      onProgress(failed);
      return failed;
    }

    let schema;
    let validate;
    try {
      schema = await loadJson('/config/schema/assets.schema.json');
      validate = ajv.compile(schema);
    } catch (error) {
      const failed = emptyResult([error.message]);
      onProgress(failed);
      return failed;
    }

    const assets = Array.isArray(manifest?.assets) ? manifest.assets : [];
    const required = assets.filter((asset) => asset.required !== false);
    const optional = assets.filter((asset) => asset.required === false);

    const result = {
      total: required.length,
      loaded: 0,
      failed: 0,
      missing: [],
      errors: Array.isArray(manifest?.assets) ? [] : [`${manifestPath} /assets: expected an array`],
      timedOut: false,
      done: false,
      optional,
    };

    if (!validate(manifest)) {
      result.errors.push(...formatValidationErrors(validate.errors, manifestPath));
    }

    const pending = required.map((asset) =>
      loadOne(asset)
        .then(() => { result.loaded += 1; })
        .catch((error) => {
          result.failed += 1;
          result.missing.push({
            path: asset.path,
            required: true,
            message: error.message,
          });
        })
        .finally(() => onProgress({ ...result }))
    );

    const timeoutMs = Number.isFinite(manifest?.timeoutMs) ? manifest.timeoutMs : 6000;
    const timeout = new Promise((resolve) => {
      const timer = setTimeout(() => {
        result.timedOut = true;
        resolve();
      }, timeoutMs);
      Promise.allSettled(pending).finally(() => clearTimeout(timer));
    });

    await Promise.race([Promise.allSettled(pending), timeout]);
    result.done = true;
    onProgress({ ...result });
    return result;
  } catch (error) {
    const failed = emptyResult([error?.message || String(error)]);
    onProgress(failed);
    return failed;
  }
}

export { loadOptionalAssets };

