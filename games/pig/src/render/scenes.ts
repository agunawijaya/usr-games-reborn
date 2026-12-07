import type { ObjectId, Speaker } from '../engine/gossip/types';
import { type AnimalMood, type AnimalName, drawAnimal } from './characters/animals';
import { drawFarmerPeek, type FarmerMood } from './characters/farmer';
import { drawPiglet, NEUTRAL, type PigletMood, type PigletName } from './characters/piglet';
import {
  type DieFrame,
  type DieLook,
  drawDie,
  drawDieShadow,
  poseAt,
  restingPose,
  type Throw,
} from './dice';
import { BARN_DOORS, drawDoorAjar, paintBale } from './farm';
import type { Look } from './look';
import { type Ctx, groundShadow, mix, roundedRect, withAlpha } from './paint';
import {
  type ChalkRow,
  drawChalkboard,
  drawHayHeap,
  drawHiddenBoots,
  drawHiddenBucket,
  drawHiddenHat,
  drawHiddenScarf,
  drawSign,
  drawStrawConfetti,
  drawTroughBack,
  drawTroughFront,
  type TroughBox,
} from './props';
import { drawBubble, drawHopTrail, drawTile, type Tile, TILE_SIZE } from './words';
import { createRng } from '@usr-games/kit';

/**
 * Every screen's farmyard, composed from the farm's props and cast: the game menu, Eavesdrop by
 * the barn, the Decode and Encode sign with its hopping tiles, Secret Notes, and the dice game
 * round the feed trough. Each takes a small description of the moment ("Truffle is whispering,
 * 60 % said, the farmer leaning half out") and draws it on the 1920 × 1080 sheet. Positions are
 * the ones the owner approved in the hero frames.
 */

export type SceneDraw = (ctx: Ctx, look: Look, time: number, still: boolean) => void;

const ease = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (t: number) => Math.max(0, Math.min(1, t));

// —— shared pieces ——

function bystanderHen(
  ctx: Ctx,
  look: Look,
  time: number,
  still: boolean,
  x: number,
  y: number,
  mood: AnimalMood = 'excited',
): void {
  drawAnimal(ctx, {
    name: 'hen',
    x,
    y,
    size: 120,
    facing: -1,
    mood,
    night: look.dark,
    time,
    still,
  });
}

function piglet(
  ctx: Ctx,
  look: Look,
  time: number,
  still: boolean,
  name: PigletName,
  x: number,
  y: number,
  size: number,
  facing: 1 | -1,
  mood: Partial<PigletMood>,
): void {
  drawPiglet(ctx, {
    name,
    x,
    y,
    size,
    facing,
    mood: { ...NEUTRAL, ...mood },
    night: look.dark,
    time,
    still,
  });
}

export function drawHidden(ctx: Ctx, look: Look, object: ObjectId, x: number, y: number): void {
  if (object === 'boots') drawHiddenBoots(ctx, look, x, y);
  else if (object === 'hat') drawHiddenHat(ctx, look, x, y);
  else if (object === 'bucket') drawHiddenBucket(ctx, look, x, y);
  else drawHiddenScarf(ctx, look, x, y);
}

// —— the game menu ——

export type MenuGame = 'latin' | 'dice';

/**
 * Behind the game menu, on the right of the sheet (the menu panel covers the left): for Pig
 * Latin the two piglets gossiping on their bales with the farmer at the door; for the dice game
 * the trough with a die in it and the farm animals waiting their turn.
 */
