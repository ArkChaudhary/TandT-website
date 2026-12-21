// ===== Hero scene =====
import * as THREE from 'three';
import { clamp, lerp, disposeObject } from './scene-helpers.js';



const textureLoader = new THREE.TextureLoader();

async function loadTextures(paths) {
  const unique = [...new Set(paths)];
  const entries = await Promise.all(unique.map(async (path) => {
    const texture = await textureLoader.loadAsync(path);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.needsUpdate = true;
    return [path, texture];
  }));
  return { unique, byPath: new Map(entries) };
}

/**
 * Independent rebuild of A-01 from the pristine .backup chunk. Camera, fog,
 * helix constants, card orientation, image order and pixelation values are
 * recovered; only the camera near/far planes are estimated (see hero.json).
 */
export async function createScene({ canvas, config, palette }) {
  const base = config.params.helix;
  const host = canvas.parentElement;
  const aspect = host.clientWidth / Math.max(host.clientHeight, 1);
  const settings = base.wide && aspect >= base.wide.minAspect ? { ...base, ...base.wide } : base;
  const imagePaths = config.images || [];
  if (!imagePaths.length) throw new Error('hero scene requires config.images');

  const { unique, byPath } = await loadTextures(imagePaths);
  const cardTextures = Array.from({ length: settings.cardCount }, (_, index) => (
    byPath.get(imagePaths[index % imagePaths.length])
  ));

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: config.renderer.antialias !== false,
    alpha: config.renderer.alpha !== false,
    powerPreference: config.renderer.powerPreference || 'default',
    stencil: config.renderer.stencil === true,
  });
  renderer.setClearColor(new THREE.Color(palette.fog), 0);

  const scene = new THREE.Scene();
  if (config.fog) {
    scene.fog = new THREE.Fog(new THREE.Color(palette.fog), config.fog.near, config.fog.far);
  }

  const camera = new THREE.PerspectiveCamera(
    config.camera.fov,
    1,
    config.camera.near ?? 0.1,
    config.camera.far ?? 1000
  );
  camera.position.fromArray(config.camera.position);
  camera.lookAt(...config.camera.lookAt);

  const group = new THREE.Group();
  group.rotation.fromArray(config.params.groupRotation);
  scene.add(group);

  const helix = createHelixCards({ group, settings, textures: cardTextures });
  const composer = createHelixComposer({
    renderer,
    scene,
    camera,
    params: config.params.pixelation,
  });
  helix.update(0);

  let lastWidth = 1;
  let lastHeight = 1;
  let lastDpr = 1;

  return {
    objectCount: helix.cardCount,
    cardCount: helix.cardCount,
    texturesLoaded: unique.length,
    get rotationY() {
      return helix.rotationY;
    },
    get positionY() {
      return helix.positionY;
    },
    update(progress, time) {
      helix.update(progress);
      composer.update(progress, time, lastDpr);
    },
    resize(width, height, dpr) {
      lastWidth = Math.max(1, width);
      lastHeight = Math.max(1, height);
      lastDpr = clamp(dpr || 1, 1, 2);
      renderer.setPixelRatio(lastDpr);
      renderer.setSize(lastWidth, lastHeight, false);
      camera.aspect = lastWidth / lastHeight;
      camera.updateProjectionMatrix();
      composer.resize(lastWidth, lastHeight, lastDpr);
    },
    render() {
      composer.render();
    },
    destroy() {
      disposeObject(group);
      composer.destroy();
      renderer.dispose();
    },
  };
}

// ===== Helix cards =====

// Recovered from the pristine .backup chunk (line 1). B() places a card on a
// curved helix; the second call with offset 0.08 supplies the forward tangent
// used to orient the card. All constants come from hero.json.

const UP = new THREE.Vector3(0, 1, 0);
const position = new THREE.Vector3();
const ahead = new THREE.Vector3();
const tangent = new THREE.Vector3();
const centre = new THREE.Vector3();
const radial = new THREE.Vector3();
const binormal = new THREE.Vector3();
const matrix = new THREE.Matrix4();
const basis = new THREE.Quaternion();
const bank = new THREE.Quaternion();

