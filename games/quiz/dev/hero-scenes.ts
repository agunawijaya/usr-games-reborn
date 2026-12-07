import '../src/ui/quiz.css';
import type { HostPose } from '../src/render/host';
import { lookFor, type StudioLook } from '../src/render/look';
import type { PodiumState } from '../src/render/set-pieces';
import { PARTY_LAYOUT, SOLO_LAYOUT, type StageLayout } from '../src/render/sheet';
import { type StageScene, StageView } from '../src/render/stage-view';
import { drawnFlagCodes, flagSvg } from '../src/render/flags';
import { paintHost } from '../src/render/host';
import { FlipBoard } from '../src/ui/board';
import { CategorySign } from '../src/ui/flaps';
import { applyVariables, lookVariables } from '../src/ui/look-vars';
import { AnswerScreen, SpeechBubble } from '../src/ui/panels';

/**
 * The hero frames for the owner's checkpoint, staged with the real studio, board and panels: a
 * Classic question being typed, the flip that reverses the direction, and a Party round with four
 * podiums. `host-closeup` draws Ray large in every pose to check the figure holds together.
 */

export const SCENE_NAMES = ['hero-classic', 'hero-flip', 'hero-party', 'host-closeup', 'flags'];

export interface SceneOptions {
  readonly dark: boolean;
  readonly live: boolean;
  readonly time: number;
}

type HostLine = Omit<HostPose, 'x' | 'y' | 'scale'>;

const RAY_ASKING: HostLine = {
  expression: 'wry',
  blink: 0,
  glance: 0.7,
  tilt: -0.05,
  right: { upper: 0.16, fore: -1.95, hand: 'cards', reach: 0.6 },
  left: { upper: 0.17, fore: -2.16, hand: 'fist', reach: 0.58 },
  mic: 'left',
  cards: 'right',
  breath: 0.2,
};

const RAY_FLIPPING: HostLine = {
  expression: 'surprised',
  blink: 0,
  glance: 0.8,
  tilt: -0.06,
  right: { upper: 2.5, fore: 2.92, hand: 'point', reach: 0.95 },
  left: { upper: 0.16, fore: -1.95, hand: 'cards', reach: 0.6 },
  mic: null,
  cards: 'left',
  breath: 0.5,
};

const RAY_HOSTING: HostLine = {
  expression: 'warm',
  blink: 0,
  glance: 1,
  tilt: 0.04,
  right: { upper: 0.17, fore: -2.16, hand: 'fist', reach: 0.58 },
  left: { upper: 0.6, fore: 0.82, hand: 'open', twist: -0.2 },
  mic: 'right',
  cards: null,
  breath: 0.7,
};

const RAY_CLAPPING: HostLine = {
  expression: 'delighted',
  blink: 0,
  glance: 0,
  tilt: 0,
  right: { upper: 0.28, fore: -2.35, hand: 'clap', reach: 0.6, twist: 0.5 },
  left: { upper: 0.28, fore: -2.35, hand: 'clap', reach: 0.6, twist: -0.5 },
  mic: null,
  cards: null,
  breath: 0.3,
};

const RAY_DEADPAN: HostLine = { ...RAY_ASKING, expression: 'deadpan', glance: -0.4, tilt: 0.06 };

