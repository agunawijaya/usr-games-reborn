import { FURLONG_UNITS, LEAGUE_UNITS, leagueWords, shownUnits } from './rivals/league';
import { createRng } from '@usr-games/kit';
import { describe, expect, it } from 'vitest';
import { HERO, advanceRealm } from './rivals';
import { courtOf, perform, titlesView } from './saga';
import { sagaAt } from './saga-fixtures';
import {
  MAX_VOIDS,
  applyDecree,
  claimThrone,
  collectTaxes,
  grailTestWords,
  grailTurnAwayChance,
  hitVoid,
  issueDecree,
  noticeCircle,
  setVoid,
  spendLifeOrDemote,
  sweepTaxes,
  taxCoins,
  touchGrail,
} from './titles';
import type { Cell, SagaState } from './types';
import { cellCentre, cellOf } from './world';

const THRONE: Cell = { cx: 0, cy: 0 };
const NEAR: Cell = { cx: 1, cy: 0 };

function placeRival(state: SagaState, index: number, cell: Cell): void {
  const centre = cellCentre(cell);
  const rival = state.realm.rivals[index]!;
  rival.adventurer.x = centre.x;
  rival.adventurer.y = centre.y;
}

const id = (state: SagaState, index: number) => state.realm.rivals[index]!.adventurer.id;

/** A hero on the throne hill with the ruler's title, powers and some gold. */
function rulingHero(overrides: Partial<SagaState['hero']> = {}): SagaState {
  const state = sagaAt('titles', THRONE, 0.5, 0.5, {
    title: 'ruler',
    crowns: 1,
    gold: 5000,
    ...overrides,
  });
  state.realm.throne = { ruler: HERO, since: 1, word: 'King' };
  for (let index = 0; index < state.realm.rivals.length; index++)
    placeRival(state, index, { cx: 6, cy: 6 });
  return state;
}

describe('the throne', () => {
  it('crowns a crown holder when the throne is empty, and records the change', () => {
    const state = sagaAt('titles', NEAR, 0.5, 0.5, { crowns: 1 });
    const court = courtOf(state);
    state.hero.x = 0;
    state.hero.y = 0;
    const claim = claimThrone(court, HERO);
    expect(claim.outcome).toBe('crowned');
    expect(state.hero.title).toBe('ruler');
    expect(state.realm.throne.ruler).toBe(HERO);
    expect(state.realm.throneHistory).toEqual([{ day: 1, from: null, to: HERO }]);
    expect(claim.happenings[0]!.kind).toBe('crowned');
  });

  it('takes the throne from a ruler who is away: old ruler loses the title and one crown, voids clear', () => {
    const state = rulingHero({ title: 'none', crowns: 0 });
    const old = state.realm.rivals[0]!;
    old.adventurer.title = 'ruler';
    old.adventurer.crowns = 2;
    state.realm.throne = { ruler: old.adventurer.id, since: 1, word: 'Queen' };
    placeRival(state, 0, { cx: 5, cy: 5 });
    state.realm.voids = [{ cell: { cx: 3, cy: 3 }, by: old.adventurer.id, day: 1 }];
    state.hero.crowns = 1;
    state.hero.title = 'none';
    const claim = claimThrone(courtOf(state), HERO);
    expect(claim.outcome).toBe('crowned');
    expect(old.adventurer.title).toBe('none');
    expect(old.adventurer.crowns).toBe(1);
    expect(state.realm.voids).toEqual([]);
    expect(state.realm.throneHistory.at(-1)).toMatchObject({ from: old.adventurer.id, to: HERO });
  });

  it('refuses a newcomer while the ruler is on the hill', () => {
    const state = rulingHero({ title: 'none', crowns: 1 });
    const old = state.realm.rivals[0]!;
    old.adventurer.title = 'ruler';
    placeRival(state, 0, THRONE);
    state.realm.throne = { ruler: old.adventurer.id, since: 1, word: 'King' };
    const claim = claimThrone(courtOf(state), HERO);
    expect(claim.outcome).toBe('refused');
    expect(state.hero.title).toBe('none');
    expect(state.realm.throne.ruler).toBe(old.adventurer.id);
  });

  it('crowns nobody without a crown, a sage or a Lightbearer', () => {
    const none = sagaAt('titles', THRONE, 0.5, 0.5, { crowns: 0 });
    expect(claimThrone(courtOf(none), HERO).outcome).toBe('ineligible');
    for (const title of ['sage', 'lightbearer'] as const) {
      const state = sagaAt('titles', THRONE, 0.5, 0.5, { crowns: 2, title });
      expect(claimThrone(courtOf(state), HERO).outcome).toBe('ineligible');
    }
  });

  it('is claimed by walking in with a crown, and a ruler away loses it to a rival in the realm', () => {
    const state = sagaAt('titles', NEAR, 0.5, 0.5, { crowns: 1 });
    const walked = perform(state, { kind: 'cross', edge: 'west' });
    expect(walked.state.hero.title).toBe('ruler');
    expect(walked.happenings.map((h) => h.kind)).toContain('crowned');

    const rival = walked.state.realm.rivals[0]!;
    rival.adventurer.crowns = 1;
    placeRival(walked.state, 0, THRONE);
    const view = { cell: { cx: 5, cy: 5 }, level: 1, title: 'ruler' as const };
    const away = structuredClone(walked.state);
    away.hero.x = 5 * 50;
    away.hero.y = 5 * 50;
    const advanced = advanceRealm(away.realm, 3, 6, {
      ...view,
      adventurer: away.hero,
    });
    expect(advanced.realm.throne.ruler).toBe(rival.adventurer.id);
    expect(advanced.hero!.title).toBe('none');
    expect(advanced.hero!.crowns).toBe(0);
  });
});

