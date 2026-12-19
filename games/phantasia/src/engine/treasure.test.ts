import { createRng, type Rng } from '@usr-games/kit';
import { describe, expect, it } from 'vitest';

import { CLASS_TABLE } from '../data/class-table';
import { testHero } from './combat-fixtures';
import { acceptTreasureOffer, awardTreasure, type TreasureOffer } from './treasure';

/** A stand-in generator that replays a fixed list of draws, then repeats the last. */
function scripted(...draws: number[]): Rng {
  let i = 0;
  return { next: () => draws[Math.min(i++, draws.length - 1)]! } as Rng;
}

function inspectOffer(treasureType: number, which: number, circle = 5): TreasureOffer {
  return {
    id: 'inspect',
    text: '',
    options: [],
    context: { treasureType, circle, which, gold: 0, gems: 0, ringKind: 'none', ringDuration: 0 },
  };
}

describe('awardTreasure', () => {
  it('offers a pile on about a third of finds and a find to inspect otherwise', () => {
    let piles = 0;
    for (let seed = 0; seed < 2000; seed++) {
      const { offer } = awardTreasure(testHero(), 3, 5, createRng(`pile${seed}`));
      if (offer!.id === 'pile') piles += 1;
      else expect(offer!.id).toBe('inspect');
    }
    expect(piles / 2000).toBeGreaterThan(0.31);
    expect(piles / 2000).toBeLessThan(0.39);
  });

  it('rolls gold by the original amounts and gems above type 7', () => {
    for (let seed = 0; seed < 200; seed++) {
      const rng = createRng(`amount${seed}`);
      const { offer } = awardTreasure(testHero(), 5, 6, rng);
      if (offer!.id !== 'pile') continue;
      expect(offer!.context.gold).toBeGreaterThanOrEqual(50);
      expect(offer!.context.gold).toBeLessThan(50 + 250 * 5);
      expect(offer!.context.gems).toBe(0);
    }
    const gems = awardTreasure(testHero(), 9, 6, scripted(0.5, 0.9, 0.5));
    expect(gems.offer!.context.gems).toBeGreaterThanOrEqual(1);
    expect(gems.offer!.context.gold).toBe(0);
  });
});