export function titleScene(game: MenuGame): SceneDraw {
  return (ctx, look, time, still) => {
    if (game === 'latin') {
      drawDoorAjar(ctx, look, 30);
      drawFarmerPeek(ctx, look, {
        edgeX: BARN_DOORS.middle,
        floorY: BARN_DOORS.top + BARN_DOORS.height,
        gap: 30,
        lean: 0.15 + (still ? 0 : (Math.sin(time * 0.6) + 1) * 0.12),
        mood: 'sneaky',
        missing: null,
        time,
        still,
      });
      bystanderHen(ctx, look, time, still, 1720, 860, 'calm');
      const rng = createRng('title-bales');
      paintBale(ctx, look, 880, 860, 230, 108, rng);
      paintBale(ctx, look, 1220, 872, 222, 102, rng);
      // Truffle whispers and Pip giggles, by turns.
      const truffleTalks = still || Math.floor(time / 3.2) % 2 === 0;
      piglet(ctx, look, time, still, 'truffle', 990, 866, 290, 1, {
        pose: truffleTalks ? 'whisper' : 'sit',
        lids: truffleTalks ? 0.42 : 0,
        mouth: truffleTalks ? 'o' : 'smile',
        look: 1,
        blush: 0.45,
      });
      piglet(ctx, look, time, still, 'pip', 1330, 876, 280, -1, {
        pose: truffleTalks ? 'lean' : 'sit',
        eyes: truffleTalks ? 'wide' : 'happy',
        mouth: truffleTalks ? 'o' : 'giggle',
        brows: truffleTalks ? 'up' : 'none',
        look: 0.9,
        blush: truffleTalks ? 0.5 : 0.8,
      });
      drawBubble(
        ctx,
        look,
        {
          text: 'Ellohay! Anway ouyay eakspay igpay?',
          tail: { x: 1150, y: 612 },
          x: 1210,
          y: 400,
          maxWidth: 560,
          whisper: true,
          reveal: still ? 1 : clamp01(((time % 6.4) / 6.4) * 1.6),
        },
        time,
        still,
      );
      return;
    }
    const box: TroughBox = { x: 900, y: 860, w: 620, h: 116, depth: 74 };
    drawAnimal(ctx, animalAt('goat', 1000, 846, 300, 1, 'smug', look, time, still));
    drawAnimal(ctx, animalAt('cow', 1200, 826, 310, 1, 'calm', look, time, still));
    drawAnimal(ctx, animalAt('fox', 1420, 840, 280, -1, 'smug', look, time, still));
    drawTroughBack(ctx, look, box);
    const rest = restingPose(1180, box.y - 30, DIE_SIZE, 6, 0.35);
    drawResting(ctx, look, rest.frame, rest.labelTurn);
    drawTroughFront(ctx, look, box);
    bystanderHen(ctx, look, time, still, 1680, 940, 'calm');
  };
}

function animalAt(
  name: AnimalName,
  x: number,
  y: number,
  size: number,
  facing: 1 | -1,
  mood: AnimalMood,
  look: Look,
  time: number,
  still: boolean,
) {
  return { name, x, y, size, facing, mood, night: look.dark, time, still };
}

// —— Eavesdrop ——

export interface EavesdropView {
  /** Who is whispering now (or who spoke last), and the line on screen. */
  speaker: Speaker;
  bubble: { text: string; reveal: number; opacity: number } | null;
  /** 0 hidden … 1 head and shoulder out. */
  farmerLean: number;
  farmerMood: FarmerMood;
  missing: ObjectId;
  /** The piglets' faces between lines: 'gossip' while talking, 'quiz' while the player answers. */
  phase: 'gossip' | 'quiz' | 'caught' | 'missed';
  /** 0–1: the piglets blush when the farmer finally hears it. */
  blush: number;
  /** The farmer's own line, when he has heard the secret. */
  farmerSays: string | null;
}

/** The speech-bubble tail targets: each piglet's snout in the approved layout. */
const MOUTHS: Record<Speaker, { x: number; y: number }> = {
  truffle: { x: 700, y: 552 },
  pip: { x: 760, y: 590 },
};

