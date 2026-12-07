import '../src/ui/oinkway.css';
import { createRng } from '@usr-games/kit';
import { translate } from '../src/engine/latin/pigout';
import { type AnimalName, drawAnimal } from '../src/render/characters/animals';
import { drawPiglet, NEUTRAL, type PigletMood } from '../src/render/characters/piglet';
import { drawDie, drawDieShadow, poseAt, simulateThrow, type Throw } from '../src/render/dice';
import { drawFarmerPeek } from '../src/render/characters/farmer';
import { BARN_DOORS, drawDoorAjar, paintBale } from '../src/render/farm';
import { type Look, lookFor } from '../src/render/look';
import type { Ctx } from '../src/render/paint';
import {
  drawChalkboard,
  drawHayHeap,
  drawHiddenBoots,
  drawSign,
  drawTroughBack,
  drawTroughFront,
  type TroughBox,
} from '../src/render/props';
import { FarmView } from '../src/render/view';
import { drawBubble, drawHopTrail, drawTile, type Tile, TILE_SIZE } from '../src/render/words';

/**
 * Workbench scenes. `lab` shows the cast large for checking anatomy and moods (`close=1`,
 * `cast=animals`); the three hero scenes are staged with the real farm, characters, props and
 * panels for the owner's checkpoint: Eavesdrop mid-gossip, Decode with the letters hopping, and
 * the dice game mid-turn.
 */

export interface SceneOptions {
  dark: boolean;
  live: boolean;
  time: number;
  params: URLSearchParams;
}

export const SCENE_NAMES = ['lab', 'hero-eavesdrop', 'hero-decode', 'hero-dice'];

interface Staging {
  bales: boolean;
  draw: (ctx: Ctx, look: Look, time: number, still: boolean) => void;
  panels: string;
}

const moods: PigletMood[] = [
  NEUTRAL,
  { ...NEUTRAL, pose: 'whisper', lids: 0.45, mouth: 'o', look: 1, blush: 0.4 },
  { ...NEUTRAL, pose: 'lean', eyes: 'wide', mouth: 'o', brows: 'up', look: -0.4 },
  { ...NEUTRAL, eyes: 'happy', mouth: 'giggle', blush: 0.9 },
  { ...NEUTRAL, pose: 'cheer', eyes: 'happy', mouth: 'grin', blush: 0.6 },
];

function lab(options: SceneOptions): Staging {
  return {
    bales: true,
    panels: '',
    draw: (ctx, _look, time, still) => {
      if (options.params.get('cast') === 'animals') {
        const cast: [AnimalName, number][] = [
          ['hen', 300],
          ['goat', 520],
          ['cow', 520],
          ['fox', 460],
        ];
        cast.forEach(([name, size], i) => {
          drawAnimal(ctx, {
            name,
            x: 240 + i * 470,
            y: 1060,
            size,
            facing: 1,
            mood: i % 2 === 0 ? 'calm' : 'smug',
            night: options.dark,
            time,
            still,
          });
        });
        return;
      }
      const close = options.params.get('close') === '1';
      moods.forEach((mood, i) => {
        if (close && i > 1) return;
        drawPiglet(ctx, {
          name: i % 2 === 0 ? 'pip' : 'truffle',
          x: close ? 520 + i * 820 : 200 + i * 340,
          y: close ? 1060 : 1040,
          size: close ? 820 : 300,
          facing: i === 2 ? -1 : 1,
          mood,
          night: options.dark,
          time,
          still,
        });
      });
    },
  };
}

/** A hen pecking about in the yard, in every scene. */
function bystanderHen(
  ctx: Ctx,
  options: SceneOptions,
  time: number,
  still: boolean,
  x: number,
  y: number,
): void {
  drawAnimal(ctx, {
    name: 'hen',
    x,
    y,
    size: 120,
    facing: -1,
    mood: 'excited',
    night: options.dark,
    time,
    still,
  });
}