describe('voids', () => {
  it('caps at twenty, hurts whoever steps in once, and clears when the ruler changes', () => {
    const state = rulingHero();
    const court = courtOf(state);
    for (let n = 0; n < MAX_VOIDS; n++)
      expect(setVoid(court, HERO, { cx: n + 1, cy: 1 })).toBeNull();
    expect(setVoid(court, HERO, { cx: 30, cy: 30 })).toMatch(/already/);
    expect(setVoid(court, HERO, { cx: 5, cy: 5 })).toMatch(/already/);

    state.hero.mana = 90;
    state.hero.energy = 80;
    state.hero.gold = 1000;
    const hit = hitVoid(court, HERO, { cx: 1, cy: 1 });
    expect(hit?.kind).toBe('void-hit');
    expect(state.hero.mana).toBe(30);
    expect(state.hero.energy).toBe(40);
    expect(state.hero.gold).toBe(800);
    expect(hitVoid(court, HERO, { cx: 1, cy: 1 })).toBeNull();
    expect(state.realm.voids).toHaveLength(MAX_VOIDS - 1);

    state.hero.title = 'none';
    state.hero.crowns = 0;
    const rival = state.realm.rivals[0]!;
    rival.adventurer.crowns = 1;
    placeRival(state, 0, THRONE);
    state.hero.x = 6 * 50;
    state.hero.y = 6 * 50;
    expect(claimThrone(court, rival.adventurer.id).outcome).toBe('crowned');
    expect(state.realm.voids).toEqual([]);
  });

  it('walking the hero into a void nudges it a cell away', () => {
    const state = sagaAt('titles', { cx: 3, cy: 1 });
    state.realm.voids = [{ cell: { cx: 4, cy: 1 }, by: 'rival-0', day: 1 }];
    const outcome = perform(state, { kind: 'cross', edge: 'east' });
    expect(outcome.happenings.map((h) => h.kind)).toContain('void-hit');
    expect(outcome.state.realm.voids).toEqual([]);
    expect(outcome.state.place.cell).not.toEqual({ cx: 4, cy: 1 });
  });
});

