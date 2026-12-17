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

  for (const path of manifest.animations || []) {
    try {
      const data = await loadJson(path);
      if (!validate(data)) {
        errors.push(...formatValidationErrors(validate.errors, path));
        continue;
      }
      configs.push({ path, config: data });
    } catch (error) {
      errors.push(error.message);
    }
  }

  return { configs, errors, manifest };
}
