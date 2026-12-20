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
  /**
   * Tissue paper, for mist: see-through, lit on both sides, never hiding what is behind it from
   * the depth test. `alpha` is a soft-edged mask painted for the sheet.
   */
  tissue?: { opacity: number; alpha?: Texture };
  /** Foil stamping, for treasure: a metallic sheen that catches the lamp. */
  foil?: boolean;
  /** Light the paper gives off itself, such as a lit window at night. */
  glow?: { colour: PaperColour; light: number; dark: number };
  /** Paper seen from both sides, such as the turning leaf. */
  twoSided?: boolean;
  /**
   * A glow that breathes, as lava's heat does: it swells and sinks by `depth` (a share of its
   * strength) about every `period` seconds. The book runs it (book/idles.ts).
   */
  pulse?: { depth: number; period: number };
}

export class PaperStock {
  private readonly registered = new Map<MeshStandardMaterial, Registered>();
  private readonly plain = new Map<string, MeshStandardMaterial>();
  private appearance: Appearance = 'light';

  /** The face of a piece. Plain papers of one colour share a material. */
  face(colour: PaperColour, options: PaperOptions = {}): MeshStandardMaterial {
    const plainKey = `${colour}:${options.twoSided ? 2 : 1}:${options.foil ? 'foil' : ''}`;
    const isPlain = !options.face && !options.glow && !options.tissue;
    if (isPlain && this.plain.has(plainKey)) return this.plain.get(plainKey)!;
    const grain = paperGrain();
    const material = new MeshStandardMaterial({
      map: options.face ?? grain.map,
      bumpMap: grain.bump,
      bumpScale: options.face ? BUMP_SCALE * 0.5 : BUMP_SCALE,
      // Foil is not a mirror here: there is no world to reflect, so a moderate sheen reads best.
      roughness: options.foil ? 0.38 : 0.93,
      metalness: options.foil ? 0.55 : 0,
      side: options.twoSided || options.tissue ? DoubleSide : FrontSide,
    });
    if (options.tissue) {
      material.transparent = true;
      material.opacity = options.tissue.opacity;
      material.depthWrite = false;
      material.alphaMap = options.tissue.alpha ?? null;
    }
    const glow = options.glow
      ? {
          colour: PAPER[options.glow.colour],
          strength: { light: options.glow.light, dark: options.glow.dark },
        }
      : undefined;
    if (options.pulse) material.userData.pulse = options.pulse;
    this.register({ material, colour: PAPER[colour], lift: 0, glow });
    if (isPlain) this.plain.set(plainKey, material);
    return material;
  }

  /**
   * The cut edge of a piece: the same paper with its lighter core. Heavy board (cave arches) can
   * show a stronger core, so its thickness reads from across the room.
   */
  edge(colour: PaperColour, lift = EDGE_LIFT): MeshStandardMaterial {
    const key = `${colour}:edge:${lift}`;
    if (this.plain.has(key)) return this.plain.get(key)!;
    const material = new MeshStandardMaterial({ roughness: 0.95, metalness: 0 });
    this.register({ material, colour: PAPER[colour], lift });
    this.plain.set(key, material);
    return material;
  }

  setAppearance(appearance: Appearance): void {
    this.appearance = appearance;
    for (const entry of this.registered.values()) this.paint(entry);
  }

  private register(entry: Registered): void {
    this.registered.set(entry.material, entry);
    this.paint(entry);
  }

  /**
   * Lets go of a material a room no longer needs (book/free-pieces.ts): it stops following the
   * appearance and frees its own textures. Shared plain papers and the paper grain stay.
   */
  release(material: MeshStandardMaterial): void {
    if (this.isShared(material)) return;
    this.registered.delete(material);
    const grain = paperGrain();
    for (const texture of [material.map, material.bumpMap, material.alphaMap])
      if (texture && texture !== grain.map && texture !== grain.bump) texture.dispose();
    material.dispose();
  }

  /** Whether a material is one of the plain papers every room shares. */
  isShared(material: MeshStandardMaterial): boolean {
    for (const plain of this.plain.values()) if (plain === material) return true;
    return false;
  }

  private paint({ material, colour, lift, glow }: Registered): void {
    material.color.setHex(colour[this.appearance]);
    if (lift > 0) material.color.lerp(new Color(0xffffff), lift);
    if (glow) {
      material.emissive.setHex(glow.colour[this.appearance]);
      material.emissiveIntensity = glow.strength[this.appearance];
      // Kept for glows that pulse (book/idles.ts), which swell about this strength.
      material.userData.glowStrength = material.emissiveIntensity;
    }
  }
}
