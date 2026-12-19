import type { ClassId } from './classes';
import { cloakColours, defaultLook, HAIR_COLOURS, SKIN_TONES, type AdventurerLook } from './look';

/** One look per class, chosen to show the range of the customiser. */
export const SHOWCASE_LOOKS: Record<ClassId, AdventurerLook> = {
  fighter: defaultLook('fighter', {
    ...cloakColours('Kingfisher'),
    skin: SKIN_TONES[2]!.value,
    hair: HAIR_COLOURS[1]!.value,
    hairStyle: 'short',
    face: 'square',
    seed: 'hero',
  }),
  mage: defaultLook('mage', {
    ...cloakColours('Woad'),
    skin: SKIN_TONES[4]!.value,
    hair: HAIR_COLOURS[0]!.value,
    hairStyle: 'tied',
    face: 'oval',
    seed: 'mage',
  }),
  elf: defaultLook('elf', {
    ...cloakColours('Moss'),
    skin: SKIN_TONES[0]!.value,
    hair: HAIR_COLOURS[3]!.value,
    hairStyle: 'long',
    face: 'heart',
    seed: 'elf',
  }),
  dwarf: defaultLook('dwarf', {
    ...cloakColours('Rowan'),
    skin: SKIN_TONES[1]!.value,
    hair: HAIR_COLOURS[2]!.value,
    hairStyle: 'short',
    face: 'round',
    seed: 'dwarf',
  }),
  halfling: defaultLook('halfling', {
    ...cloakColours('Saffron'),
    skin: SKIN_TONES[3]!.value,
    hair: HAIR_COLOURS[1]!.value,
    hairStyle: 'curly',
    face: 'round',
    seed: 'halfling',
  }),
  wildcard: defaultLook('wildcard', {
    ...cloakColours('Heather'),
    skin: SKIN_TONES[5]!.value,
    hair: HAIR_COLOURS[4]!.value,
    hairStyle: 'braids',
    face: 'oval',
    seed: 'wildcard',
  }),
};
