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
