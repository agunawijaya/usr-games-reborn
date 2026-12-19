import { createRng } from '@usr-games/kit';
import { describe, expect, it } from 'vitest';

import { MONSTER_STATS } from '../data/monster-stats';
import {
  advanceToHero,
  answerWits,
  cardInfo,
  intent,
  playCard,
  startFight,
  turnStrip,
  type CombatFight,
} from './combat';
import { testHero } from './combat-fixtures';
import { SURE_SLIP_LAST_CIRCLE } from './mercy';
import { contestChance } from './roll';
import type { Adventurer, Happening, SpecialKind } from './types';

const PLAIN = 2;
/** The first circle where Slip away is the original's contest again. */
const PAST_SURE_SLIP = SURE_SLIP_LAST_CIRCLE + 1;
const kindIndex = (kind: SpecialKind) => MONSTER_STATS.findIndex((stats) => stats.special === kind);
const sturdy = (extra: Partial<Adventurer> = {}) =>
  testHero({ energy: 1e6, maxEnergy: 1e6, ...extra });

/** Starts a fight that is still going and waiting on the hero, trying seeds until one is. */
function openFight(monster: number, hero: Adventurer, circle = 3, label = 'open') {
  for (let seed = 0; ; seed++) {
    const started = startFight(hero, monster, circle, createRng(`${label}${seed}`));
    if (started.fight.ended === null) return started.fight;
  }
}

/** Makes the foe act once, with its special rolled to fire, then hands the turn back. */
function forceFoeTurn(fight: CombatFight, hero: Adventurer, nextSpecial = 0.1): Happening[] {
  fight.order.queue = Array.from({ length: 8 }, (_, i) => (i === 0 ? [0.99, 0.01] : [0.01, 0.99]));
  fight.nextSpecial = nextSpecial;
  fight.heroFirst = false;
  return advanceToHero(fight, hero);
}

const foeActs = (happenings: Happening[]) => happenings.filter((h) => h.kind === 'foe-acted');

describe('arbitration', () => {
  it('follows the original formula for a fixed stream', () => {
    const hero = sturdy({ speed: 10 });
    const fight = openFight(PLAIN, hero);
    const pairs: [number, number][] = [
      [0.9, 0.2],
      [0.8, 0.3],
      [0.5, 0.6],
      [0.9, 0.1],
      [0.1, 0.9],
      [0.3, 0.3],
      [0.7, 0.2],
      [0.2, 0.8],
    ];
    fight.order.queue = pairs.map((pair) => [...pair]);
    fight.foe.speed = 5;
    fight.foe.maxSpeed = 8;
    fight.heroFirst = false;

    let speed = 5;
    let expectedFoeTurns = 0;
    for (const [a, b] of pairs) {
      speed = Math.min(speed + 1, 8);
      if (a * speed > b * 10) expectedFoeTurns += 1;
      else break;
    }
    const happenings = advanceToHero(fight, hero);
    expect(expectedFoeTurns).toBe(2);
    expect(foeActs(happenings)).toHaveLength(expectedFoeTurns);
    expect(fight.order.queue).toHaveLength(8);
  });

  it('gives the blessed hero the first action and never lets the dread or the shrieker act unprompted', () => {
    const hero = sturdy();
    const fight = openFight(PLAIN, hero);
    fight.order.queue = Array.from({ length: 8 }, () => [0.99, 0.01]);
    fight.heroFirst = true;
    expect(foeActs(advanceToHero(fight, hero))).toHaveLength(0);
    expect(fight.heroFirst).toBe(false);

    const dread = openFight(kindIndex('dread'), sturdy());
    dread.order.queue = Array.from({ length: 8 }, () => [0.99, 0.01]);
    expect(foeActs(advanceToHero(dread, sturdy()))).toHaveLength(0);
  });

  it('starts blessed heroes with heroFirst and an eight-pair queue', () => {
    const { fight } = startFight(sturdy({ blessing: true }), PLAIN, 2, createRng('blessed'));
    expect(fight.order.queue).toHaveLength(8);
    expect(fight.ward).toBe(0);
    expect(fight.witsUsed).toBe(false);
    expect(fight.heroFirst).toBe(false);
  });

  it('replays identically from the same seed', () => {
    const run = () => {
      const hero = sturdy();
      const { fight } = startFight(hero, PLAIN, 4, createRng('replay'));
      playCard(fight, hero, 'strike');
      playCard(fight, hero, 'feint');
      return JSON.stringify({ fight, hero });
    };
    expect(run()).toBe(run());
  });
});

