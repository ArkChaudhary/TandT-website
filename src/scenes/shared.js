/** Small helpers shared by the lazily imported Three.js scene modules. */

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function lerp(from, to, progress) {
  return from + (to - from) * clamp(progress, 0, 1);
}

export function degrees(value) {
  return (value * Math.PI) / 180;
}

/**
 * Convert a CSS colour token (hex or rgb/rgba) into RGB channel values.
 * Colours stay in tokens.css; scene code only reads the computed token.
 */
export function colorToRgb(value) {
  const text = String(value || '').trim();
  const hex = text.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (hex) {
    let digits = hex[1];
    if (digits.length === 3) digits = digits.split('').map((char) => char + char).join('');
    return [
      parseInt(digits.slice(0, 2), 16),
      parseInt(digits.slice(2, 4), 16),
      parseInt(digits.slice(4, 6), 16),
    ];
  }
  const rgb = text.match(/rgba?\(([^)]+)\)/i);
  if (rgb) {
    const parts = rgb[1].split(',').map((part) => Number.parseFloat(part));
    return [parts[0] || 0, parts[1] || 0, parts[2] || 0];
  }
  return [255, 255, 255];
}

export function colorToRgba(value, alpha) {
  const [r, g, b] = colorToRgb(value);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** Parse a CSS custom property holding a comma/space separated RGB triplet. */
export function tokenToVector3(value) {
  const parts = String(value || '')
    .split(/[\s,]+/)
    .filter(Boolean)
    .map(Number);
  return parts.length === 3 && parts.every(Number.isFinite) ? parts : null;
}

export function disposeObject(object) {
  object.traverse?.((node) => {
    node.geometry?.dispose?.();
    const materials = Array.isArray(node.material) ? node.material : [node.material];
    materials.forEach((material) => {
      if (!material) return;
      Object.values(material).forEach((value) => {
        if (value && typeof value === 'object' && 'dispose' in value) value.dispose();
      });
      material.dispose?.();
    });
  });
}
