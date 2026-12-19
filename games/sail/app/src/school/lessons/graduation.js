// Lesson 13 · Graduation. Our own words; facts checked against the engine (see docs/NOTES.md).

import { SPOT, anyLanded } from './common.js';

/** Her hull before the first turn: nothing can have hurt her yet, so this is her full strength. */
const fullHull = (run) => run.turns[0].mine.before.hull;

export default {
  id: 'graduation',
  heading: 'The final duel',
  number: 13,
  title: 'Graduation',
  teaches: 'A full duel — pass it to become a Passed Midshipman',
  setup: {
    scenarioId: 12,
    seed: 6,
    // the battle's own start: the Constitution and the Java ten squares apart, wind on the beam,
    // and the weather held steady so that the duel is yours to win or lose, not the sky's
    positions: { 0: [1, 40, 2], 1: [11, 40, 2] },
    wind: [1, 3],
    hulks: [],
  },
  tour: [
    {
      spot: SPOT.fleet,
      face: 'proud',
      say: 'Midshipman, this is the last lesson, and I shall not make a speech. There is the Java, a real computer captain, ten squares off, and she is not a school hulk: she will close on you, rake you if you let her, and grapple and board you if she thinks her men can win. She fires a loaded side every turn it bears, and she never repairs.',
    },
    {
      spot: SPOT.cmd,
      face: 'calm',
      say: 'Everything you need, you have been shown. Fire when it bears, rake when you can, keep your distance when the guns are quiet and you want to mend, and take her by boarding if her crew is small. I am here if you need me: the "?" key calls me back. Win the action and you are a Passed Midshipman.',
    },
  ],
  tasks: [
    {
      id: 'win',
      face: 'calm',
      say: 'Win the action: strike the Java’s colours, or take her by boarding. Fight your own fight. The "?" key shows this card again.',
      spot: SPOT.fleet,
      check: (f) => f.won,
    },
  ],
  anchors: [
    { id: 'hull', text: 'Win with more than half your hull left', check: (f, run) => f.won && f.mine.after.hull * 2 > fullHull(run) },
    { id: 'brisk', text: 'Win within twelve turns', check: (f, run) => f.won && run.turns.length <= 12 },
    { id: 'rake', text: 'Land a rake on her during the duel', check: (f) => anyLanded(f, (s) => s.rake) },
  ],
};
