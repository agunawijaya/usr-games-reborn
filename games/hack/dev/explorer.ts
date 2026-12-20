import { canDescend, findPath, itemsAt, passable, visibleTiles } from '../src/engine';
import { HEIGHT, WIDTH, type Action, type GameState, type Point } from '../src/engine/types';

/**
 * The autopilot's mind, with no screen attached, so the same decisions can run in tests and on
 * the workbench. It fights what is next to it, eats when hungry, tops up the lantern, picks up what
 * it finds, explores the nearest edge of the unknown, searches walls when every way on is hidden,
 * and takes the stairs once a floor is mostly seen.
 */
export type Decision = { act: Action } | { walk: Point } | null;

const OPEN: ReadonlySet<string> = new Set([
  'floor',
  'corridor',
  'door',
  'doorway',
  'stairsDown',
  'stairsUp',
]);
const SEARCHES_PER_SPOT = 10;

export interface Explorer {
  next(state: GameState): Decision;
}

export function createExplorer(): Explorer {
  const searched = new Map<string, number>();
  const unreachable = new Set<string>();
  /** Items already tried: too heavy ones stay where they are. */
  const tried = new Set<number>();
  let lastAt = '';
  let stuck = 0;
  let lastWalk: Point | null = null;

  const key = (state: GameState, p: Point) => `${state.depth}:${p.x},${p.y}`;
  const reachable = (state: GameState, p: Point) => {
    if (unreachable.has(key(state, p))) return false;
    if (findPath(state, p).length > 0) return true;
    unreachable.add(key(state, p));
    return false;
  };

  /** The nearest remembered open tile with an unseen open tile beside it. */
  function frontier(state: GameState): Point | null {
    const floor = state.floors[state.depth]!;
    const remembered = new Set(floor.remembered);
    const candidates: { p: Point; d: number }[] = [];
    for (const index of remembered) {
      if (!OPEN.has(floor.tiles[index]!)) continue;
      const x = index % WIDTH;
      const y = Math.floor(index / WIDTH);
      let edge = false;
      for (let dy = -1; dy <= 1 && !edge; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          const nx = x + dx;
          const ny = y + dy;
          if (
            nx >= 0 &&
            ny >= 0 &&
            nx < WIDTH &&
            ny < HEIGHT &&
            !remembered.has(ny * WIDTH + nx) &&
            passable(floor, nx, ny)
          )
            edge = true;
        }
      }
      const d = Math.hypot(x - state.hero.x, y - state.hero.y);
      if (edge && d > 0.5) candidates.push({ p: { x, y }, d });
    }
    candidates.sort((a, b) => a.d - b.d);
    return candidates.find((c) => reachable(state, c.p))?.p ?? null;
  }

  /** Where to search next: a remembered open tile against rock or wall, not yet searched out. */
  function searchSpot(state: GameState): Point | null {
    const floor = state.floors[state.depth]!;
    const candidates: { p: Point; score: number }[] = [];
    for (const index of floor.remembered) {
      if (!OPEN.has(floor.tiles[index]!)) continue;
      const x = index % WIDTH;
      const y = Math.floor(index / WIDTH);
      if ((searched.get(key(state, { x, y })) ?? 0) >= SEARCHES_PER_SPOT) continue;
      let solid = 0;
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          const t = floor.tiles[(y + dy) * WIDTH + (x + dx)];
          if (t !== undefined && !OPEN.has(t)) solid += 1;
        }
      }
      // Dead ends (many solid neighbours) hide more passages than open floor does.
      if (solid < 3) continue;
      const d = Math.hypot(x - state.hero.x, y - state.hero.y);
      candidates.push({ p: { x, y }, score: d - solid * 1.5 });
    }
    candidates.sort((a, b) => a.score - b.score);
    return (
      candidates.find(
        (c) => (c.p.x === state.hero.x && c.p.y === state.hero.y) || reachable(state, c.p),
      )?.p ?? null
    );
  }

  return {
    next(state) {
      if (state.status !== 'playing') return null;
      const here = key(state, state.hero);
      stuck = here === lastAt ? stuck + 1 : 0;
      lastAt = here;
      // A walk that does not move us (an immovable boulder, say) marks its goal as out of reach.
      if (stuck >= 2 && lastWalk) unreachable.add(key(state, lastWalk));
      if (stuck === 0) unreachable.clear();
      const decision = decide(state);
      lastWalk = decision && 'walk' in decision ? decision.walk : null;
      return decision;
    },
  };

  function decide(state: GameState): Decision {
    const hero = state.hero;
    const floor = state.floors[state.depth]!;
    const here = key(state, hero);

    const visible = visibleTiles(state);
    const enemy = floor.monsters.find(
      (m) =>
        !m.tame &&
        !m.peaceful &&
        visible.has(m.y * WIDTH + m.x) &&
        Math.max(Math.abs(m.x - hero.x), Math.abs(m.y - hero.y)) === 1,
    );
    if (enemy) return { act: { type: 'move', dx: enemy.x - hero.x, dy: enemy.y - hero.y } };

    const food = hero.inventory.find(
      (i) => i.type.startsWith('food:') && !i.type.startsWith('food:dead '),
    );
    if (hero.nutrition < 150 && food) return { act: { type: 'eat', item: food.id } };
    const flask = hero.inventory.find((i) => i.type === 'tool:flask of oil');
    if (hero.oil < 150 && flask) return { act: { type: 'refill', item: flask.id } };

    const underfoot = itemsAt(floor, hero).filter(
      (i) => i.item.type !== 'boulder' && !tried.has(i.item.id),
    );
    if (underfoot.length > 0) {
      underfoot.forEach((i) => tried.add(i.item.id));
      return { act: { type: 'pickUp' } };
    }
    const item = floor.items.find(
      (i) =>
        i.item.type !== 'boulder' &&
        !tried.has(i.item.id) &&
        visible.has(i.y * WIDTH + i.x) &&
        (i.x !== hero.x || i.y !== hero.y) &&
        reachable(state, i),
    );
    if (item && stuck < 3) return { walk: { x: item.x, y: item.y } };

    const remembered = new Set(floor.remembered);
    const downKnown = floor.down !== null && remembered.has(floor.down.y * WIDTH + floor.down.x);
    const edge = frontier(state);
    const seen = floor.remembered.length / floor.tiles.filter((t) => t !== 'rock').length;
    if (canDescend(state) && (seen > 0.45 || !edge)) return { act: { type: 'descend' } };
    if (downKnown && floor.down && (seen > 0.45 || !edge) && reachable(state, floor.down))
      return { walk: floor.down };
    if (edge && stuck < 4) return { walk: edge };

    const spot = searchSpot(state);
    if (spot && (spot.x !== hero.x || spot.y !== hero.y)) return { walk: spot };
    if (spot) {
      searched.set(here, (searched.get(here) ?? 0) + 1);
      return { act: { type: 'search' } };
    }
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [1, 1],
      [-1, -1],
      [1, -1],
      [-1, 1],
    ] as const;
    const [dx, dy] = dirs[state.turn % dirs.length]!;
    return { act: { type: 'move', dx, dy } };
  }
}
