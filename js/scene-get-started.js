// ===== get-started-scene.js (from src/sections/get-started/get-started-scene.js) =====
import * as THREE from 'three';
import { clamp, tokenToVector3 } from './scene-helpers.js';


const VERTEX_SHADER = `
varying vec2 vUv;

void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = `
precision highp float;

uniform sampler2D uHeat;
uniform vec3 uPalette[6];
varying vec2 vUv;

vec3 palette(float t) {
  vec3 c = mix(uPalette[0], uPalette[1], smoothstep(0.0, 0.14, t));
  c = mix(c, uPalette[2], smoothstep(0.14, 0.36, t));
  c = mix(c, uPalette[3], smoothstep(0.36, 0.58, t));
  c = mix(c, uPalette[4], smoothstep(0.58, 0.82, t));
  c = mix(c, uPalette[5], smoothstep(0.82, 1.0, t));
  return c;
}

void main() {
  float h = texture2D(uHeat, vUv).r;
  h = pow(h, 0.9);
  vec3 col = palette(h);
  float roof = smoothstep(1.0, 0.7, vUv.y);
  float alpha = smoothstep(0.03, 0.2, h) * roof;
  gl_FragColor = vec4(col, alpha);
}
`;

/**
 * T14c heat field renderer. The simulation lives in heat-field.js; the shader
 * palette comes only from tokens.css.
 */
export function createScene({ canvas, config, palette, container }) {
  const params = config.params;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: config.renderer.antialias === true,
    alpha: config.renderer.alpha !== false,
    depth: false,
    stencil: false,
    powerPreference: config.renderer.powerPreference || 'default',
  });
  renderer.setClearColor(new THREE.Color(palette.clear), 0);
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(
    -params.plane[0] / 2,
    params.plane[0] / 2,
    params.plane[1] / 2,
    -params.plane[1] / 2,
    0,
    1
  );
  camera.position.z = config.camera.position[2];

  const paletteKeys = [
    'heatBlack',
    'heatEmber',
    'heatBrand',
    'heatOrange',
    'heatGold',
    'heatWhite',
  ];
  const colors = paletteKeys.map((key) => tokenToVector3(palette[key]));
  if (colors.some((color) => color === null)) {
    throw new Error('get-started: heat palette token is missing or not an RGB triplet');
  }

  const uniforms = {
    uHeat: { value: null },
    uPalette: { value: colors.map((color) => new THREE.Vector3(...color)) },
  };
  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    uniforms,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
  });
  const geometry = new THREE.PlaneGeometry(params.plane[0], params.plane[1]);
  scene.add(new THREE.Mesh(geometry, material));

  let field = null;
  let grid = { w: 0, h: 0, cell: 0 };
  let listening = false;
  let calmTarget = 0;
  const pointer = { clientX: 0, clientY: 0, hasPoint: false };

  function createField(width, height) {
    const created = createHeatField(width, height, params);
    field = created.field;
    grid = created.grid;
    uniforms.uHeat.value = field.texture;
  }

  function onPointerMove(event) {
    pointer.clientX = event.clientX;
    pointer.clientY = event.clientY;
    pointer.hasPoint = true;
  }

  const ctaButtons = Array.from(container.parentElement?.querySelectorAll('.button[data-contact-dialog]') || []);
  const onCtaEnter = () => { calmTarget = 1; };
  const onCtaLeave = () => { calmTarget = 0; };
  ctaButtons.forEach((button) => {
    button.addEventListener('pointerenter', onCtaEnter);
    button.addEventListener('pointerleave', onCtaLeave);
  });

  return {
    objectCount: 1,
    get grid() {
      return { ...grid };
    },
    get calmTarget() {
      return calmTarget;
    },
    get calm() {
      return field?.calm ?? 0;
    },
    get mx() {
      return field?.mx ?? 0.5;
    },
    get my() {
      return field?.my ?? 0.08;
    },
    get energy() {
      return field?.energy ?? 0;
    },
    get pointerState() {
      return { ...pointer };
    },
    get pointerListening() {
      return listening;
    },
    get tailLength() {
      return field?.trail.length ?? params.tailPoints * 3;
    },
    get heatMax() {
      if (!field) return 0;
      let maximum = 0;
      for (const value of field.heat) maximum = Math.max(maximum, value);
      return maximum;
    },
    onPause() {
      if (!listening) return;
      window.removeEventListener('pointermove', onPointerMove);
      listening = false;
      pointer.hasPoint = false;
    },
    onResume() {
      if (listening) return;
      window.addEventListener('pointermove', onPointerMove, { passive: true });
      listening = true;
    },
    update() {
      if (!field) return;
      let targetX = 0.5;
      let targetY = 0.08;
      let active = false;
      const rect = container.getBoundingClientRect();
      if (pointer.hasPoint && rect.bottom > 0 && rect.top < window.innerHeight) {
        const x = (pointer.clientX - rect.left) / rect.width;
        const y = 1 - (pointer.clientY - rect.top) / rect.height;
        if (x >= 0 && x <= 1 && y >= 0 && y <= 1) {
          targetX = x;
          targetY = y;
          active = true;
        }
      }
      step(field, params, false, calmTarget, active, targetX, targetY);
    },
    resize(width, height, dpr) {
      const w = Math.max(1, Math.round(width));
      const h = Math.max(1, Math.round(height));
      const cell = w < 768 ? params.gridMobile : params.gridDesktop;
      const expectedW = Math.max(params.minGridWidth, Math.floor(w / cell));
      const expectedH = Math.max(params.minGridHeight, Math.floor(h / cell));
      if (!field || field.w !== expectedW || field.h !== expectedH || grid.cell !== cell) {
        const oldTexture = field?.texture;
        createField(w, h);
        oldTexture?.dispose();
      }
      renderer.setPixelRatio(clamp(dpr || 1, 1, 2));
      renderer.setSize(w, h, false);
    },
    render() {
      renderer.render(scene, camera);
    },
    destroy() {
      this.onPause();
      ctaButtons.forEach((button) => {
        button.removeEventListener('pointerenter', onCtaEnter);
        button.removeEventListener('pointerleave', onCtaLeave);
      });
      field?.texture.dispose();
      geometry.dispose();
      material.dispose();
      renderer.dispose();
    },
  };
}

// ===== heat-field.js (from src/sections/get-started/heat-field.js) =====

/* T14c heat field simulation. The grid, 16-point tail, smoothing and decay
   constants are read from get-started.json; this module only advances the
   Uint8Array field and its DataTexture. */

function mulberry32(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = Math.imul((state ^ (state >>> 15)) | 1, state);
    value = (value + Math.imul((value ^ (value >>> 7)) | 61, value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 0x100000000;
  };
}

function stamp(target, x, y, radius, strength) {
  const radiusPx = Math.max(2, radius);
  const radiusSq = radiusPx * radiusPx;
  const cx = x * (target.w - 1);
  const cy = y * (target.h - 1);
  const minX = Math.max(0, Math.floor(cx - radiusPx));
  const maxX = Math.min(target.w - 1, Math.ceil(cx + radiusPx));
  const minY = Math.max(0, Math.floor(cy - radiusPx));
  const maxY = Math.min(target.h - 1, Math.ceil(cy + radiusPx));

  for (let row = minY; row <= maxY; row += 1) {
    for (let col = minX; col <= maxX; col += 1) {
      const dx = col - cx;
      const dy = row - cy;
      const distanceSq = dx * dx + dy * dy;
      if (distanceSq > radiusSq) continue;
      const falloff = 1 - Math.sqrt(distanceSq) / radiusPx;
      const index = row * target.w + col;
      const value = target.next[index] + strength * falloff * falloff;
      target.next[index] = value > 255 ? 255 : value;
    }
  }
}

export function step(target, params, calm, calmTarget, active, targetX, targetY) {
  target.tick += 1;
  const smoothing = calm ? params.smoothCalm : params.smoothActive;
  const previousX = target.mx;
  const previousY = target.my;
  target.mx += (targetX - target.mx) * smoothing;
  target.my += (targetY - target.my) * smoothing;
  target.vx = target.mx - previousX;
  target.vy = target.my - previousY;
  const speed = Math.hypot(target.vx, target.vy);

  const desiredCalm = clamp(calmTarget, 0, 1);
  const calmRate = desiredCalm > target.calm ? params.calmRise : params.calmFall;
  target.calm += (desiredCalm - target.calm) * calmRate;
  const calmAmount = target.calm;
  const activeAmount = 1 - calmAmount;

  target.energy = active
    ? Math.min(
        1,
        params.energyKeep * target.energy
          + (params.energyBase + params.energySpeed * speed) * activeAmount
      )
    : params.energyIdleKeep * target.energy;
  target.energy *= params.energyFloor + params.energyGain * activeAmount;

  const wind = calm
    ? 0
    : clamp(
        Math.round(params.windGain * target.vx * activeAmount),
        -params.windLimit,
        params.windLimit
      );
  const decay = (calm ? params.decayCalm : params.decayActive)
    + params.decayCalmGain * calmAmount;

  for (let row = target.h - 1; row >= 1; row -= 1) {
    for (let col = 0; col < target.w; col += 1) {
      const sourceX = clamp(col + ((target.rng() * 3) | 0) - 1 + wind, 0, target.w - 1);
      const decayed = target.heat[(row - 1) * target.w + sourceX] - decay - ((target.rng() * 3) | 0);
      target.next[row * target.w + col] = Math.max(0, decayed);
    }
  }

  const bottomBase = params.bottomBase + params.bottomGain * activeAmount;
  const bottomSpread = params.bottomSpreadBase + params.bottomSpreadGain * activeAmount;
  for (let col = 0; col < target.w; col += 1) {
    target.next[col] = bottomBase + target.rng() * bottomSpread;
  }
  if (!calm && target.rng() < params.sparkChance * activeAmount) {
    const col = (target.rng() * target.w) | 0;
    const row = (target.rng() * params.sparkTopRatio * target.h * activeAmount) | 0;
    target.next[row * target.w + col] = 255;
  }

  if (target.energy > params.energyMin && activeAmount > params.liveMin) {
    const radius = (params.radiusBase
      + params.radiusEnergy * target.energy
      + params.radiusSpeed * speed)
      * (params.radiusCalmFactor + params.radiusActiveFactor * activeAmount);
    const strength = (params.strengthBase + params.strengthEnergy * target.energy) * activeAmount;
    stamp(target, target.mx, target.my, radius, strength);

    if (!calm && speed > params.echoSpeedThreshold) {
      for (let index = 1; index <= params.echoCount; index += 1) {
        const offset = index / 4;
        stamp(
          target,
          target.mx - target.vx * offset * params.echoDistance,
          target.my - target.vy * offset * params.echoDistance,
          radius * (1 - params.echoRadiusStep * offset),
          strength * (1 - params.echoStrengthStep * offset)
        );
      }
    }

    const tailOffset = (target.tick % params.tailPoints) * 3;
    target.trail[tailOffset] = target.mx;
    target.trail[tailOffset + 1] = target.my;
    target.trail[tailOffset + 2] = target.energy;
    for (let index = 0; index < params.tailPoints; index += 1) {
      const tailEnergy = target.trail[index * 3 + 2];
      if (tailEnergy < params.tailEnergyMin) continue;
      stamp(
        target,
        target.trail[index * 3],
        target.trail[index * 3 + 1],
        params.tailRadiusBase + params.tailRadiusGain * tailEnergy,
        (params.tailStrengthBase + params.tailStrengthGain * tailEnergy) * activeAmount
      );
      target.trail[index * 3 + 2] = tailEnergy
        * (params.tailDecayBase - params.tailDecayCalm * calmAmount);
    }
  }

  target.heat.set(target.next);
  for (let index = 0; index < target.heat.length; index += 1) {
    const value = target.heat[index];
    const rgbaIndex = index * 4;
    target.rgba[rgbaIndex] = value;
    target.rgba[rgbaIndex + 1] = value;
    target.rgba[rgbaIndex + 2] = value;
    target.rgba[rgbaIndex + 3] = 255;
  }
  target.texture.needsUpdate = true;
}

export function createHeatField(width, height, params) {
  const cell = width < 768 ? params.gridMobile : params.gridDesktop;
  const w = Math.max(params.minGridWidth, Math.floor(width / cell));
  const h = Math.max(params.minGridHeight, Math.floor(height / cell));
  const rgba = new Uint8Array(w * h * 4);
  const texture = new THREE.DataTexture(rgba, w, h, THREE.RGBAFormat, THREE.UnsignedByteType);
  texture.minFilter = THREE.NearestFilter;
  texture.magFilter = THREE.NearestFilter;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.generateMipmaps = false;
  texture.flipY = false;
  texture.needsUpdate = true;

  const field = {
    w,
    h,
    heat: new Uint8Array(w * h),
    next: new Uint8Array(w * h),
    rgba,
    texture,
    mx: 0.5,
    my: 0.08,
    vx: 0,
    vy: 0,
    energy: 0,
    calm: 0,
    trail: new Float32Array(params.tailPoints * 3),
    tick: 0,
    rng: mulberry32((Date.now() ^ 0x9e3779b9) >>> 0),
  };
  for (let index = 0; index < cell + 36; index += 1) {
    step(field, params, true, 0, false, 0.5, 0.08);
  }
  return { field, grid: { w, h, cell } };
}
