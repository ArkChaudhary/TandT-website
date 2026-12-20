import Ajv from 'ajv';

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
  form: {
    mode: 'mock',
    endpoint: '',
    mockDelayMs: 800,
    successMessage: 'Thanks - your message has been received.',
    errorMessage: 'Something went wrong. Please try again.',
  },
};

/** Clone the defaults so a failed validation cannot mutate the exported object. */
function defaultSiteConfig() {
  return {
    version: 1,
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
      form: { ...DEFAULT_SITE_CONFIG.form, ...(data.form || {}) },
    };
    const errors = [];
    if (!['mock', 'live'].includes(config.form.mode)) {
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
