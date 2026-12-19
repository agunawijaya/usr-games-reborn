import { describe, expect, it } from 'vitest';
import { BARKS } from './barks';
import { PERSONALITY_IDS } from './personality';
import {
  afterDuel,
  askNews,
  challenge,
  greet,
  tradeOffers,
  trade,
  truthChance,
  walkOn,
  type NewsFacts,
} from './meetings';
import { memoryOf, rivalWith } from './fixtures';

const FACTS: NewsFacts = {
  crownCell: { cx: 3, cy: -2 },
  grailDistance: 40,
  rivals: [{ id: 'rival-9', name: 'Somebody', lastCell: { cx: 5, cy: 5 }, lastDay: 2 }],
};

function truthRate(
  personalityMemories: ReturnType<typeof memoryOf>[],
  personality: Parameters<typeof rivalWith>[0],
) {
  let honest = 0;
  const trials = 80;
  for (let trial = 0; trial < trials; trial++) {
    const rival = rivalWith(personality, personalityMemories, `news-${trial}`);
    const { rumour } = askNews(rival, FACTS, 2);
    if (rumour?.true) honest++;
  }
  return honest / trials;
}

describe('barks', () => {
  it('has three warm lines for every personality and moment', () => {
    for (const personality of PERSONALITY_IDS) {
      for (const lines of Object.values(BARKS[personality])) {
        expect(lines).toHaveLength(3);
        for (const line of lines) {
          expect(line.length).toBeGreaterThan(8);
          expect(line).not.toMatch(/kill|die|dead|blood/i);
        }
      }
    }
  });
});

describe('meeting a rival', () => {
  it('greeting adds a small good memory and leaves the original untouched', () => {
    const rival = rivalWith('kindly');
    const before = structuredClone(rival);
    const result = greet(rival, 2);
    expect(result.memory?.kind).toBe('greeted');
    expect(result.line.length).toBeGreaterThan(0);
    expect(rival).toEqual(before);
    expect(result.rival.mind.memories).toHaveLength(1);
  });

  it('is the same for the same rival and day', () => {
    const rival = rivalWith('proud');
    expect(greet(rival, 2)).toEqual(greet(rival, 2));
  });

  it('lets a greedy rival charge more than a kindly one for the same goods', () => {
    const greedy = rivalWith('greedy');
    const kindly = rivalWith('kindly');
    const price = (rival: typeof greedy) =>
      tradeOffers(rival, 2).offers.find((o) => o.item === 'mana')!.price;
    expect(price(greedy)).toBeGreaterThan(price(kindly));
  });

  it('sells goods for gold and remembers a fair trade', () => {
    const rival = rivalWith('honourable');
    rival.adventurer.amulets = 2;
    const goldBefore = rival.adventurer.gold;
    const { offers } = tradeOffers(rival, 2);
    const offer = offers.find((entry) => entry.item === 'amulet')!;
    const sold = trade(rival, offer, 1, 10000, 2);
    expect(sold.sale).toEqual({ item: 'amulet', quantity: 1, cost: offer.price });
    expect(sold.rival.adventurer.amulets).toBe(1);
    expect(sold.rival.adventurer.gold).toBe(goldBefore + offer.price);
    expect(sold.memory?.kind).toBe('traded');
    expect(trade(rival, offer, 1, 0, 2).sale).toBeNull();
  });

  it('grateful rivals always pass on true rumours; bitter scheming ones mostly lie', () => {
    const thanks = [
      memoryOf('helped', 2, 1),
      memoryOf('gifted', 2, 1.5),
      memoryOf('spared', 2, 1.2),
    ];
    expect(truthRate(thanks, 'cautious')).toBe(1);
    expect(truthRate(thanks, 'honourable')).toBe(1);
    const spite = [memoryOf('robbed', 2, 1.8), memoryOf('hexed', 2, 1.5)];
    expect(truthRate(spite, 'scheming')).toBeLessThan(0.3);
    expect(truthRate([], 'honourable')).toBe(1);
  });

  it('lowers truthfulness with a grudge and builds false rumours from a wrong place', () => {
    const rival = rivalWith('proud');
    expect(truthChance(rival, -2)).toBeLessThan(truthChance(rival, 0));
    let wrong = 0;
    for (let trial = 0; trial < 60; trial++) {
      const liar = rivalWith('scheming', [memoryOf('robbed', 2, 2)], `lie-${trial}`);
      const { rumour } = askNews(liar, { ...FACTS, grailDistance: null, rivals: [] }, 2);
      if (rumour && !rumour.true && rumour.kind === 'crown') {
        wrong++;
        expect(rumour.cell).not.toEqual(FACTS.crownCell);
      }
    }
    expect(wrong).toBeGreaterThan(20);
  });

  it('has no rumour when the realm has no news', () => {
    const result = askNews(
      rivalWith('kindly'),
      { crownCell: null, grailDistance: null, rivals: [] },
      2,
    );
    expect(result.rumour).toBeNull();
  });

  it('challenging builds a foe from the rival and remembers the fight', () => {
    const rival = rivalWith('reckless');
    const result = challenge(rival, 2);
    expect(result.memory?.kind).toBe('fought');
    expect(result.foe.name).toBe(rival.adventurer.name);
    expect(result.foe.energy).toBe(rival.adventurer.energy);
    expect(result.foe.strength).toBe(rival.adventurer.might);
    expect(result.foe.brains).toBe(rival.adventurer.brains);
  });

  it('walking on is only being sent away if the rival came looking', () => {
    const calm = rivalWith('cautious');
    expect(walkOn(calm, 2).memory).toBeNull();
    const seeking = rivalWith('cautious');
    seeking.mind.intent = 'seek-hero';
    expect(walkOn(seeking, 2).memory?.kind).toBe('sent-away');
  });

  it('sparing is remembered kindly and taking the purse is not, and neither lets the rival fall', () => {
    const rival = rivalWith('honourable');
    rival.adventurer.gold = 1000;
    rival.adventurer.energy = 1;
    const spared = afterDuel(rival, 'spare', 3);
    expect(spared.memory?.kind).toBe('spared');
    expect(spared.purse).toBe(0);
    expect(spared.rival.adventurer.gold).toBe(1000);
    const robbed = afterDuel(rival, 'take-purse', 3);
    expect(robbed.memory?.kind).toBe('robbed');
    expect(robbed.purse).toBe(600);
    expect(robbed.rival.adventurer.gold).toBe(400);
    expect(robbed.rival.adventurer.energy).toBeGreaterThan(1);
  });
});