export async function stageScene(
  app: HTMLElement,
  name: string,
  options: SceneOptions,
): Promise<void> {
  if (name === 'host-closeup') return closeup(app, options);
  if (name === 'flags') return flagSheet(app);
  const look = lookFor(options.dark);
  const layout = name === 'hero-party' ? PARTY_LAYOUT : SOLO_LAYOUT;
  const view = new StageView(app);
  applyVariables(view.element, lookVariables(look));
  const staging = STAGINGS[name]!(look, layout, view);
  const draw = (time: number) => {
    view.render(staging.scene(time));
    staging.frame?.(time);
  };
  window.addEventListener('resize', () => {
    view.resize();
    draw(options.time);
  });
  if (!options.live) {
    draw(options.time);
    return;
  }
  const start = performance.now() - options.time * 1000;
  const tick = (now: number) => {
    draw((now - start) / 1000);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

interface Staging {
  scene: (time: number) => StageScene;
  frame?: (time: number) => void;
}

const STAGINGS: Record<
  string,
  (look: StudioLook, layout: StageLayout, view: StageView) => Staging
> = {
  'hero-classic': (look, layout, view) => {
    const sign = new CategorySign(layout.header);
    sign.set('Country', 'Capital');
    const board = new FlipBoard(layout.board);
    board.write(0, {
      subject: 'Capitals of Europe',
      counter: '7 / 20',
      askLabel: 'Country',
      prompt: 'Iceland',
      flag: 'is',
      answerLabel: 'Capital',
    });
    board.setRotation(0);
    const answer = new AnswerScreen(layout.deskScreen!);
    answer.setLabel('Capital');
    answer.setHints([
      { key: 'Enter', text: 'answer' },
      { key: 'Enter', text: 'on empty shows it' },
      { key: 'F', text: 'flip it' },
    ]);
    answer.input.value = 'Reykjav';
    answer.input.setSelectionRange(7, 7);
    answer.showCaret(true);
    const bubble = new SpeechBubble(layout.bubble);
    bubble.say('Seven down. Mind the accent — or don’t, I’m forgiving.', 62);
    view.sheet.append(sign.element, board.element, answer.element, bubble.element);
    return {
      scene: (time) => ({
        look,
        layout,
        time,
        host: { ...RAY_ASKING, breath: time * 0.25 },
        podiums: [player('YOU', look.players[0]!, '06', true, 'Question 7 of 20', 3)],
        chase: 0,
        cheer: 0,
        beamTargets: [
          { x: 290, y: 500 },
          { x: 960, y: 400 },
          { x: 1660, y: 640 },
        ],
        reducedMotion: false,
      }),
      frame: (time) => board.lightBulbs(time, 0),
    };
  },
  'hero-flip': (look, layout, view) => {
    const sign = new CategorySign(layout.header);
    sign.set('Element', 'Symbol');
    sign.change('Symbol', 'Element');
    sign.render({ t: 0.52 });
    const board = new FlipBoard(layout.board);
    board.write(0, {
      subject: 'Elements',
      counter: '12 / 20',
      askLabel: 'Element',
      prompt: 'Iron',
      answerLabel: 'Symbol',
    });
    board.write(1, {
      subject: 'Elements',
      counter: '12 / 20',
      askLabel: 'Symbol',
      prompt: 'Fe',
      answerLabel: 'Element',
    });
    board.setRotation(138);
    const answer = new AnswerScreen(layout.deskScreen!);
    answer.setLabel('Element');
    answer.setHints([
      { key: 'Enter', text: 'answer' },
      { key: 'Enter', text: 'on empty shows it' },
      { key: 'F', text: 'flip it' },
    ]);
    const bubble = new SpeechBubble({ ...layout.bubble, width: 340 });
    bubble.say('Other way round!', 50);
    view.sheet.append(sign.element, board.element, answer.element, bubble.element);
    return {
      scene: (time) => ({
        look,
        layout,
        time,
        host: { ...RAY_FLIPPING, breath: time * 0.25 },
        podiums: [player('YOU', look.players[0]!, '11', true, 'Question 12 of 20', 5)],
        chase: 1,
        cheer: 0.55,
        swoosh: 0.6,
        beamTargets: [
          { x: 820, y: 380 },
          { x: 960, y: 360 },
          { x: 1100, y: 380 },
        ],
        reducedMotion: false,
      }),
      frame: (time) => board.lightBulbs(time, 1),
    };
  },
  'hero-party': (look, layout, view) => {
    const sign = new CategorySign(layout.header);
    sign.set('Animal', 'Young');
    const board = new FlipBoard(layout.board);
    board.write(0, {
      subject: 'Baby animals',
      counter: 'Round 3 · Priya',
      askLabel: 'Animal',
      prompt: 'Kangaroo',
      answerLabel: 'Young',
      options: [
        { key: '1', text: 'Cub' },
        { key: '2', text: 'Joey' },
        { key: '3', text: 'Kid' },
        { key: '4', text: 'Leveret' },
      ],
    });
    board.setRotation(0);
    const bubble = new SpeechBubble(layout.bubble);
    bubble.say('Priya, the floor is yours. No pressure. Some pressure.', 66);
    view.sheet.append(sign.element, board.element, bubble.element);
    return {
      scene: (time) => ({
        look,
        layout,
        time,
        host: { ...RAY_HOSTING, breath: time * 0.25 },
        podiums: [
          player('MIA', look.players[0]!, '340', false),
          player('THEO', look.players[1]!, '260', false),
          { ...player('PRIYA', look.players[2]!, '420', true), turnTag: '▶ YOUR TURN' },
          player('JUNO', look.players[3]!, '180', false),
        ],
        chase: 0,
        cheer: 0.15,
        beamTargets: [
          { x: 230, y: 520 },
          { x: 960, y: 380 },
          { x: 1221, y: 700 },
        ],
        reducedMotion: false,
      }),
      frame: (time) => board.lightBulbs(time, 0),
    };
  },
};

function player(
  name: string,
  colour: string,
  score: string,
  active: boolean,
  caption?: string,
  streak?: number,
): PodiumState {
  return { name, colour, score, active, caption, streak };
}

/** Ray, large, in each pose, on a plain backdrop of the show's wall colour. */
function closeup(app: HTMLElement, options: SceneOptions): void {
  const look = lookFor(options.dark);
  const canvas = document.createElement('canvas');
  canvas.width = 1920;
  canvas.height = 1080;
  canvas.style.cssText = 'width:100%;height:100%;display:block';
  app.append(canvas);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = look.wall.bottom;
  ctx.fillRect(0, 0, 1920, 1080);
  const poses = [RAY_ASKING, RAY_FLIPPING, RAY_HOSTING, RAY_CLAPPING, RAY_DEADPAN];
  poses.forEach((pose, i) => {
    paintHost(ctx, look, { ...pose, x: 200 + i * 380, y: 560, scale: 1.45 });
  });
}

/** Every flag the game draws, with its code, for checking them side by side. */
function flagSheet(app: HTMLElement): void {
  app.style.cssText =
    'display:grid;grid-template-columns:repeat(14,1fr);gap:10px 8px;padding:14px;background:#eef0f4;font:600 13px system-ui;color:#222;align-content:start';
  for (const code of drawnFlagCodes()) {
    const cell = document.createElement('figure');
    cell.style.cssText = 'margin:0;display:flex;flex-direction:column;align-items:center;gap:3px';
    cell.innerHTML = `${flagSvg(code, code, '') ?? ''}<figcaption>${code}</figcaption>`;
    const svg = cell.querySelector('svg');
    if (svg) svg.style.cssText += ';height:62px;max-width:124px;box-shadow:0 0 0 1px #0003';
    app.append(cell);
  }
}
