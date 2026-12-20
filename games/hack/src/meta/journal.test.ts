import { describe, expect, it } from 'vitest';
import { act } from '../engine/act';
import { newGame } from '../engine/game';
import { addMonster, addPet, arena, giveItem, monster, options } from '../engine/test-helpers';
import type { Action, GameEvent, GameState } from '../engine/types';
import {
  awardBadges,
  bestiaryRows,
  discoveryProgress,
  discoveryRows,
  emptyJournal,
  journalSlot,
  journalTotals,
  recordDiscoveries,
  recordEvents,
  recordGhost,
  recordTombstone,
  tombstonesNewestFirst,
  type Journal,
} from './journal';
import { memoryFactory } from './test-factory';

function strongHero(state: GameState): void {
  state.hero.hp = state.hero.hpMax = 100000;
}

describe('bestiary', () => {
  it('counts a monster once however many turns it stays in view', () => {
    const state = arena('met-once');
    addMonster(state, monster({ id: 5, kind: 'jackal', x: 13, y: 10, asleep: true }));
    let journal = emptyJournal();
    for (let i = 0; i < 4; i += 1) journal = recordEvents(journal, [], state, state);
    expect(journal.bestiary.jackal).toEqual({ met: 1, beaten: 0, fellTo: 0 });
  });

  it('counts a second monster of the same kind separately', () => {
    const state = arena('met-two');
    addMonster(state, monster({ id: 5, kind: 'jackal', x: 13, y: 10, asleep: true }));
    let journal = recordEvents(emptyJournal(), [], state, state);
    addMonster(state, monster({ id: 6, kind: 'jackal', x: 12, y: 11, asleep: true }));
    journal = recordEvents(journal, [], state, state);
    expect(journal.bestiary.jackal!.met).toBe(2);
  });

  it('ignores pets, hidden, invisible and out-of-view creatures', () => {
    const state = arena('met-none');
    addPet(state, 11, 10);
    addMonster(state, monster({ id: 5, kind: 'jackal', x: 13, y: 10, invisible: true }));
    addMonster(state, monster({ id: 6, kind: 'newt', x: 14, y: 10, hidden: true }));
    addMonster(state, monster({ id: 7, kind: 'gnome', x: 38, y: 15 }));
    expect(recordEvents(emptyJournal(), [], state, state).bestiary).toEqual({});
  });

  it('counts a kill by the hero, and one by a pet', () => {
    const state = arena('kills');
    const pet = addPet(state, 11, 10);
    const events: GameEvent[] = [
      { type: 'killed', monster: 5, kind: 'jackal', by: 'hero', experience: 1 },
      { type: 'killed', monster: 6, kind: 'newt', by: pet.id, experience: 1 },
      { type: 'killed', monster: 7, kind: 'gnome', by: 33, experience: 1 },
    ];
    const journal = recordEvents(emptyJournal(), events, state, state);
    expect(journal.bestiary.jackal).toEqual({ met: 1, beaten: 1, fellTo: 0 });
    expect(journal.bestiary.newt!.beaten).toBe(1);
    expect(journal.bestiary.gnome).toBeUndefined();
  });

  it('records the monster the hero fell to, but not hunger', () => {
    const state = arena('fell');
    let journal = recordEvents(emptyJournal(), [{ type: 'heroDied', by: 'jackal' }], state, state);
    journal = recordEvents(journal, [{ type: 'heroDied', by: 'hunger' }], state, state);
    expect(journal.bestiary).toEqual({ jackal: { met: 1, beaten: 0, fellTo: 1 } });
  });

  it('does not change the journal it is given', () => {
    const state = arena('pure');
    addMonster(state, monster({ id: 5, kind: 'jackal', x: 13, y: 10 }));
    const journal = emptyJournal();
    const frozen = JSON.stringify(journal);
    recordEvents(journal, [], state, state);
    expect(JSON.stringify(journal)).toBe(frozen);
  });
});

describe('a scripted run', () => {
  function playScript(seed: string): Journal {
    let state = newGame(options(seed, { mode: 'classic' }));
    strongHero(state);
    let journal = emptyJournal();
    const compass = [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
      [1, 1],
      [-1, -1],
    ] as const;
    for (let step = 0; step < 150 && state.status === 'playing'; step += 1) {
      const [dx, dy] = compass[(step * 7 + Math.floor(step / 3)) % compass.length]!;
      const action: Action = { type: 'move', dx, dy, attack: true };
      const result = act(state, action);
      journal = recordEvents(journal, result.events, state, result.state);
      state = result.state;
    }
    return recordDiscoveries(journal, state);
  }

  it('is the same journal every time and never exceeds what it saw', () => {
    const first = playScript('journal-script');
    expect(playScript('journal-script')).toEqual(first);
    for (const row of bestiaryRows(first)) {
      expect(row.beaten).toBeLessThanOrEqual(row.met);
    }
  });
});

