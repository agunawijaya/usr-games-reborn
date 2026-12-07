import { createRng, type Rng } from '@usr-games/kit';
import { type Dialect, translate } from '../latin/pigout';
import { FOODS, missingObject, OBJECTS, SUSPECTS, suspect, TIMES } from './cast';
import { STORY_TEMPLATES } from './stories.data';
import {
  type GossipLine,
  type GossipQuestion,
  type GossipRound,
  type Mystery,
  type ObjectId,
  type QuestionTemplate,
  ROUND_ROLES,
  type RoundRole,
  type RoundTemplate,
  type SlotName,
  type SuspectId,
} from './types';

/** The facts drawn once per game; every slot's words come from these. */
interface Facts {
  object: ObjectId;
  culprit: SuspectId;
  cleared: readonly [SuspectId, SuspectId];
  decoy: SuspectId;
  time: string;
  seenTime: string;
  food: string;
}

const SECRET_QUESTION = "So who hid the farmer's {object}?";

/** The slots whose words name a suspect, by the role they play in the story. */
const NAME_SLOTS: ReadonlySet<SlotName> = new Set(['culprit', 'cleared1', 'cleared2']);

type Attribute = 'trace' | 'sound' | 'haunt' | 'snack';

const ATTRIBUTE_SLOTS: Readonly<Record<string, Attribute>> = {
  culpritTrace: 'trace',
  culpritSound: 'sound',
  culpritHaunt: 'haunt',
  culpritSnack: 'snack',
  cleared1Haunt: 'haunt',
  cleared1Snack: 'snack',
  cleared2Haunt: 'haunt',
  cleared2Snack: 'snack',
};

const SLOT_NAMES: ReadonlySet<string> = new Set<SlotName>([
  'object',
  'time',
  'seenTime',
  'culprit',
  'culpritTrace',
  'culpritSound',
  'culpritHaunt',
  'culpritSnack',
  'cleared1',
  'cleared1Haunt',
  'cleared1Snack',
  'cleared2',
  'cleared2Haunt',
  'cleared2Snack',
  'food',
]);

export function isSlotName(name: string): name is SlotName {
  return SLOT_NAMES.has(name);
}

function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** The words a slot stands for in this story. */
function slotWords(facts: Facts, slot: SlotName): string {
  switch (slot) {
    case 'object':
      return missingObject(facts.object).noun;
    case 'time':
      return facts.time;
    case 'seenTime':
      return facts.seenTime;
    case 'food':
      return facts.food;
    case 'culprit':
      return suspect(facts.culprit).name;
    case 'cleared1':
      return suspect(facts.cleared[0]).name;
    case 'cleared2':
      return suspect(facts.cleared[1]).name;
    default: {
      const who = slot.startsWith('culprit')
        ? facts.culprit
        : facts.cleared[slot.startsWith('cleared1') ? 0 : 1];
      return suspect(who)[ATTRIBUTE_SLOTS[slot]!];
    }
  }
}

/**
 * Fills `{slot}` and `{Slot}` markers. A marker that is not a slot is a bug in the story data,
 * so it throws instead of leaving braces in front of a player.
 */
export function expandTemplate(text: string, words: (slot: SlotName) => string): string {
  return text.replace(/\{([A-Za-z0-9]+)\}/g, (_marker, name: string) => {
    const capital = name.charAt(0) !== name.charAt(0).toLowerCase();
    const slot = name.charAt(0).toLowerCase() + name.slice(1);
    if (!isSlotName(slot)) throw new RangeError(`unknown slot {${name}} in "${text}"`);
    const value = words(slot);
    return capital ? capitalise(value) : value;
  });
}

function drawFacts(rng: Rng): Facts {
  const cast = rng.split('cast').shuffle(SUSPECTS.map((s) => s.id));
  const times = rng.split('times').shuffle(TIMES);
  return {
    object: rng.split('object').pick(OBJECTS).id,
    culprit: cast[0]!,
    cleared: [cast[1]!, cast[2]!],
    decoy: cast[3]!,
    time: times[0]!,
    seenTime: times[1]!,
    food: rng.split('food').pick(FOODS),
  };
}

/** The story's own suspects: whatever they are, a wrong option may never be one of their facts. */
function storySuspects(facts: Facts): SuspectId[] {
  return [facts.culprit, ...facts.cleared];
}

