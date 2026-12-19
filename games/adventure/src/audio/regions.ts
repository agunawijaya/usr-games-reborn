import type { Region } from '../rooms/recipe.ts';

/** How a region sounds, before the room's size and water are applied on top. */
export interface RegionCharacter {
  /** 0..1: how much air moves through the place. */
  wind: number;
  /** Multiplies the echo's length: below 1 is close and dry, above 1 is cavernous. */
  echo: number;
  /** Multiplies how often drops fall; 0 is a dry place. */
  drips: number;
  /** Centre pitch of a drip in Hz, so wet places do not all plink alike. */
  dripPitch: number;
}

export const REGION_CHARACTER: Record<Region, RegionCharacter> = {
  surface: { wind: 0.55, echo: 0, drips: 0, dripPitch: 1200 },
  'upper-cave': { wind: 0.15, echo: 1, drips: 1, dripPitch: 1300 },
  mists: { wind: 0.55, echo: 1.7, drips: 0.5, dripPitch: 1100 },
  'mountain-king': { wind: 0.12, echo: 1.3, drips: 0.7, dripPitch: 1000 },
  'low-passages': { wind: 0.04, echo: 0.45, drips: 0.8, dripPitch: 1500 },
  'pit-window': { wind: 0.3, echo: 1.4, drips: 0.6, dripPitch: 900 },
  'maze-alike': { wind: 0.1, echo: 0.8, drips: 1, dripPitch: 1400 },
  'maze-different': { wind: 0.1, echo: 0.8, drips: 1, dripPitch: 1250 },
  'plover-dark': { wind: 0.08, echo: 1.2, drips: 1.2, dripPitch: 1000 },
  'two-pit': { wind: 0.2, echo: 1.1, drips: 0.7, dripPitch: 1150 },
  'giant-waterfall': { wind: 0.2, echo: 1.5, drips: 0.3, dripPitch: 1000 },
  'bedquilt-shell': { wind: 0.1, echo: 0.9, drips: 0.9, dripPitch: 1350 },
  'canyons-dragon': { wind: 0.32, echo: 1.3, drips: 0.5, dripPitch: 950 },
  'troll-far-side': { wind: 0.25, echo: 1.2, drips: 0.6, dripPitch: 1050 },
  'volcano-boulders': { wind: 0.35, echo: 1.1, drips: 0.3, dripPitch: 850 },
  repository: { wind: 0.05, echo: 1, drips: 0.4, dripPitch: 1600 },
};
