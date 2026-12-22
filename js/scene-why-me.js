import * as THREE from 'three';
import { clamp, degrees, disposeObject } from './scene-helpers.js';

function easeProgress(progress) {
  return THREE.MathUtils.lerp(0.4, 0.9, THREE.MathUtils.smoothstep(progress, 0.1, 0.9));
}

function orbitPoint(angle, progress, params, target) {
  const eased = easeProgress(progress);
  // Original used Euler tilt on an XZ ellipse (recovered). Keep XZ orbit distance
  // equal (radiusX==radiusZ, owner-requested) while applying a small pitch from
  // recovered tiltX so cards pass in front/behind the heading plane.
  const pitch = Math.sin(degrees(THREE.MathUtils.lerp(params.tiltX, params.tiltXEnd, eased))) * 0.35;
  const radius = params.radiusX;
  target.set(
    Math.sin(angle) * radius + params.cx,
    params.cy + pitch * Math.cos(angle) * 0.25,
    Math.cos(angle) * radius
  );
  return target;
}

function curvedPlane(width, curveRadius) {
  const geometry = new THREE.PlaneGeometry(width, 0.5, 32, 1);
  const position = geometry.attributes.position;
  for (let index = 0; index < position.count; index += 1) {
    const theta = position.getX(index) / curveRadius;
    position.setX(index, curveRadius * Math.sin(theta));
    position.setZ(index, curveRadius * (Math.cos(theta) - 1));
  }
  position.needsUpdate = true;
  geometry.computeVertexNormals();
  return geometry;
}