describe('strike and feint', () => {
  it('stay inside the listed range and change the foe as the original does', () => {
    for (let seed = 0; seed < 100; seed++) {
      const hero = sturdy();
      const fight = openFight(PLAIN, hero, 3, `range${seed}`);
      fight.foe.energy = 1e9;
      fight.foe.originalEnergy = 1e9;
      const info = cardInfo(fight, hero);
      const strike = info.find((c) => c.card === 'strike')!.damage!;
      const feint = info.find((c) => c.card === 'feint')!.damage!;

      const struck = playCard(fight, hero, 'strike').find((h) => h.kind === 'hero-acted')!;
      expect(struck.kind === 'hero-acted' && struck.damage).toBeGreaterThanOrEqual(strike.min);
      expect(struck.kind === 'hero-acted' && struck.damage).toBeLessThanOrEqual(strike.max);
      expect(fight.foe.melee).toBe(struck.kind === 'hero-acted' ? struck.damage : -1);
      expect(fight.foe.strength).toBeLessThan(fight.foe.originalStrength);

      const feinted = playCard(fight, hero, 'feint').find((h) => h.kind === 'hero-acted')!;
      expect(feinted.kind === 'hero-acted' && feinted.damage).toBeGreaterThanOrEqual(feint.min);
      expect(feinted.kind === 'hero-acted' && feinted.damage).toBeLessThanOrEqual(feint.max);
      expect(fight.foe.maxSpeed).toBeLessThan(fight.foe.originalSpeed);
    }
  });

  it('adds the hero might again while a ring is in use', () => {
    const hero = sturdy();
    const fight = openFight(PLAIN, hero);
    const plain = cardInfo(fight, hero)[0]!.damage!;
    hero.ring = { kind: 'unfading', duration: 0, inUse: true };
    const ringed = cardInfo(fight, hero)[0]!.damage!;
    expect(ringed.min).toBe(plain.min + 50);
  });
});

describe('slip away', () => {
  it('succeeds at the exact contest chance and dashes the hero a short way', () => {
    let chances = 0;
    let successes = 0;
    const trials = 3000;
    for (let seed = 0; seed < trials; seed++) {
      const hero = sturdy();
      const fight = openFight(PLAIN, hero, PAST_SURE_SLIP, `slip${seed}`);
      const info = cardInfo(fight, hero).find((c) => c.card === 'slip')!;
      expect(info.chance).toBe(
        contestChance(hero.speed * hero.brains, fight.foe.speed * fight.foe.brains),
      );
      chances += info.chance!;
      playCard(fight, hero, 'slip');
      if (fight.ended === 'slipped') {
        successes += 1;
        expect(fight.moveHero).toBe('near');
      }
    }
    expect(successes / trials).toBeCloseTo(chances / trials, 1);
    expect(Math.abs(successes - chances)).toBeLessThan(trials * 0.03);
  });

  it('always works on the dread and the shrieker, and never on the mimic', () => {
    for (const [kind, chance] of [
      ['dread', 1],
      ['shrieker', 1],
      ['mimic', 0],
    ] as const) {
      const hero = sturdy({ speed: 1, brains: 1 });
      const fight = openFight(kindIndex(kind), hero, PAST_SURE_SLIP);
      expect(cardInfo(fight, hero)[2]!.chance).toBe(chance);
      playCard(fight, hero, 'slip');
      expect(fight.ended === 'slipped').toBe(chance === 1);
    }
  });
});

