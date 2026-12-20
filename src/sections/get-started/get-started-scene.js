import * as THREE from 'three';
import { clamp, tokenToVector3 } from '../../core/three-utils.js';
import { createHeatField, step } from './heat-field.js';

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
