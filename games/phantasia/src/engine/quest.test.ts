import { describe, expect, it } from 'vitest';
import {
  QUEST_GOALS,
  alliesOf,
  questDaysLeft,
  questGoalFor,
  questMarks,
  questProgress,
  questShareLine,
  questDaysUsed,
  questTally,
  questTarget,
  questTitle,
  settleQuest,
  startQuest,
  type QuestGoalId,
} from './quest';
import { perform, rollHero } from './saga';
import { heroSeedFor, sagaFor } from './saga-fixtures';
import { MIGRATIONS, SAVE_VERSION, parseSaga, serializeSaga } from './save';
import { HERO } from './rivals/types';
import type { Action, ClassId, Happening, SagaState } from './types';
import { cellOfRival } from './rivals/views';
import { cellCentre, cellKey, placeOf } from './world';

const SEEDS = Array.from({ length: 20 }, (_, n) => `quest-seed-${n}`);

function questFor(goal: QuestGoalId, seed = 'quest-test', classId: ClassId = 'fighter'): SagaState {
  return startQuest(seed, rollHero(seed, heroSeedFor(classId), 0), goal);
}

/** Puts the hero in a cell, with that cell seen and visited, as the saga fixtures do. */
function moveHero(state: SagaState, cell: { cx: number; cy: number }): SagaState {
  const centre = cellCentre(cell);
  const key = cellKey(cell);
  return {
    ...state,
    hero: { ...state.hero, x: centre.x, y: centre.y },
    place: { ...placeOf(centre.x, centre.y) },
    seen: [...state.seen, key],
    visits: { ...state.visits, [key]: state.visits[key] ?? 1 },
  };
}

function moveRival(state: SagaState, id: string, cell: { cx: number; cy: number }): void {
  const rival = state.realm.rivals.find((entry) => entry.adventurer.id === id)!;
  const centre = cellCentre(cell);
  rival.adventurer.x = centre.x;
  rival.adventurer.y = centre.y;
}

/** One quiet action, so the quest has its say after the state was set up by hand. */
function settle(state: SagaState): { state: SagaState; happenings: Happening[] } {
  return perform(state, { kind: 'rest' });
}

const cellDistance = (a: { cx: number; cy: number }, b: { cx: number; cy: number }): number =>
  Math.max(Math.abs(a.cx - b.cx), Math.abs(a.cy - b.cy));

const kinds = (happenings: Happening[]) => happenings.map((happening) => happening.kind);

describe('starting a quest', () => {
  it.each(SEEDS)('%s: the same seed gives the same goal, numbers, realm and rivals', (seed) => {
    const first = startQuest(seed, rollHero(seed, heroSeedFor('fighter'), 0));
    const second = startQuest(seed, rollHero(seed, heroSeedFor('fighter'), 0));
    expect(JSON.stringify(second)).toBe(JSON.stringify(first));
    expect(first.quest!.goal).toBe(questGoalFor(seed));
    expect(first.mode).toBe('quest');
    expect(first.quest!.outcome).toBeNull();
  });

  it.each(SEEDS)('%s: two heroes of different classes share the day', (seed) => {
    const fighter = startQuest(seed, rollHero(seed, heroSeedFor('fighter'), 0));
    const mage = startQuest(seed, rollHero(seed, heroSeedFor('mage'), 0));
    expect(mage.quest!.params).toEqual(fighter.quest!.params);
    expect(mage.realm).toEqual(fighter.realm);
    expect(mage.place.cell).toEqual(fighter.place.cell);
  });

  it('draws every goal from some seed, and the seed alone decides', () => {
    const seen = new Set(Array.from({ length: 60 }, (_, n) => questGoalFor(`day-${n}`)));
    expect([...seen].sort()).toEqual([...QUEST_GOALS].sort());
  });

  it.each(QUEST_GOALS)('%s: raises the hero to the start level and sets the days', (goal) => {
    const state = questFor(goal);
    const { params, startedDay, deadlineDay } = state.quest!;
    expect(state.hero.level).toBeGreaterThanOrEqual(params.startLevel);
    expect(state.hero.gold).toBeGreaterThanOrEqual(params.startGold - 1);
    expect(deadlineDay - startedDay + 1).toBe(params.days);
    expect(questDaysLeft(state)).toBe(params.days);
    expect(state.place.cell).toEqual(params.startCell);
  });

  it.each(QUEST_GOALS)('%s: says its goal and its progress in words, from nothing', (goal) => {
    const state = questFor(goal);
    const progress = questProgress(state);
    expect(questTitle(state)).toMatch(/\.$/);
    expect(progress.outcome).toBeNull();
    expect(progress.progressWords.length).toBeGreaterThan(10);
    expect(progress.progressShare).toBeGreaterThanOrEqual(0);
    expect(progress.progressShare).toBeLessThan(1);
  });

  it('leaves a Saga without a quest', () => {
    const saga = sagaFor('plain');
    expect(saga.quest).toBeUndefined();
    expect(questProgress(saga).progressWords).toBe('');
    const outcome = perform(saga, { kind: 'rest' });
    expect(kinds(outcome.happenings)).not.toContain('quest-won');
    expect(kinds(outcome.happenings)).not.toContain('quest-lost');
  });
});

