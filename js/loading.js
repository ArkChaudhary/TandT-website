import Ajv from 'ajv';

// ===== Config loader =====

const ajv = new Ajv({ allErrors: true, strict: false });

/**
 * Fetch and parse one JSON file. Errors always include the file path so the
 * debug panel can report exactly which config file and field failed.
 */
export async function loadJson(path) {
  let response;
  try {
    response = await fetch(path, { cache: 'no-cache' });
  } catch (error) {
    throw new Error(`${path}: request failed (${error.message})`);
  }
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  try {
    return await response.json();
  } catch (error) {
    throw new Error(`${path}: invalid JSON (${error.message})`);
  }
}

/** Turn Ajv errors into short, field-specific messages. */
export function formatValidationErrors(errors, file) {
  return (errors || []).map((error) => {
    const field = error.instancePath || '(root)';
    return `${file} ${field}: ${error.message}`;
  });
}

/**
 * Load the manifest and every animation config it lists.
 * A bad file is reported but does not stop the remaining files from loading,
 * so one config error cannot take down the page.
 */
export async function loadAnimationConfigs(manifestPath = '/config/manifest.json') {
  const manifest = await loadJson(manifestPath);
  const validate = ajv.compile(await loadJson(manifest.schema));
  const configs = [];
  const errors = [];
  const warnings = [];
  const seenIds = new Map();

  for (const path of manifest.animations || []) {
    try {
      const data = await loadJson(path);
      if (!validate(data)) {
        errors.push(...formatValidationErrors(validate.errors, path));
        continue;
      }

      // Duplicate ids across files make replay/debug ambiguous: report the
      // exact field and the file that claimed the id first.
      for (const [index, animation] of (data.animations || []).entries()) {
        const id = animation?.id;
        if (!id) continue;
        if (seenIds.has(id)) {
          errors.push(
            `${path} /animations/${index}/id: duplicate animation id "${id}" (first seen in ${seenIds.get(id)})`
          );
        } else {
          seenIds.set(id, path);
        }
      }

      configs.push({ path, config: data });
    } catch (error) {
      errors.push(error.message);
    }
  }

  return { configs, errors, warnings, manifest };
}

/**
 * Load the on-demand Three.js scene configs. Each file is validated against
 * the scene schema; invalid files are reported with file path and field but do
 * not stop the other scenes from loading.
 */
export async function loadSceneConfigs(manifestPath = '/config/scenes/manifest.json') {
  const manifest = await loadJson(manifestPath);
  const validate = ajv.compile(await loadJson(manifest.schema));
  const configs = [];
  const errors = [];
  const warnings = [];
  const seenNames = new Map();

  for (const path of manifest.scenes || []) {
    try {
      const data = await loadJson(path);
      if (!validate(data)) {
        errors.push(...formatValidationErrors(validate.errors, path));
        continue;
      }
      const name = data.name;
      if (seenNames.has(name)) {
        errors.push(`${path} /name: duplicate scene name "${name}" (first seen in ${seenNames.get(name)})`);
      } else {
        seenNames.set(name, path);
      }
      configs.push({ path, config: data });
    } catch (error) {
      errors.push(error.message);
    }
  }

  return { configs, errors, warnings, manifest };
}

export const DEFAULT_SITE_CONFIG = {
  version: 1,
  company: 'Tusk and Turtle',
  email: 'tuskandturtle@gmail.com',
  phone: '+91 9898987858',
  whatsapp: '919898987858',
  siteUrl: '',
  supabaseUrl: '',
  supabaseKey: '',
  form: {
    mode: 'handoff',
    endpoint: '',
    mockDelayMs: 800,
    successMessage: 'Thanks - your message has been received.',
    errorMessage: 'Something went wrong. Please try again.',
  },
};

/** Clone the defaults so a failed validation cannot mutate the exported object. */
function defaultSiteConfig() {
  return {
    ...DEFAULT_SITE_CONFIG,
    form: { ...DEFAULT_SITE_CONFIG.form },
  };
}

/**
 * Load the site config with the same Ajv field-level errors as animation
 * configs. Any failure falls back to the safe mock defaults; live mode with no
 * endpoint is a config error and must never produce a request.
 */
