import { experienceLevel } from '../../engine/adventurer';
import { actsOnlyWhenHit, cardInfo, intent, turnStrip, type CardInfo } from '../../engine/combat';
import { capitalised, theCreature } from '../../engine/names';
import type { Adventurer, CardId, Fight, Intent, SagaState, WitsPuzzle } from '../../engine/types';
import type { GlyphName } from '../../ui/glyphs';
import type { CardView, FightView, StatusView, TurnsView, WitsView } from '../../ui/play-hud';

/**
 * Engine state in the words and numbers the interface shows. Every number on a card is the
 * engine's own, worked out exactly; nothing here decides a rule.
 */

export const CLASS_LABELS: Record<Adventurer['classId'], string> = {
  mage: 'Mage',
  fighter: 'Fighter',
  elf: 'Elf',
  dwarf: 'Dwarf',
  halfling: 'Halfling',
  wildcard: 'Wildcard',
};

const TITLE_WORDS: Record<Adventurer['title'], string> = {
  none: 'Wayfarer',
  ruler: 'Ruler',
  sage: 'Sage',
  lightbearer: 'Lightbearer',
  'former-lightbearer': 'Lightbearer of old',
};

/** "Novice" reads kinder than "level 0" for a hero who has not won a level yet. */
export function levelWord(level: number): string {
  return level > 0 ? `Level ${level}` : 'Novice';
}

/** The least experience that reaches `level`, found from the engine's own curve, quirks and all. */
function experienceFor(level: number): number {
  let low = 0;
  let high = 1;
  while (experienceLevel(high) < level) high *= 2;
  while (high - low > 1) {
    const middle = Math.floor((low + high) / 2);
    if (experienceLevel(middle) >= level) high = middle;
    else low = middle;
  }
  return level <= 0 ? 0 : high;
}

/** How far the hero has come from their level towards the next, 0–1. */
export function experienceProgress(experience: number): { progress: number; next: number } {
  const level = experienceLevel(experience);
  const from = experienceFor(level);
  const to = experienceFor(level + 1);
  return { progress: Math.min(1, Math.max(0, (experience - from) / (to - from))), next: level + 1 };
}

/**
 * A win in words that matter at the start: a share of the way to the next level, not a raw
 * number in the hundreds. The raw numbers stay on the character sheet.
 */
export function progressWords(before: number, after: number): string | null {
  const was = experienceProgress(before);
  const now = experienceProgress(after);
  if (now.next !== was.next) return null; // a level-up says it louder
  const gained = Math.round((now.progress - was.progress) * 100);
  if (was.progress < 0.5 && now.progress >= 0.5) return `Halfway to level ${now.next}`;
  if (gained < 1) return `A little closer to level ${now.next}`;
  return `+${gained} % toward level ${now.next}`;
}

export function statusView(state: SagaState): StatusView {
  const hero = state.hero;
  const { progress, next } = experienceProgress(hero.experience);
  return {
    name: hero.name,
    classId: hero.classId,
    classLabel: CLASS_LABELS[hero.classId],
    title: TITLE_WORDS[hero.title],
    level: hero.level,
    levelWord: levelWord(hero.level),
    progress,
    nextLevel: next,
    energy: Math.max(0, Math.round(hero.energy)),
    maxEnergy: Math.round(hero.maxEnergy + hero.shield),
    mana: Math.floor(hero.mana),
    // The original's mana cap is in the thousands; the meter shows mana against a floor that reads.
    maxMana: Math.max(Math.floor(hero.mana), 150),
    gold: Math.floor(hero.gold),
  };
}

const CARD_KEYS: Record<CardId, string> = {
  strike: '1',
  feint: '2',
  slip: '3',
  spell: '4',
  graze: '5',
  wits: '6',
};
const CARD_LABELS: Record<CardId, string> = {
  strike: 'Strike',
  feint: 'Feint',
  slip: 'Slip away',
  spell: 'Spell hand',
  graze: 'Graze',
  wits: 'Battle of wits',
};
const CARD_EFFECTS: Record<CardId, string> = {
  strike: 'A heavy blow at its strength.',
  feint: 'A lighter cut that slows it down.',
  slip: 'Back off into the trees and go.',
  spell: 'Ward, bolt and more, paid in mana.',
  graze: 'A nick that takes a little of its wisdom, but quickens it.',
  wits: 'Once a fight: solve it and the foe yields.',
};

