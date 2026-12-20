import { describe, expect, it } from 'vitest';
import {
  extractAll,
  hackSourcesExist,
  originalsDirectory,
  type ExtractedData,
} from '../../scripts/extract';
import {
  appearanceKeysFor,
  POTION_APPEARANCES,
  RING_APPEARANCES,
  SCROLL_APPEARANCES,
  SHUFFLED_CLASSES,
  shuffleAppearances,
  WAND_APPEARANCES,
} from './appearances';
import { GLOBAL_KIT_RULES, ROLE_KITS } from './kits.generated';
import { INLINE_MONSTERS } from './inline-monsters';
import { MONSTERS } from './monsters.generated';
import {
  MONSTER_NAMES,
  OBJECT_NAMES,
  plural,
  pluralizeName,
  renamedBecause,
  singular,
} from './names';
import { OBJECTS } from './objects.generated';

const originalsDir = originalsDirectory();
const originalsAvailable = hackSourcesExist(originalsDir);
const originals: ExtractedData | null = originalsAvailable ? extractAll(originalsDir) : null;

function seededRn2(seed: number): (n: number) => number {
  let state = seed >>> 0;
  return (n) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.floor((state / 2 ** 32) * n);
  };
}

describe.skipIf(!originals)('generated data against the original sources', () => {
  it('has every monster of the source, with a display name', () => {
    for (const monster of originals!.monsters) {
      expect(
        MONSTERS.some((m) => m.key === monster.key),
        monster.key,
      ).toBe(true);
      expect(MONSTER_NAMES[monster.key], monster.key).toBeDefined();
    }
  });

  it('has every object of the source, with a display name', () => {
    for (const object of originals!.objects) {
      expect(
        OBJECTS.some((o) => o.key === object.key),
        object.key,
      ).toBe(true);
      expect(OBJECT_NAMES[object.key], object.key).toBeDefined();
    }
  });

  it('matches a fresh extraction exactly', () => {
    expect(MONSTERS).toEqual(originals!.monsters);
    expect(OBJECTS).toEqual(originals!.objects);
    expect(ROLE_KITS).toEqual(originals!.kits);
    expect(GLOBAL_KIT_RULES).toEqual(originals!.rules);
  });
});

describe('monsters', () => {
  it('keeps both the long worm and the wumpus, and marks the long worm as the default', () => {
    const wumpus = MONSTERS.find((m) => m.key === 'wumpus');
    const longWorm = MONSTERS.find((m) => m.key === 'long worm');
    expect(wumpus?.inDefaultBuild).toBe(false);
    expect(longWorm?.inDefaultBuild).toBe(true);
  });

  it('includes the ghost, the wizard and the eel but not the mail daemon', () => {
    const keys = MONSTERS.map((m) => m.key);
    expect(keys).toEqual(expect.arrayContaining(['ghost', 'wizard of Yendor', 'giant eel']));
    expect(keys).not.toContain('mail daemon');
  });

  it('has a display name for every monster and no stray names', () => {
    expect(Object.keys(MONSTER_NAMES).sort()).toEqual(
      [...MONSTERS, ...INLINE_MONSTERS].map((m) => m.key).sort(),
    );
  });
});

describe('objects', () => {
  it('has a display name for every object and no stray names', () => {
    expect(Object.keys(OBJECT_NAMES).sort()).toEqual(OBJECTS.map((o) => o.key).sort());
  });

  it('has unique keys and class probabilities that add to 100', () => {
    expect(new Set(OBJECTS.map((o) => o.key)).size).toBe(OBJECTS.length);
    const totals = new Map<string, number>();
    for (const o of OBJECTS) totals.set(o.symbol, (totals.get(o.symbol) ?? 0) + o.probability);
    for (const [symbol, total] of totals) expect(total, symbol).toBe(100);
  });

  it('keeps the food values the designer relies on', () => {
    const nutrition = (key: string) => OBJECTS.find((o) => o.key === key)?.nutrition;
    expect(nutrition('food:food ration')).toBe(800);
    expect(nutrition('food:tripe ration')).toBe(200);
    expect(nutrition('food:pancake')).toBe(200);
  });
});