export function drawEavesdrop(
  ctx: Ctx,
  look: Look,
  time: number,
  still: boolean,
  view: EavesdropView,
): void {
  drawDoorAjar(ctx, look, 44);
  drawFarmerPeek(ctx, look, {
    edgeX: BARN_DOORS.middle,
    floorY: BARN_DOORS.top + BARN_DOORS.height,
    gap: 44,
    lean: view.farmerLean,
    mood: view.farmerMood,
    missing: view.missing,
    time,
    still,
  });
  bystanderHen(ctx, look, time, still, 1270, 748);
  const rng = createRng('eavesdrop-bales');
  drawHayHeap(ctx, look, 1080, 778);
  drawHidden(ctx, look, view.missing, 1050, 778);
  paintBale(ctx, look, 400, 806, 240, 112, rng);
  paintBale(ctx, look, 790, 818, 232, 106, rng);

  const talking = view.phase === 'gossip' && view.bubble !== null;
  const truffleTalks = talking && view.speaker === 'truffle';
  const pipTalks = talking && view.speaker === 'pip';
  const shy = view.blush > 0.3;
  const quiz = view.phase === 'quiz';
  piglet(ctx, look, time, still, 'truffle', 520, 812, 310, 1, {
    pose: truffleTalks ? 'whisper' : pipTalks ? 'lean' : 'sit',
    lids: truffleTalks ? 0.42 : quiz ? 0.3 : 0,
    eyes: shy ? 'happy' : view.phase === 'missed' ? 'happy' : 'open',
    mouth: truffleTalks ? 'o' : shy ? 'giggle' : quiz ? 'smile' : 'flat',
    look: quiz ? 0.2 : 1,
    blush: 0.45 + view.blush * 0.55,
    tilt: truffleTalks ? 0.05 : 0,
    brows: view.phase === 'missed' ? 'down' : 'none',
  });
  piglet(ctx, look, time, still, 'pip', 912, 824, 300, -1, {
    pose: pipTalks ? 'whisper' : truffleTalks ? 'lean' : 'sit',
    eyes: shy ? 'happy' : truffleTalks ? 'wide' : 'open',
    mouth: pipTalks ? 'o' : truffleTalks ? 'o' : shy ? 'giggle' : 'smile',
    brows: truffleTalks ? 'up' : 'none',
    look: quiz ? 0.2 : 0.9,
    blush: 0.5 + view.blush * 0.5,
  });
  if (view.bubble) {
    drawBubble(
      ctx,
      look,
      {
        text: view.bubble.text,
        tail: MOUTHS[view.speaker],
        x: 790,
        y: 300,
        maxWidth: 760,
        whisper: true,
        reveal: view.bubble.reveal,
        opacity: view.bubble.opacity,
        label: view.speaker === 'truffle' ? 'Truffle' : 'Pip',
      },
      time,
      still,
    );
  }
  if (view.farmerSays) {
    drawBubble(
      ctx,
      look,
      {
        text: view.farmerSays,
        tail: { x: BARN_DOORS.middle - 40, y: BARN_DOORS.top + 20 },
        x: 1440,
        y: 300,
        maxWidth: 520,
        whisper: false,
        reveal: 1,
        label: 'The farmer',
      },
      time,
      still,
    );
  }
}

// —— Decode and Encode ——

/** One word on the sign: the letters that stay, the ones that travel and the ending. */
export interface SignWord {
  rest: string;
  moved: string;
  suffix: string;
}

export interface DrillView {
  words: readonly SignWord[];
  /** 'decode' shows Pig Latin turning into English; 'encode' English into Pig Latin. */
  direction: 'decode' | 'encode';
  /** 0 the starting form … 1 the finished one. */
  hop: number;
  mood: 'thinking' | 'right' | 'wrong';
  /** When the "ay" landed, for the squeak mark (seconds of scene time), or null. */
  squeakAt: number | null;
}

const SIGN = { x: 470, y: 230, w: 980, h: 250 };

interface Slot {
  letter: string;
  role: 'rest' | 'moved' | 'suffix';
  /** Order within its role, for staggering the hops. */
  order: number;
}

function layoutWord(word: SignWord, form: 'pig' | 'english'): Slot[] {
  const slots = (text: string, role: Slot['role']) =>
    [...text.toUpperCase()].map((letter, order) => ({ letter, role, order }));
  return form === 'english'
    ? [...slots(word.moved, 'moved'), ...slots(word.rest, 'rest')]
    : [...slots(word.rest, 'rest'), ...slots(word.moved, 'moved'), ...slots(word.suffix, 'suffix')];
}