export async function loadSiteConfig(
  configPath = '/config/site.json',
  schemaPath = '/config/schema/site.schema.json'
) {
  try {
    const [data, schema] = await Promise.all([loadJson(configPath), loadJson(schemaPath)]);
    const validate = ajv.compile(schema);
    if (!validate(data)) {
      return {
        config: defaultSiteConfig(),
        errors: formatValidationErrors(validate.errors, configPath),
      };
    }

    const config = {
      version: data.version,
      company: data.company,
      email: data.email,
      phone: data.phone,
      whatsapp: data.whatsapp,
      siteUrl: data.siteUrl,
      supabaseUrl: data.supabaseUrl || '',
      supabaseKey: data.supabaseKey || '',
      form: { ...DEFAULT_SITE_CONFIG.form, ...(data.form || {}) },
    };
    const errors = [];
    if (/sb_secret_|service_role/i.test(config.supabaseKey)) {
      errors.push(`${configPath} /supabaseKey: secret or service_role keys are not allowed (ignored)`);
      config.supabaseKey = '';
    } else if (config.supabaseKey && !config.supabaseKey.startsWith('sb_publishable_')) {
      errors.push(`${configPath} /supabaseKey: only sb_publishable_ keys are allowed (ignored)`);
      config.supabaseKey = '';
    }
    if (!['mock', 'live', 'handoff'].includes(config.form.mode)) {
      errors.push(`${configPath} /form/mode: unsupported mode "${config.form.mode}" (using mock)`);
      config.form.mode = 'mock';
    }
    if (config.form.mode === 'live' && !String(config.form.endpoint || '').trim()) {
      errors.push(
        `${configPath} /form/endpoint: mode is "live" but endpoint is empty; no request will be sent`
      );
    }
    if (!Number.isFinite(config.form.mockDelayMs) || config.form.mockDelayMs < 0) {
      errors.push(`${configPath} /form/mockDelayMs: must be a non-negative number (using 800)`);
      config.form.mockDelayMs = DEFAULT_SITE_CONFIG.form.mockDelayMs;
    }
    return { config, errors };
  } catch (error) {
    return { config: defaultSiteConfig(), errors: [error.message] };
  }
}

// ===== Asset loader =====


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


// ===== Loader =====
/** Visual loader. Markup is in index.html so there is no flash of unstyled page;
 * JS adopts the existing element (or creates it as a fallback). */
export class Loader {
  constructor() {
    this.element = null;
    this.fill = null;
    this.status = null;
    this.finished = false;
  }

  start() {
    if (this.element) return;

    let element = document.getElementById('loader');
    if (!element) {
      element = document.createElement('div');
      element.className = 'loader';
      element.id = 'loader';
      element.setAttribute('role', 'status');
      element.setAttribute('aria-live', 'polite');
      element.innerHTML = `
        <div class="loader__inner">
          <p class="loader__brand">Tusk <span class="brand-amp">&amp;</span> Turtle</p>
          <div class="loader__bar"><span class="loader__fill"></span></div>
          <p class="loader__status">Loading assets 0/0</p>
        </div>`;
      document.body.prepend(element);
    } else {
      element.setAttribute('role', element.getAttribute('role') || 'status');
      element.setAttribute('aria-live', element.getAttribute('aria-live') || 'polite');
    }

    this.element = element;
    this.fill = element.querySelector('.loader__fill');
    this.status = element.querySelector('.loader__status');
    if (this.fill) this.fill.style.width = '0%';
    if (this.status) this.status.textContent = 'Loading assets 0/0';
  }

  update(state) {
    if (!this.status || this.finished) return;
    const total = Number.isFinite(state?.total) ? state.total : 0;
    const loaded = Number.isFinite(state?.loaded) ? state.loaded : 0;
    const failed = Number.isFinite(state?.failed) ? state.failed : 0;
    const done = loaded + failed;
    const percent = total > 0 ? Math.round((done / total) * 100) : (state?.done ? 100 : 0);
    if (this.fill) this.fill.style.width = `${percent}%`;
    this.status.textContent = state?.timedOut
      ? 'Continuing with available assets'
      : `Loading assets ${done}/${total}`;
  }

  finish(state) {
    if (this.finished) return;
    this.finished = true;

    (state?.errors || []).forEach((message) => console.error('[assets]', message));
    (state?.missing || []).forEach((item) => {
      console.warn(`[assets] ${item.path}: ${item.message}${item.required ? ' (required)' : ''}`);
    });

    const missingCount = Array.isArray(state?.missing) ? state.missing.length : 0;
    const errorCount = Array.isArray(state?.errors) ? state.errors.length : 0;

    let message = 'Ready';
    if (state?.timedOut) {
      message = 'Continuing with available assets';
    } else if (missingCount > 0) {
      message = `Ready - ${missingCount} asset${missingCount === 1 ? '' : 's'} missing`;
    } else if (errorCount > 0) {
      message = 'Ready with errors';
    }

    if (this.status) this.status.textContent = message;
    if (this.fill) this.fill.style.width = '100%';
    this.element?.classList.add('loader--done');

    const remove = () => {
      if (this.element?.parentNode) this.element.remove();
    };
    if (this.element) {
      const onTransitionEnd = (event) => {
        if (event.target !== this.element) return;
        this.element.removeEventListener('transitionend', onTransitionEnd);
        remove();
      };
      this.element.addEventListener('transitionend', onTransitionEnd);
      setTimeout(remove, 600);
    }
  }
}