function makeVignette() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const context = canvas.getContext('2d');
  if (!context) return new THREE.CanvasTexture(canvas);
  const gradient = context.createRadialGradient(256, 256, 61.44, 256, 256, 256);
  gradient.addColorStop(0, 'rgba(5, 5, 5, 0.88)');
  gradient.addColorStop(0.45, 'rgba(5, 5, 5, 0.5)');
  gradient.addColorStop(1, 'rgba(5, 5, 5, 0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 512, 512);
  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

export function createScene({ canvas, config, palette, container }) {
  const params = config.params;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: config.renderer.antialias !== false,
    alpha: config.renderer.alpha !== false,
    powerPreference: config.renderer.powerPreference || 'default',
    stencil: config.renderer.stencil === true,
  });
  renderer.setClearColor(new THREE.Color(palette.fog), 0);

  const frontCanvas = document.createElement('canvas');
  frontCanvas.className = 'scene-canvas scene-canvas--front';
  frontCanvas.setAttribute('aria-hidden', 'true');
  frontCanvas.dataset.ready = 'true';
  container.parentElement.appendChild(frontCanvas);
  const front = new THREE.WebGLRenderer({ canvas: frontCanvas, antialias: true, alpha: true });
  front.setClearColor(0x000000, 0);

  // A plane keeps the side its normal points to.
  renderer.clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, 0, -1), 0)]; // z <= 0
  front.clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, 0, 1), 0)]; // z >= 0

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(
    config.camera.fov,
    1,
    config.camera.near ?? 0.1,
    config.camera.far ?? 1000
  );
  camera.position.fromArray(config.camera.position);
  camera.lookAt(...config.camera.lookAt);

  const group = new THREE.Group();
  scene.add(group);

  // Recovered from .backup tl(): dark radial vignette behind the cards.
  const vignetteTexture = makeVignette();
  const vignette = new THREE.Mesh(
    new THREE.PlaneGeometry(params.vignetteSize[0], params.vignetteSize[1]),
    new THREE.MeshBasicMaterial({
      map: vignetteTexture,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    })
  );
  vignette.position.set(params.cx, params.cy, 0);
  vignette.renderOrder = 5;
  group.add(vignette);

  const loader = new THREE.TextureLoader();
  const cards = [];
  const baseAngles = [];
  const point = new THREE.Vector3();
  const tangentPoint = new THREE.Vector3();
  const center = new THREE.Vector3(params.cx, params.cy, 0);
  const tangent = new THREE.Vector3();
  const radial = new THREE.Vector3();
  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  const upRef = new THREE.Vector3(0, 1, 0);
  const basis = new THREE.Matrix4();
  const quatTilt = new THREE.Quaternion();
  const quatFlat = new THREE.Quaternion();
  let texturesLoaded = 0;

  const imageUrls = config.images || [];
  const count = params.imageCount || imageUrls.length || 12;
  for (let index = 0; index < count; index += 1) {
    const url = imageUrls[index % imageUrls.length];
    const baseAngle = (index / count) * Math.PI * 2;
    baseAngles.push(baseAngle);
    const aspect = 1.8;
    const geometry = curvedPlane(0.5 * aspect, params.curveRadius);
    const material = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.userData.baseAngle = baseAngle;
    mesh.userData.aspect = aspect;
    group.add(mesh);
    cards.push(mesh);

    loader.load(
      url,
      (texture) => {
        texturesLoaded += 1;
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.needsUpdate = true;
        material.map = texture;
        material.needsUpdate = true;
        const imageAspect = texture.image?.width && texture.image?.height
          ? texture.image.width / texture.image.height
          : aspect;
        mesh.scale.set(imageAspect / aspect, 1, 1);
      },
      undefined,
      () => {}
    );
  }

  let liveProgress = 0;
  let liveElapsed = 0;

  function orient(mesh, baseAngle, value, elapsed) {
    const phase = baseAngle + easeProgress(value) * Math.PI * 2 * (params.scrollTurns ?? 0.85) + elapsed * (params.speed ?? 0.16);
    orbitPoint(phase, value, params, point);
    orbitPoint(phase + 0.05, value, params, tangentPoint);

    tangent.subVectors(tangentPoint, point);
    if (tangent.lengthSq() < 1e-4) {
      quatTilt.identity();
    } else {
      tangent.normalize();
      radial.subVectors(point, center);
      radial.addScaledVector(tangent, -radial.dot(tangent));
      if (radial.lengthSq() < 1e-4) radial.crossVectors(upRef, tangent);
      radial.normalize();
      right.copy(tangent);
      up.crossVectors(radial, right);
      if (up.y < 0) {
        right.negate();
        up.crossVectors(radial, right);
      }
      up.normalize();
      right.crossVectors(up, radial).normalize();
      basis.makeBasis(right, up, radial);
      quatTilt.setFromRotationMatrix(basis);

      if (params.bank >= 1) {
        mesh.quaternion.copy(quatTilt);
      } else {
        right.crossVectors(upRef, radial).normalize();
        up.crossVectors(radial, right).normalize();
        basis.makeBasis(right, up, radial);
        quatFlat.setFromRotationMatrix(basis);
        mesh.quaternion.copy(quatFlat).slerp(quatTilt, params.bank);
      }
    }
    mesh.position.copy(point);
    mesh.renderOrder = 10 * (point.z > 0 ? 1 : 0);
  }

  function applyLayout(value = liveProgress, elapsed = liveElapsed) {
    liveProgress = clamp(value, 0, 1);
    liveElapsed = elapsed;
    for (let index = 0; index < cards.length; index += 1) {
      orient(cards[index], baseAngles[index], liveProgress, liveElapsed);
    }
  }

  function resize(width, height, dpr) {
    camera.aspect = width / Math.max(height, 1);
    camera.updateProjectionMatrix();
    // Ring radius = 8 x heading font size, kept inside the screen.
    const heading = container.parentElement.querySelector('h2');
    const fontPx = parseFloat(getComputedStyle(heading).fontSize);
    const visibleHeight = 2 * camera.position.distanceTo(center)
      * Math.tan(degrees(camera.fov) / 2);
    const pxPerUnit = height / visibleHeight;
    const radiusPx = Math.min(fontPx * 8, width * 0.46);
    params.radiusX = radiusPx / pxPerUnit;
    api.radius = params.radiusX;
    vignette.scale.setScalar(params.radiusX / 2.2);
    for (const target of [renderer, front]) {
      target.setPixelRatio(dpr);
      target.setSize(width, height, false);
    }
  }

  const api = {
    objectCount: cards.length,
    itemCount: cards.length,
    radius: (params.radiusX + params.radiusZ) * 0.5,
    angle: 0,
    items: [],
    get texturesLoaded() { return texturesLoaded; },
    resize,
    update(progress, time) {
      liveProgress = clamp(progress, 0, 1);
      liveElapsed = time;
      // Monotonic scroll-driven orbit phase for diagnostics/tests.
      // Recovered: e1(progress) * PI*2*scrollTurns (e1 = eased 0.1..0.9).
      api.angle = easeProgress(liveProgress) * Math.PI * 2 * (params.scrollTurns ?? 0.85);
      for (let index = 0; index < cards.length; index += 1) {
        orient(cards[index], baseAngles[index], liveProgress, liveElapsed);
      }
      api.items = cards.map((card) => ({
        x: Number(card.position.x.toFixed(6)),
        y: Number(card.position.y.toFixed(6)),
        z: Number(card.position.z.toFixed(6)),
      }));
    },
    render() {
      vignette.visible = true;
      renderer.render(scene, camera);
      vignette.visible = false; // never draw the dark disc over the heading
      front.render(scene, camera);
    },
    destroy() {
      cards.forEach((card) => {
        disposeObject(card);
        card.geometry?.dispose?.();
        card.material?.map?.dispose?.();
        card.material?.dispose?.();
      });
      vignetteTexture.dispose();
      disposeObject(vignette);
      vignette.geometry.dispose();
      vignette.material.dispose();
      renderer.dispose();
      front.dispose();
      frontCanvas.remove();
    },
  };

  // Initial layout so exposed state is valid before first render.
  api.update(0, 0);
  return api;
}
