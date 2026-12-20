import { createSaveSlot, memoryStorage } from '@usr-games/kit';
import { describe, expect, it } from 'vitest';
import {
  createSettingsStore,
  defaultSettings,
  resolveQuality,
  sanitiseSettings,
  SETTINGS_VERSION,
} from './settings';
import { memoryFactory } from './test-factory';

describe('settings', () => {
  it('starts with the documented defaults', () => {
    const settings = createSettingsStore(memoryFactory()).load();
    expect(settings).toEqual(defaultSettings());
    expect(settings).toMatchObject({
      appearance: 'hall',
      quality: 'auto',
      relaxed: false,
      pet: 'dog',
      cameraRotation: true,
      autoWalkSpeed: 'normal',
      reducedMotion: 'hall',
      colourBlindTints: false,
      scareIntensity: 'full',
      tutorialSeen: false,
    });
  });

  it('saves changes and keeps the rest', () => {
    const factory = memoryFactory();
    createSettingsStore(factory).update({ pet: 'cat', soundMaster: 0.3 });
    const reloaded = createSettingsStore(factory).load();
    expect(reloaded.pet).toBe('cat');
    expect(reloaded.soundMaster).toBe(0.3);
    expect(reloaded.appearance).toBe('hall');
  });

  it('fills in fields an older build never wrote', () => {
    const storage = memoryStorage();
    createSaveSlot({
      storage,
      scope: 'hack',
      key: 'settings',
      version: SETTINGS_VERSION,
      defaults: () => ({}),
    }).save({ pet: 'cat', relaxed: true });
    const settings = createSettingsStore(memoryFactory(storage)).load();
    expect(settings).toEqual({ ...defaultSettings(), pet: 'cat', relaxed: true });
  });

  it('puts bad values back in range', () => {
    const clean = sanitiseSettings({
      appearance: 'sepia',
      soundMaster: 7,
      soundEffects: -2,
      soundAmbience: 'loud',
      relaxed: 'yes',
      quality: 'high',
    });
    expect(clean).toMatchObject({
      appearance: 'hall',
      soundMaster: 1,
      soundEffects: 0,
      soundAmbience: defaultSettings().soundAmbience,
      relaxed: false,
      quality: 'high',
    });
    expect(sanitiseSettings(null)).toEqual(defaultSettings());
  });

  it('resolves auto quality from the measurement and lets a choice win', () => {
    const base = defaultSettings();
    expect(resolveQuality(base, 'medium')).toBe('medium');
    expect(resolveQuality({ ...base, quality: 'low' }, 'high')).toBe('low');
  });
});