describe('display names', () => {
  const mandatoryMonsterRenames = [
    'owlbear',
    'umber hulk',
    'rust monster',
    'gelatinous cube',
    'xorn',
    'nymph',
    'nurse',
    'jackal',
  ];

  it('renames every mandatory monster', () => {
    for (const key of mandatoryMonsterRenames) {
      const entry = MONSTER_NAMES[key]!;
      expect(entry.name, key).not.toBe(key);
      expect(entry.renamed, key).toBeTruthy();
    }
    expect(MONSTER_NAMES['nymph']!.name).toBe('thief fairy');
    expect(MONSTER_NAMES['nurse']!.name).toBe('healing fairy');
    expect(MONSTER_NAMES['jackal']!.name).toBe('tunnel hound');
  });

  it('keeps the wumpus, the shopkeeper and Yendor', () => {
    expect(singular('wumpus')).toBe('wumpus');
    expect(singular('shopkeeper')).toBe('shopkeeper');
    expect(singular('wizard of Yendor')).toContain('Yendor');
    expect(singular('amulet:amulet of Yendor')).toContain('Yendor');
  });

  it('has no alcohol and no tabletop names anywhere', () => {
    expect(singular('potion:booze')).toBe('Potion of Fizzy Tonic');
    const allNames = [...Object.values(MONSTER_NAMES), ...Object.values(OBJECT_NAMES)].map((n) =>
      n.name.toLowerCase(),
    );
    for (const banned of [
      'owlbear',
      'umber hulk',
      'rust monster',
      'gelatinous cube',
      'xorn',
      'booze',
    ]) {
      expect(
        allNames.some((name) => name.includes(banned)),
        banned,
      ).toBe(false);
    }
  });

  it('gives a reason whenever a name differs from the original', () => {
    const normalise = (text: string) =>
      text
        .toLowerCase()
        .replace(/^(potion|scroll|wand|ring) of /, '')
        .replace(/-/g, ' ');
    for (const monster of MONSTERS) {
      const entry = MONSTER_NAMES[monster.key]!;
      if (normalise(entry.name) !== normalise(monster.key)) {
        expect(entry.renamed, monster.key).toBeTruthy();
      }
    }
    for (const object of OBJECTS) {
      const entry = OBJECT_NAMES[object.key]!;
      if (normalise(entry.name) !== normalise(object.originalName)) {
        expect(entry.renamed, object.key).toBeTruthy();
      }
    }
  });

  it('never leaves a renamed entry with the original name', () => {
    for (const monster of MONSTERS) {
      const entry = MONSTER_NAMES[monster.key]!;
      if (entry.renamed)
        expect(entry.name.toLowerCase(), monster.key).not.toBe(monster.key.toLowerCase());
    }
    for (const object of OBJECTS) {
      const entry = OBJECT_NAMES[object.key]!;
      if (entry.renamed) {
        expect(entry.name.toLowerCase(), object.key).not.toBe(object.originalName.toLowerCase());
      }
    }
  });

  it('renames the corpses of renamed monsters with the new name', () => {
    expect(singular('food:dead jackal')).toBe('tunnel hound remains');
    expect(singular('food:dead owlbear')).toBe('thornback bear remains');
    expect(singular('food:dead dog')).toBe('large dog remains');
  });

  it('pluralises sensibly', () => {
    expect(pluralizeName('Potion of Healing')).toBe('Potions of Healing');
    expect(pluralizeName('pair of gloves')).toBe('pairs of gloves');
    expect(plural('nymph')).toBe('thief fairies');
    expect(plural('wumpus')).toBe('wumpuses');
    expect(plural('food:dead gnome')).toBe('gnome remains');
    expect(plural('violet fungi')).toBe('violet fungi');
    expect(renamedBecause('jackal')).toBeTruthy();
    expect(renamedBecause('gnome')).toBeUndefined();
  });
});

