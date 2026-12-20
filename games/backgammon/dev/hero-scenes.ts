import '../src/ui/homeward.css';
import { pipCount, type Position, positionFrom } from '../src/engine/board';
import { noteOnRivalPlay } from '../src/engine/coach';
import { applySteps, type Step } from '../src/engine/moves';
import { checkerSpot, diceArea } from '../src/render/layout';
import { lookFor } from '../src/render/look';
import { emptyScene, type Scene, TableView } from '../src/render/scene';
import { restingPose, simulateThrow, type Throw } from '../src/render/dice';
import { Hud, type HudState } from '../src/ui/hud';

/**
 * The three hero frames, staged with the real board, checkers, dice and panels: a mid-game
 * turn with a checker in hand, its legal targets lit and the Coach's note; the dice in the air
 * over the board; and the last checker coming home.
 */

export interface SceneOptions {
  dark: boolean;
  live: boolean;
  time: number;
  params: URLSearchParams;
}

export const SCENE_NAMES = ['hero-play', 'hero-roll', 'hero-home'];

interface Staging {
  scene: (view: TableView, time: number) => Scene;
  hud: (view: TableView) => HudState;
}

const step = (from: number, to: number, die: number, hit = false): Step => ({ from, to, die, hit });

/** A resting pair of dice, laid out on the side's half of the board. */
function restingThrow(view: TableView, values: [number, number], side: 0 | 1): Throw {
  const area = diceArea(view.layout, side);
  const size = view.layout.unit * 0.7;
  const first = restingPose(area.x + area.w * 0.36, area.y + area.h * 0.42, size, values[0], 0.32);
  const second = restingPose(area.x + area.w * 0.6, area.y + area.h * 0.6, size, values[1], -0.5);
  return {
    frames: [[first.frame], [second.frame]],
    impacts: [],
    labelTurn: [first.labelTurn, second.labelTurn],
    values,
    size,
  };
}

function play(dark: boolean): Staging {
  const look = lookFor(dark);
  // Seven turns in: you have made your 4- and 5-points, and the rival has just run a back
  // checker 24-21-15 with a 6-3, leaving it alone on your 10-point.
  const before = positionFrom(
    { 24: 2, 13: 4, 7: 2, 6: 3, 5: 2, 4: 2 },
    { 24: 2, 13: 2, 8: 3, 7: 2, 6: 4, 5: 2 },
  );
  const rivalSteps = [step(24, 21, 3), step(21, 15, 6)];
  const position: Position = applySteps(before, 1, rivalSteps);
  const note = noteOnRivalPlay(before, position, 1, rivalSteps, 'Champion');
  let roll: Throw | null = null;
  return {
    scene: (view, time) => {
      roll ??= restingThrow(view, [5, 3], 0);
      const layout = view.layout;
      const from = checkerSpot(layout, 0, 13, 3, 4);
      return {
        ...emptyScene(look, position),
        time,
        lifted: [{ side: 0, point: 13, count: 1 }],
        movers: [
          { side: 0, x: from.x + layout.unit * 0.7, y: from.y + layout.unit * 1.1, lift: 1 },
        ],
        selected: { side: 0, point: 13 },
        targets: [
          { point: 10, label: '3', hits: true },
          { point: 8, label: '5' },
          { point: 5, label: '3+5' },
        ],
        dice: { roll, side: 0, time: 10, used: [false, false] },
        cube: { value: 1, owner: null, offer: 0 },
      };
    },
    hud: () => ({
      rival: {
        name: 'Champion',
        role: 'Reads the board ahead',
        pips: pipCount(position.sides[1]),
        onTurn: false,
      },
      you: {
        name: 'You',
        role: 'To play 5 and 3',
        pips: pipCount(position.sides[0]),
        onTurn: true,
      },
      coach: { on: true, askable: true, ...note },
      log: [
        { who: 'Champion', dice: '3-1', move: '8-5, 6-5', mine: false },
        { who: 'You', dice: '6-1', move: '13-7, 8-7', mine: true },
        { who: 'Champion', dice: '6-4', move: '13-7, 13-9', mine: false },
        { who: 'You', dice: '4-2', move: '8-4, 6-4', mine: true },
        { who: 'Champion', dice: '5-2', move: '13-8, 9-7', mine: false },
        { who: 'You', dice: '3-1', move: '8-5, 6-5', mine: true },
        { who: 'Champion', dice: '6-3', move: '24-21-15', mine: false },
      ],
      notation: { text: '13/', visible: true, hints: ['13/3', '13/5', '13/35'] },
      actions: [
        { id: 'undo', label: 'Undo', key: 'Z', reason: 'Nothing moved yet' },
        {
          id: 'confirm',
          label: 'Confirm',
          key: 'Enter',
          primary: true,
          reason: 'Play your 5 and 3 first',
        },
      ],
      pad: {
        title: 'Match to 5',
        rows: [
          { name: 'You', score: 2 },
          { name: 'Champion', score: 1 },
        ],
        note: 'Cube in the middle',
      },
      callout: null,
    }),
  };
}