function eavesdrop(options: SceneOptions): Staging {
  const story = 'Someone small carried them off.';
  const line = translate(story, 'berkeley').text;
  return {
    bales: false,
    panels: `
      <div class="ok-panel ok-chip"><span class="ok-chip__badge" aria-hidden="true">2</span>
        <div><p class="ok-chip__title">Eavesdrop</p><p class="ok-chip__sub">Round 2 of 5 · The missing boots</p></div></div>
      <div class="ok-panel ok-progress"><span>Line 3 of 6</span>
        <ol class="ok-dots" aria-hidden="true"><li class="is-done"></li><li class="is-done"></li><li class="is-now"></li><li></li><li></li><li></li></ol></div>
      <div class="ok-panel ok-strip"><strong>Listen in</strong><span>The questions come when the gossip ends.</span>
        <span class="ok-pill">Faster ×1.4</span><span class="ok-pill">Berkeley</span></div>`,
    draw: (ctx, look, time, still) => {
      drawDoorAjar(ctx, look, 44);
      drawFarmerPeek(ctx, look, {
        edgeX: BARN_DOORS.middle,
        floorY: BARN_DOORS.top + BARN_DOORS.height,
        gap: 44,
        lean: Number(options.params.get('lean') ?? 0.55),
        mood: (options.params.get('mood') as 'sneaky' | null) ?? 'straining',
        missing: 'boots',
        time,
        still,
      });
      bystanderHen(ctx, options, time, still, 1270, 748);
      const rng = createRng('eavesdrop-bales');
      drawHayHeap(ctx, look, 1080, 778);
      drawHiddenBoots(ctx, look, 1050, 778);
      paintBale(ctx, look, 400, 806, 240, 112, rng);
      paintBale(ctx, look, 790, 818, 232, 106, rng);
      drawPiglet(ctx, {
        name: 'truffle',
        x: 520,
        y: 812,
        size: 310,
        facing: 1,
        mood: {
          ...NEUTRAL,
          pose: 'whisper',
          lids: 0.42,
          mouth: 'o',
          look: 1,
          blush: 0.45,
          tilt: 0.05,
        },
        night: options.dark,
        time,
        still,
      });
      drawPiglet(ctx, {
        name: 'pip',
        x: 912,
        y: 824,
        size: 300,
        facing: -1,
        mood: {
          ...NEUTRAL,
          pose: 'lean',
          eyes: 'wide',
          mouth: 'o',
          brows: 'up',
          look: 0.9,
          blush: 0.5,
        },
        night: options.dark,
        time,
        still,
      });
      drawBubble(
        ctx,
        look,
        {
          text: line,
          tail: { x: 700, y: 552 },
          x: 790,
          y: 300,
          maxWidth: 760,
          whisper: true,
          reveal: 0.72,
        },
        time,
        still,
      );
    },
  };
}

