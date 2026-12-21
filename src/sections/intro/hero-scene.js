import * as THREE from 'three';
import { clamp, disposeObject } from '../../core/three-utils.js';
import { createHelixCards } from './helix-cards.js';
import { createHelixComposer } from './helix-pixelation.js';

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
  const settings = config.params.helix;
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
