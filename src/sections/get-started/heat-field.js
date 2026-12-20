import * as THREE from 'three';
import { clamp } from '../../core/three-utils.js';

/* T14c heat field simulation. The grid, 16-point tail, smoothing and decay
   constants are read from get-started.json; this module only advances the
   Uint8Array field and its DataTexture. */

function mulberry32(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = Math.imul((state ^ (state >>> 15)) | 1, state);
    value = (value + Math.imul((value ^ (value >>> 7)) | 61, value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 0x100000000;
  };
}

function stamp(target, x, y, radius, strength) {
  const radiusPx = Math.max(2, radius);
  const radiusSq = radiusPx * radiusPx;
  const cx = x * (target.w - 1);
  const cy = y * (target.h - 1);
  const minX = Math.max(0, Math.floor(cx - radiusPx));
  const maxX = Math.min(target.w - 1, Math.ceil(cx + radiusPx));
  const minY = Math.max(0, Math.floor(cy - radiusPx));
  const maxY = Math.min(target.h - 1, Math.ceil(cy + radiusPx));

  for (let row = minY; row <= maxY; row += 1) {
    for (let col = minX; col <= maxX; col += 1) {
      const dx = col - cx;
      const dy = row - cy;
      const distanceSq = dx * dx + dy * dy;
      if (distanceSq > radiusSq) continue;
      const falloff = 1 - Math.sqrt(distanceSq) / radiusPx;
      const index = row * target.w + col;
      const value = target.next[index] + strength * falloff * falloff;
      target.next[index] = value > 255 ? 255 : value;
    }
  }
}

export function step(target, params, calm, calmTarget, active, targetX, targetY) {
  target.tick += 1;
  const smoothing = calm ? params.smoothCalm : params.smoothActive;
  const previousX = target.mx;
  const previousY = target.my;
  target.mx += (targetX - target.mx) * smoothing;
  target.my += (targetY - target.my) * smoothing;
  target.vx = target.mx - previousX;
  target.vy = target.my - previousY;
  const speed = Math.hypot(target.vx, target.vy);

  const desiredCalm = clamp(calmTarget, 0, 1);
  const calmRate = desiredCalm > target.calm ? params.calmRise : params.calmFall;
  target.calm += (desiredCalm - target.calm) * calmRate;
  const calmAmount = target.calm;
  const activeAmount = 1 - calmAmount;

  target.energy = active
    ? Math.min(
        1,
        params.energyKeep * target.energy
          + (params.energyBase + params.energySpeed * speed) * activeAmount
      )
    : params.energyIdleKeep * target.energy;
  target.energy *= params.energyFloor + params.energyGain * activeAmount;

  const wind = calm
    ? 0
    : clamp(
        Math.round(params.windGain * target.vx * activeAmount),
        -params.windLimit,
        params.windLimit
      );
  const decay = (calm ? params.decayCalm : params.decayActive)
    + params.decayCalmGain * calmAmount;

  for (let row = target.h - 1; row >= 1; row -= 1) {
    for (let col = 0; col < target.w; col += 1) {
      const sourceX = clamp(col + ((target.rng() * 3) | 0) - 1 + wind, 0, target.w - 1);
      const decayed = target.heat[(row - 1) * target.w + sourceX] - decay - ((target.rng() * 3) | 0);
      target.next[row * target.w + col] = Math.max(0, decayed);
    }
  }

  const bottomBase = params.bottomBase + params.bottomGain * activeAmount;
  const bottomSpread = params.bottomSpreadBase + params.bottomSpreadGain * activeAmount;
  for (let col = 0; col < target.w; col += 1) {
    target.next[col] = bottomBase + target.rng() * bottomSpread;
  }
  if (!calm && target.rng() < params.sparkChance * activeAmount) {
    const col = (target.rng() * target.w) | 0;
    const row = (target.rng() * params.sparkTopRatio * target.h * activeAmount) | 0;
    target.next[row * target.w + col] = 255;
  }

  if (target.energy > params.energyMin && activeAmount > params.liveMin) {
    const radius = (params.radiusBase
      + params.radiusEnergy * target.energy
      + params.radiusSpeed * speed)
      * (params.radiusCalmFactor + params.radiusActiveFactor * activeAmount);
    const strength = (params.strengthBase + params.strengthEnergy * target.energy) * activeAmount;
    stamp(target, target.mx, target.my, radius, strength);

    if (!calm && speed > params.echoSpeedThreshold) {
      for (let index = 1; index <= params.echoCount; index += 1) {
        const offset = index / 4;
        stamp(
          target,
          target.mx - target.vx * offset * params.echoDistance,
          target.my - target.vy * offset * params.echoDistance,
          radius * (1 - params.echoRadiusStep * offset),
          strength * (1 - params.echoStrengthStep * offset)
        );
      }
    }

    const tailOffset = (target.tick % params.tailPoints) * 3;
    target.trail[tailOffset] = target.mx;
    target.trail[tailOffset + 1] = target.my;
    target.trail[tailOffset + 2] = target.energy;
    for (let index = 0; index < params.tailPoints; index += 1) {
      const tailEnergy = target.trail[index * 3 + 2];
      if (tailEnergy < params.tailEnergyMin) continue;
      stamp(
        target,
        target.trail[index * 3],
        target.trail[index * 3 + 1],
        params.tailRadiusBase + params.tailRadiusGain * tailEnergy,
        (params.tailStrengthBase + params.tailStrengthGain * tailEnergy) * activeAmount
      );
      target.trail[index * 3 + 2] = tailEnergy
        * (params.tailDecayBase - params.tailDecayCalm * calmAmount);
    }
  }

  target.heat.set(target.next);
  for (let index = 0; index < target.heat.length; index += 1) {
    const value = target.heat[index];
    const rgbaIndex = index * 4;
    target.rgba[rgbaIndex] = value;
    target.rgba[rgbaIndex + 1] = value;
    target.rgba[rgbaIndex + 2] = value;
    target.rgba[rgbaIndex + 3] = 255;
  }
  target.texture.needsUpdate = true;
}

export function createHeatField(width, height, params) {
  const cell = width < 768 ? params.gridMobile : params.gridDesktop;
  const w = Math.max(params.minGridWidth, Math.floor(width / cell));
  const h = Math.max(params.minGridHeight, Math.floor(height / cell));
  const rgba = new Uint8Array(w * h * 4);
  const texture = new THREE.DataTexture(rgba, w, h, THREE.RGBAFormat, THREE.UnsignedByteType);
  texture.minFilter = THREE.NearestFilter;
  texture.magFilter = THREE.NearestFilter;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.generateMipmaps = false;
  texture.flipY = false;
  texture.needsUpdate = true;

  const field = {
    w,
    h,
    heat: new Uint8Array(w * h),
    next: new Uint8Array(w * h),
    rgba,
    texture,
    mx: 0.5,
    my: 0.08,
    vx: 0,
    vy: 0,
    energy: 0,
    calm: 0,
    trail: new Float32Array(params.tailPoints * 3),
    tick: 0,
    rng: mulberry32((Date.now() ^ 0x9e3779b9) >>> 0),
  };
  for (let index = 0; index < cell + 36; index += 1) {
    step(field, params, true, 0, false, 0.5, 0.08);
  }
  return { field, grid: { w, h, cell } };
}