function decode(options: SceneOptions): Staging {
  // "ingstray" turning back into "string": STR hops home to the front, AY falls away.
  const hop = 0.56;
  const final = 'STRING'.split('').map((letter, i) => ({ letter, x: 960 + (i - 2.5) * 124 }));
  const start = 'INGSTRAY'.split('').map((letter, i) => ({ letter, x: 960 + (i - 3.5) * 114 }));
  const base = 352;
  const ease = (t: number) => t * t * (3 - 2 * t);
  return {
    bales: true,
    panels: `
      <div class="ok-panel ok-chip"><span class="ok-chip__badge" aria-hidden="true">4</span>
        <div><p class="ok-chip__title">Decode</p><p class="ok-chip__sub">Level 4 · Clusters · Streak 6</p></div></div>
      <div class="ok-panel ok-progress"><span>Rush</span><div class="ok-timer" aria-hidden="true"><span style="width: 62%"></span></div><span>8 of 10</span></div>
      <div class="ok-panel ok-answer"><label for="ok-decode">What did they say?</label>
        <div class="ok-answer__row"><input id="ok-decode" value="string" autocomplete="off" /><span class="ok-answer__verdict">✓ Right!</span></div>
        <ul class="ok-rule"><li class="is-moved">“str” hops back to the front</li><li class="is-suffix">“ay” drops off</li><li>ingstray → string</li></ul></div>`,
    draw: (ctx, look, time, still) => {
      bystanderHen(ctx, options, time, still, 1200, 742);
      drawSign(ctx, look, 470, 230, 980, 250);
      drawPiglet(ctx, {
        name: 'truffle',
        x: 250,
        y: 872,
        size: 270,
        facing: 1,
        mood: { ...NEUTRAL, eyes: 'happy', mouth: 'giggle', blush: 0.8 },
        night: options.dark,
        time,
        still,
      });
      drawPiglet(ctx, {
        name: 'pip',
        x: 1620,
        y: 1000,
        size: 300,
        facing: -1,
        mood: { ...NEUTRAL, pose: 'cheer', eyes: 'happy', mouth: 'grin', blush: 0.6 },
        night: options.dark,
        time,
        still,
      });
      const t = ease(hop);
      const tiles: Tile[] = [];
      // I N G slide right to make room.
      ['I', 'N', 'G'].forEach((letter, i) => {
        const from = start[i]!.x;
        const to = final[3 + i]!.x;
        tiles.push({
          letter,
          x: from + (to - from) * t,
          y: base,
          lift: 0,
          spin: 0,
          fading: 0,
          highlight: 'stays',
        });
      });
      // S T R arc over the top to the front, one after another.
      ['S', 'T', 'R'].forEach((letter, i) => {
        const local = Math.max(0, Math.min(1, (hop - i * 0.08) / 0.84));
        const from = start[3 + i]!.x;
        const to = final[i]!.x;
        const height = Math.sin(Math.PI * local) * 190;
        tiles.push({
          letter,
          x: from + (to - from) * ease(local),
          y: base - height,
          lift: height,
          spin: Math.sin(Math.PI * local) * -0.35,
          fading: 0,
          highlight: 'moved',
        });
        drawHopTrail(
          ctx,
          { x: from, y: base - 40 },
          { x: from + (to - from) * ease(local), y: base - height - 10 },
          look.dark ? 'rgba(255, 171, 122, 0.55)' : 'rgba(224, 97, 46, 0.45)',
        );
      });
      // A Y tumble off the sign.
      ['A', 'Y'].forEach((letter, i) => {
        const fall = Math.max(0, hop - 0.1) * 1.4;
        tiles.push({
          letter,
          x: start[6 + i]!.x + 40 + i * 30,
          y: base + fall * fall * 420,
          lift: 0,
          spin: fall * (1.6 + i),
          fading: Math.min(0.55, fall * 0.6),
          highlight: 'suffix',
        });
      });
      tiles.sort((a, b) => a.lift - b.lift);
      for (const tile of tiles) drawTile(ctx, look, tile, TILE_SIZE * 0.95);
      // The little squeak the "ay" makes as it lands.
      ctx.save();
      ctx.font = '700 34px "Fredoka Variable", system-ui, sans-serif';
      ctx.fillStyle = look.dark ? '#9cc8ff' : '#1f6fae';
      ctx.translate(1430, 600);
      ctx.rotate(-0.12);
      ctx.fillText('squeak!', 0, 0);
      ctx.restore();
    },
  };
}