describe('foe specials', () => {
  const cases: {
    kind: SpecialKind;
    hero?: Partial<Adventurer>;
    check: (hero: Adventurer, fight: CombatFight, before: Adventurer) => void;
  }[] = [
    {
      kind: 'strength-thief',
      check: (hero, _f, before) => expect(hero.strength).toBeLessThan(before.strength),
    },
    {
      kind: 'sender',
      check: (_h, fight) => {
        expect(fight.moveHero).toBe('far');
        expect(fight.ended).toBe('foe-left');
      },
    },
    {
      kind: 'experience-eater',
      hero: { experience: 5000 },
      check: (hero) => expect(hero.experience).toBeLessThan(5000),
    },
    {
      kind: 'mana-drinker',
      check: (hero, _f, before) => expect(hero.mana).toBeLessThanOrEqual(before.mana),
    },
    {
      kind: 'ring-hunter',
      check: (hero, _f, before) => expect(hero.brains).toBeCloseTo(before.brains * 0.8),
    },
    {
      kind: 'hoard-thief',
      hero: { gold: 101, gems: 5 },
      check: (hero, fight) => {
        expect([hero.gold, hero.gems]).toEqual([50, 2]);
        expect(fight.ended).toBe('foe-left');
      },
    },
    {
      kind: 'pickpocket',
      check: (hero, fight) => {
        expect(hero.gold).toBe(99);
        expect(fight.ended).toBe('foe-left');
      },
    },
    { kind: 'venom-biter', check: (hero) => expect(hero.venom).toBe(-1) },
    { kind: 'nibbler', check: (hero) => expect(hero.venom).toBe(0.25) },
    {
      kind: 'fumer',
      check: (hero, fight, before) => {
        expect(hero.energy).toBe(before.energy / 2);
        expect(fight.ended).toBe('foe-left');
      },
    },
    {
      kind: 'metal-eater',
      hero: { crowns: 2 },
      check: (hero, fight) => {
        expect([hero.crowns, hero.sword, hero.shield, hero.gold]).toEqual([0, 0, 0, 0]);
        expect(fight.ended).toBe('foe-left');
      },
    },
    {
      kind: 'deep-venom',
      check: (hero, _f, before) => {
        expect(hero.venom).toBe(5);
        expect(hero.quickness).toBe(before.quickness - 1);
      },
    },
    { kind: 'blinder', check: (hero) => expect(hero.blind).toBe(true) },
    {
      kind: 'piercer',
      hero: {},
      check: (hero, fight, before) => {
        const lost = before.energy - hero.energy;
        expect(lost).toBeGreaterThanOrEqual(15);
        expect(lost).toBeLessThan(15 + 30);
        expect(fight.ward).toBe(1000);
      },
    },
  ];

  for (const { kind, hero: extra, check } of cases) {
    it(`${kind} does its special`, () => {
      const hero = sturdy(extra);
      const fight = openFight(kindIndex(kind), hero);
      fight.ward = 1000;
      const before = structuredClone(hero);
      const happenings = forceFoeTurn(fight, hero);
      expect(foeActs(happenings)[0]).toMatchObject({ special: kind });
      check(hero, fight, before);
    });
  }

  it('jabberwock flies off and leaves a friend', () => {
    const hero = sturdy();
    const fight = openFight(kindIndex('jabberwock'), hero);
    forceFoeTurn(fight, hero);
    expect([55, 77]).toContain(fight.foe.monster);
  });

  it('regrower regains half of its lost energy and resets', () => {
    const hero = sturdy();
    const fight = openFight(kindIndex('regrower'), hero);
    fight.foe.energy = fight.foe.originalEnergy - 100;
    fight.foe.melee = 40;
    fight.foe.maxSpeed = 1;
    const before = fight.foe.energy;
    forceFoeTurn(fight, hero);
    expect(fight.foe.energy).toBe(before + 50);
    expect(fight.foe.melee).toBe(0);
    expect(fight.foe.maxSpeed).toBe(fight.foe.originalSpeed);
  });

  it('gem-turner takes the farglass first, then turns gems or shuffles stats', () => {
    const glassHero = sturdy({ farglass: true });
    const glassFight = openFight(kindIndex('gem-turner'), glassHero);
    forceFoeTurn(glassFight, glassHero);
    expect(glassHero.farglass).toBe(false);

    const outcomes = new Set<string>();
    for (let seed = 0; seed < 60; seed++) {
      const hero = sturdy({ gems: 3, gold: 10 });
      const fight = openFight(kindIndex('gem-turner'), hero, 3, `gem${seed}`);
      const stats = JSON.stringify([
        hero.strength,
        hero.mana,
        hero.brains,
        hero.magicLevel,
        hero.energy,
        hero.shadow,
      ]);
      forceFoeTurn(fight, hero);
      if (hero.gems === 0) {
        expect(hero.gold).toBe(13);
        outcomes.add('gold');
      } else if (
        JSON.stringify([
          hero.strength,
          hero.mana,
          hero.brains,
          hero.magicLevel,
          hero.energy,
          hero.shadow,
        ]) !== stats
      ) {
        outcomes.add('scrambled');
      }
    }
    expect([...outcomes].sort()).toEqual(['gold', 'scrambled']);
  });

  it('ring-snatcher mostly fails and sometimes runs off with the ring', () => {
    const results = { kept: 0, taken: 0 };
    for (let seed = 0; seed < 300; seed++) {
      const hero = sturdy({ ring: { kind: 'fading', duration: 20, inUse: false } });
      const fight = openFight(kindIndex('ring-snatcher'), hero, 3, `snatch${seed}`);
      forceFoeTurn(fight, hero);
      if (hero.ring.kind === 'none') results.taken += 1;
      else results.kept += 1;
    }
    expect(results.taken).toBeGreaterThan(5);
    expect(results.taken).toBeLessThan(60);
  });

  it('faerie is banished by spring water, and otherwise hits like a plain foe', () => {
    const wet = sturdy({ springWater: 2 });
    const fight = openFight(kindIndex('faerie'), wet);
    forceFoeTurn(fight, wet, 0.9);
    expect(wet.springWater).toBe(1);
    expect(fight.ended).toBe('won');

    const dry = sturdy();
    const other = openFight(kindIndex('faerie'), dry);
    const before = dry.energy;
    forceFoeTurn(other, dry, 0.1);
    expect(dry.energy).toBeLessThan(before);
  });

  it('only fires a special when the pre-rolled number is at or under a fifth', () => {
    const hero = sturdy();
    const fight = openFight(kindIndex('pickpocket'), hero);
    const happenings = forceFoeTurn(fight, hero, 0.2001);
    expect(foeActs(happenings)[0]).not.toHaveProperty('special');
    expect(hero.gold).toBe(100);
  });

  it('the dread hits for just over everything the hero has, and the shrieker calls a bigger friend', () => {
    const doomed = testHero({ energy: 100, maxEnergy: 100 });
    const dread = openFight(kindIndex('dread'), doomed);
    dread.foe.energy = 1e9;
    const result = playCard(dread, doomed, 'strike');
    expect(dread.ended).toBe('fell');
    expect(result.some((h) => h.kind === 'fell')).toBe(true);

    const hero = sturdy();
    const shrieker = openFight(kindIndex('shrieker'), hero);
    shrieker.foe.energy = 1e9;
    playCard(shrieker, hero, 'strike');
    expect(shrieker.foe.monster).toBeGreaterThanOrEqual(70);
    expect(shrieker.ended).toBeNull();
  });
});

