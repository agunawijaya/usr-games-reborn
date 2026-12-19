import { Color } from 'three';
import type { AdventurerLook } from './look';

/** The working colours of one adventurer, derived once from the look. */
export interface Palette {
  cloak: Color;
  lining: Color;
  trim: Color;
  skin: Color;
  skinShade: Color;
  blush: Color;
  lips: Color;
  hair: Color;
  hairLight: Color;
  garment: Color;
  garmentShade: Color;
  shirt: Color;
  leather: Color;
  leatherDark: Color;
  metal: Color;
  metalDark: Color;
  eye: Color;
  wood: Color;
  woodDark: Color;
}

export function paletteFor(look: AdventurerLook): Palette {
  const c = (value: number) => new Color(value);
  // Paint saturates under the grade; a touch of grey keeps faces from turning orange.
  const skin = c(look.skin).lerp(new Color(0xb8a8a0), 0.12);
  const hair = c(look.hair);
  const garment = c(look.garment);
  const leather = c(look.leather);
  const metal = c(look.metal);
  return {
    cloak: c(look.cloak),
    lining: c(look.lining),
    trim: c(look.trim),
    skin,
    skinShade: skin.clone().multiply(c(0xb77f6a)),
    blush: skin.clone().lerp(c(0xd0605a), 0.28),
    lips: skin.clone().lerp(c(0x9a3a38), 0.5),
    hair,
    hairLight: hair.clone().lerp(c(0xfff2d8), 0.22),
    garment,
    garmentShade: garment.clone().multiplyScalar(0.62),
    shirt: c(0xe6dccb),
    leather,
    leatherDark: leather.clone().multiplyScalar(0.55),
    metal,
    metalDark: metal.clone().multiplyScalar(0.5),
    eye: c(0x241812),
    wood: c(0x7a5634),
    woodDark: c(0x3e2a1a),
  };
}
