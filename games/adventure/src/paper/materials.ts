import { Color, DoubleSide, FrontSide, MeshStandardMaterial, type Texture } from 'three';
import { PAPER, type Appearance, type PaperColour, type Swatch } from './palette';
import { paperGrain } from './textures';

/**
 * The book's paper stock. Every material is registered with the colour it was cut from, so a
 * change of appearance recolours the whole book in place without rebuilding a single piece.
 */

/** How much lighter the cut edge is than the face: the pale core of the paper showing. */
const EDGE_LIFT = 0.32;
const BUMP_SCALE = 0.9;

interface Registered {
  material: MeshStandardMaterial;
  colour: Swatch;
  lift: number;
  glow?: { colour: Swatch; strength: Record<Appearance, number> };
}

export interface PaperOptions {
  /** A printed face (bricks, bark, a face) instead of the plain grain. */
  face?: Texture;
  /** Light the paper gives off itself, such as a lit window at night. */
  glow?: { colour: PaperColour; light: number; dark: number };
  /** Paper seen from both sides, such as the turning leaf. */
  twoSided?: boolean;
}

export class PaperStock {
  private readonly registered: Registered[] = [];
  private readonly plain = new Map<string, MeshStandardMaterial>();
  private appearance: Appearance = 'light';

  /** The face of a piece. Plain papers of one colour share a material. */
  face(colour: PaperColour, options: PaperOptions = {}): MeshStandardMaterial {
    const plainKey = `${colour}:${options.twoSided ? 2 : 1}`;
    const isPlain = !options.face && !options.glow;
    if (isPlain && this.plain.has(plainKey)) return this.plain.get(plainKey)!;
    const grain = paperGrain();
    const material = new MeshStandardMaterial({
      map: options.face ?? grain.map,
      bumpMap: grain.bump,
      bumpScale: options.face ? BUMP_SCALE * 0.5 : BUMP_SCALE,
      roughness: 0.93,
      metalness: 0,
      side: options.twoSided ? DoubleSide : FrontSide,
    });
    const glow = options.glow
      ? {
          colour: PAPER[options.glow.colour],
          strength: { light: options.glow.light, dark: options.glow.dark },
        }
      : undefined;
    this.register({ material, colour: PAPER[colour], lift: 0, glow });
    if (isPlain) this.plain.set(plainKey, material);
    return material;
  }

  /** The cut edge of a piece: the same paper with its lighter core. */
  edge(colour: PaperColour): MeshStandardMaterial {
    const key = `${colour}:edge`;
    if (this.plain.has(key)) return this.plain.get(key)!;
    const material = new MeshStandardMaterial({ roughness: 0.95, metalness: 0 });
    this.register({ material, colour: PAPER[colour], lift: EDGE_LIFT });
    this.plain.set(key, material);
    return material;
  }

  setAppearance(appearance: Appearance): void {
    this.appearance = appearance;
    for (const entry of this.registered) this.paint(entry);
  }

  private register(entry: Registered): void {
    this.registered.push(entry);
    this.paint(entry);
  }

  private paint({ material, colour, lift, glow }: Registered): void {
    material.color.setHex(colour[this.appearance]);
    if (lift > 0) material.color.lerp(new Color(0xffffff), lift);
    if (glow) {
      material.emissive.setHex(glow.colour[this.appearance]);
      material.emissiveIntensity = glow.strength[this.appearance];
    }
  }
}
