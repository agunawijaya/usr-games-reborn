// Lesson 12 · Weather and endings. Our own words; facts checked against the engine (see docs/NOTES.md).

import { pointOfSail, validateMove } from '../../engine/index.js';
import { SPOT } from './common.js';

/** The index of the turn the wind changed, or -1 while it has not. */
const changeAt = (run) => run.turns.findIndex((t) => t.windChanged);
/** The turns after the change, oldest first. */
const afterChange = (run) => {
  const at = changeAt(run);
  return at < 0 ? [] : run.turns.slice(at + 1);
};

export default {
  id: 'weather',
  heading: 'Changing weather',
  number: 12,
  title: 'Weather and endings',
  teaches: 'Wind changes, gales and hurricanes, nightfall, how the computer captains fight',
  setup: {
    scenarioId: 13,
    seed: 30,
    freezeWind: false, // here the real weather runs, as in any battle
    // the Chesapeake on a quarter reach, the Shannon a school hulk far away to the east. With nobody
    // firing, nothing else rolls the dice, so the weather of this sea is the same on every attempt:
    // on the seventh turn the wind swings a quarter of the compass, the rest stays as it was
    positions: { 0: [36, 8, 2], 1: [10, 60, 3] },
    wind: [1, 3],
    hulks: [1],
    hulkName: 'school hulk',
  },
  tour: [
    {
      spot: SPOT.vane,
      face: 'explaining',
      say: 'The wind has a strength from 0 to 7: becalmed, light breeze, moderate breeze, fresh breeze, strong breeze, gale, full gale and hurricane. Until now it held still for your lessons. Today the real weather runs, as in any battle.',
    },
    {
      spot: SPOT.vane,
      face: 'explaining',
      say: 'The sky gets a chance to change its mind only on turns 7, 14, 21 and so on, every seventh turn, and then not always: each battle has its own number, and a die has to roll that high. In this one, that is one chance in three. A calm always changes. When it does change, the direction can stay, swing one point or two either way, or swing right round to blow toward the north; the strength goes down one, stays, or goes up one.',
    },
    {
      spot: SPOT.vane,
      face: 'worried',
      say: 'Strong wind is dangerous. In a gale heavy seas spoil the aim of some ships, and small ships cannot set full sails at all. In a full gale, every ship loses her full sails, and your aim is worse. The gauge names "heavy seas" when it counts against you. And a hurricane, strength 7, ends the battle: the glass falls like a stone, and on the very next turn the battle is over and every ship is lost.',
    },
    {
      spot: SPOT.log,
      face: 'calm',
      say: 'A battle can also simply run out. After two hundred turns night falls and the fleets draw apart: nobody wins and nobody loses, the action is just over.',
    },
    {
      spot: SPOT.fleet,
      face: 'explaining',
      say: 'About the computer captains. They steer to close the range, and they never repair. They fire a loaded side every turn it bears, without unloading: round shot, double shot at one square, grape if they have grappled you, and chain at your rigging when your sails are full and she is within three. They crowd on sail only when you are more than nine squares off.',
    },
    {
      spot: SPOT.helm,
      face: 'calm',
      say: 'Today there is no enemy to fight, only weather. Sail on in the steady wind, and keep making way. Somewhere in the first dozen turns the sky will change. When it does, read the wind rose again and put her on a good point of sail, without delay.',
    },
  ],
  tasks: [
    {
      id: 'way',
      face: 'calm',
      say: 'Sail for three turns running, making three squares or more each time. Your heading is on the quarter, so four is the most.',
      how: { button: 'press 4 in the helm, then Make it so, three times', typed: '`4`, Enter, Enter, three times' },
      spot: SPOT.helm,
      check: (f, run) => run.turns.length >= 3 && run.turns.slice(-3).every((t) => t.squares >= 3),
    },
    {
      id: 'glass',
      face: 'explaining',
      say: 'Keep sailing. On the seventh turn the weather gets its chance, and when the wind changes the log says so and the vane turns. Watch for it.',
      how: { button: 'press 4 and Make it so, turn after turn', typed: '`4`, Enter, Enter, turn after turn' },
      spot: SPOT.vane,
      check: (f, run) => changeAt(run) >= 0,
    },
    {
      id: 'new-wind',
      face: 'worried',
      say: 'The wind has come round. Look at the rose: your old heading may be a slow one now. Turn her onto a faster point of sail and make three squares or more, two turns running.',
      how: { button: 'press ↶ l (or r ↷), then Make it so; next turn press 3, then Make it so', typed: '`l`, Enter, Enter; then `3`, Enter, Enter' },
      spot: SPOT.vane,
      check: (f, run) => {
        const after = afterChange(run);
        return after.length >= 2 && after.slice(-2).every((t) => t.squares >= 3 && t.pointAfter !== 'in irons');
      },
    },
  ],
  anchors: [
    {
      id: 'prompt',
      text: 'Be sailing three squares or more again within two turns of the change',
      check: (f, run) => {
        const at = changeAt(run);
        return at >= 0 && run.turns.length <= at + 3 && f.squares >= 3 && run.turns.length > at + 1;
      },
    },
    {
      id: 'quarter',
      text: 'Put her back on the quarter, the fastest point of sail, after the change',
      check: (f, run) => changeAt(run) >= 0 && run.turns.length > changeAt(run) + 1 && f.pointAfter === 'quarter',
    },
    {
      id: 'crowd',
      text: 'After the change, set full sails and sail five squares or more',
      check: (f, run) => changeAt(run) >= 0 && run.turns.length > changeAt(run) + 1 && f.fullSails && f.squares >= 5,
    },
  ],
  // worried when she is still on a slow heading under the new wind and the order only sails straight on
  warn({ st, me, orders }) {
    const ms = st.ships[me];
    if (!orders.move || orders.move === 'd') return null;
    const slow = ['in irons', 'close-hauled'].includes(pointOfSail(st.winddir, ms.dir));
    if (!slow || /[lr]/.test(validateMove(st, ms, orders.move).movebuf)) return null;
    return 'On this heading she is slow under the present wind: look at the rose. Turn her away from the wind first, to a point of sail with a bigger number.';
  },
};
