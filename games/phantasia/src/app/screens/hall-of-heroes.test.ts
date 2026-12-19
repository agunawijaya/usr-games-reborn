import { describe, expect, it } from 'vitest';
import type { HallRecord } from '../../engine/hall';
import { MONSTER_NAMES } from '../../data/monster-names';
import { bestiaryView, heroCards } from './hall-of-heroes';

function record(over: Partial<HallRecord>): HallRecord {
  return {
    id: 'a',
    name: 'Ada',
    classId: 'mage',
    look: { classId: 'mage', cloak: 0x2a6f97, lining: 0 },
    titles: { highest: 'sage', ruled: true },
    level: 7,
    days: 40,
    farthestRing: 'stonefold',
    fightsWon: 12,
    witsWon: 3,
    helped: 2,
    shadow: 0,
    ending: 'retired',
    endedDay: 40,
    realmSeed: 's',
    ...over,
  } as HallRecord;
}

describe('heroCards', () => {
  it('lists the newest tale first and words the card', () => {
    const cards = heroCards([record({ id: 'old', endedDay: 5 }), record({ id: 'new', endedDay: 50 })]);
    expect(cards.map((c) => c.id)).toEqual(['new', 'old']);
    expect(cards[0]!.line).toBe('Mage · Level 7 · Sage of the Circle · once ruled');
    expect(cards[0]!.cloak).toBe('#2a6f97');
    expect(cards[0]!.facts[1]).toEqual(['Farthest ring', 'The Stonefold']);
  });
});

describe('bestiaryView', () => {
  it('lists only creatures met, once each, and counts the droppable entries out', () => {
    const dropped = MONSTER_NAMES.findIndex((entry) => 'dropped' in entry);
    const view = bestiaryView([0, 0, dropped, 999]);
    expect(view.entries).toHaveLength(1);
    expect(view.met).toBe(1);
    expect(view.total).toBe(MONSTER_NAMES.filter((entry) => !('dropped' in entry)).length);
  });
});