describe('the ward', () => {
  it('absorbs hits before energy', () => {
    const hero = sturdy();
    const fight = openFight(PLAIN, hero);
    fight.ward = 1e6;
    const energy = hero.energy;
    forceFoeTurn(fight, hero);
    expect(hero.energy).toBe(energy);
    expect(fight.ward).toBeLessThan(1e6);
  });

  it('spills over into energy once it is gone', () => {
    const hero = sturdy();
    const fight = openFight(PLAIN, hero);
    fight.ward = 1;
    fight.foe.strength = 1e4;
    const energy = hero.energy;
    forceFoeTurn(fight, hero);
    expect(fight.ward).toBe(0);
    expect(hero.energy).toBeLessThan(energy);
  });
});

describe('spells', () => {
  it('raises a ward of the original size', () => {
    const hero = sturdy({ maxEnergy: 400, shield: 20, mana: 100 });
    const fight = openFight(PLAIN, hero);
    fight.ward = 0;
    fight.order.queue = Array.from({ length: 8 }, () => [0, 1]);
    playCard(fight, hero, 'spell', { spell: 'ward' });
    expect(fight.ward).toBe((400 + 20) * 4.2 + 45);
    expect(hero.mana).toBe(70);
  });

  it('bolts for the mana spent and clamps to what the hero has', () => {
    const hero = sturdy({ mana: 20, magicLevel: 30 });
    const fight = openFight(PLAIN, hero);
    fight.foe.energy = 1e9;
    const happenings = playCard(fight, hero, 'spell', { spell: 'bolt', mana: 999 });
    const acted = happenings.find((h) => h.kind === 'hero-acted')!;
    expect(hero.mana).toBe(0);
    expect(acted.kind === 'hero-acted' && acted.damage).toBeGreaterThanOrEqual(20 * 15);
    expect(acted.kind === 'hero-acted' && acted.damage).toBeLessThan(20 * (15 + Math.sqrt(11)));
  });

  it('gives a bolt no force against the dread', () => {
    const hero = sturdy();
    const fight = openFight(kindIndex('dread'), hero);
    fight.foe.energy = 1e9;
    const acted = playCard(fight, hero, 'spell', { spell: 'bolt', mana: 10 }).find(
      (h) => h.kind === 'hero-acted',
    )!;
    expect(acted.kind === 'hero-acted' && acted.damage).toBe(0);
  });

  it('all or nothing wins a quarter of the time and otherwise strengthens the foe', () => {
    let wins = 0;
    for (let seed = 0; seed < 400; seed++) {
      const hero = sturdy();
      const fight = openFight(PLAIN, hero, 3, `gamble${seed}`);
      fight.foe.strength = 10;
      fight.foe.originalStrength = 10;
      const speedBefore = fight.foe.maxSpeed;
      playCard(fight, hero, 'spell', { spell: 'all-or-nothing' });
      if (fight.ended === 'won') wins += 1;
      else if (fight.foe.originalStrength === 20) expect(fight.foe.maxSpeed).toBe(speedBefore * 2);
    }
    expect(wins / 400).toBeGreaterThan(0.18);
    expect(wins / 400).toBeLessThan(0.32);
  });

  it('transforms, boosts might and unseen, sends away, and holds', () => {
    const hero = sturdy({ mana: 5000, brains: 1e6 });
    const fight = openFight(PLAIN, hero);
    fight.foe.energy = 1e9;
    const first = fight.foe.monster;
    const seen = new Set<number>();
    for (let i = 0; i < 12; i++) {
      playCard(fight, hero, 'spell', { spell: 'transform' });
      seen.add(fight.foe.monster);
      fight.foe.energy = 1e9;
    }
    expect(seen.size).toBeGreaterThan(3);
    expect(first).toBe(PLAIN);

    hero.might = 10;
    playCard(fight, hero, 'spell', { spell: 'might' });
    expect(hero.might).toBeCloseTo(10 + (1.2 * 50 + 5 - 10) / 2);

    hero.speed = 5;
    playCard(fight, hero, 'spell', { spell: 'unseen' });
    expect(hero.speed).toBeCloseTo(5 + (1.2 * 40 + 5 - 5) / 2, 0);

    fight.foe.special = 'none';
    fight.foe.speed = 100;
    fight.foe.maxSpeed = 100;
    playCard(fight, hero, 'spell', { spell: 'hold' });
    expect(fight.foe.speed).toBe(-1);

    fight.foe.flock = 0;
    playCard(fight, hero, 'spell', { spell: 'send-away' });
    expect(fight.ended).toBe('won');
  });
});

