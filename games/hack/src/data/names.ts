/**
 * Our own display names. The generated tables keep the original names only as identifiers; every
 * word a player reads comes from here. Where a name differs from the original, `renamed` says why.
 */
import { OBJECTS } from './objects.generated';

export interface DisplayName {
  name: string;
  plural: string;
  /** Why the name differs from the original, when it does. */
  renamed?: string;
}

type Entry = string | readonly [name: string, reason: string];

const OUR_WORDS = 'our own wording';
const TABLETOP = 'tabletop-RPG flavour; our own creature with the same role';

const IRREGULAR_PLURALS: Readonly<Record<string, string>> = {
  'pocket sprite': 'pocket sprites',
  'violet fungus': 'violet fungi',
  'worm tooth': 'worm teeth',
};

function pluralizeWord(word: string): string {
  if (/[^aeiou]y$/.test(word)) return `${word.slice(0, -1)}ies`;
  if (/(s|x|z|ch|sh)$/.test(word)) return `${word}es`;
  return `${word}s`;
}

/** "potion of healing" becomes "potions of healing"; "pair of gloves" becomes "pairs of gloves". */
export function pluralizeName(name: string): string {
  const irregular = IRREGULAR_PLURALS[name];
  if (irregular) return irregular;
  if (name.endsWith(' remains')) return name;
  const ofAt = name.indexOf(' of ');
  if (ofAt > 0) return `${pluralizeName(name.slice(0, ofAt))}${name.slice(ofAt)}`;
  const lastSpace = name.lastIndexOf(' ');
  const head = name.slice(0, lastSpace + 1);
  return `${head}${pluralizeWord(name.slice(lastSpace + 1))}`;
}

function toDisplayName(entry: Entry): DisplayName {
  const [name, reason] = typeof entry === 'string' ? [entry, undefined] : entry;
  return { name, plural: pluralizeName(name), ...(reason ? { renamed: reason } : {}) };
}

function buildTable(entries: Readonly<Record<string, Entry>>): Record<string, DisplayName> {
  return Object.fromEntries(
    Object.entries(entries).map(([key, entry]) => [key, toDisplayName(entry)]),
  );
}

export const MONSTER_NAMES: Readonly<Record<string, DisplayName>> = buildTable({
  bat: 'bat',
  gnome: 'gnome',
  hobgoblin: 'hobgoblin',
  jackal: [
    'tunnel hound',
    'friendlier all-ages animal; still the weak pack runner of the first floors',
  ],
  kobold: 'kobold',
  leprechaun: 'leprechaun',
  'giant rat': 'giant rat',
  'acid blob': 'acid blob',
  'floating eye': 'floating eye',
  homunculus: ['pocket sprite', 'unfamiliar word for ten-year-olds; same small biting pest'],
  imp: 'imp',
  orc: 'orc',
  'yellow light': 'yellow light',
  zombie: 'zombie',
  'giant ant': 'giant ant',
  'fog cloud': 'fog cloud',
  nymph: ['thief fairy', 'all-ages; keeps the steal-and-vanish role'],
  piercer: ['spike dropper', TABLETOP],
  quasit: ['mischief sprite', TABLETOP],
  'quivering blob': ['wobbly blob', OUR_WORDS],
  'violet fungi': ['violet fungus', 'the original name is already a plural; ours is singular'],
  'giant beetle': 'giant beetle',
  centaur: 'centaur',
  cockatrice: 'cockatrice',
  'gelatinous cube': ['jelly block', TABLETOP],
  jaguar: 'jaguar',
  'killer bee': 'killer bee',
  snake: 'snake',
  'freezing sphere': 'freezing sphere',
  owlbear: ['thornback bear', TABLETOP],
  'rust monster': ['rust nibbler', TABLETOP],
  scorpion: 'scorpion',
  tengu: 'tengu',
  wraith: 'wraith',
  wumpus: 'wumpus',
  'long worm': 'long worm',
  'large dog': 'large dog',
  leocrotta: ['stag lion', TABLETOP],
  mimic: 'mimic',
  troll: 'troll',
  unicorn: 'unicorn',
  yeti: 'yeti',
  stalker: 'stalker',
  'umber hulk': ['gloom digger', TABLETOP],
  vampire: 'vampire',
  xorn: ['wall slipper', TABLETOP],
  xan: ['sting fly', TABLETOP],
  zruty: ['ridge brute', TABLETOP],
  chameleon: 'chameleon',
  dragon: 'dragon',
  ettin: ['two-headed giant', TABLETOP],
  'lurker above': ['ceiling lurker', TABLETOP],
  nurse: ['healing fairy', 'all-ages; keeps the heal-you-for-a-price role'],
  trapper: ['floor trapper', TABLETOP],
  'purple worm': ['great mauve worm', TABLETOP],
  demon: ['ember fiend', 'all-ages wording for the dungeon bruiser'],
  minotaur: 'minotaur',
  shopkeeper: 'shopkeeper',
  ghost: 'ghost',
  'wizard of Yendor': 'wizard of Yendor',
  'giant eel': 'giant eel',
  // Defined inline in the original (hack.mkmaze.c, hack.vault.c), not in its monster table.
  'hell hound': ['ember hound', 'all-ages wording for the fire-breathing guardian of the Amulet'],
  guard: ['vault warden', 'our own wording for the treasure vault guard'],
});