describe('every goal can be won', () => {
  it('throne: ruling ends the quest in a win, once', () => {
    const state = questFor('throne');
    state.hero.title = 'ruler';
    state.realm.throne = { ruler: HERO, since: 1, word: 'King' };
    const outcome = settle(state);
    expect(kinds(outcome.happenings).filter((kind) => kind === 'quest-won')).toHaveLength(1);
    expect(outcome.state.quest!.outcome).toBe('won');
    expect(outcome.state.ended!.cause).toMatch(/^Quest complete in \d+ days?\.$/);
    const again = perform(outcome.state, { kind: 'rest' });
    expect(kinds(again.happenings)).toEqual(['refused']);
  });

  it('ring-and-back: reaching the ring is not enough, coming home wins', () => {
    const state = questFor('ring-and-back');
    const ring = state.quest!.params.ring!;
    const doorstep = questTarget(state)!;
    const there = settle(moveHero(state, doorstep));
    expect(there.state.quest!.progress.reachedRing).toBe(true);
    expect(there.state.quest!.outcome).toBeNull();
    expect(questTarget(there.state)).toEqual({ cx: 0, cy: 0 });
    expect(questProgress(there.state).progressWords).toContain('Throne Hill');
    const home = settle(moveHero(there.state, { cx: 0, cy: 0 }));
    expect(home.state.quest!.outcome).toBe('won');
    expect(ring).toMatch(/stonefold|saltreach/);
  });

  it('allies: four warm rivals are not enough until one is made beyond the Heartland', () => {
    const state = questFor('allies');
    expect(state.quest!.params.alliesWanted).toBe(4);
    expect(alliesOf(state)).toHaveLength(0);
    const open = state.realm.rivals.filter((rival) => rival.mind.personality !== 'scheming');
    const warm = (rival: (typeof open)[number]) => {
      rival.mind.memories = [{ kind: 'gifted', weight: 2, day: state.clock.day, about: HERO }];
    };
    for (const rival of open.slice(0, 3)) warm(rival);
    const home = settle(state);
    expect(home.state.quest!.outcome).toBeNull();
    expect(questProgress(home.state).progressWords).toContain('None made yet in the Ember Wood');
    expect(questTarget(home.state)).not.toBeNull();

    const away = moveHero(home.state, questTarget(home.state)!);
    warm(away.realm.rivals.find((rival) => rival.adventurer.id === open[3]!.adventurer.id)!);
    const outcome = settle(away);
    expect(alliesOf(outcome.state).length).toBeGreaterThanOrEqual(4);
    expect(outcome.state.quest!.outcome).toBe('won');
  });

  it('allies: a scheming rival never shows as warm', () => {
    const state = questFor('allies');
    const rival = state.realm.rivals[0]!;
    rival.mind.personality = 'scheming';
    rival.mind.memories = [{ kind: 'gifted', weight: 3, day: state.clock.day, about: HERO }];
    expect(alliesOf(state)).toHaveLength(0);
  });

  it('champion: beating the champion in a duel wins', () => {
    const state = questFor('champion');
    const id = state.quest!.params.championId!;
    state.hero.strength = 9000;
    state.hero.energy = 900000;
    state.hero.maxEnergy = 900000;
    moveRival(state, id, state.place.cell);
    // A worn champion cannot slip away before the first blow lands.
    const worn = state.realm.rivals.find((rival) => rival.adventurer.id === id)!.adventurer;
    worn.energy = 1;
    worn.maxEnergy = 1;
    worn.shield = 0;
    let now = perform(state, { kind: 'meet', rival: id, choice: 'challenge' });
    const seen: Happening[] = [...now.happenings];
    for (let round = 0; now.state.fight && round < 80; round++) {
      now = perform(now.state, { kind: 'card', card: 'strike' });
      seen.push(...now.happenings);
    }
    expect(kinds(seen)).toContain('duel-won');
    expect(kinds(seen)).toContain('quest-won');
    expect(now.state.quest!.outcome).toBe('won');
  });

  it('champion: beating someone else does not', () => {
    const state = questFor('champion');
    const champion = state.quest!.params.championId!;
    const other = state.realm.rivals.find((rival) => rival.adventurer.id !== champion)!;
    state.hero.strength = 9000;
    state.hero.energy = 900000;
    state.hero.maxEnergy = 900000;
    moveRival(state, other.adventurer.id, state.place.cell);
    let now = perform(state, { kind: 'meet', rival: other.adventurer.id, choice: 'challenge' });
    for (let round = 0; now.state.fight && round < 80; round++) {
      now = perform(now.state, { kind: 'card', card: 'strike' });
    }
    expect(now.state.quest!.outcome).toBeNull();
  });

  it('lost crown: taking it is half the quest, carrying it to the Throne Hill wins', () => {
    const state = questFor('lost-crown');
    const there = settle(moveHero(state, state.quest!.params.crownCell!));
    expect(there.state.quest!.progress.crownFound).toBe(true);
    expect(there.state.quest!.outcome).toBeNull();
    expect(there.state.hero.crowns).toBe(state.hero.crowns + 1);
    expect(questTarget(there.state)).toEqual({ cx: 0, cy: 0 });
    expect(questProgress(there.state).progressWords).toContain('Throne Hill');
    const home = settle(moveHero(there.state, { cx: 0, cy: 0 }));
    expect(home.state.quest!.outcome).toBe('won');
    expect(kinds(home.happenings)).toContain('quest-won');
  });

  it('lost crown: once it is taken the hunter no longer matters', () => {
    const state = questFor('lost-crown');
    const there = settle(moveHero(state, state.quest!.params.crownCell!)).state;
    there.quest!.progress.hunterCell = state.quest!.params.crownCell!;
    expect(settle(there).state.quest!.outcome).toBeNull();
  });

  it('champion: is clearly stronger than the start hero', () => {
    const state = questFor('champion');
    const champion = state.realm.rivals.find((r) => r.adventurer.id === state.quest!.params.championId)!;
    expect(champion.adventurer.level).toBeGreaterThanOrEqual(state.hero.level + 4);
    expect(champion.adventurer.sword).toBeGreaterThan(0);
  });
});

