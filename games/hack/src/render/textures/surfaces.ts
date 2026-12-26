import * as THREE from 'three';
import type { PaintingName, SurfaceJob } from '../jobs';
import { doJob } from '../workshop';
import type { PaintedSurface, Pixels } from './painting';

/**
 * The game's painted surfaces as three.js textures. Each is painted once and then shared; the
 * recipes are in `cellar.ts`, `biomes.ts` and `cloth.ts`, which say how much of the world one
 * texture covers. The textures come back at once and stay blank until the workshop has done the
 * painting.
 */
export interface SurfaceMaps {
  map: THREE.DataTexture;
  normalMap: THREE.DataTexture;
  /** Red: ambient occlusion, green: roughness, blue: metalness, as three.js expects. */
  ormMap: THREE.DataTexture;
}

const STRANDS_SIZE = 512;

const surfaces = new Map<string, SurfaceMaps>();
const strands = new Map<number, THREE.DataTexture>();

function blankTexture(colour = false): THREE.DataTexture {
  const texture = new THREE.DataTexture(null, 0, 0, THREE.RGBAFormat);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  if (colour) texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Every texture is square, so its size follows from its pixels. */
function fill(texture: THREE.DataTexture, data: Pixels): void {
  const size = Math.sqrt(data.length / 4);
  texture.image = { data, width: size, height: size };
  texture.needsUpdate = true;
}

interface SurfaceOptions {
  /** How often the texture runs across a surface's own UVs. */
  repeat?: number;
  /** Large surfaces are shared out in bands: whole, one would keep the scene waiting. */
  bands?: number;
}

function surface<N extends PaintingName>(
  name: N,
  args: SurfaceJob<N>['args'],
  { repeat = 1, bands = 1 }: SurfaceOptions = {},
): SurfaceMaps {
  const key = [name, ...args].join('-');
  const hit = surfaces.get(key);
  if (hit) return hit;
  const maps: SurfaceMaps = {
    map: blankTexture(true),
    normalMap: blankTexture(),
    ormMap: blankTexture(),
  };
  for (const texture of Object.values(maps) as THREE.DataTexture[]) {
    texture.anisotropy = 8;
    texture.repeat.set(repeat, repeat);
  }
  surfaces.set(key, maps);
  const painted: PaintedSurface[] = [];
  let left = bands;
  for (let index = 0; index < bands; index += 1) {
    doJob({ kind: 'surface', name, args, band: { index, count: bands } }, (result) => {
      painted[index] = result;
      left -= 1;
      if (left > 0) return;
      fill(maps.map, joined(painted.map(({ colour }) => colour)));
      fill(maps.normalMap, joined(painted.map(({ normal }) => normal)));
      fill(maps.ormMap, joined(painted.map(({ orm }) => orm)));
    });
  }
  return maps;
}

function joined(bands: Pixels[]): Pixels {
  if (bands.length === 1) return bands[0]!;
  const whole = new Uint8Array(bands.reduce((sum, band) => sum + band.length, 0));
  let start = 0;
  for (const band of bands) {
    whole.set(band, start);
    start += band.length;
  }
  return whole;
}

export const brickWall = () => surface('brickWall', [], { bands: 4 });
export const concreteFloor = () => surface('concreteFloor', [], { bands: 4 });
export const cardboard = () => surface('cardboard', []);
export const mattressTicking = () => surface('mattressTicking', []);
export const oldWood = (tone: 'dark' | 'pale' = 'dark') => surface('oldWood', [tone]);
export const rustyIron = (paint = 0x3b4a4a) => surface('rustyIron', [paint]);

export const rivetedIron = () => surface('rivetedIron', []);
export const steelDeck = () => surface('steelDeck', []);
export const carvedStone = () => surface('carvedStone', []);
export const wornMosaic = () => surface('wornMosaic', []);
export const caveRock = () => surface('caveRock', []);
export const caveFloor = () => surface('caveFloor', []);
export const sanctumFloor = () => surface('sanctumFloor', []);

export const weave = () => surface('weave', [], { repeat: 4 });
export const leather = () => surface('leather', [], { repeat: 2 });
export const knit = () => surface('knit', [], { repeat: 3 });

/** Shell fur's strands, `density` hairs per texture side (see `paintStrands`). */
export function furStrands(density = 96): THREE.DataTexture {
  const hit = strands.get(density);
  if (hit) return hit;
  const texture = blankTexture();
  strands.set(density, texture);
  doJob({ kind: 'strands', density, size: STRANDS_SIZE }, (data) => fill(texture, data));
  return texture;
}
