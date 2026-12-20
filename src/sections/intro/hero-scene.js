import * as THREE from 'three';
import { clamp, disposeObject } from '../../core/three-utils.js';

export function createScene({ canvas, config, palette }) {
  const settings = config.params.helix;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: config.renderer.antialias !== false,
    alpha: config.renderer.alpha !== false,
    powerPreference: config.renderer.powerPreference || 'default',
  });
  renderer.setClearColor(new THREE.Color(palette.fog), 0);

  const scene = new THREE.Scene();
  if (config.fog) {
    scene.fog = new THREE.Fog(new THREE.Color(palette.fog), config.fog.near, config.fog.far);
  }

  const camera = new THREE.PerspectiveCamera(config.camera.fov, 1, 0.1, 100);
  camera.position.fromArray(config.camera.position);
  camera.lookAt(...config.camera.lookAt);

  const group = new THREE.Group();
  group.rotation.fromArray(config.params.groupRotation);
  scene.add(group);

  const cards = [];
  for (let index = 0; index < settings.cardCount; index += 1) {
    const progress = settings.cardCount > 1 ? index / (settings.cardCount - 1) : 0;
    const angle = progress * settings.turns * Math.PI * 2 + settings.spin;
    const geometry = new THREE.BoxGeometry(settings.cardHeight, settings.cardHeight, 0.12);
    const material = new THREE.MeshStandardMaterial({
      color: new THREE.Color(index % 2 === 0 ? palette.card : palette.cardAlt),
      roughness: 0.62,
      metalness: 0.08,
    });
    const card = new THREE.Mesh(geometry, material);
    card.position.set(
      Math.sin(angle) * settings.radius,
      settings.yStart + progress * (settings.yEnd - settings.yStart),
      Math.cos(angle) * settings.curveRadius
    );
    card.rotation.set(0, angle, Math.sign(Math.cos(angle)) * settings.bank * 0.18);
    card.userData.baseRotation = card.rotation.z;
    group.add(card);
    cards.push(card);
  }

  const ambient = new THREE.AmbientLight(new THREE.Color(palette.light), config.params.lights.ambient);
  const key = new THREE.DirectionalLight(new THREE.Color(palette.light), config.params.lights.directional);
  key.position.set(3, 4, 5);
  scene.add(ambient, key);

  const baseY = group.rotation.y;
  let lastWidth = 1;
  let lastHeight = 1;

  return {
    objectCount: cards.length,
    update(progress) {
      group.rotation.y = baseY + progress * settings.spin * 0.12;
      cards.forEach((card, index) => {
        card.rotation.z = card.userData.baseRotation
          + progress * 0.2 * (index % 2 === 0 ? 1 : -1);
      });
    },
    resize(width, height, dpr) {
      lastWidth = Math.max(1, width);
      lastHeight = Math.max(1, height);
      renderer.setPixelRatio(clamp(dpr || 1, 1, 2));
      renderer.setSize(lastWidth, lastHeight, false);
      camera.aspect = lastWidth / lastHeight;
      camera.updateProjectionMatrix();
      const aspect = clamp(camera.aspect, settings.minAspect, settings.maxAspect);
      cards.forEach((card) => {
        card.scale.x = aspect * (1 + (settings.gap / settings.totalHeight));
      });
    },
    render() {
      renderer.render(scene, camera);
    },
    destroy() {
      disposeObject(group);
      renderer.dispose();
    },
  };
}