function rolling(dark: boolean, seed: string): Staging {
  const look = lookFor(dark);
  const position = positionFrom(
    { 24: 1, 21: 1, 13: 4, 8: 2, 6: 4, 5: 2, 4: 1 },
    { 24: 2, 13: 4, 8: 3, 7: 2, 6: 3, 3: 1 },
  );
  let roll: Throw | null = null;
  return {
    scene: (view, time) => {
      const area = diceArea(view.layout, 0);
      roll ??= simulateThrow([6, 4], area, view.layout.unit * 0.7, 'bottom', seed);
      return {
        ...emptyScene(look, position),
        time,
        dice: { roll, side: 0, time, used: [false, false] },
        cube: { value: 2, owner: 0, offer: 0 },
      };
    },
    hud: () => ({
      rival: {
        name: 'Strategist',
        role: 'Weighs every idea',
        pips: pipCount(position.sides[1]),
        onTurn: false,
      },
      you: { name: 'You', role: 'Rolling…', pips: pipCount(position.sides[0]), onTurn: true },
      coach: {
        on: true,
        askable: false,
        lead: 'Strategist plays 8‑3, 6‑3.',
        detail:
          'It leaves a blot on your rival’s 3‑point, but your checker on 24 would need an exact 3 to hit it.',
        facts: [
          { text: 'Pips 128 v 125', tone: 'plain' },
          { text: 'Escape 22/36', tone: 'good' },
        ],
      },
      log: [
        { who: 'You', dice: '5-5', move: '13-3, 13-3', mine: true },
        { who: 'Strategist', dice: '4-1', move: '24-20, 6-5', mine: false },
        { who: 'You', dice: '6-2', move: '24-18-16', mine: true },
        { who: 'Strategist', dice: '3-3', move: '13-7, 8-5', mine: false },
        { who: 'You', dice: '4-3', move: '16-12-9', mine: true },
        { who: 'Strategist', dice: '5-3', move: '8-3, 6-3', mine: false },
      ],
      notation: { text: '', visible: true, hints: [] },
      actions: [
        { id: 'double', label: 'Double', key: 'D', reason: 'The dice are already rolling' },
        {
          id: 'roll',
          label: 'Roll',
          key: 'Space',
          primary: true,
          reason: 'The dice are rolling',
        },
      ],
      pad: {
        title: 'Match to 7',
        rows: [
          { name: 'You', score: 3 },
          { name: 'Strategist', score: 4 },
        ],
        note: 'Cube at 2, yours',
      },
      callout: null,
    }),
  };
}

