import * as THREE from "three";
import { clamp, degrees, disposeObject } from "./scene-helpers.js";

const textureLoader = new THREE.TextureLoader();

function safeImageUrl(value) {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (!trimmed) return "";
  try {
    const url = new URL(trimmed);
    return url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}

function wrapText(ctx, text, maxWidth) {
  const words = String(text || "").trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && line) { lines.push(line); line = word; } else { line = next; }
  }
  if (line) lines.push(line);
  return lines.slice(0, 4);
}

function makeTileTexture({ name, imageUrl }) {
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (!ctx) return new THREE.CanvasTexture(canvas);
  ctx.fillStyle = "#ecf4d3";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = "#d1d1d1";
  ctx.lineWidth = 8;
  ctx.strokeRect(18, 18, canvas.width - 36, canvas.height - 36);
  ctx.fillStyle = "#88ad35";
  ctx.fillRect(36, 36, canvas.width - 72, 10);
  ctx.fillStyle = "#222222";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "600 52px Inter, Arial, sans-serif";
  const lines = wrapText(ctx, name || "Product", canvas.width - 120);
  const startY = canvas.height / 2 - ((lines.length - 1) * 34);
  lines.forEach((line, index) => ctx.fillText(line, canvas.width / 2, startY + index * 68));
  ctx.fillStyle = "#55701f";
  ctx.font = "500 24px Inter, Arial, sans-serif";
  ctx.fillText("Tusk & Turtle", canvas.width / 2, canvas.height - 72);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  const safe = safeImageUrl(imageUrl);
  if (safe) {
    textureLoader.load(safe, (imgTexture) => {
      imgTexture.colorSpace = THREE.SRGBColorSpace;
      const image = imgTexture.image;
      const iw = image?.width || canvas.width;
      const ih = image?.height || canvas.height;
      const scale = Math.max(canvas.width / iw, canvas.height / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      ctx.drawImage(image, (canvas.width - dw) / 2, (canvas.height - dh) / 2, dw, dh);
      ctx.fillStyle = "rgba(255,255,255,0.74)";
      ctx.fillRect(0, canvas.height - 120, canvas.width, 120);
      ctx.fillStyle = "#222222";
      ctx.font = "600 42px Inter, Arial, sans-serif";
      ctx.fillText(String(name || "Product"), canvas.width / 2, canvas.height - 62);
      texture.needsUpdate = true;
    });
  }
  return texture;
}

async function loadTiles(config) {
  if (Array.isArray(config.tiles) && config.tiles.length) return config.tiles;
  if (config.tileSource) {
    try {
      const response = await fetch(config.tileSource, { cache: "no-cache" });
      if (response.ok) {
        const data = await response.json();
        if (Array.isArray(data)) return data;
      }
    } catch {}
  }
  const images = Array.isArray(config.images) ? config.images : [];
  return images.map((image, index) => ({ name: `Product ${index + 1}`, image_url: image }));
}

function easeProgress(progress) {
  return THREE.MathUtils.lerp(0.4, 0.9, THREE.MathUtils.smoothstep(progress, 0.1, 0.9));
}

function orbitPoint(angle, progress, params, target) {
  const eased = easeProgress(progress);
  const pitch = Math.sin(degrees(THREE.MathUtils.lerp(params.tiltX, params.tiltXEnd, eased))) * 0.35;
  const radius = params.radiusX;
  target.set(Math.sin(angle) * radius + params.cx, params.cy + pitch * Math.cos(angle) * 0.25, Math.cos(angle) * radius);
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

function makeVignette(color = "#ffffff") {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const context = canvas.getContext("2d");
  if (!context) return new THREE.CanvasTexture(canvas);
  const gradient = context.createRadialGradient(256, 256, 61.44, 256, 256, 256);
  // Light-theme veil (no hard-coded dark gradient).
  gradient.addColorStop(0, "rgba(236, 244, 211, 0.85)");
  gradient.addColorStop(0.45, "rgba(255, 255, 255, 0.42)");
  gradient.addColorStop(1, "rgba(255, 255, 255, 0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 512, 512);
  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

export async function createScene({ canvas, config, palette, container }) {
  const params = config.params;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: config.renderer.antialias !== false, alpha: config.renderer.alpha !== false, powerPreference: config.renderer.powerPreference || "default", stencil: config.renderer.stencil === true });
  renderer.setClearColor(new THREE.Color(palette.fog), 0);

  const frontCanvas = document.createElement("canvas");
  frontCanvas.className = "scene-canvas scene-canvas--front";
  frontCanvas.setAttribute("aria-hidden", "true");
  frontCanvas.dataset.ready = "true";
  container.parentElement.appendChild(frontCanvas);
  const front = new THREE.WebGLRenderer({ canvas: frontCanvas, antialias: true, alpha: true });
  front.setClearColor(0x000000, 0);

  renderer.clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, 0, -1), 0)];
  front.clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, 0, 1), 0)];

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(config.camera.fov, 1, config.camera.near ?? 0.1, config.camera.far ?? 1000);
  camera.position.fromArray(config.camera.position);
  camera.lookAt(...config.camera.lookAt);
  const group = new THREE.Group();
  scene.add(group);

  const vignetteTexture = makeVignette(palette.fog);
  const vignette = new THREE.Mesh(
    new THREE.PlaneGeometry(params.vignetteSize[0], params.vignetteSize[1]),
    new THREE.MeshBasicMaterial({ map: vignetteTexture, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })
  );
  vignette.position.set(params.cx, params.cy, 0);
  vignette.renderOrder = 5;
  group.add(vignette);

  const tiles = await loadTiles(config);
  const fallback = [{ name: "Tusk and Turtle", image_url: null }];
  const source = tiles.length ? tiles : fallback;
  const count = params.imageCount || source.length || 12;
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

  for (let index = 0; index < count; index += 1) {
    const item = source[index % source.length] || fallback[0];
    const baseAngle = (index / count) * Math.PI * 2;
    baseAngles.push(baseAngle);
    const aspect = 1.8;
    const geometry = curvedPlane(0.5 * aspect, params.curveRadius);
    const texture = makeTileTexture({ name: item.name, imageUrl: item.image_url });
    texturesLoaded += 1;
    const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, color: 0xffffff });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.userData.baseAngle = baseAngle;
    mesh.userData.aspect = aspect;
    group.add(mesh);
    cards.push(mesh);
  }

  let liveProgress = 0;
  let liveElapsed = 0;

  function orient(mesh, baseAngle, value, elapsed) {
    const phase = baseAngle + easeProgress(value) * Math.PI * 2 * (params.scrollTurns ?? 0.85) + elapsed * (params.speed ?? 0.16);
    orbitPoint(phase, value, params, point);
    orbitPoint(phase + 0.05, value, params, tangentPoint);
    tangent.subVectors(tangentPoint, point);
    if (tangent.lengthSq() < 1e-4) { quatTilt.identity(); }
    else {
      tangent.normalize();
      radial.subVectors(point, center);
      radial.addScaledVector(tangent, -radial.dot(tangent));
      if (radial.lengthSq() < 1e-4) radial.crossVectors(upRef, tangent);
      radial.normalize();
      right.copy(tangent);
      up.crossVectors(radial, right);
      if (up.y < 0) { right.negate(); up.crossVectors(radial, right); }
      up.normalize();
      right.crossVectors(up, radial).normalize();
      basis.makeBasis(right, up, radial);
      quatTilt.setFromRotationMatrix(basis);
      if (params.bank >= 1) { mesh.quaternion.copy(quatTilt); }
      else {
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

  function resize(width, height, dpr) {
    camera.aspect = width / Math.max(height, 1);
    camera.updateProjectionMatrix();
    const heading = container.parentElement.querySelector("h2");
    const fontPx = parseFloat(getComputedStyle(heading).fontSize) || 48;
    const visibleHeight = 2 * camera.position.distanceTo(center) * Math.tan(degrees(camera.fov) / 2);
    const pxPerUnit = height / visibleHeight;
    const radiusPx = Math.min(fontPx * 8, width * 0.46);
    params.radiusX = radiusPx / pxPerUnit;
    api.radius = params.radiusX;
    vignette.scale.setScalar(params.radiusX / 2.2);
    for (const target of [renderer, front]) { target.setPixelRatio(dpr); target.setSize(width, height, false); }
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
      api.angle = easeProgress(liveProgress) * Math.PI * 2 * (params.scrollTurns ?? 0.85);
      for (let index = 0; index < cards.length; index += 1) orient(cards[index], baseAngles[index], liveProgress, liveElapsed);
      api.items = cards.map((card) => ({ x: Number(card.position.x.toFixed(6)), y: Number(card.position.y.toFixed(6)), z: Number(card.position.z.toFixed(6)) }));
    },
    render() { vignette.visible = true; renderer.render(scene, camera); vignette.visible = false; front.render(scene, camera); },
    destroy() {
      cards.forEach((card) => { disposeObject(card); card.geometry?.dispose?.(); card.material?.map?.dispose?.(); card.material?.dispose?.(); });
      vignetteTexture.dispose(); disposeObject(vignette); vignette.geometry.dispose(); vignette.material.dispose(); renderer.dispose(); front.dispose(); frontCanvas.remove();
    },
  };
  api.update(0, 0);
  return api;
}