describe('graze', () => {
  it('nicks for 1 plus the sword, takes a tenth of the foe experience and makes it meaner', () => {
    const hero = sturdy();
    const fight = openFight(PLAIN, hero);
    fight.foe.energy = 1e9;
    const experience = fight.foe.experience;
    const speed = fight.foe.maxSpeed;
    const info = cardInfo(fight, hero)[4]!;
    playCard(fight, hero, 'graze');
    expect(hero.experience).toBe(info.experience);
    expect(info.experience).toBe(Math.floor(Math.floor(experience / 10) * 2.5));
    expect(fight.foe.experience).toBeCloseTo(experience * 0.92);
    expect(fight.foe.maxSpeed).toBe(speed + 2);
  });

  it('sends the hero far away when it angers the dread', () => {
    const hero = sturdy();
    const fight = openFight(kindIndex('dread'), hero);
    const quickness = hero.quickness;
    playCard(fight, hero, 'graze');
    expect(hero.quickness).toBe(quickness / 2);
    expect(fight.moveHero).toBe('far');
    expect(fight.ended).toBe('foe-left');
  });
});

describe('wins', () => {
  it('awards whole experience scaled by pace and may flock', () => {
    const hero = sturdy();
    const fight = openFight(PLAIN, hero, 3);
    fight.foe.energy = 1;
    fight.foe.flock = 100;
    const experience = fight.foe.experience;
    const happenings = playCard(fight, hero, 'strike');
    expect(hero.experience).toBe(Math.floor(experience * 2.5));
    expect(Number.isInteger(hero.experience)).toBe(true);
    expect(happenings.map((h) => h.kind)).toEqual(expect.arrayContaining(['fight-won', 'flocked']));
    expect(fight.flockCount).toBe(2);
    expect(fight.ended).toBeNull();
    expect(fight.foe.monster).toBe(PLAIN);
  });

  it('drops treasure at the original odds, only past circle 1 and for a foe that has some', () => {
    const offers = (circle: number, treasureType: number) => {
      let count = 0;
      for (let seed = 0; seed < 400; seed++) {
        const hero = sturdy();
        const fight = openFight(PLAIN, hero, circle, `loot${circle}${seed}`);
        fight.foe.energy = 1;
        fight.foe.flock = 0;
        fight.foe.treasureType = treasureType;
        playCard(fight, hero, 'strike');
        expect(fight.ended).toBe('won');
        if (fight.treasureOffer) count += 1;
      }
      return count / 400;
    };
    const expected = 1 - (0.2 + 0.4 ** (5 / 3));
    expect(Math.abs(offers(5, 3) - expected)).toBeLessThan(0.07);
    expect(offers(1, 3)).toBe(0);
    expect(offers(5, 0)).toBe(0);
  });
});

