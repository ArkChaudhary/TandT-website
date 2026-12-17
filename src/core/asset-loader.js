import Ajv from 'ajv';
import { loadJson, formatValidationErrors } from './config-loader.js';

const ajv = new Ajv({ allErrors: true, strict: false });

function loadOne(asset) {
  if (asset.type === 'image') {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve();
      image.onerror = () => reject(new Error(`image could not be decoded`));
      image.src = asset.path;
    });
  }
  // Fonts are declared in CSS; a fetch confirms the file is actually served.
  return fetch(asset.path, { cache: 'force-cache' }).then((response) => {
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
  });
}

/**
 * Load every asset listed in the manifest. Always resolves: missing assets and
 * timeouts are reported in the result, never thrown, so the page still opens.
 */
export async function loadAssets(manifestPath = '/config/assets.json', onProgress = () => {}) {
  let manifest;
  try {
    manifest = await loadJson(manifestPath);
  } catch (error) {
    const failed = { total: 0, loaded: 0, failed: 0, missing: [], errors: [error.message], timedOut: false, done: true };
    onProgress(failed);
    return failed;
  }

  const validate = ajv.compile(await loadJson('/config/schema/assets.schema.json'));
  const result = {
    total: (manifest.assets || []).length,
    loaded: 0,
    failed: 0,
    missing: [],
    errors: manifest.assets ? [] : [`${manifestPath} /assets: expected an array`],
    timedOut: false,
    done: false,
  };

  if (!validate(manifest)) {
    result.errors.push(...formatValidationErrors(validate.errors, manifestPath));
  }

  const pending = (manifest.assets || []).map((asset) =>
    loadOne(asset)
      .then(() => { result.loaded += 1; })
      .catch((error) => {
        result.failed += 1;
        result.missing.push({ path: asset.path, required: !!asset.required, message: error.message });
      })
      .finally(() => onProgress(result))
  );

  const timeoutMs = Number.isFinite(manifest.timeoutMs) ? manifest.timeoutMs : 6000;
  const timeout = new Promise((resolve) => {
    const timer = setTimeout(() => {
      result.timedOut = true;
      resolve();
    }, timeoutMs);
    Promise.allSettled(pending).finally(() => clearTimeout(timer));
  });

  await Promise.race([Promise.allSettled(pending), timeout]);
  result.done = true;
  onProgress(result);
  return result;
}