function home(dark: boolean): Staging {
  const look = lookFor(dark);
  // Your last checker is on its way into the tray; the rival has not borne one off: a gammon.
  const position = positionFrom({}, { 24: 1, 20: 2, 13: 3, 8: 2, 6: 4, 5: 3 });
  const shown: Position = { sides: [position.sides[0].slice(), position.sides[1]] };
  return {
    scene: (view, time) => {
      const layout = view.layout;
      const slot = checkerSpot(layout, 0, 0, 14, 15);
      const start = checkerSpot(layout, 0, 2, 0, 1);
      // The last checker arcs from the 2-point up over the divider and down into the tray.
      const arc = (t: number) => ({
        x: start.x + (slot.x - start.x) * t,
        y: start.y + (slot.y - start.y) * t - Math.sin(Math.PI * t) * layout.unit * 2.6,
      });
      const at = arc(0.72);
      return {
        ...emptyScene(look, shown),
        time,
        lifted: [{ side: 0, point: 0, count: 1 }],
        movers: [
          {
            side: 0,
            x: at.x,
            y: at.y,
            lift: 0.7,
            trail: [0.08, 0.18, 0.28, 0.38, 0.48, 0.58, 0.66].map(arc),
          },
        ],
        wave: 0.62,
        wobble: 1,
        cascade: 0.5,
        cube: { value: 2, owner: 1, offer: 0 },
      };
    },
    hud: (view) => {
      const layout = view.layout;
      const sheet = view.sheet;
      return {
        rival: {
          name: 'Gamekeeper',
          role: 'The 1980 program',
          pips: pipCount(position.sides[1]),
          onTurn: false,
        },
        you: { name: 'You', role: 'All fifteen home', pips: 0, onTurn: true },
        coach: {
          on: true,
          askable: false,
          lead: 'All fifteen home and off!',
          detail: 'Gamekeeper never bore a checker off: a gammon, worth twice the cube.',
          facts: [
            { text: 'Gammon', tone: 'good' },
            { text: 'Cube 2 × 2 = 4 points', tone: 'good' },
          ],
        },
        log: [
          { who: 'You', dice: '6-4', move: '6-h, 4-h', mine: true },
          { who: 'Gamekeeper', dice: '2-1', move: '20-18, 19-18', mine: false },
          { who: 'You', dice: '5-3', move: '5-h, 3-h', mine: true },
          { who: 'Gamekeeper', dice: '6-6', move: 'no move', mine: false },
          { who: 'You', dice: '4-2', move: '4-h, 2-h', mine: true },
          { who: 'Gamekeeper', dice: '5-1', move: '13-8, 6-5', mine: false },
          { who: 'You', dice: '3-1', move: '1-h, 1-h', mine: true },
        ],
        notation: { text: '', visible: false, hints: [] },
        actions: [],
        pad: {
          title: 'Match to 5',
          rows: [
            { name: 'You', score: 5 },
            { name: 'Gamekeeper', score: 2 },
          ],
          note: 'Match won',
        },
        callout: {
          text: 'Home!',
          detail: 'Gammon — 4 points',
          x: (layout.leftField.x + layout.leftField.w / 2 - sheet.x) / sheet.scale,
          y: (layout.midY - sheet.y) / sheet.scale,
        },
      };
    },
  };
}

function stagingFor(name: string, dark: boolean, params: URLSearchParams): Staging {
  if (name === 'hero-roll') return rolling(dark, params.get('seed') ?? 'hero-throw-3');
  if (name === 'hero-home') return home(dark);
  return play(dark);
}

export async function stageScene(
  host: HTMLElement,
  name: string,
  options: SceneOptions,
): Promise<void> {
  const app = document.createElement('div');
  app.className = 'hw-app';
  app.dataset.look = options.dark ? 'study' : 'cafe';
  host.append(app);
  const view = new TableView(app);
  const sheetElement = document.createElement('div');
  sheetElement.className = 'hw-sheet';
  app.append(sheetElement);
  const hud = new Hud(sheetElement, () => undefined);
  const staging = stagingFor(name, options.dark, options.params);
  const place = () => {
    const sheet = view.sheet;
    sheetElement.style.transform = `translate(${sheet.x}px, ${sheet.y}px) scale(${sheet.scale})`;
  };
  place();
  hud.update(staging.hud(view));
  if (options.live) {
    const started = performance.now();
    const frame = () => {
      const time = (performance.now() - started) / 1000;
      view.render(staging.scene(view, options.time + time));
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  } else {
    view.render(staging.scene(view, options.time));
  }
  await new Promise((resolve) => requestAnimationFrame(resolve));
}