function dice(options: SceneOptions): Staging {
  const box: TroughBox = { x: 640, y: 836, w: 640, h: 120, depth: 76 };
  let roll: Throw | null = null;
  return {
    bales: true,
    panels: `
      <div class="ok-panel ok-chip"><span class="ok-chip__badge" aria-hidden="true">🎲</span>
        <div><p class="ok-chip__title">Pig</p><p class="ok-chip__sub">First to 100 · one die</p></div></div>
      <div class="ok-panel ok-coach"><h2>Coach</h2><p class="ok-coach__odds">1 in 6<span>chance the next roll is a 1</span></p>
        <p class="ok-coach__hint">At 14 the odds still say roll. Rusty is close to home, so the table says keep going until 23.</p></div>
      <div class="ok-panel ok-turn"><p class="ok-turn__total">Your turn<strong>14</strong></p>
        <p class="ok-turn__total">Rolls<strong style="font-size:34px">4 · 6 · 4</strong></p>
        <button class="ok-button" type="button">Hold <span class="ok-key">H</span></button>
        <button class="ok-button ok-button--go" type="button">Roll <span class="ok-key">Space</span></button></div>
      <table class="ok-sr"><caption>Scores</caption><tr><th>You</th><td>64</td></tr><tr><th>Gruff</th><td>71</td></tr><tr><th>Clover</th><td>58</td></tr><tr><th>Rusty</th><td>88</td></tr></table>`,
    draw: (ctx, look, time, still) => {
      bystanderHen(ctx, options, time, still, 560, 905);
      drawChalkboard(ctx, look, 70, 410, 400, 330, 'Pig to 100', [
        { name: 'You', score: 64, current: true },
        { name: 'Gruff', score: 71, current: false },
        { name: 'Clover', score: 58, current: false },
        { name: 'Rusty', score: 88, current: false },
      ]);
      drawAnimal(ctx, {
        name: 'goat',
        x: 760,
        y: 820,
        size: 330,
        facing: 1,
        mood: 'smug',
        night: options.dark,
        time,
        still,
      });
      drawAnimal(ctx, {
        name: 'fox',
        x: 1210,
        y: 812,
        size: 300,
        facing: -1,
        mood: 'smug',
        night: options.dark,
        time,
        still,
      });
      drawAnimal(ctx, {
        name: 'cow',
        x: 990,
        y: 800,
        size: 330,
        facing: 1,
        mood: 'excited',
        night: options.dark,
        time,
        still,
      });
      drawTroughBack(ctx, look, box);
      const area = { x: box.x + 40, y: box.y - box.depth + 10, w: box.w - 80, h: box.depth - 14 };
      roll ??= simulateThrow([5], area, 64, 'right', options.params.get('seed') ?? 'hero-pig-1');
      const wood = look.dark
        ? {
            body: '#c9a06a',
            bodyDeep: '#7a5630',
            edge: '#e0bc86',
            pip: '#2a160a',
            pipDeep: '#120804',
          }
        : {
            body: '#f0cf98',
            bodyDeep: '#b98a52',
            edge: '#fbe2b4',
            pip: '#3a1e0c',
            pipDeep: '#1e0e04',
          };
      const pose = poseAt(roll, 0, time);
      // Up in the air the die passes in front of the trough's front board; down in it, behind.
      const airborne = pose.z > roll.size * 1.6;
      const drawDieNow = () => {
        drawDieShadow(ctx, pose, roll!.size, {
          dx: look.shadow.dx * 10,
          dy: 8,
          alpha: look.shadow.alpha,
        });
        for (const lag of [0.06, 0.04, 0.02]) {
          if (time - lag < 0) continue;
          ctx.save();
          ctx.globalAlpha = 0.22 * (1 - lag / 0.08);
          drawDie(ctx, poseAt(roll!, 0, time - lag), roll!.labelTurn[0]!, roll!.size, wood);
          ctx.restore();
        }
        drawDie(ctx, pose, roll!.labelTurn[0]!, roll!.size, wood);
      };
      if (!airborne) drawDieNow();
      drawTroughFront(ctx, look, box);
      if (airborne) drawDieNow();
      drawPiglet(ctx, {
        name: 'pip',
        x: 1460,
        y: 1010,
        size: 310,
        facing: -1,
        mood: {
          ...NEUTRAL,
          eyes: 'wide',
          mouth: 'o',
          brows: 'up',
          look: 0.9,
          blush: 0.5,
          pose: 'lean',
        },
        night: options.dark,
        time,
        still,
      });
    },
  };
}

function stagingFor(name: string, options: SceneOptions): Staging {
  if (name === 'hero-eavesdrop') return eavesdrop(options);
  if (name === 'hero-decode') return decode(options);
  if (name === 'hero-dice') return dice(options);
  return lab(options);
}

export async function stageScene(
  host: HTMLElement,
  name: string,
  options: SceneOptions,
): Promise<void> {
  const app = document.createElement('div');
  app.className = 'ok-app';
  app.dataset.look = options.dark ? 'night' : 'sunny';
  host.append(app);
  const view = new FarmView(app);
  const sheet = document.createElement('div');
  sheet.className = 'ok-sheet';
  app.append(sheet);
  const look = lookFor(options.dark);
  const staging = stagingFor(name, options);
  sheet.innerHTML = staging.panels;
  const place = () => {
    const transform = view.sheet;
    sheet.style.transform = `translate(${transform.x}px, ${transform.y}px) scale(${transform.scale})`;
  };
  place();
  const draw = (time: number) =>
    view.render({ look, bales: staging.bales }, time, !options.live, (ctx) =>
      staging.draw(ctx, look, time, !options.live),
    );
  if (options.live) {
    const begin = performance.now();
    const frame = () => {
      draw(options.time + (performance.now() - begin) / 1000);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  } else {
    draw(options.time);
  }
  await new Promise((resolve) => requestAnimationFrame(resolve));
}