describe('discoveries', () => {
  it('keeps identified types and the player labels, but not what was known at the start', () => {
    const state = newGame(options('discover'));
    const [potion, scroll] = Object.keys(state.appearances).filter(
      (key) => key.startsWith('potion:') || key.startsWith('scroll:'),
    );
    state.discoveries[potion!] = { known: true, label: 'fizzy' };
    state.discoveries[scroll!] = { known: false, label: 'mine' };
    const journal = recordDiscoveries(emptyJournal(), state);
    const rows = discoveryRows(journal);
    expect(rows.find((r) => r.type === potion)).toMatchObject({ identified: true, label: 'fizzy' });
    expect(rows.find((r) => r.type === scroll)).toMatchObject({ identified: false, label: 'mine' });
    expect(rows.every((r) => !['food', 'armour', 'weapon'].includes(r.objectClass))).toBe(true);
  });

  it('never forgets an identification and counts progress per class', () => {
    const state = newGame(options('discover-2'));
    const potion = Object.keys(state.appearances).find((key) => key.startsWith('potion:'))!;
    state.discoveries[potion] = { known: true };
    let journal = recordDiscoveries(emptyJournal(), state);
    delete state.discoveries[potion];
    journal = recordDiscoveries(journal, state);
    expect(journal.discoveries[potion]!.identified).toBe(true);
    expect(discoveryProgress(journal).potion!.identified).toBe(1);
  });
});

describe('tombstones and ghosts', () => {
  function endedRun(seed: string, turn: number): GameState {
    const state = arena(seed);
    giveItem(state, 'food:food ration');
    addPet(state, 11, 10);
    return {
      ...state,
      turn,
      status: 'dead',
      death: { by: 'jackal', depth: 1 },
    };
  }

  it('writes a card with the cause as data, newest first, and replaces a repeat', () => {
    let journal = recordTombstone(emptyJournal(), {
      state: endedRun('a', 120),
      lookId: 'knight-2',
      badges: ['first-steps'],
      dateKey: '2026-12-09',
    });
    journal = recordTombstone(journal, {
      state: endedRun('b', 300),
      lookId: 'mage-1',
      badges: [],
      dateKey: '2026-12-10',
    });
    journal = recordTombstone(journal, {
      state: endedRun('b', 300),
      lookId: 'mage-1',
      badges: [],
      dateKey: '2026-12-10',
    });
    const cards = tombstonesNewestFirst(journal);
    expect(cards).toHaveLength(2);
    expect(cards[0]).toMatchObject({
      heroName: 'Tester',
      petName: 'Rex',
      lookId: 'mage-1',
      outcome: 'died',
      cause: { by: 'jackal', depth: 1 },
      turns: 300,
      mode: 'expedition',
      relaxed: false,
    });
    expect(cards[1]!.badges).toEqual(['first-steps']);
  });

  it('ignores a run that is still going', () => {
    const journal = recordTombstone(emptyJournal(), {
      state: arena('alive'),
      lookId: 'x',
      badges: [],
      dateKey: 'd',
    });
    expect(journal.tombstones).toEqual([]);
  });

  it('records a ghost once and awards badges once', () => {
    const meta = {
      id: '3-ab',
      heroName: 'Old',
      role: 'mage' as const,
      depth: 3,
      mode: 'classic' as const,
    };
    let journal = recordGhost(emptyJournal(), meta, 'd1');
    journal = recordGhost(journal, meta, 'd2');
    expect(journal.ghosts).toHaveLength(1);
    journal = awardBadges(journal, ['deep-5'], 'd1');
    journal = awardBadges(journal, ['deep-5'], 'd2');
    expect(journal.badges).toEqual({ 'deep-5': 'd1' });
    expect(journalTotals(journal).ghosts).toBe(1);
  });

  it('marks the ghost beaten when the hero kills the ghost of that hero', () => {
    const state = arena('ghost-kill');
    addMonster(state, monster({ id: 8, kind: 'ghost', x: 12, y: 10, ghostOf: 'Old' }));
    const meta = {
      id: '1-ab',
      heroName: 'Old',
      role: 'mage' as const,
      depth: 1,
      mode: 'expedition' as const,
    };
    const journal = recordEvents(
      recordGhost(emptyJournal(), meta),
      [{ type: 'killed', monster: 8, kind: 'ghost', by: 'hero', experience: 5 }],
      state,
      state,
    );
    expect(journal.ghosts[0]!.beaten).toBe(true);
  });
});

describe('journal slot', () => {
  it('round-trips through the kit slot', () => {
    const slot = journalSlot(memoryFactory());
    const journal = awardBadges(emptyJournal(), ['deep-5'], 'd');
    slot.save(journal);
    expect(slot.load()).toEqual(journal);
    expect(journalSlot(memoryFactory()).load()).toEqual(emptyJournal());
  });
});