/**
 * Where each tile sits in a form of the phrase, centred on the sign, sized so the longer form
 * fits. Returns the x of every slot, keyed by word, role and order.
 */
function placeForm(
  words: readonly SignWord[],
  form: 'pig' | 'english',
  size: number,
): Map<string, number> {
  const step = size * 1.06;
  const gap = size * 0.5;
  const lengths = words.map((w) => layoutWord(w, form).length);
  const total = lengths.reduce((sum, n) => sum + n * step, 0) + gap * (words.length - 1);
  let x = SIGN.x + SIGN.w / 2 - total / 2 + step / 2;
  const places = new Map<string, number>();
  words.forEach((word, w) => {
    for (const slot of layoutWord(word, form)) {
      places.set(`${w}:${slot.role}:${slot.order}`, x);
      x += step;
    }
    x += gap;
  });
  return places;
}

export function drawDrill(
  ctx: Ctx,
  look: Look,
  time: number,
  still: boolean,
  view: DrillView,
): void {
  bystanderHen(ctx, look, time, still, 1200, 742);
  drawSign(ctx, look, SIGN.x, SIGN.y, SIGN.w, SIGN.h);
  const happy = view.mood === 'right';
  const sad = view.mood === 'wrong';
  piglet(ctx, look, time, still, 'truffle', 250, 872, 270, 1, {
    eyes: happy ? 'happy' : 'open',
    mouth: happy ? 'giggle' : sad ? 'o' : 'smile',
    blush: happy ? 0.8 : 0.4,
    brows: sad ? 'worried' : 'none',
    look: 1,
  });
  piglet(ctx, look, time, still, 'pip', 1620, 1000, 300, -1, {
    pose: happy ? 'cheer' : view.mood === 'thinking' ? 'lean' : 'sit',
    eyes: happy ? 'happy' : 'open',
    mouth: happy ? 'grin' : sad ? 'flat' : 'smile',
    brows: sad ? 'worried' : view.mood === 'thinking' ? 'up' : 'none',
    blush: happy ? 0.6 : 0.4,
    look: 0.9,
  });
  drawTiles(ctx, look, time, view);
}