/** Corpse keys that do not simply read "dead <monster key>". */
const CORPSE_SOURCE_MONSTER: Readonly<Record<string, string>> = {
  'giant bat': 'bat',
  dog: 'large dog',
  'giant scorpion': 'scorpion',
};

const CORPSE_REASON = 'softer wording than "dead"';

function corpseName(subject: string): DisplayName {
  if (subject === 'lizard') {
    return toDisplayName([
      'dried lizard',
      'a lizard keeps for ever, so "dried" fits; softer than "dead"',
    ]);
  }
  if (subject === 'human') return toDisplayName(["traveller's remains", CORPSE_REASON]);
  const monsterKey = CORPSE_SOURCE_MONSTER[subject] ?? subject;
  const monster = MONSTER_NAMES[monsterKey];
  if (!monster) throw new Error(`no monster name for corpse "${subject}"`);
  return toDisplayName([`${monster.name} remains`, CORPSE_REASON]);
}

const FIXED_OBJECT_NAMES = buildTable({
  'strange:strange object': 'strange object',
  'amulet:amulet of Yendor': 'Amulet of Yendor',

  'food:food ration': 'food ration',
  'food:tripe ration': ['pet ration', 'plainer word; it is mostly for pets'],
  'food:pancake': 'pancake',
  'food:fortune cookie': 'fortune cookie',
  'food:carrot': 'carrot',
  'food:tin': 'tin',
  'food:orange': 'orange',
  'food:apple': 'apple',
  'food:pear': 'pear',
  'food:melon': 'melon',
  'food:banana': 'banana',
  'food:candy bar': 'candy bar',
  'food:egg': 'egg',
  'food:clove of garlic': 'clove of garlic',
  'food:lump of royal jelly': 'lump of royal jelly',

  'weapon:arrow': 'arrow',
  'weapon:sling bullet': 'sling bullet',
  'weapon:crossbow bolt': 'crossbow bolt',
  'weapon:dart': 'dart',
  'weapon:rock': 'rock',
  'weapon:boomerang': 'boomerang',
  'weapon:mace': 'mace',
  'weapon:axe': 'axe',
  'weapon:flail': 'flail',
  'weapon:long sword': 'long sword',
  'weapon:two handed sword': 'two-handed sword',
  'weapon:dagger': 'dagger',
  'weapon:worm tooth': 'worm tooth',
  'weapon:crysknife': ['dusk knife', 'the original name comes from a later novel'],
  'weapon:spear': 'spear',
  'weapon:bow': 'bow',
  'weapon:sling': 'sling',
  'weapon:crossbow': 'crossbow',

  'tool:whistle': 'whistle',
  'tool:magic whistle': 'magic whistle',
  'tool:expensive camera': ['flash camera', 'says what it does; the price joke is gone'],
  'tool:ice box': ['ice chest', OUR_WORDS],
  'tool:pick-axe': 'pick-axe',
  'tool:can opener': ['tin opener', 'matches the food it opens'],
  'ball:heavy iron ball': 'heavy iron ball',
  'chain:iron chain': 'iron chain',
  'rock:enormous rock': ['huge boulder', OUR_WORDS],

  'armour:helmet': 'helmet',
  'armour:plate mail': 'plate mail',
  'armour:splint mail': 'splint mail',
  'armour:banded mail': 'banded mail',
  'armour:chain mail': 'chain mail',
  'armour:scale mail': 'scale mail',
  'armour:ring mail': 'ring mail',
  'armour:studded leather armor': ['studded leather armour', 'our spelling'],
  'armour:leather armor': ['leather armour', 'our spelling'],
  'armour:elven cloak': ['forest cloak', 'later-fantasy flavour; same quiet cloak'],
  'armour:shield': 'shield',
  'armour:pair of gloves': 'pair of gloves',

  'potion:restore strength': ['Potion of Restored Strength', OUR_WORDS],
  'potion:booze': ['Potion of Fizzy Tonic', 'no alcohol in an all-ages game; still confuses'],
  'potion:invisibility': 'Potion of Invisibility',
  'potion:fruit juice': 'Potion of Fruit Juice',
  'potion:healing': 'Potion of Healing',
  'potion:paralysis': 'Potion of Paralysis',
  'potion:monster detection': ['Potion of Far Sensing', OUR_WORDS],
  'potion:object detection': ['Potion of Treasure Sense', OUR_WORDS],
  'potion:sickness': 'Potion of Sickness',
  'potion:confusion': 'Potion of Confusion',
  'potion:gain strength': ['Potion of Might', OUR_WORDS],
  'potion:speed': 'Potion of Speed',
  'potion:blindness': 'Potion of Blindness',
  'potion:gain level': ['Potion of Growth', OUR_WORDS],
  'potion:extra healing': ['Potion of Great Healing', OUR_WORDS],
  'potion:levitation': 'Potion of Levitation',

  'scroll:mail': 'Scroll of Mail',
  'scroll:enchant armor': ['Scroll of Armour Charm', OUR_WORDS],
  'scroll:destroy armor': ['Scroll of Armour Ruin', OUR_WORDS],
  'scroll:confuse monster': ['Scroll of Muddling', OUR_WORDS],
  'scroll:scare monster': ['Scroll of Fright', OUR_WORDS],
  'scroll:blank paper': ['Blank Scroll', OUR_WORDS],
  'scroll:remove curse': ['Scroll of Uncursing', OUR_WORDS],
  'scroll:enchant weapon': ['Scroll of Weapon Charm', OUR_WORDS],
  'scroll:damage weapon': ['Scroll of Weapon Wear', OUR_WORDS],
  'scroll:create monster': ['Scroll of Summoning', OUR_WORDS],
  'scroll:taming': 'Scroll of Taming',
  'scroll:genocide': ['Scroll of Banishing', 'all-ages wording for wiping out one kind of monster'],
  'scroll:light': 'Scroll of Light',
  'scroll:teleportation': 'Scroll of Teleportation',
  'scroll:gold detection': ['Scroll of Gold Sense', OUR_WORDS],
  'scroll:food detection': ['Scroll of Food Sense', OUR_WORDS],
  'scroll:identify': 'Scroll of Identify',
  'scroll:magic mapping': ['Scroll of Mapping', OUR_WORDS],
  'scroll:amnesia': ['Scroll of Forgetting', OUR_WORDS],
  'scroll:fire': ['Scroll of Flame', OUR_WORDS],
  'scroll:punishment': ['Scroll of Heavy Chains', OUR_WORDS],

  'wand:light': 'Wand of Light',
  'wand:secret door detection': ['Wand of Hidden Doors', OUR_WORDS],
  'wand:create monster': ['Wand of Summoning', OUR_WORDS],
  'wand:wishing': 'Wand of Wishing',
  'wand:striking': 'Wand of Striking',
  'wand:slow monster': ['Wand of Slowing', OUR_WORDS],
  'wand:speed monster': ['Wand of Hurrying', OUR_WORDS],
  'wand:undead turning': ['Wand of Spirit Turning', OUR_WORDS],
  'wand:polymorph': ['Wand of Shapeshifting', OUR_WORDS],
  'wand:cancellation': ['Wand of Cancelling', OUR_WORDS],
  'wand:teleportation': 'Wand of Teleportation',
  'wand:make invisible': ['Wand of Vanishing', OUR_WORDS],
  'wand:digging': 'Wand of Digging',
  'wand:magic missile': ['Wand of Magic Bolts', OUR_WORDS],
  'wand:fire': 'Wand of Fire',
  'wand:sleep': 'Wand of Sleep',
  'wand:cold': ['Wand of Frost', OUR_WORDS],
  'wand:death': ['Wand of Doom', 'all-ages wording; the strongest ray'],

  'ring:adornment': ['Ring of Charm', OUR_WORDS],
  'ring:teleportation': ['Ring of Blinking', OUR_WORDS],
  'ring:regeneration': ['Ring of Mending', OUR_WORDS],
  'ring:searching': 'Ring of Searching',
  'ring:see invisible': ['Ring of Seeing Unseen', OUR_WORDS],
  'ring:stealth': ['Ring of Quiet Steps', OUR_WORDS],
  'ring:levitation': ['Ring of Floating', OUR_WORDS],
  'ring:poison resistance': ['Ring of Poison Warding', OUR_WORDS],
  'ring:aggravate monster': ['Ring of Loud Presence', OUR_WORDS],
  'ring:hunger': 'Ring of Hunger',
  'ring:fire resistance': ['Ring of Fire Warding', OUR_WORDS],
  'ring:cold resistance': ['Ring of Frost Warding', OUR_WORDS],
  'ring:protection from shape changers': ['Ring of True Form', OUR_WORDS],
  'ring:conflict': ['Ring of Discord', OUR_WORDS],
  'ring:gain strength': ['Ring of Might', OUR_WORDS],
  'ring:increase damage': ['Ring of Sharp Blows', OUR_WORDS],
  'ring:protection': 'Ring of Protection',
  'ring:warning': 'Ring of Warning',
  'ring:teleport control': ['Ring of Blink Control', OUR_WORDS],

  'gem:diamond': 'diamond',
  'gem:ruby': 'ruby',
  'gem:sapphire': 'sapphire',
  'gem:emerald': 'emerald',
  'gem:turquoise': 'turquoise',
  'gem:aquamarine': 'aquamarine',
  'gem:tourmaline': 'tourmaline',
  'gem:topaz': 'topaz',
  'gem:opal': 'opal',
  'gem:garnet': 'garnet',
  'gem:amethyst': 'amethyst',
  'gem:agate': 'agate',
  'gem:onyx': 'onyx',
  'gem:jasper': 'jasper',
  'gem:jade': 'jade',
  'gem:worthless piece of blue glass': 'worthless piece of blue glass',
  'gem:worthless piece of red glass': 'worthless piece of red glass',
  'gem:worthless piece of yellow glass': 'worthless piece of yellow glass',
  'gem:worthless piece of green glass': 'worthless piece of green glass',
});

function buildObjectNames(): Record<string, DisplayName> {
  const names: Record<string, DisplayName> = { ...FIXED_OBJECT_NAMES };
  for (const object of OBJECTS) {
    if (object.objectClass === 'food' && object.originalName.startsWith('dead ')) {
      names[object.key] = corpseName(object.originalName.slice('dead '.length));
    }
  }
  return names;
}

export const OBJECT_NAMES: Readonly<Record<string, DisplayName>> = buildObjectNames();

function lookup(key: string): DisplayName {
  const found = MONSTER_NAMES[key] ?? OBJECT_NAMES[key];
  if (!found) throw new Error(`no display name for "${key}"`);
  return found;
}

/** The name for one of it. Monster keys are plain; object keys read `<class>:<original name>`. */
export function singular(key: string): string {
  return lookup(key).name;
}

export function plural(key: string): string {
  return lookup(key).plural;
}

export function renamedBecause(key: string): string | undefined {
  return lookup(key).renamed;
}
