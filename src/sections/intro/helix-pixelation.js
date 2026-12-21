import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

// The shader body is the recovered HelixPixelation effect body from line 1 of
// the pristine .backup chunk. The composer wiring is the local Three.js
// equivalent of the original R3F EffectComposer setup.

const shader = {
  uniforms: {
    tDiffuse: { value: null },
    resolution: { value: new THREE.Vector2(1, 1) },
    uPixelSize: { value: 1 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform vec2 resolution;
    uniform float uPixelSize;
    varying vec2 vUv;
    void main() {
      float pixelSize = max(uPixelSize, 1.0);
      vec2 grid = pixelSize / resolution;
      vec2 snapped = grid * (floor(vUv / grid) + 0.5);
      gl_FragColor = texture2D(tDiffuse, snapped);
    }
  `,
};

function smoothstep(value, min, max) {
  const t = Math.min(1, Math.max(0, (value - min) / (max - min)));
  return t * t * (3 - 2 * t);
}

function damp(current, target, lambda, delta) {
  return target + (current - target) * Math.exp(-lambda * delta);
}

/** Build the recovered scroll-velocity pixelation pass over the hero scene. */
export function createHelixComposer({ renderer, scene, camera, params }) {
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const pass = new ShaderPass(shader);
  composer.addPass(pass);

  let previousTime = 0;
  let previousProgress = 0;

  return {
    update(progress, time, dpr) {
      const delta = Math.max(time - previousTime, 1 / 240);
      previousTime = time;
      const speed = Math.abs(progress - previousProgress) / delta;
      previousProgress = progress;
      const target = 1 + params.gain * smoothstep(speed, params.speedMin, params.speedMax) * dpr;
      const current = pass.uniforms.uPixelSize.value;
      pass.uniforms.uPixelSize.value = damp(
        current,
        target,
        target > current ? params.rise : params.fall,
        delta
      );
    },
    resize(width, height, dpr) {
      composer.setPixelRatio(dpr);
      composer.setSize(width, height);
      pass.uniforms.resolution.value.set(width * dpr, height * dpr);
    },
    render() {
      composer.render();
    },
    destroy() {
      composer.dispose?.();
    },
  };
}
