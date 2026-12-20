import { fieldOfView, lanternRadius, visibleTiles } from '../src/engine';
import type { Run } from '../src/game/run';
import { createExplorer } from './explorer';

/**
 * The explorer at the controls, for recordings and smoke runs on the workbench (`?game&auto=1`).
 * It plays through the same input a person uses: steps, auto-walk to a tile, the bag's keys.
 * Once, it labels and drinks an unknown potion, so the recording shows that moment.
 */
export interface Autopilot {
  start(): void;
  stop(): void;
  log: string[];
  /** The latest moment worth a screenshot (`fight`, `bag`, `wash`, `floor2`, `end`…), with a count. */
  moment: { name: string; at: number } | null;
}

export function createAutopilot(run: () => Run | null): Autopilot {
  const log: string[] = [];
  let timer = 0;
  let drank = false;
  let seenFight = false;
  let seenEyes = false;
  const explorer = createExplorer();

  const note = (text: string) => {
    log.push(text);
    if (log.length > 60) log.shift();
  };
  let moments = 0;
  /** Flags a moment and holds still briefly, so a screenshot lands on it, not three turns on. */
  let holdUntil = 0;
  const mark = (name: string) => {
    moments += 1;
    pilot.moment = { name, at: moments };
    holdUntil = performance.now() + 900;
  };
  /** Presses a key as a person would: the run listens on the window. */
  const press = (key: string) =>
    window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
  let script: { at: number; step: () => void }[] = [];
  let lastDepth = 1;
  let ended = false;

  function think(): void {
    if (performance.now() < holdUntil) return;
    if (script.length > 0) {
      if (performance.now() >= script[0]!.at) script.shift()!.step();
      return;
    }
    if (!ended && document.querySelector('.dw-results')) {
      ended = true;
      window.setTimeout(() => mark('end'), 1800);
    }
    const r = run();
    if (!r || r.busy()) return;
    const state = r.state();
    if (state.status !== 'playing') return;
    if (state.depth !== lastDepth) {
      lastDepth = state.depth;
      const name = `floor${state.depth}`;
      script = [{ at: performance.now() + 1600, step: () => mark(name) }];
      return;
    }
    const hero = state.hero;

    // The bag moment, through the keys: q opens the bag on a potion, # labels it, q drinks it.
    const potion = hero.inventory.findIndex(
      (item) => item.type.startsWith('potion:') && !state.discoveries[item.type]?.known,
    );
    if (!drank && potion >= 0 && state.turn > 25) {
      drank = true;
      const now = performance.now();
      note('labels and drinks an unknown potion');
      script = [
        { at: now, step: () => press('q') },
        { at: now + 1100, step: () => press('#') },
        {
          at: now + 1700,
          step: () => {
            const input = document.querySelector<HTMLInputElement>('.dw-label-line input');
            if (!input) return;
            input.value = 'smells of pears?';
            input.form?.requestSubmit();
          },
        },
        { at: now + 2600, step: () => mark('bag') },
        { at: now + 4200, step: () => press('q') },
        { at: now + 5000, step: () => mark('wash') },
      ];
      return;
    }

    const decision = explorer.next(state);
    if (!decision) return;
    if ('walk' in decision) {
      r.walkTo(decision.walk.x, decision.walk.y);
      return;
    }
    const action = decision.act;
    // The moment worth a picture is a hostile close by in the light, before the blows land.
    const threat = state.floors[state.depth]!.monsters.some(
      (m) =>
        !m.tame &&
        !m.peaceful &&
        Math.max(Math.abs(m.x - hero.x), Math.abs(m.y - hero.y)) <= 2 &&
        visibleTiles(state).has(m.y * 80 + m.x),
    );
    if (threat && !seenFight) {
      seenFight = true;
      mark('fight');
    }
    // Eyes at the edge of the light: a hostile seen three or more tiles away.
    const ring = fieldOfView(state.floors[state.depth]!, hero, lanternRadius(hero.oil) + 2);
    const watcher = state.floors[state.depth]!.monsters.some(
      (m) =>
        !m.tame &&
        !m.peaceful &&
        !m.asleep &&
        Math.max(Math.abs(m.x - hero.x), Math.abs(m.y - hero.y)) >= 3 &&
        ring.has(m.y * 80 + m.x),
    );
    if (watcher && !seenEyes) {
      seenEyes = true;
      mark('eyes');
    }
    if (action.type === 'descend') note(`down from floor ${state.depth}`);
    r.perform(action);
  }

  const pilot: Autopilot = {
    log,
    moment: null,
    start() {
      window.clearInterval(timer);
      timer = window.setInterval(think, 90);
    },
    stop() {
      window.clearInterval(timer);
    },
  };
  return pilot;
}