describe('every goal can be lost', () => {
  it.each(QUEST_GOALS)('%s: the days run out', (goal) => {
    const state = questFor(goal);
    state.clock = { day: state.quest!.deadlineDay + 1, hour: 8 };
    const outcome = settle(state);
    expect(outcome.state.quest!.outcome).toBe('lost');
    expect(outcome.state.ended!.cause).toBe('The days ran out before the quest was done.');
    expect(kinds(outcome.happenings).filter((kind) => kind === 'quest-lost')).toHaveLength(1);
    expect(questProgress(outcome.state).outcome).toBe('lost');
    // The card and the share line agree with the goal: "within N days", "not in N days".
    const days = outcome.state.quest!.params.days;
    expect(questDaysUsed(outcome.state)).toBe(days);
    expect(questShareLine(outcome.state, 1)).toContain(`not in ${days} days`);
    expect(questTally(outcome.state).length).toBeGreaterThan(0);
  });

  it.each(QUEST_GOALS)('%s: the hero falls, and the run ends', (goal) => {
    const state = moveHero(questFor(goal), { cx: 900, cy: 900 });
    state.hero.energy = 1;
    state.hero.maxEnergy = 1;
    let now = perform(state, { kind: 'seek-fight' });
    const seen: Happening[] = [...now.happenings];
    for (let round = 0; now.state.fight && !now.state.ended && round < 80; round++) {
      const action: Action = now.state.pending
        ? { kind: 'leave' }
        : { kind: 'card', card: 'strike' };
      now = perform(now.state, action);
      seen.push(...now.happenings);
    }
    expect(now.state.ended).not.toBeNull();
    expect(now.state.quest!.outcome).toBe('lost');
    expect(kinds(seen)).toContain('quest-lost');
  });

  it('lost crown: the hunter walks on each day and takes the crown if it arrives first', () => {
    const state = questFor('lost-crown');
    state.quest!.deadlineDay = 99;
    const { crownCell, hunter } = state.quest!.params;
    const startsAt = cellOfRival(state.realm.rivals.find((r) => r.adventurer.id === hunter!.rivalId)!);
    let now = state;
    const happenings: Happening[] = [];
    let walked = 0;
    for (let day = 1; day <= 30 && !now.quest!.outcome; day++) {
      const next = structuredClone(now);
      next.clock = { day: now.clock.day + 1, hour: 8 };
      settleQuest(now, next, happenings);
      walked = Math.max(walked, cellDistance(startsAt, next.quest!.progress.hunterCell!));
      now = next;
    }
    const name = now.realm.rivals.find((r) => r.adventurer.id === hunter!.rivalId)!.adventurer.name;
    expect(walked).toBeGreaterThan(0);
    expect(now.quest!.outcome).toBe('lost');
    expect(now.ended!.cause).toBe(`${name} reached the crown first.`);
    expect(now.quest!.progress.hunterCell).toEqual(crownCell);
    expect(kinds(happenings)).toEqual(['quest-lost']);
  });

  it('lost crown: the hunter is a rival that stands where the quest says', () => {
    const state = questFor('lost-crown');
    const outcome = settle(state);
    const { hunter } = outcome.state.quest!.params;
    const rival = outcome.state.realm.rivals.find((r) => r.adventurer.id === hunter!.rivalId)!;
    const hunterCell = outcome.state.quest!.progress.hunterCell!;
    const centre = cellCentre(hunterCell);
    expect([rival.adventurer.x, rival.adventurer.y]).toEqual([centre.x, centre.y]);
  });
});