function drawTiles(ctx: Ctx, look: Look, time: number, view: DrillView): void {
  const pigLength = Math.max(
    view.words.reduce((n, w) => n + layoutWord(w, 'pig').length, 0) + (view.words.length - 1) * 0.5,
    1,
  );
  const size = Math.min(TILE_SIZE * 0.95, (SIGN.w - 80) / (pigLength * 1.06));
  const pig = placeForm(view.words, 'pig', size);
  const english = placeForm(view.words, 'english', size);
  const decoding = view.direction === 'decode';
  const from = decoding ? pig : english;
  const to = decoding ? english : pig;
  const base = SIGN.y + SIGN.h / 2 - 10;
  const hop = clamp01(view.hop);
  const tiles: Tile[] = [];
  const trail = look.dark ? 'rgba(255, 171, 122, 0.55)' : 'rgba(224, 97, 46, 0.45)';
  view.words.forEach((word, w) => {
    for (const slot of layoutWord(word, 'pig')) {
      const key = `${w}:${slot.role}:${slot.order}`;
      if (slot.role === 'suffix') {
        // Decoding, the ending tumbles off the sign; encoding, it drops in at the end with a squeak.
        const x = pig.get(key)!;
        const t = decoding ? clamp01((hop - 0.1) * 1.4) : clamp01((hop - 0.55) / 0.45);
        const y = decoding ? base + t * t * 420 : base - (1 - ease(t)) * 260;
        tiles.push({
          letter: slot.letter,
          x: decoding ? x + 40 * t + slot.order * 30 * t : x,
          y,
          lift: 0,
          spin: decoding ? t * (1.6 + slot.order) : (1 - t) * 0.6,
          fading: decoding ? Math.min(0.6, t * 0.7) : t === 0 ? 1 : 0,
          highlight: 'suffix',
        });
        continue;
      }
      const start = from.get(key)!;
      const end = to.get(key)!;
      if (slot.role === 'rest') {
        tiles.push({
          letter: slot.letter,
          x: start + (end - start) * ease(hop),
          y: base,
          lift: 0,
          spin: 0,
          fading: 0,
          highlight: 'stays',
        });
        continue;
      }
      // The travelling letters arc over the others, one after another.
      const local = clamp01((hop - slot.order * 0.08) / 0.84);
      const height = Math.sin(Math.PI * local) * Math.min(190, size * 1.7);
      const x = start + (end - start) * ease(local);
      if (local > 0 && local < 1) {
        drawHopTrail(ctx, { x: start, y: base - 40 }, { x, y: base - height - 10 }, trail);
      }
      tiles.push({
        letter: slot.letter,
        x,
        y: base - height,
        lift: height,
        spin: Math.sin(Math.PI * local) * (decoding ? -0.35 : 0.35),
        fading: 0,
        highlight: 'moved',
      });
    }
  });
  tiles.sort((a, b) => a.lift - b.lift);
  for (const tile of tiles) drawTile(ctx, look, tile, size);
  if (view.squeakAt !== null && time - view.squeakAt < 0.9) {
    const age = time - view.squeakAt;
    const last = tiles.filter((t) => t.highlight === 'suffix').at(-1);
    if (last) drawSqueak(ctx, look, last.x + size * 0.5, base - size * 0.9, age);
  }
}

/** "squeak!" in a little burst, rising and fading as the ending lands. */
function drawSqueak(ctx: Ctx, look: Look, x: number, y: number, age: number): void {
  ctx.save();
  ctx.globalAlpha = clamp01(1 - age / 0.9);
  ctx.translate(x, y - age * 40);
  ctx.rotate(-0.15);
  ctx.font = '700 40px "Fredoka Variable", "Fredoka", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 8;
  ctx.strokeStyle = look.dark ? '#1c1626' : '#ffffff';
  ctx.strokeText('squeak!', 0, 0);
  ctx.fillStyle = look.dark ? '#9cc8ff' : '#2f8fc2';
  ctx.fillText('squeak!', 0, 0);
  ctx.strokeStyle = ctx.fillStyle;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (const a of [-0.9, -0.5, -0.1]) {
    ctx.beginPath();
    ctx.moveTo(-14 * Math.cos(a), -14 * Math.sin(a) - 10);
    ctx.lineTo(-30 * Math.cos(a), -30 * Math.sin(a) - 10);
    ctx.stroke();
  }
  ctx.restore();
}

// —— Secret Notes ——

export interface NotesView {
  /** Truffle reads the note out; Pip is stuffed when a word was too long. */
  ateTooMuch: boolean;
  talking: boolean;
}

export function drawNotes(
  ctx: Ctx,
  look: Look,
  time: number,
  still: boolean,
  view: NotesView,
): void {
  bystanderHen(ctx, look, time, still, 1080, 742, 'calm');
  const rng = createRng('notes-bales');
  paintBale(ctx, look, 1300, 880, 250, 112, rng);
  piglet(ctx, look, time, still, 'truffle', 1420, 884, 300, -1, {
    pose: view.talking ? 'whisper' : 'sit',
    lids: view.talking ? 0.35 : 0,
    mouth: view.talking ? 'o' : 'smile',
    look: 0.8,
    blush: 0.45,
  });
  piglet(ctx, look, time, still, 'pip', 1700, 1010, 290, -1, {
    pose: view.ateTooMuch ? 'sit' : 'lean',
    eyes: view.ateTooMuch ? 'closed' : 'open',
    mouth: view.ateTooMuch ? 'o' : 'smile',
    brows: view.ateTooMuch ? 'worried' : 'none',
    look: 0.6,
    blush: view.ateTooMuch ? 0.9 : 0.4,
  });
  if (view.ateTooMuch) {
    drawBubble(
      ctx,
      look,
      {
        text: 'ate too much!',
        tail: { x: 1600, y: 800 },
        x: 1560,
        y: 600,
        maxWidth: 420,
        whisper: false,
        reveal: 1,
        label: 'Pip',
      },
      time,
      still,
    );
  }
}