describe('acceptTreasureOffer', () => {
  it('pays a pile into the purse minus the realm levy', () => {
    const hero = testHero({ gold: 1000, gems: 0 });
    const offer = awardTreasure(hero, 5, 6, scripted(0.5, 0.9, 0.5)).offer!;
    expect(offer.id).toBe('pile');
    acceptTreasureOffer(hero, offer, 'yes', scripted(0.9));
    expect(hero.gold).toBeCloseTo(1000 + offer.context.gold * 0.93, 6);
  });

  it('sells gems to cover the levy when the purse is empty', () => {
    const hero = testHero({ gold: 0, gems: 0 });
    const offer: TreasureOffer = { ...inspectOffer(9, 1), id: 'pile' };
    offer.context.gems = 3;
    acceptTreasureOffer(hero, offer, 'yes', scripted(0.9));
    expect(hero.gems).toBe(2);
    expect(hero.gold).toBe(1000 - 210);
  });

  it('leaves everything alone when declined', () => {
    const hero = testHero();
    const before = JSON.stringify(hero);
    const offer = awardTreasure(hero, 5, 6, scripted(0.5, 0.9, 0.5)).offer!;
    acceptTreasureOffer(hero, offer, 'no', scripted(0.5));
    expect(JSON.stringify(hero)).toBe(before);
  });

  it('lets a charm, then an amulet, turn a hex aside', () => {
    const hexed = (hero: ReturnType<typeof testHero>) =>
      acceptTreasureOffer(hero, inspectOffer(2, 1), 'yes', scripted(0.01));
    const charmed = testHero({ charms: 1, amulets: 1 });
    hexed(charmed);
    expect(charmed.charms).toBe(0);
    expect(charmed.amulets).toBe(1);
    hexed(charmed);
    expect(charmed.amulets).toBe(0);
    const bare = testHero({ energy: 10 });
    hexed(bare);
    expect(bare.energy).toBe((400 + 20) / 10);
    expect(bare.venom).toBe(0.25);
  });

  it('never hexes a scroll on inspection, and asks before reading', () => {
    const result = acceptTreasureOffer(testHero(), inspectOffer(4, 1), 'yes', scripted(0.01));
    expect(result.offer!.id).toBe('scroll');
  });

  it('applies the ordinary finds', () => {
    const find = (type: number, which: number, setup = {}) => {
      const hero = testHero(setup);
      acceptTreasureOffer(hero, inspectOffer(type, which), 'yes', scripted(0.5));
      return hero;
    };
    expect(find(1, 1).mana).toBe(500 + Math.floor(5 * 4 + 5 * 30 * 0.5));
    expect(find(2, 1).amulets).toBe(1);
    expect(find(2, 2).springWater).toBe(1);
    expect(find(2, 3).shadow).toBe(1.5);
    expect(find(3, 3).venom).toBe(-1);
    expect(find(5, 3).brains).toBe(40 + 4.5 * 5);
    expect(find(6, 1, { energy: 1 }).energy).toBe(420);
    expect(find(7, 1).charms).toBe(1);
    expect(find(8, 1).venom).toBe(-2);
    expect(find(9, 2).blessing).toBe(true);
    expect(find(9, 1, { level: 5 }).blessing).toBe(true);
    expect(find(9, 1).crowns).toBe(1);
  });

  it('finds crowns only in the level window, and at most four are carried', () => {
    const crowns = (setup: object) => {
      const hero = testHero(setup);
      acceptTreasureOffer(hero, inspectOffer(9, 1), 'yes', scripted(0.5));
      return hero.crowns;
    };
    expect(crowns({ level: 9 })).toBe(0);
    expect(crowns({ level: 10 })).toBe(1);
    expect(crowns({ level: 1000 })).toBe(1);
    expect(crowns({ level: 1001 })).toBe(0);
    expect(crowns({ level: 20, crowns: 3 })).toBe(4);
    expect(crowns({ level: 20, crowns: 4 })).toBe(4);
  });

  it('notes the seven percent levy on a pile for the realm to collect', () => {
    const hero = testHero({ gold: 0, gems: 0 });
    acceptTreasureOffer(
      hero,
      { ...inspectOffer(1, 1), id: 'pile', context: { ...inspectOffer(1, 1).context, gold: 1000 } },
      'yes',
      scripted(0.99),
    );
    expect(hero.taxPaid).toBeCloseTo(70);
    expect(hero.gold).toBeCloseTo(930);
  });

  it('keeps the better weapon', () => {
    const weak = testHero({ sword: 10 });
    acceptTreasureOffer(weak, inspectOffer(8, 3, 1), 'yes', scripted(0.5));
    expect(weak.sword).toBeGreaterThan(10);
    const strong = testHero({ sword: 500 });
    acceptTreasureOffer(strong, inspectOffer(8, 3, 1), 'yes', scripted(0.5));
    expect(strong.sword).toBe(500);
  });

  it('turns the rare types into boots, a farglass or a ring offer', () => {
    const hero = testHero();
    acceptTreasureOffer(hero, inspectOffer(10, 1), 'yes', scripted(0.5, 0.2));
    expect(hero.quickness).toBe(42);
    acceptTreasureOffer(hero, inspectOffer(11, 1), 'yes', scripted(0.5, 0.2));
    expect(hero.farglass).toBe(true);

    const fading = acceptTreasureOffer(hero, inspectOffer(12, 1), 'yes', scripted(0.5, 0.2, 0.2));
    expect(fading.offer!.context).toMatchObject({ ringKind: 'fading', ringDuration: 35 });
    acceptTreasureOffer(hero, fading.offer!, 'yes', scripted(0.5));
    expect(hero.ring).toEqual({ kind: 'fading', duration: 35, inUse: false });

    const spare = testHero();
    const unfading = acceptTreasureOffer(
      spare,
      inspectOffer(13, 1),
      'yes',
      scripted(0.5, 0.2, 0.2),
    );
    expect(unfading.offer!.context).toMatchObject({ ringKind: 'unfading', ringDuration: 0 });
    const bad = acceptTreasureOffer(
      spare,
      inspectOffer(13, 1),
      'yes',
      scripted(0.5, 0.2, 0.9, 0.5),
    );
    expect(bad.offer!.context.ringKind).toBe('bad');
    expect(bad.offer!.context.ringDuration).toBe(15 + CLASS_TABLE.fighter.ringDuration + 2);
  });

  it('falls through to the lucky finds when a ring cannot be worn', () => {
    const hero = testHero({ ring: { kind: 'unfading', duration: 0, inUse: false } });
    const result = acceptTreasureOffer(hero, inspectOffer(12, 2), 'yes', scripted(0.5, 0.2));
    expect(result.offer).toBeNull();
    expect(hero.blessing).toBe(true);
  });

  it('answers the honour question', () => {
    const honest = testHero();
    acceptTreasureOffer(honest, { ...inspectOffer(3, 2), id: 'honor' }, 'yes', scripted(0.5));
    expect(honest.wisp).toBe(true);
    const greedy = testHero();
    acceptTreasureOffer(greedy, { ...inspectOffer(3, 2), id: 'honor' }, 'no', scripted(0.5));
    expect(greedy.wisp).toBe(false);
    expect(greedy.shadow).toBe(3);
    expect(greedy.experience).toBe(Math.floor(2000 * 5 * 2.5));
  });

  it('reads each scroll', () => {
    const read = (draw: number) => {
      const hero = testHero();
      const result = acceptTreasureOffer(
        hero,
        { ...inspectOffer(4, 1), id: 'scroll' },
        'yes',
        scripted(draw),
      );
      return { hero, result };
    };
    expect(read(0.0).result.followUp).toEqual({
      kind: 'next-foe',
      pick: 'random',
      ward: (400 + 400) * 5.5 + 250,
    });
    expect(read(0.2).hero.speed).toBe(1e6);
    expect(read(0.34).hero.might).toBe(500);
    expect(read(0.5).hero.brains).toBeGreaterThan(40);
    expect(read(0.67).result.followUp).toEqual({ kind: 'next-foe', pick: 'chosen', ward: 0 });
    expect(read(0.99).hero.energy).toBe(42);
  });

  it('hands the transporter to the caller', () => {
    const result = acceptTreasureOffer(
      testHero(),
      { ...inspectOffer(8, 2), id: 'transporter' },
      'yes',
      scripted(0.5),
    );
    expect(result.followUp).toEqual({ kind: 'transporter' });
  });
});
