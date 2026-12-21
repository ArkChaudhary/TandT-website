import { ScrollTrigger } from 'gsap/ScrollTrigger';

// Static map of lazy loaders: Vite creates one chunk per scene. The modules
// (and Three.js itself) are not fetched unless the matching config exists and
// full motion is active.
const LOADERS = {
  hero: () => import('../sections/intro/hero-scene.js'),
  'why-me': () => import('../sections/why-me/why-me-scene.js'),
  'get-started': () => import('../sections/get-started/get-started-scene.js'),
};

function readTokens(mapping = {}) {
  const styles = getComputedStyle(document.documentElement);
  const tokens = {};
  for (const [key, tokenName] of Object.entries(mapping)) {
    tokens[key] = styles.getPropertyValue(tokenName).trim();
  }
  return tokens;
}

function webglAvailable() {
  try {
    const probe = document.createElement('canvas');
    return Boolean(probe.getContext('webgl2') || probe.getContext('webgl'));
  } catch {
    return false;
  }
}

/**
 * Create one canvas per valid scene config and drive them from a single RAF.
 * Frames stop while hidden, off screen or after a context loss; the static
 * poster/background stays visible whenever a canvas is not ready.
 */
export function initScenes({
  configs = [],
  reducedMotion = false,
  onError = () => {},
  onWarning = () => {},
} = {}) {
  const scenes = {};
  const cleanups = [];
  const records = [];
  let rafId = 0;
  let disposed = false;
  let hidden = document.hidden;

  // Static mode never creates a WebGL canvas or fetches a scene chunk.
  if (reducedMotion) {
    return { scenes, ready: Promise.resolve(), destroy() {} };
  }

  function schedule() {
    if (disposed || rafId || hidden) return;
    rafId = requestAnimationFrame(tick);
  }

  function tick(now) {
    rafId = 0;
    if (disposed) return;
    let active = false;
    for (const record of records) {
      if (record.paused || !record.impl) continue;
      active = true;
      record.impl.update?.(record.progress, now / 1000);
      record.impl.render?.();
      record.frameCount += 1;
    }
    if (active && !hidden) schedule();
  }

  function setPaused(record, paused) {
    if (record.paused === paused) {
      if (!paused) schedule();
      return;
    }
    record.paused = paused;
    if (paused) record.impl?.onPause?.();
    else {
      record.impl?.onResume?.();
      schedule();
    }
  }

  function refreshPaused(record) {
    setPaused(record, !record.visible || hidden || record.fallback || record.contextLost);
  }

  function onVisibilityChange() {
    hidden = document.hidden;
    records.forEach(refreshPaused);
    if (!hidden) schedule();
  }
  document.addEventListener('visibilitychange', onVisibilityChange);
  cleanups.push(() => document.removeEventListener('visibilitychange', onVisibilityChange));

  function onResize() {
    for (const record of records) {
      if (!record.impl) continue;
      const rect = record.container.getBoundingClientRect();
      const width = Math.max(1, Math.round(rect.width));
      const height = Math.max(1, Math.round(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, record.config.renderer.dpr[1]);
      record.impl.resize?.(width, height, dpr);
      record.size = { width, height, dpr };
    }
    schedule();
  }
  window.addEventListener('resize', onResize);
  cleanups.push(() => window.removeEventListener('resize', onResize));

  const ready = Promise.all(
    configs.map(async (entry) => {
      const config = entry.config || {};
      const name = config.name;
      const loader = LOADERS[name];
      const container = document.querySelector(config.container);
      const section = document.querySelector(config.section);
      if (!loader || !container || !section) {
        onError(`${entry.path}: unknown scene or missing container/section for "${name}"`);
        return;
      }

      const canvas = document.createElement('canvas');
      canvas.className = 'scene-canvas';
      canvas.dataset.scene = name;
      canvas.dataset.ready = 'false';
      canvas.setAttribute('aria-hidden', 'true');
      container.appendChild(canvas);

      const record = {
        name,
        path: entry.path,
        config,
        canvas,
        container,
        section,
        visible: false,
        paused: true,
        fallback: false,
        contextLost: false,
        ready: false,
        progress: 0,
        frameCount: 0,
        objectCount: 0,
        cardCount: 0,
        itemCount: 0,
        size: { width: 0, height: 0, dpr: 1 },
        error: null,
        impl: null,
      };
      scenes[name] = record;
      records.push(record);
      const exposedGetters = {
        texturesLoaded: 0,
        rotation: null,
        rotationY: 0,
        positionY: 0,
        angle: 0,
        radius: 0,
        items: [],
        calmTarget: 0,
        calm: 0,
        mx: 0,
        my: 0,
        energy: 0,
        pointerListening: false,
        heatMax: 0,
        tailLength: 0,
      };
      for (const [key, fallback] of Object.entries(exposedGetters)) {
        Object.defineProperty(record, key, {
          get: () => {
            const value = record.impl?.[key];
            return value === undefined ? fallback : value;
          },
        });
      }
      Object.defineProperty(record, 'pointerState', {
        get: () => record.impl?.pointerState ?? { clientX: 0, clientY: 0, hasPoint: false },
      });
      Object.defineProperty(record, 'grid', {
        get: () => record.impl?.grid ?? { w: 0, h: 0, cell: 0 },
      });

      const observer = new IntersectionObserver(
        (entries) => {
          record.visible = entries.some((item) => item.isIntersecting);
          refreshPaused(record);
        },
        {
          rootMargin: config.intersection?.rootMargin || '0px',
          threshold: config.intersection?.threshold || 0,
        }
      );
      observer.observe(section);
      cleanups.push(() => observer.disconnect());

      const trigger = ScrollTrigger.create({
        trigger: section,
        start: config.scrollStart || 'top top',
        end: config.scrollEnd || 'bottom bottom',
        onUpdate: (self) => {
          record.progress = self.progress;
        },
        onRefresh: (self) => {
          record.progress = self.progress;
        },
      });
      cleanups.push(() => trigger.kill());

      const onContextLost = (event) => {
        event.preventDefault();
        record.contextLost = true;
        record.fallback = true;
        canvas.dataset.ready = 'false';
        container.classList.remove('is-scene-ready');
        refreshPaused(record);
      };
      canvas.addEventListener('webglcontextlost', onContextLost, false);
      cleanups.push(() => canvas.removeEventListener('webglcontextlost', onContextLost));

      // Reduced motion never reaches this function. A full-mode browser without
      // WebGL keeps the poster/background and skips the Three.js download.
      if (reducedMotion || !webglAvailable()) {
        record.fallback = true;
        refreshPaused(record);
        return;
      }
      if (config.name === 'get-started' && window.matchMedia('(pointer: coarse)').matches) {
        record.fallback = true;
        onWarning(`${entry.path}: coarse pointer - static get-started background kept`);
        refreshPaused(record);
        return;
      }

      try {
        const module = await loader();
        if (disposed) return;
        const palette = readTokens(config.tokens);
        const impl = await module.createScene({ canvas, config, palette, container, section });
        record.impl = impl;
        record.objectCount = impl.objectCount || 0;
        record.cardCount = impl.cardCount ?? impl.objectCount ?? 0;
        record.itemCount = impl.itemCount ?? impl.cardCount ?? impl.objectCount ?? 0;
        record.ready = true;
        canvas.dataset.ready = 'true';
        container.classList.add('is-scene-ready');
        onResize();
        refreshPaused(record);
      } catch (error) {
        record.fallback = true;
        record.error = error?.message || String(error);
        canvas.dataset.ready = 'false';
        container.classList.remove('is-scene-ready');
        onError(`${entry.path}: scene failed (${record.error})`);
        refreshPaused(record);
      }
    })
  );

  return {
    scenes,
    ready,
    destroy() {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
      cleanups.forEach((cleanup) => cleanup());
      records.forEach((record) => {
        record.impl?.destroy?.();
        record.canvas.remove();
        record.container.classList.remove('is-scene-ready');
      });
      records.length = 0;
    },
  };
}
