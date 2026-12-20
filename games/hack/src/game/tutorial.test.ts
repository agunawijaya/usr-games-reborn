import { describe, expect, it } from 'vitest';
import { act, newGame, type Action, type GameEvent, type GameState } from '../engine';
import { tutorialState } from './tutorial';

/** Plays the walk-through on the engine alone, the way a first-time player would. */
describe('the walk-through cellar', () => {
  const start = () =>
    tutorialState(
      newGame({
        seed: 'tutorial-test',
        mode: 'expedition',
        relaxed: false,
        role: 'caver',
        heroName: 'Raka',
        petName: 'Kopi',
        petSpecies: 'dog',
      }),
    );

  function play(state: GameState, actions: Action[], seen: GameEvent[]): GameState {
    let s = state;
    for (const action of actions) {
      const result = act(s, action);
      s = result.state;
      seen.push(...result.events);
    }
    return s;
  }

  /** Walks along the row first, then the column: the cellar's door and corridor run east. */
  function walk(state: GameState, to: { x: number; y: number }, seen: GameEvent[]): GameState {
    let s = state;
    for (
      let i = 0;
      i < 40 && (s.hero.x !== to.x || s.hero.y !== to.y) && s.status === 'playing';
      i += 1
    ) {
      const dx = Math.sign(to.x - s.hero.x);
      s = play(
        s,
        [
          dx !== 0
            ? { type: 'move', dx, dy: 0 }
            : { type: 'move', dx: 0, dy: Math.sign(to.y - s.hero.y) },
        ],
        seen,
      );
    }
    return s;
  }

  it('starts on the up stairs with the pet, one bottle and one rat', () => {
    const s = start();
    const floor = s.floors[1]!;
    expect(s.floorCount).toBe(1);
    expect(floor.tiles[s.hero.y * 80 + s.hero.x]).toBe('stairsUp');
    expect(floor.monsters.filter((m) => m.pet)).toHaveLength(1);
    expect(floor.monsters.filter((m) => m.kind === 'giant rat')).toHaveLength(1);
    expect(floor.items.map((e) => e.item.type)).toEqual(['potion:healing']);
  });

  it('can be finished: door, bottle, name, rat, stairs', () => {
    const seen: GameEvent[] = [];
    let s = walk(start(), { x: 36, y: 10 }, seen);
    expect(seen.some((e) => e.type === 'doorOpened')).toBe(true);
    s = walk(s, { x: 44, y: 9 }, seen);
    s = play(s, [{ type: 'pickUp' }], seen);
    expect(seen.some((e) => e.type === 'pickedUp')).toBe(true);
    s = play(s, [{ type: 'label', objectType: 'potion:healing', text: 'pink fizz' }], seen);
    expect(s.discoveries['potion:healing']?.label).toBe('pink fizz');
    for (let i = 0; i < 30 && s.floors[1]!.monsters.some((m) => m.kind === 'giant rat'); i += 1) {
      const rat = s.floors[1]!.monsters.find((m) => m.kind === 'giant rat')!;
      s = play(
        s,
        [{ type: 'move', dx: Math.sign(rat.x - s.hero.x), dy: Math.sign(rat.y - s.hero.y) }],
        seen,
      );
    }
    expect(s.floors[1]!.monsters.some((m) => m.kind === 'giant rat')).toBe(false);
    s = walk(s, { x: 47, y: 8 }, seen);
    expect(s.floors[1]!.tiles[s.hero.y * 80 + s.hero.x]).toBe('stairsDown');
    expect(s.status).toBe('playing');
  });
});