describe('taxes', () => {
  it('sums seven percent of every coin gain and empties on collection, untaxed', () => {
    const state = rulingHero({ gold: 0 });
    const court = courtOf(state);
    state.hero.gold = 1000;
    taxCoins(state.hero, 1000);
    const rival = state.realm.rivals[0]!;
    rival.adventurer.gold = 500;
    taxCoins(rival.adventurer, 500);
    sweepTaxes(court);
    expect(state.realm.taxPot).toBeCloseTo(70 + 35);
    expect(state.hero.gold).toBeCloseTo(930);

    const goldBefore = state.hero.gold;
    const collected = collectTaxes(court, HERO);
    expect(collected.amount).toBe(105);
    expect(state.hero.gold).toBeCloseTo(goldBefore + 105);
    expect(Math.floor(state.realm.taxPot)).toBe(0);
    expect(
      rival.mind.memories.some((memory) => memory.kind === 'taxed' && memory.about === HERO),
    ).toBe(true);
    expect(state.realm.taxLedger).toEqual({});
  });

  it('is paid by the hero through the saga, and the collect-taxes power empties the pot', () => {
    const state = rulingHero();
    state.realm.taxPot = 321;
    const outcome = perform(state, { kind: 'power', power: 'collect-taxes' });
    expect(outcome.happenings.find((h) => h.kind === 'taxes-collected')).toMatchObject({
      amount: 321,
    });
    expect(outcome.state.hero.gold).toBeGreaterThanOrEqual(5000 + 321);
    expect(Math.floor(outcome.state.realm.taxPot)).toBe(0);
  });
});

describe('decrees and memories', () => {
  it('each power leaves the right memory on its target, about the hero', () => {
    const cases = [
      ['hex', 'hexed'],
      ['send-away', 'sent-away'],
      ['gift', 'gifted'],
    ] as const;
    for (const [power, kind] of cases) {
      const state = rulingHero();
      const target = id(state, 0);
      const outcome = perform(state, { kind: 'power', power, target, amount: 100 });
      expect(outcome.happenings[0]!.kind).toBe('decree');
      const memories = outcome.state.realm.rivals[0]!.mind.memories;
      expect(memories.some((m) => m.kind === kind && m.about === HERO)).toBe(true);
      expect(outcome.state.realm.rivals[1]!.mind.memories).toEqual([]);
    }
  });

  it('allows one pending decree per target and none on oneself', () => {
    const state = rulingHero();
    const target = id(state, 0);
    const first = perform(state, { kind: 'power', power: 'hex', target });
    const second = perform(first.state, { kind: 'power', power: 'send-away', target });
    expect(second.happenings[0]).toMatchObject({ kind: 'refused' });
    expect(perform(state, { kind: 'power', power: 'hex', target: HERO }).happenings[0]!.kind).toBe(
      'refused',
    );
  });

  it('refuses powers plainly: not at the throne, no title, no mana', () => {
    const away = rulingHero();
    away.place = { cell: NEAR, u: 0.5, v: 0.5 };
    away.hero.x = 50;
    expect(perform(away, { kind: 'power', power: 'collect-taxes' }).happenings[0]).toMatchObject({
      kind: 'refused',
      reason: expect.stringMatching(/Throne Hill/),
    });
    const plain = sagaAt('titles', THRONE);
    expect(
      perform(plain, { kind: 'power', power: 'hex', target: 'rival-0' }).happenings[0],
    ).toMatchObject({
      reason: 'Only a ruler may do that.',
    });
    const sage = sagaAt('titles', THRONE, 0.5, 0.5, { title: 'sage', mana: 10 });
    expect(perform(sage, { kind: 'power', power: 'heal' }).happenings[0]).toMatchObject({
      reason: expect.stringMatching(/Not enough mana/),
    });
    expect(
      perform(sage, { kind: 'power', power: 'banish', target: 'rival-0' }).happenings[0],
    ).toMatchObject({
      reason: 'Only the Lightbearer may do that.',
    });
  });

  it('a hex takes hold when the rival next stirs; a blessing turns it aside', () => {
    const state = rulingHero();
    const target = id(state, 0);
    const laid = perform(state, { kind: 'power', power: 'hex', target }).state;
    const rival = laid.realm.rivals[0]!;
    rival.adventurer.blessing = true;
    const venomBefore = rival.adventurer.venom;
    const effect = applyDecree(courtOf(laid), laid.realm.decrees[0]!);
    expect(effect.happenings[0]!.kind).toBe('decree');
    expect(rival.adventurer.blessing).toBe(false);
    expect(rival.adventurer.venom).toBe(venomBefore);

    const second = perform(state, { kind: 'power', power: 'hex', target }).state;
    const maxBefore = second.realm.rivals[0]!.adventurer.maxEnergy;
    applyDecree(courtOf(second), second.realm.decrees[0]!);
    expect(second.realm.rivals[0]!.adventurer.venom).toBe(2);
    expect(second.realm.rivals[0]!.adventurer.energy).toBeLessThanOrEqual(10);
    expect(second.realm.rivals[0]!.adventurer.maxEnergy).toBeCloseTo(maxBefore * 0.95);
  });

  it('a rival ruler with a grudge hexes or sends away the hero, and the hero hears it', () => {
    // Far enough from the hill that the ruler's grudge does not send it out to duel the hero.
    let state = sagaAt('titles', { cx: 9, cy: 1 }, 0.5, 0.5, { gold: 10 });
    for (let index = 1; index < state.realm.rivals.length; index++)
      placeRival(state, index, { cx: -8, cy: -8 });
    const ruler = state.realm.rivals[0]!;
    ruler.adventurer.title = 'ruler';
    ruler.mind.personality = 'proud';
    ruler.mind.memories = [{ kind: 'robbed', weight: 3, day: 1, about: HERO }];
    state.realm.throne = { ruler: ruler.adventurer.id, since: 1, word: 'Queen' };
    placeRival(state, 0, THRONE);
    ruler.mind.intent = 'rule';
    let heard: string | null = null;
    for (let step = 0; step < 80 && !heard; step++) {
      // A wandering creature may meet the hero on a rest; the decree takes hold once it is dealt with.
      const outcome = state.fight
        ? perform(state, { kind: 'card', card: 'strike' })
        : perform(state, { kind: 'rest' });
      state = outcome.state;
      for (const happening of outcome.happenings) {
        if (happening.kind === 'decree' && happening.target === HERO) heard = happening.text;
      }
    }
    expect(heard).toMatch(/^Queen /);
    expect(heard).toMatch(/you/);
  });
});

