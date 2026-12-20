import { furQuality } from './creatures/fur';

/**
 * Low, Medium and High: what each level buys. The defaults are High; call `setQuality` before
 * building a scene, because shadow maps, fur shells and reflections are fixed at build time.
 */
export type QualityLevel = 'low' | 'medium' | 'high';

export interface QualitySettings {
  level: QualityLevel;
  furLayers: number;
  /** Puddles mirror the room (a second render per puddle) or are only glossy. */
  reflections: boolean;
  lanternShadowSize: number;
  /** Shadows from lights other than the lantern (bulbs, daylight through grates). */
  extraShadows: boolean;
  msaa: number;
  bloom: boolean;
  pixelRatioCap: number;
  /** A fraction of the screen's resolution to render at, before FXAA. */
  renderScale: number;
}

/**
 * Every level renders a little under full resolution and smooths edges with FXAA: on integrated
 * graphics that is the cheapest frame rate there is, and it costs no lighting.
 */
const LEVELS: Record<QualityLevel, QualitySettings> = {
  high: {
    level: 'high',
    furLayers: 6,
    reflections: true,
    lanternShadowSize: 1024,
    extraShadows: true,
    msaa: 0,
    bloom: true,
    pixelRatioCap: 2,
    renderScale: 0.9,
  },
  medium: {
    level: 'medium',
    furLayers: 4,
    reflections: false,
    lanternShadowSize: 512,
    extraShadows: false,
    msaa: 0,
    bloom: true,
    pixelRatioCap: 1,
    // 0.8 keeps the deep hollows' mazes, wall on every side, above 60 frames a second.
    renderScale: 0.8,
  },
  low: {
    level: 'low',
    furLayers: 0,
    reflections: false,
    lanternShadowSize: 256,
    extraShadows: false,
    msaa: 0,
    bloom: false,
    pixelRatioCap: 1,
    renderScale: 0.75,
  },
};

export const quality: QualitySettings = { ...LEVELS.high };

export function setQuality(level: QualityLevel, overrides: Partial<QualitySettings> = {}): void {
  Object.assign(quality, LEVELS[level], overrides);
  furQuality.layers = quality.furLayers;
}
