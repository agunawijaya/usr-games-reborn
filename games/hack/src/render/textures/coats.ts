import * as THREE from 'three';

/**
 * Patterns painted as greys that multiply a material colour: the rat's ringed tail. Sculpted
 * coats paint their markings into vertex colours instead (see `sculpt/`).
 */

const cache = new Map<string, THREE.DataTexture>();

function paintPattern(
  key: string,
  size: number,
  shade: (u: number, v: number) => number,
): THREE.DataTexture {
  const hit = cache.get(key);
  if (hit) return hit;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const value = Math.round(Math.max(0, Math.min(1, shade(x / size, y / size))) * 255);
      const i = (y * size + x) * 4;
      data[i] = value;
      data[i + 1] = value;
      data[i + 2] = value;
      data[i + 3] = 255;
    }
  }
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  cache.set(key, texture);
  return texture;
}

/** A naked tail with fine rings, for rats. */
export function ringedTail(): THREE.DataTexture {
  return paintPattern('ringed', 128, (_u, v) => 0.82 + Math.sin(v * Math.PI * 2 * 48) * 0.12);
}