describe('the Circle and the Grail', () => {
  it('joins the Circle at the lever level: title, no rings, three lives, throne vacated', () => {
    const state = rulingHero();
    const before = state.hero.title;
    state.hero.title = 'sage';
    const happenings = noticeCircle(courtOf(state), HERO, before);
    expect(happenings[0]!.kind).toBe('joined-circle');
    expect(state.realm.throne.ruler).toBeNull();
  });

  it('heals for 1000 mana, and seeks the Grail in leagues for 100', () => {
    const state = sagaAt('titles', NEAR, 0.5, 0.5, {
      title: 'sage',
      mana: 5000,
      farglass: true,
      energy: 3,
      venom: 0,
    });
    const healed = perform(state, { kind: 'power', power: 'heal' });
    expect(healed.state.hero.energy).toBe(healed.state.hero.maxEnergy + healed.state.hero.shield);
    expect(healed.state.hero.venom).toBeCloseTo(-0.25);
    expect(healed.state.hero.mana).toBe(4000);
    const sought = perform(healed.state, { kind: 'power', power: 'seek-grail' });
    const near = sought.happenings.find((h) => h.kind === 'grail-near');
    expect(near).toBeDefined();
    if (near?.kind === 'grail-near') {
      expect(near.text).toMatch(/league/);
      expect(sought.state.realm.lastReading?.leagues).toBe(near.leagues);
    }
    expect(sought.state.hero.mana).toBe(3900);
  });

  it('states the honest odds before touching, and lets the person walk away', () => {
    const state = sagaAt('titles', NEAR, 0.5, 0.5, { title: 'sage', shadow: 0.15 });
    state.realm.grail = { x: 60, y: 10 };
    expect(grailTestWords(state.hero)).toContain('about a 30 % chance');
    const asked = perform(state, { kind: 'touch-grail' });
    expect(asked.state.pending?.id).toBe('grail-test');
    expect(asked.state.pending?.prompt).toContain('30 %');
    const left = perform(asked.state, { kind: 'choose', option: 'walk-away' });
    expect(left.state.pending).toBeNull();
    expect(left.state.realm.grailTouches).toBe(0);
    expect(perform(sagaAt('titles', THRONE), { kind: 'touch-grail' }).happenings[0]!.kind).toBe(
      'refused',
    );
  });

  it('turns a Circle member away with min(1, 2 x Shadow), and resets them honestly', () => {
    expect(grailTurnAwayChance(0)).toBe(0);
    expect(grailTurnAwayChance(0.3)).toBeCloseTo(0.6);
    expect(grailTurnAwayChance(0.7)).toBe(1);
    let away = 0;
    const trials = 600;
    for (let trial = 0; trial < trials; trial++) {
      const state = sagaAt('titles', THRONE, 0.5, 0.5, { title: 'sage', shadow: 0.25, level: 40 });
      if (touchGrail(courtOf(state), HERO, createRng(`odds-${trial}`)).outcome === 'turned-away')
        away++;
    }
    expect(away / trials).toBeGreaterThan(0.44);
    expect(away / trials).toBeLessThan(0.56);

    const sure = sagaAt('titles', THRONE, 0.5, 0.5, {
      title: 'sage',
      shadow: 0.8,
      level: 40,
      experience: 5e5,
    });
    const result = touchGrail(courtOf(sure), HERO, createRng('sure'));
    expect(result.outcome).toBe('turned-away');
    expect(sure.hero).toMatchObject({
      level: 0,
      strength: 1,
      brains: 1,
      experience: 1,
      x: 1,
      y: 1,
      title: 'sage',
    });
    expect(sure.realm.grailTouches).toBe(1);
  });

  it('passing makes a Lightbearer with five lives; the previous one is a sage again; the Grail moves', () => {
    const state = sagaAt('titles', THRONE, 0.5, 0.5, { title: 'sage', shadow: 0 });
    const previous = state.realm.rivals[0]!;
    previous.adventurer.title = 'lightbearer';
    state.realm.lightbearer = previous.adventurer.id;
    const grailBefore = state.realm.grail;
    const result = touchGrail(courtOf(state), HERO, createRng('pass'));
    expect(result.outcome).toBe('passed');
    expect(state.hero.title).toBe('lightbearer');
    expect(state.hero.lives).toBe(5);
    expect(previous.adventurer.title).toBe('sage');
    expect(state.realm.lightbearer).toBe(HERO);
    expect(state.realm.grail).not.toEqual(grailBefore);
    expect(result.happenings.map((h) => h.kind)).toContain('lightbearer');
  });

  it('the closing-scene happening comes once, through the saga', () => {
    const state = sagaAt('titles', THRONE, 0.5, 0.5, { title: 'sage', shadow: 0 });
    state.realm.grail = { x: 0, y: 0 };
    const asked = perform(state, { kind: 'touch-grail' }).state;
    const first = perform(asked, { kind: 'choose', option: 'touch' });
    expect(first.happenings.map((h) => h.kind)).toContain('lightbearer');
    expect(first.state.lightbearerDay).toBe(1);
    const again = first.state;
    again.hero.title = 'sage';
    again.realm.lightbearer = null;
    again.realm.grail = { x: 0, y: 0 };
    const second = perform(perform(again, { kind: 'touch-grail' }).state, {
      kind: 'choose',
      option: 'touch',
    });
    expect(second.happenings.map((h) => h.kind)).not.toContain('lightbearer');
  });

  it('a stirred non-Circle finder squares Shadow and gains 1000 mana', () => {
    const state = sagaAt('titles', THRONE, 0.5, 0.5, { shadow: 0.5, mana: 10 });
    const result = touchGrail(courtOf(state), HERO, createRng('stir'));
    expect(result.outcome).toBe('stirred');
    expect(state.hero.shadow).toBeCloseTo(0.25);
    expect(state.hero.mana).toBe(1010);
  });

  it('the Lightbearer blesses, banishes (the rival leaves the realm) and moves rivals only outward', () => {
    const state = sagaAt('titles', NEAR, 0.5, 0.5, { title: 'lightbearer', mana: 9000, lives: 5 });
    const target = id(state, 0);
    const blessed = perform(state, { kind: 'power', power: 'bless' }).state;
    expect(blessed.hero.mana).toBe(8000 + 500);
    const banished = perform(blessed, { kind: 'power', power: 'banish', target });
    expect(banished.happenings.map((h) => h.kind)).toContain('banished');
    expect(banished.state.realm.rivals.find((r) => r.adventurer.id === target)).toBeUndefined();
    expect(banished.state.realm.banished.map((r) => r.adventurer.id)).toEqual([target]);
    const other = id(banished.state, 0);
    const sent = perform(banished.state, {
      kind: 'power',
      power: 'send-creature',
      target: other,
      monster: 12,
    });
    expect(sent.state.realm.decrees[0]).toMatchObject({ kind: 'send-creature', monster: 12 });
    const bad = perform(banished.state, {
      kind: 'power',
      power: 'send-creature',
      target: other,
      monster: 400,
    });
    expect(bad.happenings[0]!.kind).toBe('refused');
  });
});