const percent = (p: number) => `${Math.round(p * 100)}%`;

function chanceWords(info: CardInfo): string {
  switch (info.card) {
    case 'strike':
    case 'feint': {
      const damage = info.damage!;
      const ends = damage.endsFight > 0.005 ? ` · ends it ${percent(damage.endsFight)}` : '';
      return `Deals ${damage.min}–${damage.max}${ends}`;
    }
    case 'slip':
      return `Works ${percent(info.chance ?? 0)}`;
    case 'spell': {
      const known = (info.spells ?? []).filter((s) => s.available).length;
      return `${known} spell${known === 1 ? '' : 's'} ready`;
    }
    case 'graze':
      return `Deals ${info.damage?.min ?? 1} · takes ${info.experience ?? 0} XP`;
    case 'wits':
      return 'Once a fight';
  }
}

export function cardViews(fight: Fight, hero: Adventurer): CardView[] {
  return cardInfo(fight, hero).map((info) => ({
    id: info.card,
    key: CARD_KEYS[info.card],
    label: CARD_LABELS[info.card],
    effect: CARD_EFFECTS[info.card],
    chance: chanceWords(info),
    unavailable: info.available ? null : (info.reason ?? 'Not now'),
  }));
}

const INTENT_GLYPH: Record<Intent, FightView['foe']['intent']> = {
  attack: 'charge',
  special: 'snort',
  shriek: 'snort',
  regrow: 'snort',
  flee: 'charge',
};

const INTENT_WORDS: Record<Intent, string> = {
  attack: 'It means to strike at you',
  special: 'It is up to one of its tricks',
  shriek: 'It is drawing breath to shriek',
  regrow: 'It is gathering itself to mend',
  flee: 'It looks ready to bolt',
};

export function fightView(fight: Fight, hero: Adventurer): FightView {
  const next = intent(fight);
  return {
    foe: {
      name: fight.foe.name,
      strength: Math.max(0, Math.round(fight.foe.energy)),
      max: Math.max(1, Math.round(fight.foe.originalEnergy)),
      intent: INTENT_GLYPH[next],
      intentWords: INTENT_WORDS[next],
    },
    turns: turnsView(fight, hero),
    cards: cardViews(fight, hero),
  };
}

/** Every queued pair is a rolled turn, so the strip can look as far ahead as the rolls go. */
const TURN_LOOKAHEAD = 64;

function turnsView(fight: Fight, hero: Adventurer): TurnsView {
  const strip = turnStrip(fight, hero, TURN_LOOKAHEAD);
  const foeAt = strip.indexOf('foe');
  return {
    foe: capitalised(fight.foe.name),
    foeInSentence: theCreature(fight.foe.name),
    movesBefore: foeAt >= 0 ? foeAt : null,
    atLeast: strip.length,
    onlyWhenStruck: actsOnlyWhenHit(fight.foe),
  };
}

const RUNE_NAMES: Record<string, string> = {
  rune0: 'Eye',
  rune1: 'Wheel',
  rune2: 'Seed',
  rune3: 'Gate',
  rune4: 'Wave',
  rune5: 'Flame',
};

const isRune = (value: string): value is GlyphName => /^rune[0-5]$/.test(value);

/** A puzzle as the wits panel draws it: runes as glyphs, numbers and riddles as words. */
export function witsView(
  puzzle: WitsPuzzle,
  secondsLeft: number,
  timer: WitsView['timerSetting'],
): WitsView {
  return {
    prompt: puzzle.prompt,
    row: [
      ...puzzle.shown.map((item) => (isRune(item) ? item : { text: item })),
      // Rows that ask what comes next end in the gap to fill.
      ...(puzzle.kind === 'pattern' || puzzle.kind === 'sequence' ? [null] : []),
    ],
    options: puzzle.options.map((option) =>
      isRune(option) ? { glyph: option, name: RUNE_NAMES[option] ?? '' } : { text: option },
    ),
    secondsLeft,
    seconds: timer === 'relaxed' ? puzzle.seconds * 2 : puzzle.seconds,
    timerSetting: timer,
  };
}