describe('the share line', () => {
  const FORMAT =
    /^Ringward #42 · (👑|🧭|🤝|⚔️|🔍) (in|not in) \d+ days? · (🌾|🍂|🪨|🌊|❄️|🌋|🏔️|🌫️)+ · \d+ (allies|ally) · Shadow [▪▫]{3}$/u;

  it('names the day, the goal and its days, the rings walked, the allies and the Shadow', () => {
    const state = questFor('throne');
    state.hero.title = 'ruler';
    state.realm.throne = { ruler: HERO, since: 1, word: 'King' };
    state.stats.ringsVisited = ['heartland', 'ember-wood', 'stonefold'];
    const won = settle(state).state;
    const line = questShareLine(won, 42);
    expect(line).toMatch(FORMAT);
    expect(line).toBe('Ringward #42 · 👑 in 1 day · 🌾🍂🪨 · 0 allies · Shadow ▫▫▫');
  });

  it('marks the Shadow by thirds and counts the allies made', () => {
    const state = questFor('allies');
    state.hero.shadow = 1.2;
    const line = questShareLine(state, 7);
    expect(line).toContain('Shadow ▪▫▫');
    state.hero.shadow = 2.1;
    expect(questShareLine(state, 7)).toContain('Shadow ▪▪▫');
    state.hero.shadow = 3;
    expect(questShareLine(state, 7)).toContain('Shadow ▪▪▪');
    state.quest!.progress.mostAllies = 2;
    expect(questShareLine(state, 7)).toContain('2 allies');
    state.quest!.progress.mostAllies = 1;
    expect(questShareLine(state, 7)).toContain('1 ally');
  });

  it('says "not in" for a quest that was lost, and is plain text', () => {
    const state = questFor('champion');
    state.clock = { day: state.quest!.deadlineDay + 1, hour: 8 };
    const lost = settle(state).state;
    const line = questShareLine(lost, 3);
    expect(line).toMatch(/^Ringward #3 · ⚔️ not in \d+ days · /u);
    expect(line).not.toMatch(/[\n\r]/);
  });
});

describe('saving a quest', () => {
  it('round trips a quest in progress and a finished one', () => {
    for (const goal of QUEST_GOALS) {
      const state = questFor(goal);
      expect(parseSaga(serializeSaga(state))).toEqual(state);
      const late = { ...state, clock: { day: state.quest!.deadlineDay + 1, hour: 8 } };
      const lost = settle(late).state;
      expect(parseSaga(serializeSaga(lost))).toEqual(lost);
    }
  });

  it('keeps the save version: a Saga save has no quest and still loads', () => {
    const saga = sagaFor('old-save');
    const text = serializeSaga(saga);
    expect(JSON.parse(text).quest).toBeUndefined();
    expect(parseSaga(text)).toEqual(saga);
    expect(JSON.parse(serializeSaga(questFor('throne'))).version).toBe(SAVE_VERSION);
    expect(typeof MIGRATIONS[SAVE_VERSION - 1]).toBe('function');
  });

  it('reads a quest-mode save that never had a quest as a Saga', () => {
    const odd = JSON.parse(serializeSaga(sagaFor('odd')));
    odd.mode = 'quest';
    expect(parseSaga(JSON.stringify(odd))!.mode).toBe('saga');
  });

  it('refuses a quest with a goal it does not know', () => {
    const broken = JSON.parse(serializeSaga(questFor('allies')));
    broken.quest.goal = 'conquest';
    expect(parseSaga(JSON.stringify(broken))).toBeNull();
    const noDays = JSON.parse(serializeSaga(questFor('allies')));
    delete noDays.quest.params.days;
    expect(parseSaga(JSON.stringify(noDays))).toBeNull();
  });
});

describe('the map marks', () => {
  it('pins only what the words tell', () => {
    const throne = questFor('throne');
    expect(questMarks(throne)).toEqual([]);
    throne.hero.crowns = 1;
    expect(questMarks(throne)).toEqual([{ x: 0, y: 0, label: 'Throne Hill' }]);

    const ring = questFor('ring-and-back');
    const [edge] = questMarks(ring);
    expect(edge!.label).toMatch(/^Edge of the /);
    const back = settle(moveHero(ring, questTarget(ring)!)).state;
    expect(questMarks(back)).toEqual([{ x: 0, y: 0, label: 'Throne Hill' }]);

    const champion = questFor('champion');
    const marks = questMarks(champion);
    expect(marks).toHaveLength(1);
    const there = champion.realm.known[champion.quest!.params.championId!]!.lastSeen.cell;
    expect([marks[0]!.x, marks[0]!.y]).toEqual([there.cx * 50, there.cy * 50]);

    const crown = questFor('lost-crown');
    const crownMarks = questMarks(crown);
    expect(crownMarks.map((mark) => mark.label)[0]).toBe('The lost crown');
    expect(crownMarks[1]!.label).toMatch(/, hunting$/);
    const taken = settle(moveHero(crown, crown.quest!.params.crownCell!)).state;
    expect(questMarks(taken)).toEqual([{ x: 0, y: 0, label: 'Throne Hill' }]);
  });

  it('shows nothing once the quest is over', () => {
    const state = questFor('champion');
    state.clock = { day: state.quest!.deadlineDay + 1, hour: 8 };
    expect(questMarks(settle(state).state)).toEqual([]);
  });
});
