import * as THREE from 'three';
import { clamp, lerp } from '../../core/three-utils.js';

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