// —— the dice game ——

export const TROUGH: TroughBox = { x: 640, y: 836, w: 640, h: 120, depth: 76 };
/** The trough's floor, where dice may land (sheet pixels, the projection's ground plane). */
export const TROUGH_FLOOR = {
  x: TROUGH.x + 40,
  y: TROUGH.y - TROUGH.depth + 10,
  w: TROUGH.w - 80,
  h: TROUGH.depth - 14,
};
/** 30 % smaller than the hero frame's, so a die in the air never covers a face. */
export const DIE_SIZE = 64;

export type SeatLook = { kind: 'piglet'; name: PigletName } | { kind: 'animal'; name: AnimalName };

export interface DiceSeatView {
  who: SeatLook;
  mood: AnimalMood;
  /** The thrower's place: behind the trough for animals, in front for piglets. */
  place: { x: number; y: number; size: number; facing: 1 | -1 };
}

export interface DiceView {
  seats: readonly DiceSeatView[];
  current: number;
  board: { title: string; rows: readonly ChalkRow[] };
  /** The throw in flight (or settled), and when it began on the scene clock. */
  roll: { flight: Throw; startedAt: number } | null;
  /** The last dice to land, shown at rest between throws. */
  resting: readonly { frame: DieFrame; labelTurn: DieFrame['q'] }[];
  /** A piglet's bust: the slip into the mud began at this time. */
  slip: { seat: number; at: number } | null;
  win: { seat: number; at: number } | null;
}

/** Up to three animals behind the trough, centred on it; the piglets in front at either end. */
export function seatPlaces(seats: readonly SeatLook[]): DiceSeatView['place'][] {
  const animals = seats.filter((s) => s.kind === 'animal').length;
  const behind = [
    [{ x: 960, y: 806 }],
    [
      { x: 840, y: 816 },
      { x: 1090, y: 806 },
    ],
    [
      { x: 760, y: 820 },
      { x: 990, y: 800 },
      { x: 1210, y: 812 },
    ],
  ][Math.max(0, animals - 1)]!;
  let a = 0;
  return seats.map((seat) => {
    if (seat.kind === 'piglet') {
      return seat.name === 'pip'
        ? { x: 1460, y: 1010, size: 310, facing: -1 as const }
        : { x: 420, y: 1010, size: 300, facing: 1 as const };
    }
    const spot = behind[a++]!;
    const size =
      seat.name === 'cow' || seat.name === 'goat' ? 330 : seat.name === 'fox' ? 300 : 200;
    return { ...spot, size, facing: spot.x > 960 ? (-1 as const) : (1 as const) };
  });
}

function dieColours(look: Look): DieLook {
  return look.dark
    ? { body: '#c9a06a', bodyDeep: '#7a5630', edge: '#e0bc86', pip: '#2a160a', pipDeep: '#120804' }
    : { body: '#f0cf98', bodyDeep: '#b98a52', edge: '#fbe2b4', pip: '#3a1e0c', pipDeep: '#1e0e04' };
}

function drawResting(ctx: Ctx, look: Look, frame: DieFrame, labelTurn: DieFrame['q']): void {
  drawDieShadow(ctx, frame, DIE_SIZE, { dx: look.shadow.dx * 10, dy: 8, alpha: look.shadow.alpha });
  drawDie(ctx, frame, labelTurn, DIE_SIZE, dieColours(look));
}

/** Where the mud patch for a slipping piglet lies, beside each piglet's place. */
const MUD = {
  pip: { x: 1690, y: 1030 },
  truffle: { x: 190, y: 1030 },
} as const;