function pointAt(t, progress, offset, settings, out) {
  const angle = t * settings.turns * Math.PI * 2 + progress * settings.spin + offset;
  const y = (t - 0.5) * settings.totalHeight
    + lerp(settings.yStart, settings.yEnd, progress);
  return out.set(
    Math.sin(angle) * settings.radius,
    y,
    Math.cos(angle) * settings.curveRadius
  );
}

function orient(card, t, progress, settings) {
  pointAt(t, progress, 0, settings, position);
  pointAt(t, progress, 0.08, settings, ahead);
  tangent.subVectors(ahead, position);
  card.position.copy(position);
  if (tangent.lengthSq() <= 1e-4) {
    card.quaternion.identity();
    return;
  }
  tangent.normalize();

  centre.set(0, position.y, 0);
  radial.subVectors(position, centre);
  radial.addScaledVector(tangent, -radial.dot(tangent));
  if (radial.lengthSq() <= 1e-4) radial.crossVectors(UP, tangent);
  radial.normalize();

  binormal.crossVectors(radial, tangent);
  if (binormal.y < 0) {
    tangent.negate();
    binormal.crossVectors(radial, tangent);
  }
  binormal.normalize();
  tangent.crossVectors(binormal, radial).normalize();
  matrix.makeBasis(tangent, binormal, radial);
  basis.setFromRotationMatrix(matrix);

  if (settings.bank >= 1) {
    card.quaternion.copy(basis);
    return;
  }
  tangent.crossVectors(UP, radial).normalize();
  binormal.crossVectors(radial, tangent).normalize();
  matrix.makeBasis(tangent, binormal, radial);
  bank.setFromRotationMatrix(matrix);
  card.quaternion.copy(bank.slerp(basis, settings.bank));
}

function cardWidth(texture, settings) {
  const image = texture?.image;
  const aspect = image?.width && image?.height ? image.width / image.height : 1.4;
  return settings.cardHeight * clamp(aspect, settings.minAspect, settings.maxAspect);
}

function cardOffsets(widths, settings) {
  if (widths.length <= 1) return [0.5];
  const pathLength = Math.hypot(
    settings.radius * settings.turns * Math.PI * 2,
    settings.totalHeight
  );
  const offsets = [0];
  for (let index = 1; index < widths.length; index += 1) {
    const step = (0.5 * widths[index - 1] + settings.gap + 0.5 * widths[index]) / pathLength;
    offsets.push(offsets[index - 1] + step);
  }
  const shift = 0.5 - (offsets[0] + offsets[offsets.length - 1]) * 0.5;
  return offsets.map((value) => value + shift);
}

function curvedPlane(width, height, curveRadius) {
  const geometry = new THREE.PlaneGeometry(width, height, 32, 1);
  const vertices = geometry.attributes.position;
  for (let index = 0; index < vertices.count; index += 1) {
    const x = vertices.getX(index) / curveRadius;
    vertices.setX(index, curveRadius * Math.sin(x));
    vertices.setZ(index, curveRadius * (Math.cos(x) - 1));
  }
  vertices.needsUpdate = true;
  geometry.computeVertexNormals();
  return geometry;
}

/** Build the textured helix group and its scroll-driven placement. */
export function createHelixCards({ group, settings, textures }) {
  const widths = textures.map((texture) => cardWidth(texture, settings));
  const offsets = cardOffsets(widths, settings);
  const cards = textures.map((texture, index) => {
    const card = new THREE.Mesh(
      curvedPlane(widths[index], settings.cardHeight, settings.curveRadius),
      new THREE.MeshBasicMaterial({
        map: texture,
        toneMapped: false,
        side: THREE.DoubleSide,
        fog: true,
      })
    );
    group.add(card);
    return card;
  });

  // The wrapped Euler yaw is not monotonic. This getter exposes the unwrapped
  // progress * spin rotation term from B(), which is monotonic by construction.
  let rotationY = 0;

  return {
    cardCount: cards.length,
    get rotationY() {
      return rotationY;
    },
    get positionY() {
      return cards[0]?.position.y ?? 0;
    },
    update(progress) {
      rotationY = progress * settings.spin;
      cards.forEach((card, index) => orient(card, offsets[index], progress, settings));
    },
  };
}

// ===== Helix pixelation =====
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