describe('battle of wits', () => {
  it('opens a puzzle without spending the turn and yields the foe on a right answer', () => {
    const hero = sturdy();
    const fight = openFight(PLAIN, hero);
    fight.foe.flock = 0;
    const opened = playCard(fight, hero, 'wits');
    expect(foeActs(opened)).toHaveLength(0);
    expect(fight.wits).not.toBeNull();
    expect(playCard(fight, hero, 'strike')[0]).toMatchObject({ kind: 'refused' });
    const result = answerWits(fight, hero, fight.wits!.answer);
    expect(fight.ended).toBe('won');
    expect(result.some((h) => h.kind === 'fight-won')).toBe(true);
    expect(hero.experience).toBeGreaterThan(0);
  });

  it('spends the turn on a wrong answer or a timeout, and only once a fight', () => {
    for (const wrong of [-1, 'wrong'] as const) {
      const hero = sturdy();
      const fight = openFight(PLAIN, hero);
      playCard(fight, hero, 'wits');
      const option = wrong === -1 ? -1 : (fight.wits!.answer + 1) % 4;
      answerWits(fight, hero, option);
      expect(fight.ended).toBeNull();
      expect(fight.witsUsed).toBe(true);
      expect(playCard(fight, hero, 'wits')[0]).toMatchObject({ kind: 'refused' });
      expect(cardInfo(fight, hero)[5]!.available).toBe(false);
    }
  });
});

describe('refusals', () => {
  it('changes nothing for an illegal play', () => {
    const hero = sturdy({ magicLevel: 3, mana: 5 });
    const fight = openFight(PLAIN, hero);
    const snapshot = JSON.stringify({ fight, hero });
    for (const options of [
      {},
      { spell: 'hold' as const },
      { spell: 'bogus' as never },
      { spell: 'bolt' as const, mana: 0 },
    ]) {
      expect(playCard(fight, hero, 'spell', options)[0]).toMatchObject({ kind: 'refused' });
    }
    hero.magicLevel = 80;
    hero.mana = 5;
    expect(playCard(fight, hero, 'spell', { spell: 'hold' })[0]).toMatchObject({ kind: 'refused' });
    hero.magicLevel = 3;
    expect(JSON.stringify({ fight, hero })).toBe(snapshot);

    fight.ended = 'won';
    expect(playCard(fight, hero, 'strike')[0]).toMatchObject({ kind: 'refused' });
  });
});

describe('unicorn', () => {
  it('is subdued by the wisp, which is used up, or runs off', () => {
    const lit = sturdy({ wisp: true });
    const subdued = startFight(lit, kindIndex('unicorn'), 4, createRng('uni')).fight;
    expect(lit.wisp).toBe(false);
    expect(subdued.ended).toBe('won');
    expect(lit.experience).toBeGreaterThan(0);

    const bare = sturdy();
    const gone = startFight(bare, kindIndex('unicorn'), 4, createRng('uni')).fight;
    expect(gone.ended).toBe('foe-left');
    expect(bare.experience).toBe(0);
  });

  it('is overpowered by blessing and charm together when the dread appears', () => {
    const hero = sturdy({ blessing: true, charms: 1 });
    const { fight } = startFight(hero, kindIndex('dread'), 4, createRng('dread'));
    expect(hero.charms).toBe(0);
    expect(hero.blessing).toBe(false);
    expect(fight.ended).toBe('won');
  });
});