export function drawDice(ctx: Ctx, look: Look, time: number, still: boolean, view: DiceView): void {
  const hasHen = view.seats.some((s) => s.who.kind === 'animal' && s.who.name === 'hen');
  if (!hasHen) bystanderHen(ctx, look, time, still, 560, 905, 'calm');
  drawChalkboard(ctx, look, 70, 410, 400, 330, view.board.title, view.board.rows);
  for (const piglet of ['pip', 'truffle'] as const) {
    if (view.seats.some((s) => s.who.kind === 'piglet' && s.who.name === piglet)) {
      drawMudPatch(ctx, look, MUD[piglet].x, MUD[piglet].y);
    }
  }
  // Animals behind the trough, back to front.
  view.seats.forEach((seat, i) => {
    if (seat.who.kind !== 'animal') return;
    const cheering = view.win?.seat === i;
    drawAnimal(ctx, {
      name: seat.who.name,
      ...seat.place,
      mood: cheering ? 'excited' : seat.mood,
      night: look.dark,
      time,
      still,
      y: seat.place.y - (cheering && !still ? Math.abs(Math.sin(time * 7)) * 18 : 0),
    });
  });
  drawTroughBack(ctx, look, TROUGH);
  const airborne: (() => void)[] = [];
  if (view.roll) {
    const flight = view.roll.flight;
    const t = time - view.roll.startedAt;
    flight.values.forEach((_, d) => {
      const pose = poseAt(flight, d, t);
      const draw = () => {
        drawDieShadow(ctx, pose, flight.size, {
          dx: look.shadow.dx * 10,
          dy: 8,
          alpha: look.shadow.alpha,
        });
        if (!still) {
          for (const lag of [0.05, 0.025]) {
            if (t - lag < 0 || pose.z < flight.size) continue;
            ctx.save();
            ctx.globalAlpha = 0.2;
            drawDie(
              ctx,
              poseAt(flight, d, t - lag),
              flight.labelTurn[d]!,
              flight.size,
              dieColours(look),
            );
            ctx.restore();
          }
        }
        drawDie(ctx, pose, flight.labelTurn[d]!, flight.size, dieColours(look));
      };
      // Up in the air a die passes in front of the trough's front board; down in it, behind.
      if (pose.z > flight.size * 1.6) airborne.push(draw);
      else draw();
    });
  } else {
    for (const die of view.resting) drawResting(ctx, look, die.frame, die.labelTurn);
  }
  drawTroughFront(ctx, look, TROUGH);
  for (const draw of airborne) draw();
  // Piglets in front.
  view.seats.forEach((seat, i) => {
    if (seat.who.kind !== 'piglet') return;
    drawSeatPiglet(ctx, look, time, still, seat, i, view);
  });
  if (view.win) {
    const age = time - view.win.at;
    drawStrawConfetti(ctx, look, still ? 2 : age, clamp01(age * 2) * clamp01((6 - age) / 1.5));
  }
}