describe('lives and demotion', () => {
  it('spends lives first, then demotes a Lightbearer, then nothing for anyone else', () => {
    const state = sagaAt('titles', THRONE, 0.5, 0.5, {
      title: 'lightbearer',
      lives: 1,
      level: 100,
      maxEnergy: 500,
      energy: 0,
      sword: 9,
      quicksilver: 4,
    });
    state.realm.lightbearer = HERO;
    const court = courtOf(state);
    expect(spendLifeOrDemote(court, state.hero)).toBe('life');
    expect(state.hero.lives).toBe(0);
    expect(spendLifeOrDemote(court, state.hero)).toBe('demoted');
    expect(state.hero).toMatchObject({
      title: 'sage',
      brains: 4,
      maxEnergy: 100,
      sword: 0,
      quicksilver: 0,
    });
    expect(state.realm.lightbearer).toBeNull();
    expect(spendLifeOrDemote(court, state.hero)).toBe('none');
  });
});

describe('seeing it on the sheet', () => {
  it('shows the title, the powers with reasons, the throne, the pot and the hero voids', () => {
    const state = rulingHero({ mana: 0 });
    state.rulerWord = 'Queen';
    state.realm.taxPot = 77.9;
    state.realm.voids = [
      { cell: { cx: 2, cy: 2 }, by: HERO, day: 1 },
      { cell: { cx: 3, cy: 3 }, by: 'rival-1', day: 1 },
    ];
    const view = titlesView(state);
    expect(view.word).toBe('Queen');
    expect(view.throne).toMatchObject({ youRule: true, rulerOnTheHill: true });
    expect(view.taxPot).toBe(77);
    expect(view.voids).toEqual([{ cx: 2, cy: 2, day: 1 }]);
    const tax = view.powers.find((p) => p.id === 'collect-taxes')!;
    expect(tax).toMatchObject({ available: true, reason: null });
    const heal = view.powers.find((p) => p.id === 'heal')!;
    expect(heal.available).toBe(false);
    expect(heal.reason).toMatch(/Circle/);
    expect(view.powers.find((p) => p.id === 'banish')!.reason).toMatch(/Lightbearer/);
  });

  it('records throne changes for the balance pass and lets the person choose King or Queen', () => {
    const state = sagaAt('titles', NEAR, 0.5, 0.5, { crowns: 1 });
    const word = perform(state, { kind: 'ruler-word', word: 'Queen' }).state;
    const crowned = perform(word, { kind: 'cross', edge: 'west' }).state;
    expect(crowned.realm.throne.word).toBe('Queen');
    expect(crowned.realm.throneHistory).toHaveLength(1);
    expect(cellOf(crowned.hero.x, crowned.hero.y)).toEqual(THRONE);
  });

  it('lets a rival issue only valid decrees', () => {
    const state = rulingHero();
    expect(issueDecree(courtOf(state), id(state, 0), id(state, 0), 'hex')).toMatch(/yourself/);
  });
});

describe('the Farglass words', () => {
  it('sharpens as the Grail nears, so the hunt can be finished from the screen', () => {
    const units = (n: number) => n / LEAGUE_UNITS;
    expect(leagueWords(units(40 * LEAGUE_UNITS))).toBe('about 40 leagues');
    expect(leagueWords(units(LEAGUE_UNITS))).toBe('about a league');
    expect(leagueWords(units(7 * FURLONG_UNITS))).toBe('about 7 furlongs');
    expect(leagueWords(units(420))).toBe('about 4 hundred strides');
    expect(leagueWords(units(40))).toBe("a stone's throw");
    for (const distance of [40, 420, 7000, 90_000, 2_000_000])
      expect(Math.abs(shownUnits(units(distance)) - distance)).toBeLessThanOrEqual(Math.max(50, distance * 0.13));
  });
});