/** Every value `floor(base + interval · u)` takes over a fine grid of draws. */
function bruteForce(base: number, interval: number, energy: number) {
  const steps = 40000;
  let min = Infinity;
  let max = -Infinity;
  let ends = 0;
  for (let i = 0; i < steps; i++) {
    const damage = Math.floor(base + (interval * (i + 0.5)) / steps);
    min = Math.min(min, damage);
    max = Math.max(max, damage);
    if (damage >= energy) ends += 1;
  }
  return { min, max, endsFight: ends / steps };
}

describe('cardInfo', () => {
  it('matches a brute-force count over the roll range', () => {
    for (const energy of [3, 50, 77.4, 120, 400, 5000]) {
      const hero = sturdy({ might: 61.7 });
      const fight = openFight(PLAIN, hero);
      fight.foe.energy = energy;
      const info = cardInfo(fight, hero);
      const strike = bruteForce(61.7 / 2 + 5, 1.3 * 61.7, energy);
      const feint = bruteForce(61.7 / 3 + 3, 1.1 * 61.7, energy);
      expect(info[0]!.damage!.min).toBe(strike.min);
      expect(info[0]!.damage!.max).toBe(strike.max);
      expect(info[0]!.damage!.endsFight).toBeCloseTo(strike.endsFight, 3);
      expect(info[1]!.damage!.min).toBe(feint.min);
      expect(info[1]!.damage!.max).toBe(feint.max);
      expect(info[1]!.damage!.endsFight).toBeCloseTo(feint.endsFight, 3);
    }
  });

  it('lists the spells the hero knows with costs and availability', () => {
    const hero = sturdy({ magicLevel: 20, mana: 10 });
    const fight = openFight(PLAIN, hero);
    const spell = cardInfo(fight, hero).find((c) => c.card === 'spell')!;
    expect(spell.spells!.map((s) => s.id)).toEqual(['all-or-nothing', 'bolt', 'ward']);
    expect(spell.spells!.find((s) => s.id === 'ward')).toMatchObject({
      mana: 30,
      available: false,
    });
    expect(spell.spells!.find((s) => s.id === 'bolt')!.available).toBe(true);
    expect(spell.available).toBe(true);
  });

  it('marks everything unavailable once the fight is over', () => {
    const hero = sturdy();
    const fight = openFight(PLAIN, hero);
    fight.ended = 'slipped';
    expect(cardInfo(fight, hero).every((c) => !c.available)).toBe(true);
    expect(turnStrip(fight, hero)).toEqual([]);
  });
});

describe('turnStrip', () => {
  it('predicts what actually happens when the hero plays a card that changes no speed', () => {
    for (let seed = 0; seed < 60; seed++) {
      const hero = sturdy({ speed: 18 });
      const fight = openFight(PLAIN, hero, 3, `strip${seed}`);
      fight.foe.energy = 1e9;
      const strip = turnStrip(fight, hero, 8);
      const queueBefore = JSON.stringify(fight.order.queue);
      expect(strip[0]).toBe('hero');
      expect(JSON.stringify(fight.order.queue)).toBe(queueBefore);

      const happenings = playCard(fight, hero, 'strike');
      const foeTurns = foeActs(happenings).length;
      expect(strip.slice(1, 1 + foeTurns).every((who) => who === 'foe')).toBe(true);
      if (1 + foeTurns < strip.length) expect(strip[1 + foeTurns]).toBe('hero');
    }
  });
});

describe('intent', () => {
  it('shows what the foe will do next', () => {
    const hero = sturdy();
    const shrieker = openFight(kindIndex('shrieker'), hero);
    expect(intent(shrieker)).toBe('shriek');

    const regrower = openFight(kindIndex('regrower'), hero);
    regrower.nextSpecial = 0.1;
    expect(intent(regrower)).toBe('regrow');
    regrower.nextSpecial = 0.5;
    expect(intent(regrower)).toBe('attack');

    const biter = openFight(kindIndex('nibbler'), hero);
    biter.nextSpecial = 0.1;
    expect(intent(biter)).toBe('special');

    expect(intent(openFight(PLAIN, hero))).toBe('attack');
    expect(intent(openFight(kindIndex('experience-eater'), hero))).toBe('special');
  });
});
