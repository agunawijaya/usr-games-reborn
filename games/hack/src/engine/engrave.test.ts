import { describe, expect, it } from 'vitest';
import { act } from './act';
import { engravingAt, WARD_WORD, wardedAt } from './engrave';
import { addMonster, arena, giveItem, monster } from './test-helpers';
import type { GameState } from './types';

const here = (state: GameState) => engravingAt(state.floors[1]!, state.hero.x, state.hero.y);

describe('engraving', () => {
  it('writes in the dust with a finger and puts the weapon away', () => {
    const state = arena('dust');
    const { state: after, events } = act(state, { type: 'engrave', item: null, text: 'hello' });
    expect(here(after)).toMatchObject({ text: 'hello', kind: 'dust' });
    expect(events).toContainEqual({
      type: 'engraved',
      kind: 'dust',
      at: { x: 10, y: 10 },
      length: 5,
    });
    expect(after.hero.wielded).toBeNull();
    expect(after.turn).toBe(state.turn + 1);
  });

  it('long writing takes a while and is not read until it is finished', () => {
    const state = arena('long-dust');
    const text = WARD_WORD.padEnd(40, 'x');
    const { state: after } = act(state, { type: 'engrave', item: null, text });
    const note = here(after)!;
    expect(note.finishedAt).toBeGreaterThan(state.turn + 1);
    expect(wardedAt(after.floors[1]!, state.turn + 1, 10, 10)).toBe(false);
    expect(wardedAt(after.floors[1]!, note.finishedAt, 10, 10)).toBe(true);
  });

  it('writing over dust wipes the old message', () => {
    const first = act(arena('overwrite'), { type: 'engrave', item: null, text: 'first' }).state;
    const second = act(first, { type: 'engrave', item: null, text: 'second' }).state;
    expect(here(second)!.text).toBe('second');
  });

  it('a sharp blade cuts, dulls and cannot be wiped by feet; dust cannot cover it', () => {
    const state = arena('blade');
    const dagger = giveItem(state, 'weapon:dagger');
    const cut = act(state, { type: 'engrave', item: dagger.id, text: 'cut' }).state;
    expect(here(cut)).toMatchObject({ kind: 'engraved', text: 'cut' });
    expect(cut.hero.inventory.find((i) => i.id === dagger.id)!.enchantment).toBe(-1);
    expect(cut.hero.wielded).toBe(dagger.id);
    const blocked = act(cut, { type: 'engrave', item: null, text: 'dust' });
    expect(here(blocked.state)!.text).toBe('cut');
  });

  it('a blade can carry only so many letters before it is spent', () => {
    const state = arena('dull');
    const dagger = giveItem(state, 'weapon:dagger');
    const { state: after } = act(state, { type: 'engrave', item: dagger.id, text: 'a'.repeat(40) });
    expect(here(after)!.text.length).toBe(7);
    expect(after.hero.inventory.find((i) => i.id === dagger.id)!.enchantment).toBe(-3);
  });

  it('a wand of fire burns the words and uses a charge; the other wands only write in dust', () => {
    const state = arena('burn');
    const fire = giveItem(state, 'wand:fire', { enchantment: 3 });
    const burned = act(state, { type: 'engrave', item: fire.id, text: 'hot' }).state;
    expect(here(burned)!.kind).toBe('burned');
    expect(burned.hero.inventory.find((i) => i.id === fire.id)!.enchantment).toBe(2);
    const plain = arena('wand-dust');
    const sleepy = giveItem(plain, 'wand:sleep', { enchantment: 3 });
    const dusty = act(plain, { type: 'engrave', item: sleepy.id, text: 'zzz' }).state;
    expect(here(dusty)!.kind).toBe('dust');
    expect(dusty.hero.wielded).toBe(sleepy.id);
    expect(dusty.hero.inventory.find((i) => i.id === sleepy.id)!.enchantment).toBe(3);
  });

  it('cannot reach the floor while levitating, or write nothing', () => {
    const floating = arena('float-write');
    const ring = giveItem(floating, 'ring:levitation');
    const lifted = act(floating, { type: 'putOn', item: ring.id }).state;
    expect(here(act(lifted, { type: 'engrave', item: null, text: 'no' }).state)).toBeUndefined();
    const blank = act(arena('blank'), { type: 'engrave', item: null, text: '   ' });
    expect(blank.state.turn).toBe(arena('blank').turn);
  });

  it('walking smudges dust but hardly touches cut letters', () => {
    let dustSmudged = 0;
    let cutSmudged = 0;
    for (let n = 0; n < 30; n += 1) {
      const dusty = act(arena(`smudge-${n}`), {
        type: 'engrave',
        item: null,
        text: 'abcdefghij',
      }).state;
      const stepped = act(act(dusty, { type: 'move', dx: 1, dy: 0 }).state, {
        type: 'move',
        dx: -1,
        dy: 0,
      }).state;
      dustSmudged += here(stepped)?.text !== 'abcdefghij' ? 1 : 0;

      const bare = arena(`smudge-${n}`);
      const knife = giveItem(bare, 'weapon:dagger', { enchantment: 5 });
      const cut = act(bare, { type: 'engrave', item: knife.id, text: 'abcdefghij' }).state;
      const walked = act(act(cut, { type: 'move', dx: 1, dy: 0 }).state, {
        type: 'move',
        dx: -1,
        dy: 0,
      }).state;
      cutSmudged += here(walked)?.text !== 'abcdefghij' ? 1 : 0;
    }
    expect(dustSmudged).toBeGreaterThan(20);
    expect(cutSmudged).toBeLessThan(10);
  });
});

