import * as THREE from 'three';
import { clamp, colorToRgba, degrees, disposeObject, lerp } from '../../core/three-utils.js';

export function createScene({ canvas, config, palette }) {
  const params = config.params;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: config.renderer.antialias !== false,
    alpha: config.renderer.alpha !== false,
    powerPreference: config.renderer.powerPreference || 'default',
  });
  renderer.setClearColor(new THREE.Color(palette.fog), 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(config.camera.fov, 1, 0.1, 100);
  camera.position.fromArray(config.camera.position);
  camera.lookAt(...config.camera.lookAt);

  const group = new THREE.Group();
  scene.add(group);
  const loader = new THREE.TextureLoader();
  const cards = [];
  const baseRotations = [];
  let texturesLoaded = 0;

  for (let index = 0; index < params.imageCount; index += 1) {
    const progress = params.imageCount > 1 ? index / (params.imageCount - 1) : 0;
    const angle = progress * params.scrollTurns * Math.PI * 2 + params.cx * Math.PI * 2;
    const geometry = new THREE.PlaneGeometry(params.plane[0], params.plane[1]);
    const material = new THREE.MeshBasicMaterial({
      color: new THREE.Color(index % 2 === 0 ? palette.card : palette.cardAlt),
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
    });
    loader.load(
      config.images[index % config.images.length],
      (texture) => {
        texture.colorSpace = THREE.SRGBColorSpace;
        material.map = texture;
        material.needsUpdate = true;
        texturesLoaded += 1;
      },
      undefined,
      () => { texturesLoaded += 1; }
    );
    const card = new THREE.Mesh(geometry, material);
    card.position.set(
      Math.cos(angle) * params.radiusX + params.cx,
      Math.sin(angle) * params.radiusZ + params.cy,
      (progress - 0.5) * params.curveRadius * 2
    );
    card.rotation.set(
      degrees(lerp(params.tiltX, params.tiltXEnd, progress)),
      angle + degrees(params.bank * 8),
      degrees(lerp(params.tiltZ, params.tiltZEnd, progress))
    );
    baseRotations.push(card.rotation.y);
    group.add(card);
    cards.push(card);
  }

  // 512px radial vignette, rebuilt from the CSS token so no colour literal
  // lives outside tokens.css.
  const vignetteCanvas = document.createElement('canvas');
  vignetteCanvas.width = params.vignetteSize;
  vignetteCanvas.height = params.vignetteSize;
  const context = vignetteCanvas.getContext('2d');
  const gradient = context.createRadialGradient(
    vignetteCanvas.width / 2,
    vignetteCanvas.height / 2,
    0,
    vignetteCanvas.width / 2,
    vignetteCanvas.height / 2,
    vignetteCanvas.width / 2
  );
  gradient.addColorStop(0, colorToRgba(palette.fog, 0));
  gradient.addColorStop(0.65, colorToRgba(palette.fog, 0.12));
  gradient.addColorStop(1, colorToRgba(palette.fog, 0.9));
  context.fillStyle = gradient;
  context.fillRect(0, 0, vignetteCanvas.width, vignetteCanvas.height);
  const vignette = new THREE.Sprite(new THREE.SpriteMaterial({
    map: new THREE.CanvasTexture(vignetteCanvas),
    transparent: true,
    depthTest: false,
  }));
  vignette.position.z = 2;
  vignette.scale.set(20, 12, 1);
  vignette.renderOrder = 10;
  scene.add(vignette);

  return {
    objectCount: cards.length,
    get texturesLoaded() {
      return texturesLoaded;
    },
    get rotation() {
      return { x: group.rotation.x, y: group.rotation.y, z: group.rotation.z };
    },
    update(progress) {
      group.rotation.y = progress * params.scrollTurns * Math.PI * 2 + params.cx;
      group.rotation.x = degrees(lerp(params.tiltX, params.tiltXEnd, progress)) + params.cy;
      group.rotation.z = degrees(lerp(params.tiltZ, params.tiltZEnd, progress));
      cards.forEach((card, index) => {
        card.rotation.y = baseRotations[index]
          + progress * params.speed * Math.PI * (index % 2 === 0 ? 1 : -1);
      });
    },
    resize(width, height, dpr) {
      renderer.setPixelRatio(clamp(dpr || 1, 1, 2));
      renderer.setSize(Math.max(1, width), Math.max(1, height), false);
      camera.aspect = Math.max(1, width) / Math.max(1, height);
      camera.updateProjectionMatrix();
    },
    render() {
      renderer.render(scene, camera);
    },
    destroy() {
      disposeObject(scene);
      renderer.dispose();
    },
  };
}
