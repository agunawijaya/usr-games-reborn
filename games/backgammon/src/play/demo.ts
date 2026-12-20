import { type AppearanceState, createRng, type DemoHandle } from '@usr-games/kit';
import { createGamekeeper, createStrategist } from '../engine/ai/minds';
import { OFF, other, type Side } from '../engine/board';
import { openingRoll, rollDice } from '../engine/dice';
import { legalPlays } from '../engine/moves';
import { startingPosition } from '../engine/board';
import { lookFor } from '../render/look';
import type { TableSound } from './sound';
import { TableStage } from './stage';

/**
 * The Hall's attract mode: the Strategist and the Gamekeeper playing each other on the real
 * table, dice tumbling and checkers flying, game after game. Silent; it stands still while the
 * Hall has it hidden, and takes the Hall's light or dark look as it is given.
 */

const SILENT: TableSound = {
  diceKnock() {},
  checker() {},
  tray() {},
  pickUp() {},
  cube() {},
  refuse() {},
  cascade() {},
  lessonDone() {},
};

export function createDemo(seed: string, appearance: AppearanceState): DemoHandle {
  let current = appearance;
  const element = document.createElement('div');
  element.className = 'hw-app hw-demo';
  element.dataset.look = lookFor(current.appearance === 'dark').id;
  element.setAttribute('aria-hidden', 'true');
  const stage = new TableStage(element, startingPosition(), {
    look: () => lookFor(current.appearance === 'dark'),
    reducedMotion: () => current.reducedMotion,
    sound: SILENT,
    onAction: () => undefined,
  });
  stage.sheet.hidden = true;
  let stopped = false;
  const rng = createRng(`demo:${seed}`);

  const playForever = async () => {
    for (let game = 0; !stopped; game++) {
      const minds = [createStrategist(), createGamekeeper()] as const;
      let position = startingPosition();
      stage.setPosition(position);
      stage.clearCelebration();
      stage.clearDice();
      const opening = openingRoll(rng);
      let side: Side = opening.starter;
      let dice = opening.dice;
      await stage.throwDice([dice[0], dice[1]], side, `demo:${seed}:${game}:open`);
      for (let turn = 0; !stopped && turn < 400; turn++) {
        const plays = legalPlays(position, side, dice);
        const play =
          plays.length === 1 ? plays[0]! : minds[side].choosePlay(position, side, dice, plays, rng);
        await stage.wait(0.45);
        for (const step of play.steps) {
          if (stopped) return;
          await stage.fly(side, step);
        }
        position = play.result;
        stage.setPosition(position);
        if (position.sides[side][OFF] === 15) {
          await stage.celebrate(position.sides[other(side)][OFF] === 0);
          await stage.wait(1.5);
          break;
        }
        side = other(side);
        dice = rollDice(rng);
        await stage.wait(0.35);
        stage.clearDice();
        await stage.throwDice([dice[0], dice[1]], side, `demo:${seed}:${game}:${turn}`);
      }
    }
  };
  // The element must be on the page before the table can measure itself.
  requestAnimationFrame(() => void playForever());

  return {
    element,
    setAppearance(state) {
      current = state;
      element.dataset.look = lookFor(state.appearance === 'dark').id;
      stage.view.invalidate();
    },
    setVisible(visible) {
      if (visible) stage.resume();
      else stage.pause();
    },
    destroy() {
      stopped = true;
      stage.destroy();
      element.remove();
    },
  };
}