/** Everything of the answer's kind that is not true in this story, as capitalised options. */
function wrongOptionPool(facts: Facts, slot: SlotName): string[] {
  if (slot === 'object') {
    return OBJECTS.filter((o) => o.id !== facts.object).map((o) => o.noun);
  }
  if (slot === 'time' || slot === 'seenTime') {
    return TIMES.filter((t) => t !== facts.time && t !== facts.seenTime);
  }
  if (slot === 'food') return FOODS.filter((f) => f !== facts.food);
  const untrue = new Set<SuspectId>(storySuspects(facts));
  const others = SUSPECTS.filter((s) => !untrue.has(s.id));
  if (NAME_SLOTS.has(slot)) return others.map((s) => s.name);
  const attribute = ATTRIBUTE_SLOTS[slot];
  if (!attribute) throw new RangeError(`no option family for slot ${slot}`);
  return others.map((s) => s[attribute]);
}

function buildQuestion(
  template: QuestionTemplate,
  facts: Facts,
  rng: Rng,
  words: (slot: SlotName) => string,
): GossipQuestion {
  const right = capitalise(words(template.answer));
  const wrong = rng
    .split('wrong')
    .shuffle(wrongOptionPool(facts, template.answer))
    .slice(0, 3)
    .map(capitalise);
  const options = rng.split('order').shuffle([right, ...wrong]);
  return {
    ask: expandTemplate(template.ask, words),
    options,
    answer: options.indexOf(right),
    secret: false,
  };
}

function buildSecretQuestion(
  facts: Facts,
  rng: Rng,
  words: (slot: SlotName) => string,
): GossipQuestion {
  const ids = [facts.culprit, ...facts.cleared, facts.decoy];
  const right = capitalise(suspect(facts.culprit).name);
  const options = rng.split('secret-order').shuffle(ids.map((id) => capitalise(suspect(id).name)));
  return {
    ask: expandTemplate(SECRET_QUESTION, words),
    options,
    answer: options.indexOf(right),
    secret: true,
  };
}

function templateFor(
  role: RoundRole,
  rng: Rng,
  templates: readonly RoundTemplate[],
): RoundTemplate {
  const ofRole = templates.filter((template) => template.role === role);
  if (ofRole.length === 0) throw new RangeError(`no story template for the ${role} round`);
  return rng.split(`template:${role}`).pick(ofRole);
}

/** The mystery told with explicit story data; `createMystery` uses the shipped templates. */
export function buildMystery(
  seed: string,
  dialect: Dialect,
  templates: readonly RoundTemplate[],
): Mystery {
  const rng = createRng(`oinkway-mystery:${seed}`);
  const facts = drawFacts(rng);
  const words = (slot: SlotName) => slotWords(facts, slot);

  const rounds: GossipRound[] = ROUND_ROLES.map((role) => {
    const template = templateFor(role, rng, templates);
    const roundRng = rng.split(`round:${role}`);
    const lines: GossipLine[] = template.lines.map((line) => {
      const english = expandTemplate(line.text, words);
      return { speaker: line.speaker, english, pig: translate(english, dialect).text };
    });
    const questions = template.questions.map((question, index) =>
      buildQuestion(question, facts, roundRng.split(`question:${index}`), words),
    );
    if (role === 'reveal') questions.push(buildSecretQuestion(facts, roundRng, words));
    return { role, templateId: template.id, lines, questions };
  });

  return {
    seed,
    dialect,
    object: facts.object,
    title: missingObject(facts.object).title,
    culprit: facts.culprit,
    cleared: facts.cleared,
    rounds,
  };
}

export function createMystery(seed: string, dialect: Dialect): Mystery {
  return buildMystery(seed, dialect, STORY_TEMPLATES);
}

/** Today's Daily Gossip is told the same way for everyone, in the original's dialect. */
export function dailyMystery(seed: string): Mystery {
  return createMystery(seed, 'berkeley');
}

/** What the album keeps one entry per: the same missing thing and the same culprit. */
export function mysteryKey(mystery: Pick<Mystery, 'object' | 'culprit'>): string {
  return `${mystery.object}:${mystery.culprit}`;
}

/**
 * How many different stories the data can tell: the drawn facts (object, culprit, the two
 * cleared in order, the decoy, the two times in order, the food) times every combination of
 * one template per round.
 */
export function distinctStoryCount(templates: readonly RoundTemplate[] = STORY_TEMPLATES): number {
  const suspects = SUSPECTS.length;
  const facts =
    OBJECTS.length *
    suspects *
    (suspects - 1) *
    (suspects - 2) *
    (suspects - 3) *
    TIMES.length *
    (TIMES.length - 1) *
    FOODS.length;
  const combinations = ROUND_ROLES.reduce(
    (product, role) => product * templates.filter((t) => t.role === role).length,
    1,
  );
  return facts * combinations;
}