function drawMudPatch(ctx: Ctx, look: Look, x: number, y: number): void {
  groundShadow(ctx, x, y, 150, 40, 0.25, look.shadow.colour);
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(x, y, 140, 36, 0, 0, Math.PI * 2);
  const mud = ctx.createRadialGradient(x - 30, y - 10, 10, x, y, 150);
  mud.addColorStop(0, mix(look.mud.base, '#ffffff', 0.12));
  mud.addColorStop(0.7, look.mud.base);
  mud.addColorStop(1, look.mud.deep);
  ctx.fillStyle = mud;
  ctx.fill();
  // A wet sheen and a few lumps.
  ctx.fillStyle = withAlpha('#ffffff', look.dark ? 0.12 : 0.22);
  ctx.beginPath();
  ctx.ellipse(x - 40, y - 12, 50, 7, -0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = look.mud.deep;
  for (const [dx, dy, r] of [
    [60, 6, 10],
    [-80, 10, 8],
    [20, 16, 6],
  ] as const) {
    ctx.beginPath();
    ctx.ellipse(x + dx, y + dy, r * 1.6, r * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** A piglet at the trough: leaning in on its turn, slipping into the mud on a bust. */
function drawSeatPiglet(
  ctx: Ctx,
  look: Look,
  time: number,
  still: boolean,
  seat: DiceSeatView,
  index: number,
  view: DiceView,
): void {
  if (seat.who.kind !== 'piglet') return;
  const name = seat.who.name;
  const mine = view.current === index;
  const won = view.win?.seat === index;
  const slipAge = view.slip?.seat === index ? time - view.slip.at : -1;
  let { x, y } = seat.place;
  let tilt = 0;
  if (slipAge >= 0) {
    // Feet go out, the piglet slides sideways into the mud and sits there, splattered.
    const mud = MUD[name];
    const t = still ? 1 : clamp01(slipAge / 0.55);
    x += (mud.x - x) * ease(t);
    y += (mud.y + 14 - y) * ease(t) - Math.sin(Math.PI * t) * 60;
    tilt = Math.sin(Math.PI * t) * 0.9 * (name === 'pip' ? 1 : -1);
  }
  const slipped = slipAge >= 0;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  piglet(ctx, look, time, still, name, 0, 0, seat.place.size, seat.place.facing, {
    pose: won ? 'cheer' : mine && !slipped ? 'lean' : 'sit',
    eyes: won ? 'happy' : slipped ? 'closed' : mine ? 'wide' : 'open',
    mouth: won ? 'grin' : slipped ? 'o' : mine ? 'o' : 'smile',
    brows: slipped ? 'worried' : mine ? 'up' : 'none',
    look: 0.9,
    blush: slipped ? 0.9 : 0.5,
  });
  ctx.restore();
  if (slipped) {
    const mud = MUD[name];
    drawSplash(ctx, look, mud.x, mud.y, still ? 1.2 : slipAge - 0.45);
    drawMudSpots(ctx, look, x, y, seat.place.size, clamp01((slipAge - 0.5) * 4));
  }
}

/** Mud flying up in drops and settling, starting when the piglet lands. */
function drawSplash(ctx: Ctx, look: Look, x: number, y: number, age: number): void {
  if (age < 0 || age > 1.4) return;
  const rng = createRng('splash');
  ctx.save();
  for (let i = 0; i < 26; i++) {
    const angle = rng.float(-Math.PI * 0.95, -Math.PI * 0.05);
    const speed = rng.float(260, 620);
    const r = rng.float(5, 13);
    const px = x + Math.cos(angle) * speed * age;
    const py = y + Math.sin(angle) * speed * age + 900 * age * age;
    if (py > y + 20) continue;
    ctx.fillStyle = i % 3 === 0 ? mix(look.mud.base, '#ffffff', 0.15) : look.mud.base;
    ctx.globalAlpha = clamp01(1.4 - age);
    ctx.beginPath();
    ctx.ellipse(px, py, r, r * 0.85, angle, 0, Math.PI * 2);
    ctx.fill();
  }
  // A ring of muddy water spreading out on the patch.
  ctx.globalAlpha = clamp01(1 - age) * 0.7;
  ctx.strokeStyle = look.mud.shine;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(x, y, 60 + age * 120, 14 + age * 26, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** Mud spatters on the piglet after a slip. */
function drawMudSpots(
  ctx: Ctx,
  look: Look,
  x: number,
  y: number,
  size: number,
  amount: number,
): void {
  if (amount <= 0) return;
  const rng = createRng('mud-spots');
  ctx.save();
  ctx.globalAlpha = amount * 0.9;
  ctx.fillStyle = look.mud.base;
  for (let i = 0; i < 9; i++) {
    const sx = x + rng.float(-0.35, 0.35) * size;
    const sy = y - rng.float(0.1, 0.75) * size;
    roundedRect(ctx, sx, sy, rng.float(8, 18), rng.float(6, 12), 6);
    ctx.fill();
  }
  ctx.restore();
}
