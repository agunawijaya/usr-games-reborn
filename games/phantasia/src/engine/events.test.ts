import { createRng, type Rng } from '@usr-games/kit';
import { describe, expect, it } from 'vitest';
import { testHero } from './economy-fixtures';
import {
  cartChoice,
  eventPrompt,
  healerPrice,
  resolveChoice,
  rollEvent,
  type EventRoll,
} from './events';
import { testSaga } from './economy-fixtures';

const context = { circle: 2, onThrone: false, day: 3 };

/** Fakes the generator so the first draw lands on a chosen slot of the hundred. */
function rngForSlot(slot: number, ...later: number[]): Rng {
  const real = createRng('events');
  const draws = [(slot + 0.5) / 100, ...later];
  return { ...real, next: () => (draws.length > 0 ? draws.shift()! : real.next()) };
}

const MORAL_IDS = [
  'cart',
  'dropped-purse',
  'lost-lamb',
  'shrine-bowl',
  'broken-bridge',
  'sleeping-pedlar',
];

const effect = (roll: EventRoll | null) => (roll?.kind === 'effect' ? roll : null);

describe('rollEvent slots', () => {
  it('never fires on the Throne Hill', () => {
    expect(
      rollEvent(testHero({ venom: 2 }), { ...context, onThrone: true }, rngForSlot(1)),
    ).toBeNull();
  });

  it('offers a healer a clear price, only to the poisoned', () => {
    const hero = testHero({ venom: 1, gold: 401 });
    const roll = rollEvent(hero, context, rngForSlot(2));
    expect(roll?.kind).toBe('pending');
    if (roll?.kind === 'pending') {
      expect(roll.pending.options[0]!.label).toBe('Pay 100 gold');
      expect(roll.prompt).toContain('100 gold');
    }
    expect(rollEvent(testHero(), context, rngForSlot(1))).toBeNull();
  });

  it('finds gold between 10 and 84', () => {
    const roll = effect(rollEvent(testHero({ gold: 0 }), context, rngForSlot(4, 0)));
    expect(roll?.hero.gold).toBe(10);
    expect(roll?.goldFound).toBe(10);
  });

  it('finds a Dawn Stone only when Shadow is above 1', () => {
    expect(effect(rollEvent(testHero({ shadow: 2 }), context, rngForSlot(5)))?.hero.shadow).toBe(
      1.75,
    );
    expect(rollEvent(testHero({ shadow: 1 }), context, rngForSlot(5))).toBeNull();
  });

  it('brings a fever once', () => {
    expect(effect(rollEvent(testHero(), context, rngForSlot(6)))?.hero.venom).toBe(1);
    expect(rollEvent(testHero({ venom: 1 }), context, rngForSlot(6))).toBeNull();
  });

  it('finds spring water and amulets', () => {
    expect(effect(rollEvent(testHero(), context, rngForSlot(7)))?.hero.springWater).toBe(1);
    expect(effect(rollEvent(testHero(), context, rngForSlot(9)))?.hero.amulets).toBe(1);
  });

  it('regains sight only for the blind', () => {
    expect(effect(rollEvent(testHero({ blind: true }), context, rngForSlot(10)))?.hero.blind).toBe(
      false,
    );
    expect(rollEvent(testHero(), context, rngForSlot(10))).toBeNull();
  });

  it('meets a hermit who cures, rewards or turns away', () => {
    const cured = effect(rollEvent(testHero({ venom: 3 }), context, rngForSlot(8, 0.9)));
    expect(cured?.hero.venom).toBe(0);
    const rewarded = effect(
      rollEvent(testHero({ mana: 5, shield: 1 }), context, rngForSlot(8, 0.9)),
    );
    expect(rewarded?.hero.mana).toBe(55);
    expect(rewarded?.hero.shield).toBe(3);
    const turnedAway = effect(
      rollEvent(testHero({ shadow: 4, venom: 2 }), context, rngForSlot(8, 0.9)),
    );
    expect(turnedAway?.hero.venom).toBe(2);
    expect(turnedAway?.hero.mana).toBe(0);
  });

  it('drains energy while venom lingers, but never to the last drop', () => {
    const drained = effect(rollEvent(testHero({ venom: 2 }), context, rngForSlot(50)));
    expect(drained?.hero.energy).toBeLessThan(100);
    expect(rollEvent(testHero({ venom: 2, energy: 8 }), context, rngForSlot(50))).toBeNull();
    expect(rollEvent(testHero(), context, rngForSlot(50))).toBeNull();
  });

  it('hits slots at the original frequencies over many rolls', () => {
    const rng = createRng('frequency');
    let choices = 0;
    const trials = 20000;
    for (let i = 0; i < trials; i++) {
      if (rollEvent(testHero(), context, rng)?.kind === 'pending') choices += 1;
    }
    expect(choices / trials).toBeGreaterThan(0.007);
    expect(choices / trials).toBeLessThan(0.014);
  });
});

