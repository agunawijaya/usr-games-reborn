import { CanvasTexture, RepeatWrapping, SRGBColorSpace, type Texture } from 'three';
import { createRng, type Rng } from '@usr-games/kit';

/**
 * Paper surfaces painted in code at start-up. They are drawn near white and tinted by each
 * material's colour, so one grain serves every paper in the book, and switching between light and
 * dark only changes colours, never textures.
 */

const GRAIN_SIZE = 512;

function canvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const element = document.createElement('canvas');
  element.width = width;
  element.height = height;
  return [element, element.getContext('2d')!];
}

/** Soft mottling: a few hundred big faint blots, the way pulp settles unevenly in a sheet. */
function mottle(context: CanvasRenderingContext2D, rng: Rng, size: number): void {
  for (let i = 0; i < 260; i++) {
    const x = rng.float(0, size);
    const y = rng.float(0, size);
    const radius = rng.float(12, 60);
    const shade = rng.chance(0.5) ? '255,255,255' : '120,110,95';
    const glow = context.createRadialGradient(x, y, 0, x, y, radius);
    glow.addColorStop(0, `rgba(${shade},${rng.float(0.02, 0.06)})`);
    glow.addColorStop(1, `rgba(${shade},0)`);
    context.fillStyle = glow;
    // Drawn three times across the seam so the texture tiles without a visible edge.
    for (const dx of [-size, 0, size]) {
      for (const dy of [-size, 0, size]) {
        context.fillRect(x + dx - radius, y + dy - radius, radius * 2, radius * 2);
      }
    }
  }
}

/** Short curved fibres: the detail that makes it read as paper rather than plastic. */
function fibres(context: CanvasRenderingContext2D, rng: Rng, size: number, count: number): void {
  context.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const x = rng.float(0, size);
    const y = rng.float(0, size);
    const length = rng.float(3, 14);
    const angle = rng.float(0, Math.PI);
    const bend = rng.float(-3, 3);
    const dark = rng.chance(0.55);
    context.strokeStyle = dark
      ? `rgba(95,84,70,${rng.float(0.05, 0.13)})`
      : `rgba(255,255,255,${rng.float(0.1, 0.25)})`;
    context.lineWidth = rng.float(0.5, 1.2);
    const ex = x + Math.cos(angle) * length;
    const ey = y + Math.sin(angle) * length;
    context.beginPath();
    context.moveTo(x, y);
    context.quadraticCurveTo((x + ex) / 2 + bend, (y + ey) / 2 - bend, ex, ey);
    context.stroke();
  }
}

function specks(context: CanvasRenderingContext2D, rng: Rng, size: number): void {
  for (let i = 0; i < 1400; i++) {
    context.fillStyle = `rgba(80,70,60,${rng.float(0.04, 0.14)})`;
    context.fillRect(
      rng.float(0, size),
      rng.float(0, size),
      rng.float(0.6, 1.6),
      rng.float(0.6, 1.6),
    );
  }
}

function tiled(element: HTMLCanvasElement, repeat: number, colour: boolean): CanvasTexture {
  const texture = new CanvasTexture(element);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(repeat, repeat);
  texture.anisotropy = 8;
  if (colour) texture.colorSpace = SRGBColorSpace;
  return texture;
}

export interface PaperGrain {
  /** Multiplies the material colour: near white with fibres and mottling. */
  map: CanvasTexture;
  /** The same fibres as height, so the lamp's raking light catches them. */
  bump: CanvasTexture;
}

let sharedGrain: PaperGrain | null = null;

/** One grain for the whole book; the world-space UVs of extruded shapes tile it at paper scale. */
export function paperGrain(): PaperGrain {
  if (sharedGrain) return sharedGrain;
  const rng = createRng('paper-grain');
  const [colourCanvas, colour] = canvas(GRAIN_SIZE, GRAIN_SIZE);
  colour.fillStyle = '#f7f4ee';
  colour.fillRect(0, 0, GRAIN_SIZE, GRAIN_SIZE);
  mottle(colour, rng.split('mottle'), GRAIN_SIZE);
  fibres(colour, rng.split('fibres'), GRAIN_SIZE, 2600);
  specks(colour, rng.split('specks'), GRAIN_SIZE);

  const [bumpCanvas, bump] = canvas(GRAIN_SIZE, GRAIN_SIZE);
  bump.fillStyle = '#808080';
  bump.fillRect(0, 0, GRAIN_SIZE, GRAIN_SIZE);
  mottle(bump, rng.split('bump-mottle'), GRAIN_SIZE);
  fibres(bump, rng.split('bump-fibres'), GRAIN_SIZE, 3800);

  // Shapes are measured in book units of roughly a hand's width, so a quarter tile per unit
  // keeps the fibres at the size of real paper fibres from the reading distance.
  sharedGrain = { map: tiled(colourCanvas, 0.22, true), bump: tiled(bumpCanvas, 0.22, false) };
  return sharedGrain;
}

/**
 * A one-off printed face for a single piece (bricks, bark, a hatched face). The painter draws in
 * a unit square scaled to the canvas; dark strokes become ink or scoring once tinted. The grain is
 * laid underneath so painted pieces match their plain neighbours.
 */
export function printedFace(
  name: string,
  width: number,
  height: number,
  paint: (context: CanvasRenderingContext2D, rng: Rng, w: number, h: number) => void,
): Texture {
  const [element, context] = canvas(width, height);
  const rng = createRng(`face:${name}`);
  context.fillStyle = '#f7f4ee';
  context.fillRect(0, 0, width, height);
  mottle(context, rng.split('mottle'), Math.max(width, height));
  fibres(context, rng.split('fibres'), Math.max(width, height), (width * height) / 90);
  paint(context, rng.split('paint'), width, height);
  const texture = new CanvasTexture(element);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
