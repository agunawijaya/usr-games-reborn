import { describe, expect, it } from 'vitest';
import { act } from './act';
import { newGame } from './game';
import { stateHash } from './hash';
import { options } from './test-helpers';
import type { Action, GameEvent, GameState } from './types';
import { displayName } from './display';

/** A fixed script: the same list of moves, searches, waits and item uses every run. */
function script(state: GameState, step: number): Action {
  const compass = [
    [1, 0],
    [1, 1],
    [0, 1],
    [-1, 1],
    [-1, 0],
    [-1, -1],
    [0, -1],
    [1, -1],
  ] as const;
  if (step % 17 === 0) return { type: 'search' };
  if (step % 13 === 0) return { type: 'pickUp' };
  if (step % 11 === 0) return { type: 'wait' };
  if (step % 29 === 0) {
    const potion = state.hero.inventory.find((i) => i.type.startsWith('potion:'));
    if (potion) return { type: 'quaff', item: potion.id };
  }
  if (step % 37 === 0) {
    const scroll = state.hero.inventory.find((i) => i.type.startsWith('scroll:'));
    if (scroll) return { type: 'read', item: scroll.id };
  }
  if (step % 41 === 0) {
    const food = state.hero.inventory.find((i) => i.type.startsWith('food:'));
    if (food) return { type: 'eat', item: food.id };
  }
  const [dx, dy] = compass[(step * 3 + Math.floor(step / 5)) % compass.length]!;
  return { type: 'move', dx, dy };
}

function run(seed: string, steps: number) {
  let state = newGame(options(seed, { role: 'mage' }));
  const events: GameEvent[] = [];
  for (let step = 1; step <= steps && state.status === 'playing'; step += 1) {
    const result = act(state, script(state, step));
    state = result.state;
    events.push(...result.events);
  }
  return { state, events };
}

describe('replay', () => {
  it('replays 200 actions to the same state and the same events', () => {
    const first = run('replay-1', 200);
    const second = run('replay-1', 200);
    expect(stateHash(first.state)).toBe(stateHash(second.state));
    expect(second.events).toEqual(first.events);
  });

  it('a different seed gives a different run', () => {
    expect(stateHash(run('replay-2', 60).state)).not.toBe(stateHash(run('replay-1', 60).state));
  });

  it('lands on the locked snapshot', () => {
    const { state } = run('replay-1', 200);
    expect({
      hash: stateHash(state),
      turn: state.turn,
      status: state.status,
      hero: {
        x: state.hero.x,
        y: state.hero.y,
        hp: state.hero.hp,
        level: state.hero.level,
        nutrition: state.hero.nutrition,
        oil: state.hero.oil,
      },
    }).toMatchSnapshot();
  });

  it('the state survives a JSON round trip mid-run', () => {
    let state = newGame(options('replay-3', { role: 'hunter' }));
    for (let step = 1; step <= 50; step += 1) state = act(state, script(state, step)).state;
    const copy = JSON.parse(JSON.stringify(state)) as GameState;
    const a = act(state, { type: 'wait' });
    const b = act(copy, { type: 'wait' });
    expect(stateHash(a.state)).toBe(stateHash(b.state));
    expect(displayName(a.state, a.state.hero.inventory[0]!).name).toBeTruthy();
  });
});
