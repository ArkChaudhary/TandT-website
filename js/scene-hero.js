import * as THREE from "three";
import { clamp, lerp, disposeObject } from "./scene-helpers.js";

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
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, 4);
}

function makeTileTexture({ name, imageUrl }) {
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (!ctx) return { texture: new THREE.CanvasTexture(canvas), isImage: false };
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
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const image = imgTexture.image;
      const iw = image?.width || canvas.width;
      const ih = image?.height || canvas.height;
      const scale = Math.max(canvas.width / iw, canvas.height / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      ctx.drawImage(image, (canvas.width - dw) / 2, (canvas.height - dh) / 2, dw, dh);
      ctx.fillStyle = "rgba(255,255,255,0.72)";
      ctx.fillRect(0, canvas.height - 120, canvas.width, 120);
      ctx.fillStyle = "#222222";
      ctx.font = "600 42px Inter, Arial, sans-serif";
      ctx.fillText(String(name || "Product"), canvas.width / 2, canvas.height - 62);
      texture.needsUpdate = true;
    });
  }

  return { texture, isImage: Boolean(safe) };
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
  const y = (t - 0.5) * settings.totalHeight + lerp(settings.yStart, settings.yEnd, progress);
  return out.set(Math.sin(angle) * settings.radius, y, Math.cos(angle) * settings.curveRadius);
}

function orient(card, t, progress, settings) {
  pointAt(t, progress, 0, settings, position);
  pointAt(t, progress, 0.08, settings, ahead);
  tangent.subVectors(ahead, position);
  card.position.copy(position);
  if (tangent.lengthSq() <= 1e-4) { card.quaternion.identity(); return; }
  tangent.normalize();
  centre.set(0, position.y, 0);
  radial.subVectors(position, centre);
  radial.addScaledVector(tangent, -radial.dot(tangent));
  if (radial.lengthSq() <= 1e-4) radial.crossVectors(UP, tangent);
  radial.normalize();
  binormal.crossVectors(radial, tangent);
  if (binormal.y < 0) { tangent.negate(); binormal.crossVectors(radial, tangent); }
  binormal.normalize();
  tangent.crossVectors(binormal, radial).normalize();
  matrix.makeBasis(tangent, binormal, radial);
  basis.setFromRotationMatrix(matrix);
  if (settings.bank >= 1) { card.quaternion.copy(basis); return; }
  tangent.crossVectors(UP, radial).normalize();
  binormal.crossVectors(radial, tangent).normalize();
  matrix.makeBasis(tangent, binormal, radial);
  bank.setFromRotationMatrix(matrix);
  card.quaternion.copy(bank.slerp(basis, settings.bank));
}

function cardWidth(aspect, settings) {
  return settings.cardHeight * clamp(aspect, settings.minAspect, settings.maxAspect);
}

function cardOffsets(widths, settings) {
  if (widths.length <= 1) return [0.5];
  const pathLength = Math.hypot(settings.radius * settings.turns * Math.PI * 2, settings.totalHeight);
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

export async function createScene({ canvas, config, palette }) {
  const base = config.params.helix;
  const host = canvas.parentElement;
  const aspect = host.clientWidth / Math.max(host.clientHeight, 1);
  const settings = base.wide && aspect >= base.wide.minAspect ? { ...base, ...base.wide } : base;
  const tiles = await loadTiles(config);
  const fallback = [{ name: "Tusk and Turtle", image_url: null }];
  const source = tiles.length ? tiles : fallback;
  const cardData = Array.from({ length: settings.cardCount }, (_, index) => source[index % source.length] || fallback[0]);
  const textures = cardData.map((item) => makeTileTexture({ name: item.name, imageUrl: item.image_url }));

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: config.renderer.antialias !== false, alpha: config.renderer.alpha !== false, powerPreference: config.renderer.powerPreference || "default", stencil: config.renderer.stencil === true });
  renderer.setClearColor(new THREE.Color(palette.fog), 0);
  const scene = new THREE.Scene();
  if (config.fog) scene.fog = new THREE.Fog(new THREE.Color(palette.fog), config.fog.near, config.fog.far);
  const camera = new THREE.PerspectiveCamera(config.camera.fov, 1, config.camera.near ?? 0.1, config.camera.far ?? 1000);
  camera.position.fromArray(config.camera.position);
  camera.lookAt(...config.camera.lookAt);
  const group = new THREE.Group();
  group.rotation.fromArray(config.params.groupRotation);
  scene.add(group);

  const widths = textures.map(() => cardWidth(1.5, settings));
  const offsets = cardOffsets(widths, settings);
  const cards = textures.map((entry, index) => {
    const mesh = new THREE.Mesh(
      curvedPlane(widths[index], settings.cardHeight, settings.curveRadius),
      new THREE.MeshBasicMaterial({ map: entry.texture, toneMapped: false, side: THREE.DoubleSide, fog: true })
    );
    group.add(mesh);
    return mesh;
  });

  let rotationY = 0;
  let lastWidth = 1;
  let lastHeight = 1;
  let lastDpr = 1;
  let progressValue = 0;

  const update = (progress) => {
    progressValue = clamp(progress, 0, 1);
    rotationY = progressValue * settings.spin;
    cards.forEach((card, index) => orient(card, offsets[index], progressValue, settings));
  };
  update(0);

  return {
    objectCount: cards.length,
    cardCount: cards.length,
    texturesLoaded: textures.length,
    get rotationY() { return rotationY; },
    get positionY() { return cards[0]?.position.y ?? 0; },
    update,
    resize(width, height, dpr) {
      lastWidth = Math.max(1, width); lastHeight = Math.max(1, height); lastDpr = clamp(dpr || 1, 1, 2);
      renderer.setPixelRatio(lastDpr);
      renderer.setSize(lastWidth, lastHeight, false);
      camera.aspect = lastWidth / lastHeight;
      camera.updateProjectionMatrix();
    },
    render() { renderer.render(scene, camera); },
    destroy() {
      disposeObject(group);
      cards.forEach((card) => { card.geometry?.dispose?.(); card.material?.map?.dispose?.(); card.material?.dispose?.(); });
      renderer.dispose();
    },
  };
}