describe('moral choices', () => {
  const inputs = () => ({ hero: testHero({ gold: 100 }), stats: testSaga().stats, circle: 2 });

  it('offers help, take and walk on for every choice drawn from slot three', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 40; i++) {
      const roll = rollEvent(testHero(), context, rngForSlot(3, i / 40));
      expect(roll?.kind).toBe('pending');
      if (roll?.kind === 'pending') {
        seen.add(roll.pending.id);
        expect(roll.pending.kind).toBe('choice');
        expect(roll.pending.options.map((option) => option.id)).toEqual(
          roll.pending.id === 'wisp-jar' ? ['free', 'walk-on'] : ['help', 'take', 'walk-on'],
        );
      }
    }
    expect(seen.size).toBe(7);
  });

  it('exposes the overturned cart', () => {
    expect(cartChoice().id).toBe('cart');
    expect(eventPrompt('cart')).toContain('cart');
  });

  it('counts help, spends time and may bring thanks', () => {
    const thanked = resolveChoice(inputs(), 'cart', 'help', rngForSlot(10, 0.5));
    expect(thanked.stats.helped).toBe(1);
    expect(thanked.hours).toBeGreaterThan(0);
    expect(thanked.hero.gold).toBeGreaterThan(100);
    expect(thanked.hero.shadow).toBe(0);
    const plain = resolveChoice(inputs(), 'cart', 'help', rngForSlot(90));
    expect(plain.hero.gold).toBe(100);
    expect(plain.stats.helped).toBe(1);
  });

  it('pays gold and deepens Shadow when taking, without counting help', () => {
    for (const id of MORAL_IDS) {
      const result = resolveChoice(inputs(), id, 'take', createRng(id));
      const paid = result.hero.gold > 100 || result.hero.amulets > 0;
      expect(paid).toBe(true);
      expect(result.hero.shadow).toBeGreaterThan(0);
      expect(result.stats.helped).toBe(0);
    }
  });

  it('lets the hero walk on at no cost', () => {
    const result = resolveChoice(inputs(), 'lost-lamb', 'walk-on', createRng('x'));
    expect(result.hero).toEqual(inputs().hero);
    expect(result.hours).toBe(0);
  });

  it('refuses ids it does not know', () => {
    expect(resolveChoice(inputs(), 'nope', 'help', createRng('x')).happenings[0]!.kind).toBe(
      'refused',
    );
    expect(resolveChoice(inputs(), 'cart', 'steal-all', createRng('x')).happenings[0]!.kind).toBe(
      'refused',
    );
  });
});

describe('healer', () => {
  it('cures one measure of venom for the named price', () => {
    const hero = testHero({ venom: 3, gold: 200 });
    const result = resolveChoice(
      { hero, stats: testSaga().stats, circle: 1 },
      'healer',
      'accept',
      createRng('h'),
    );
    expect(healerPrice(hero)).toBe(50);
    expect(result.hero.venom).toBe(2);
    expect(result.hero.gold).toBe(150);
  });

  it('lets the hero decline without penalty', () => {
    const hero = testHero({ venom: 3, gold: 200 });
    const result = resolveChoice(
      { hero, stats: testSaga().stats, circle: 1 },
      'healer',
      'decline',
      createRng('h'),
    );
    expect(result.hero).toEqual(hero);
  });
});
