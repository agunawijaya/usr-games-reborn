import type { AppearanceState, DemoHandle } from '@usr-games/kit';
import { createMystery } from '../engine/gossip/mystery';
import { loadVocab } from '../engine/latin/vocab';
import { lookFor } from '../render/look';
import { drawEavesdrop, type EavesdropView } from '../render/scenes';
import { Stage } from './stage';

/**
 * The attract mode: a round of Eavesdrop playing by itself. The piglets whisper one line after
 * another in Pig Latin while the farmer strains to hear from the barn door; at the end of each
 * round he leans a little further out. Silent, paused while the Hall hides it, drawn in whatever
 * look the Hall is in, and a new mystery from the next seed when the last round ends.
 */

const LETTERS_PER_SECOND = 12;
const HOLD = 1.6;
const GAP = 0.5;

export function createDemo(seed: string, appearance: AppearanceState): DemoHandle {
  let state = appearance;
  const element = document.createElement('div');
  element.className = 'ok-app ok-demo';
  element.style.position = 'relative';
  element.style.width = '100%';
  element.style.height = '100%';
  element.style.overflow = 'hidden';
  element.dataset.look = lookFor(state.appearance === 'dark').id;
  const stage = new Stage(
    element,
    () => lookFor(state.appearance === 'dark'),
    () => state.reducedMotion,
  );
  let view: EavesdropView | null = null;
  let stopTicker: (() => void) | null = null;
  let destroyed = false;

  const play = (round: number) => {
    const mystery = createMystery(`${seed}:demo:${round}`, 'berkeley');
    const lines = mystery.rounds.flatMap((r, i) => r.lines.map((line) => ({ line, round: i })));
    let index = 0;
    let started = stage.time;
    view = {
      speaker: lines[0]!.line.speaker,
      bubble: null,
      farmerLean: 0.1,
      farmerMood: 'straining',
      missing: mystery.object,
      phase: 'gossip',
      blush: 0,
      farmerSays: null,
    };
    stopTicker?.();
    stopTicker = stage.onTick((time) => {
      const current = lines[index]!;
      const reveal = current.line.pig.length / LETTERS_PER_SECOND;
      const age = time - started;
      view = {
        ...view!,
        speaker: current.line.speaker,
        farmerLean: 0.1 + current.round * 0.15,
        bubble:
          age < reveal + HOLD
            ? {
                text: current.line.pig,
                reveal: Math.min(1, age / reveal),
                opacity: Math.max(0, Math.min(1, age / 0.15, (reveal + HOLD - age) / 0.25)),
              }
            : null,
      };
      if (age >= reveal + HOLD + GAP) {
        index += 1;
        started = time;
        if (index >= lines.length) play(round + 1);
      }
    });
  };

  stage.set({
    bales: false,
    draw: (ctx, look, time, still) => {
      if (view) drawEavesdrop(ctx, look, time, still, view);
    },
  });
  const resize = new ResizeObserver(() => stage.place());
  resize.observe(element);
  void loadVocab().then(() => {
    if (!destroyed) play(0);
  });

  return {
    element,
    setAppearance(next) {
      state = next;
      element.dataset.look = lookFor(state.appearance === 'dark').id;
      stage.kick();
    },
    setVisible(visible) {
      if (visible) stage.resume();
      else stage.pause();
    },
    destroy() {
      destroyed = true;
      stopTicker?.();
      resize.disconnect();
      stage.destroy();
      element.remove();
    },
  };
}
