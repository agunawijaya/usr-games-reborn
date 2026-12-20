import { WIDTH, type GameState, type Monster } from '../engine';

/**
 * Workbench only (`?goto=`): stands the hero where a review image needs them, on the floor they
 * have already walked down to: inside a shop's door, by the vault, beside the Amulet once its
 * guardians are beaten, face to face with a ghost, or with a tunnel hound watching from the edge
 * of the light. The engine's rules still run from there; nothing else is changed.
 */
export function stageBeside(
  state: GameState,
  what: 'shop' | 'vault' | 'amulet' | 'ghost' | 'eyes',
): GameState {
  const floor = state.floors[state.depth]!;
  const open = (x: number, y: number) =>
    ['floor', 'doorway', 'door', 'corridor'].includes(floor.tiles[y * WIDTH + x] ?? '');
  const free = (x: number, y: number) =>
    open(x, y) && !floor.monsters.some((m) => m.x === x && m.y === y);
  const near = (x: number, y: number, ring: number) => {
    for (let r = 1; r <= ring; r += 1)
      for (let dy = -r; dy <= r; dy += 1)
        for (let dx = -r; dx <= r; dx += 1)
          if (Math.max(Math.abs(dx), Math.abs(dy)) === r && free(x + dx, y + dy))
            return { x: x + dx, y: y + dy };
    return null;
  };
  let at: { x: number; y: number } | null = null;
  let next = state;
  if (what === 'shop' || what === 'vault') {
    const room = floor.rooms.find((r) => r.kind === what)!;
    const door = room.doors?.[0];
    at = door ? near(door.x, door.y, 2) : near(room.lx, room.ly, 3);
  } else if (what === 'amulet') {
    // The moment after the fight: the hound and the Wizard who guarded the chamber are gone, and
    // the hero stands beside the Amulet inside its two-tile chamber.
    const amulet = floor.items.find((e) => e.item.type === 'amulet:amulet of Yendor');
    if (amulet) {
      const guards = new Set(['hell hound', 'wizard of Yendor']);
      const monsters = floor.monsters.filter(
        (m) => !(guards.has(m.kind) && Math.abs(m.x - amulet.x) <= 1 && m.y === amulet.y),
      );
      next = { ...state, floors: { ...state.floors, [state.depth]: { ...floor, monsters } } };
      at = { x: amulet.x + 1, y: amulet.y };
    }
  } else if (what === 'eyes') {
    // The hero a step into a room; a hound four or five tiles up the screen, awake, at the rim
    // of the lantern's light.
    const room =
      floor.rooms.find((r) => r.hy - r.ly >= 4 && r.hx - r.lx >= 3 && !r.kind) ?? floor.rooms[0]!;
    at = { x: Math.round((room.lx + room.hx) / 2), y: room.hy };
    let watch: { x: number; y: number } | null = null;
    for (let dy = 5; dy >= 3 && !watch; dy -= 1)
      for (const dx of [1, -1, 2, 0, -2])
        if (!watch && free(at.x + dx, at.y - dy)) watch = { x: at.x + dx, y: at.y - dy };
    if (watch) {
      const hound = { ...visitor(state, watch, 'jackal'), hp: 6, hpMax: 6 };
      const monsters = floor.monsters.filter(
        (m) => Math.hypot(m.x - at!.x, m.y - at!.y) > 7 || m.pet,
      );
      next = {
        ...state,
        nextId: state.nextId + 1,
        floors: { ...state.floors, [state.depth]: { ...floor, monsters: [...monsters, hound] } },
      };
    }
  } else {
    at = { x: state.hero.x, y: state.hero.y };
    const spot = near(at.x, at.y + 2, 1) ?? near(at.x, at.y, 3);
    if (spot) {
      const ghost: Monster = { ...visitor(state, spot, 'ghost'), ghostOf: 'Dewi' };
      next = {
        ...state,
        nextId: state.nextId + 1,
        floors: {
          ...state.floors,
          [state.depth]: { ...floor, monsters: [...floor.monsters, ghost] },
        },
      };
    }
  }
  if (!at) return next;
  return { ...next, hero: { ...next.hero, x: at.x, y: at.y } };
}

/** An awake, hostile monster of `kind` standing at `at`. */
function visitor(state: GameState, at: { x: number; y: number }, kind: string): Monster {
  return {
    id: state.nextId,
    kind,
    x: at.x,
    y: at.y,
    hp: 10,
    hpMax: 10,
    asleep: false,
    peaceful: false,
    tame: false,
    fleeing: 0,
    confused: 0,
    blinded: 0,
    movement: 0,
    memory: { lastSeen: null, forgetIn: 0 },
    inventory: [],
  };
}
