import { emptyJournal, journalSlot, type Journal, type SaveSlotFactory } from '../src/meta';
import { DEFAULT_LOOKS, lookIdOf } from '../src/render/hero/look';

/**
 * Workbench only (`?journal=sample`): a Journal as it might look after a dozen runs, so the
 * Journal screen can be reviewed without playing them. Never used by the game itself.
 */
export function seedSampleJournal(factory: SaveSlotFactory): void {
  const journal: Journal = emptyJournal();
  const met: [string, number, number, number][] = [
    ['giant rat', 31, 28, 1],
    ['jackal', 24, 22, 2],
    ['bat', 12, 9, 0],
    ['gnome', 9, 8, 0],
    ['kobold', 8, 8, 0],
    ['acid blob', 6, 3, 0],
    ['floating eye', 5, 1, 0],
    ['hobgoblin', 7, 7, 1],
    ['homunculus', 3, 3, 0],
    ['giant ant', 4, 3, 1],
    ['leprechaun', 2, 1, 0],
    ['snake', 3, 3, 0],
    ['orc', 6, 5, 0],
    ['yellow light', 2, 0, 0],
    ['nymph', 2, 1, 0],
    ['zombie', 3, 3, 0],
    ['violet fungi', 2, 2, 0],
    ['gelatinous cube', 1, 0, 0],
    ['owlbear', 1, 0, 1],
    ['mimic', 2, 2, 0],
    ['centaur', 1, 1, 0],
    ['wraith', 1, 0, 0],
  ];
  for (const [kind, m, beaten, fellTo] of met) journal.bestiary[kind] = { met: m, beaten, fellTo };
  const found: [string, string, boolean, string?][] = [
    ['potion:healing', 'potion', true],
    ['potion:extra healing', 'potion', true],
    ['potion:speed', 'potion', true],
    ['potion:confusion', 'potion', false, 'made me dizzy'],
    ['potion:blindness', 'potion', false],
    ['scroll:identify', 'scroll', true],
    ['scroll:enchant weapon', 'scroll', true],
    ['scroll:teleportation', 'scroll', false, 'went somewhere'],
    ['wand:light', 'wand', true],
    ['wand:striking', 'wand', false, 'hit rat?'],
    ['ring:adornment', 'ring', false],
  ];
  for (const [type, objectClass, identified, label] of found)
    journal.discoveries[type] = { type, objectClass, identified, ...(label ? { label } : {}) };
  const base = {
    lookId: lookIdOf(DEFAULT_LOOKS.caver),
    petName: 'Kopi',
    floorCount: 12,
    relaxed: false,
    badges: [] as string[],
  };
  journal.tombstones = [
    {
      ...base,
      id: 's4',
      dateKey: '2026-12-08',
      heroName: 'Raka',
      role: 'caver',
      depth: 7,
      floors: 7,
      turns: 4810,
      score: 2140,
      outcome: 'died',
      cause: { by: 'owlbear', depth: 7 },
      withAmulet: false,
      mode: 'expedition',
      badges: ['deep-5'],
    },
    {
      ...base,
      id: 's3',
      dateKey: '2026-12-07',
      heroName: 'Sari',
      role: 'knight',
      lookId: lookIdOf(DEFAULT_LOOKS.knight),
      depth: 5,
      floors: 5,
      turns: 3020,
      score: 1310,
      outcome: 'died',
      cause: { by: 'trap:pit', depth: 5 },
      withAmulet: false,
      mode: 'daily',
      petName: 'Teh',
    },
    {
      ...base,
      id: 's2',
      dateKey: '2026-12-06',
      heroName: 'Raka',
      role: 'hunter',
      lookId: lookIdOf(DEFAULT_LOOKS.hunter),
      depth: 1,
      floors: 4,
      turns: 2650,
      score: 980,
      outcome: 'escaped',
      cause: null,
      withAmulet: false,
      mode: 'expedition',
      badges: ['first-steps'],
    },
    {
      ...base,
      id: 's1',
      dateKey: '2026-12-05',
      heroName: 'Dewi',
      role: 'tourist',
      lookId: lookIdOf(DEFAULT_LOOKS.tourist),
      depth: 2,
      floors: 2,
      turns: 640,
      score: 120,
      outcome: 'died',
      cause: { by: 'jackal', depth: 2 },
      withAmulet: false,
      mode: 'expedition',
    },
  ];
  journal.ghosts = [
    {
      id: 'g1',
      heroName: 'Dewi',
      role: 'tourist',
      depth: 2,
      mode: 'expedition',
      dateKey: '2026-12-06',
      beaten: true,
    },
  ];
  journalSlot(factory).save(journal);
}
