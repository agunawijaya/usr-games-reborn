import { type AppearanceState, createRng, type DemoHandle } from '@usr-games/kit';
import { allSubjects } from '../app/shelf';
import { lookFor } from '../render/look';
import { BlitzRun } from './blitz-run';
import { DEFAULT_KEYS } from './round';
import { Show } from './show';
import { createShowSound, SILENT_SYNTH } from './sound';

/**
 * The attract mode: a Blitz played by the house. The answers are typed letter by letter on the
 * desk, mostly right, now and then with a slip that gets forgiven, sometimes by taking the four
 * choices, and once in a while wrong, so every part of the show gets its moment. Silent, held
 * still while the Hall hides it, drawn in the Hall's look, and started again after each round.
 */

const DEMO_SECONDS = 40;

export function createDemo(seed: string, appearance: AppearanceState): DemoHandle {
  let state = appearance;
  const element = document.createElement('div');
  element.className = 'ew-app ew-demo';
  Object.assign(element.style, {
    position: 'relative',
    width: '100%',
    height: '100%',
    overflow: 'hidden',
  });
  const show = new Show({
    root: element,
    look: lookFor(state.appearance === 'dark'),
    reducedMotion: () => state.reducedMotion,
    sound: createShowSound(SILENT_SYNTH),
  });
  show.answer.input.tabIndex = -1;
  let round = 0;
  let run: BlitzRun | null = null;
  let random = () => 0;

  const play = () => {
    run?.destroy();
    const rng = createRng(`${seed}:house:${round}`);
    random = () => rng.next();
    const blitz = new BlitzRun(
      show,
      {
        announce() {},
        answered() {},
        quipHeard() {},
        chatter: () => 'full',
        keys: () => DEFAULT_KEYS,
        ended: () => show.after(3, play),
      },
      allSubjects(),
      `${seed}:demo:${round++}`,
    );
    blitz.seconds = DEMO_SECONDS;
    run = blitz;
    blitz.start();
    show.answer.input.blur();
    answerSoon(blitz);
  };

  /** The house's turn: think a moment, then type or choose. */
  const answerSoon = (blitz: BlitzRun) => {
    show.after(0.7 + random() * 0.7, () => {
      if (run !== blitz) return;
      const question = blitz.current;
      if (!question) {
        if (blitz.remaining > 0) answerSoon(blitz);
        return;
      }
      const roll = random();
      if (blitz.isChoosing || roll < 0.15 || !question.direction.typed) {
        if (!blitz.isChoosing) blitz.submitTyped('');
        show.after(0.8, () => {
          if (run !== blitz) return;
          blitz.choose(
            random() < 0.8 ? question.correct : (question.correct + 1) % question.options.length,
          );
          answerSoon(blitz);
        });
        return;
      }
      const right = question.item.answer.shown;
      const text =
        roll < 0.8
          ? right
          : roll < 0.9
            ? withSlip(right, random)
            : (question.options.find((o) => o !== right) ?? right);
      typeOut(blitz, text, 0, () => {
        blitz.submitTyped(text);
        answerSoon(blitz);
      });
    });
  };

  const typeOut = (blitz: BlitzRun, text: string, at: number, done: () => void) => {
    if (run !== blitz) return;
    show.answer.input.value = text.slice(0, at);
    show.answer.input.dispatchEvent(new Event('input'));
    if (at >= text.length) {
      show.after(0.25, done);
      return;
    }
    show.after(0.05 + random() * 0.06, () => typeOut(blitz, text, at + 1, done));
  };

  const observer = new ResizeObserver(() => show.resize());
  observer.observe(element);
  play();

  return {
    element,
    setAppearance(next) {
      state = next;
      show.setLook(lookFor(next.appearance === 'dark'));
    },
    setVisible(visible) {
      if (visible) show.resume();
      else show.pause();
    },
    destroy() {
      observer.disconnect();
      run?.destroy();
      show.destroy();
      element.remove();
    },
  };
}

/** One letter dropped: the kind of slip the game forgives on longer answers. */
function withSlip(text: string, random: () => number): string {
  if (text.length < 6) return text;
  const at = 1 + Math.floor(random() * (text.length - 2));
  return text.slice(0, at) + text.slice(at + 1);
}
