import type { SaveSlot } from '@usr-games/kit';
import type { SaveSlotFactory } from './slots';

export const SETTINGS_VERSION = 1;

export type Appearance = 'hall' | 'light' | 'dark';
/** `auto` is the first run, before the game has measured the machine. */
export type QualityChoice = 'auto' | 'low' | 'medium' | 'high';
export type Quality = 'low' | 'medium' | 'high';
export type PetChoice = 'dog' | 'cat';
export type AutoWalkSpeed = 'slow' | 'normal' | 'fast';
export type ReducedMotion = 'hall' | 'on' | 'off';
export type ScareIntensity = 'full' | 'gentle';

export interface DeepwickSettings {
  appearance: Appearance;
  quality: QualityChoice;
  relaxed: boolean;
  pet: PetChoice;
  cameraRotation: boolean;
  autoWalkSpeed: AutoWalkSpeed;
  /** Sound levels from 0 to 1. */
  soundMaster: number;
  soundEffects: number;
  soundAmbience: number;
  reducedMotion: ReducedMotion;
  colourBlindTints: boolean;
  scareIntensity: ScareIntensity;
  keyboardLetters: boolean;
  tutorialSeen: boolean;
}

export function defaultSettings(): DeepwickSettings {
  return {
    appearance: 'hall',
    quality: 'auto',
    relaxed: false,
    pet: 'dog',
    cameraRotation: true,
    autoWalkSpeed: 'normal',
    soundMaster: 0.8,
    soundEffects: 1,
    soundAmbience: 0.7,
    reducedMotion: 'hall',
    colourBlindTints: false,
    scareIntensity: 'full',
    keyboardLetters: true,
    tutorialSeen: false,
  };
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

function flag(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function level(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(1, Math.max(0, value));
}

/**
 * Turns whatever was stored into a complete, valid settings object: missing fields (from an
 * older build) take their defaults and out-of-range values are put back in range.
 */
export function sanitiseSettings(raw: unknown): DeepwickSettings {
  const base = defaultSettings();
  const stored = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  return {
    appearance: oneOf(stored.appearance, ['hall', 'light', 'dark'], base.appearance),
    quality: oneOf(stored.quality, ['auto', 'low', 'medium', 'high'], base.quality),
    relaxed: flag(stored.relaxed, base.relaxed),
    pet: oneOf(stored.pet, ['dog', 'cat'], base.pet),
    cameraRotation: flag(stored.cameraRotation, base.cameraRotation),
    autoWalkSpeed: oneOf(stored.autoWalkSpeed, ['slow', 'normal', 'fast'], base.autoWalkSpeed),
    soundMaster: level(stored.soundMaster, base.soundMaster),
    soundEffects: level(stored.soundEffects, base.soundEffects),
    soundAmbience: level(stored.soundAmbience, base.soundAmbience),
    reducedMotion: oneOf(stored.reducedMotion, ['hall', 'on', 'off'], base.reducedMotion),
    colourBlindTints: flag(stored.colourBlindTints, base.colourBlindTints),
    scareIntensity: oneOf(stored.scareIntensity, ['full', 'gentle'], base.scareIntensity),
    keyboardLetters: flag(stored.keyboardLetters, base.keyboardLetters),
    tutorialSeen: flag(stored.tutorialSeen, base.tutorialSeen),
  };
}

/** `auto` becomes what the machine measured; a chosen level always wins. */
export function resolveQuality(settings: DeepwickSettings, measured: Quality): Quality {
  return settings.quality === 'auto' ? measured : settings.quality;
}

export interface SettingsStore {
  load(): DeepwickSettings;
  save(settings: DeepwickSettings): void;
  update(change: Partial<DeepwickSettings>): DeepwickSettings;
  readonly slot: SaveSlot<DeepwickSettings>;
}

export function createSettingsStore(factory: SaveSlotFactory): SettingsStore {
  const slot = factory<DeepwickSettings>({
    key: 'settings',
    version: SETTINGS_VERSION,
    defaults: defaultSettings,
  });
  const load = () => sanitiseSettings(slot.load());
  return {
    slot,
    load,
    save: (settings) => slot.save(sanitiseSettings(settings)),
    update(change) {
      const next = sanitiseSettings({ ...load(), ...change });
      slot.save(next);
      return next;
    },
  };
}