describe('appearances', () => {
  const lists = {
    potion: POTION_APPEARANCES,
    scroll: SCROLL_APPEARANCES,
    wand: WAND_APPEARANCES,
    ring: RING_APPEARANCES,
  } as const;

  it('are unique within each class', () => {
    for (const objectClass of SHUFFLED_CLASSES) {
      const keys = lists[objectClass].map((a) => a.key);
      const labels = lists[objectClass].map((a) => a.label);
      expect(new Set(keys).size, objectClass).toBe(keys.length);
      expect(new Set(labels).size, objectClass).toBe(labels.length);
    }
  });

  it('cover every object type of the class plus three spares', () => {
    for (const objectClass of SHUFFLED_CLASSES) {
      const types = OBJECTS.filter((o) => o.objectClass === objectClass).length;
      expect(lists[objectClass].length, objectClass).toBeGreaterThanOrEqual(types + 3);
    }
  });

  it('uses valid colours and bottle shapes', () => {
    for (const potion of POTION_APPEARANCES) {
      expect(potion.liquid).toMatch(/^#[0-9a-f]{6}$/);
      expect(['round', 'tall', 'flask']).toContain(potion.shape);
    }
    for (const look of [...WAND_APPEARANCES, ...RING_APPEARANCES]) {
      expect(look.tint).toMatch(/^#[0-9a-f]{6}$/);
    }
  });

  it('writes scroll labels as two upper-case words', () => {
    for (const scroll of SCROLL_APPEARANCES) expect(scroll.label).toMatch(/^[A-Z]+ [A-Z]+$/);
  });

  it('shuffles deterministically for a given stream', () => {
    expect(shuffleAppearances(seededRn2(7))).toEqual(shuffleAppearances(seededRn2(7)));
    expect(shuffleAppearances(seededRn2(7))).not.toEqual(shuffleAppearances(seededRn2(8)));
  });

  it('gives each type of a class a different look from that class', () => {
    const assignment = shuffleAppearances(seededRn2(42));
    for (const objectClass of SHUFFLED_CLASSES) {
      const types = OBJECTS.filter((o) => o.objectClass === objectClass);
      const looks = types.map((t) => assignment[t.key]);
      expect(new Set(looks).size, objectClass).toBe(types.length);
      for (const look of looks) expect(appearanceKeysFor(objectClass)).toContain(look);
    }
  });

  it('really moves things around', () => {
    const identity = shuffleAppearances(() => 0);
    const mixed = shuffleAppearances(seededRn2(99));
    expect(mixed).not.toEqual(identity);
  });
});

describe('role kits', () => {
  it('has the six roles with the source numbers', () => {
    expect(Object.keys(ROLE_KITS).sort()).toEqual([
      'brawler',
      'caver',
      'hunter',
      'knight',
      'mage',
      'tourist',
    ]);
    expect(ROLE_KITS.hunter).toMatchObject({ hitPoints: 16, strength: 18 });
    expect(ROLE_KITS.tourist).toMatchObject({
      hitPoints: 10,
      strength: 8,
      startingGoldSides: 1000,
    });
    expect(ROLE_KITS.caver.intrinsics).toEqual(['Fast', 'Stealth']);
  });

  it('refers only to objects that exist', () => {
    const keys = new Set(OBJECTS.map((o) => o.key));
    for (const kit of Object.values(ROLE_KITS)) {
      for (const item of [...kit.items, ...(kit.bonusKit?.items ?? [])]) {
        if (item.objectKey) expect(keys.has(item.objectKey), item.objectKey).toBe(true);
      }
    }
    expect(keys.has(GLOBAL_KIT_RULES.wishingReplacement)).toBe(true);
  });
});