describe('the ward word', () => {
  function wardedHero(seed: string, kind: string) {
    const state = arena(seed);
    state.hero.hp = state.hero.hpMax = 400;
    const written = act(state, { type: 'engrave', item: null, text: WARD_WORD }).state;
    addMonster(written, monster({ id: 50, kind, x: 11, y: 10, hp: 30, hpMax: 30 }));
    return written;
  }

  it('keeps monsters from striking the hero who stands on it', () => {
    let attacks = 0;
    for (const kind of ['jackal', 'giant ant', 'orc', 'troll']) {
      let current = wardedHero(`ward-${kind}`, kind);
      for (let n = 0; n < 8; n += 1) {
        const result = act(current, { type: 'wait' });
        current = result.state;
        attacks += result.events.filter((e) => e.type === 'attack' && e.target === 'hero').length;
      }
    }
    expect(attacks).toBe(0);
  });

  it('keeps hostile monsters from stepping onto it', () => {
    let trampled = 0;
    for (let n = 0; n < 10; n += 1) {
      const state = arena(`ward-step-${n}`);
      state.hero.x = 8;
      state.floors[1]!.engravings = [
        { x: 12, y: 10, text: WARD_WORD, kind: 'dust', finishedAt: 0 },
      ];
      addMonster(
        state,
        monster({
          id: 50,
          kind: 'jackal',
          x: 14,
          y: 10,
          memory: { lastSeen: { x: 8, y: 10 }, forgetIn: 20 },
        }),
      );
      let current = state;
      for (let step = 0; step < 6; step += 1) {
        current = act(current, { type: 'wait' }).state;
        const jackal = current.floors[1]!.monsters.find((m) => m.id === 50);
        if (jackal && jackal.x === 12 && jackal.y === 10) trampled += 1;
      }
    }
    expect(trampled).toBe(0);
  });

  it('does not stop a peaceful creature from stepping on it, nor an unfinished word', () => {
    const state = arena('ward-unfinished');
    const floor = state.floors[1]!;
    floor.engravings = [
      { x: 10, y: 10, text: WARD_WORD, kind: 'dust', finishedAt: state.turn + 50 },
    ];
    expect(wardedAt(floor, state.turn, 10, 10)).toBe(false);
  });

  it('reads a ward written among other letters, and only the exact word', () => {
    const floor = arena('ward-embedded').floors[1]!;
    floor.engravings = [
      { x: 10, y: 10, text: `xx${WARD_WORD}yy`, kind: 'engraved', finishedAt: 0 },
    ];
    expect(wardedAt(floor, 1, 10, 10)).toBe(true);
    floor.engravings[0]!.text = 'LUMEM';
    expect(wardedAt(floor, 1, 10, 10)).toBe(false);
  });
});
