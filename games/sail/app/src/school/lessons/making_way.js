// Lesson 2 · Making way. Our own words; facts checked against the engine (see docs/NOTES.md).

import { validateMove } from '../../engine/index.js';
import { SPOT } from './common.js';

export default {
  id: 'making-way',
  heading: 'Making way',
  number: 2,
  title: 'Making way',
  teaches: 'Sailing ahead, the movement allowance, one helm order a turn',
  setup: {
    scenarioId: 13,
    seed: 202,
    // the Chesapeake heads east with the wind over her quarter, so her allowance is Move (4, 3);
    // the hulk is far off to the north-east and only drifts out of the way
    positions: { 0: [15, 6, 3], 1: [9, 54, 7] },
    wind: [2, 3],
    hulks: [1],
    hulkName: 'school hulk',
  },
  tour: [
    {
      spot: SPOT.moveRow,
      face: 'explaining',
      say: 'Look at the last line of your card: Move (4, 3). Two numbers. The first is the most squares she can go this turn. The second is the most times she can turn. They are limits, not orders: you may always sail less.',
    },
    {
      spot: SPOT.cmd,
      face: 'calm',
      say: 'The command line asks the same question before you type: "move (4, 3):". Whatever you type is an answer to that. A bare number is the easiest answer there is.',
    },
    {
      spot: SPOT.helm,
      face: 'explaining',
      say: 'A number is a distance. 3 means three squares straight ahead, on the buttons or on the keyboard. The numbers above her allowance are greyed out. The box at the top of the helm shows what the helm has understood, so glance at it before you make it so.',
    },
    {
      spot: SPOT.vane,
      face: 'explaining',
      say: 'Why 4 and not 7? The wind. The rose shows how far she may sail on every heading, and the number at her own heading is in red. Today the wind is over her quarter, her best point of sail, so she gets 4. Turn her, or change the wind, and the number changes. The wind has a lesson of its own.',
    },
    {
      spot: SPOT.helm,
      face: 'worried',
      say: 'You give one helm order a turn. On the buttons, every press adds to the order you are building, and the ⌫ takes the last bit back. On the command line a new order replaces the old one: the last one you type is the one that counts. And never two numbers in a row: she sails the first and the helm drops the second.',
    },
    {
      spot: SPOT.go,
      face: 'calm',
      say: 'Nothing moves until you make it so. Then she sails, and the card shows her new allowance for wherever she ends up.',
    },
  ],
  tasks: [
    {
      id: 'allowance',
      face: 'calm',
      say: 'Sail her whole allowance: read the first number on the Move line and order exactly that many squares.',
      how: { button: 'press the biggest number the helm allows, then Make it so', typed: '`4`, Enter to give the order, Enter again to make it so' },
      spot: SPOT.helm,
      check: (f) => f.moved && f.squares >= 4,
    },
    {
      id: 'last-counts',
      face: 'explaining',
      say: 'Now change your mind. Order 1 square, then change that order to 3 before you make it so. Look at the helm box: only the last order counts, so it says 3.',
      how: { button: 'press 1, take it back with ⌫, press 3, then Make it so', typed: 'type `1`, Enter, then type `3`, Enter, then Enter again to make it so' },
      spot: SPOT.helm,
      check: (f) => f.raw === '3' && f.squares === 3,
    },
  ],
  anchors: [
    { id: 'keyboard', text: 'Sail her whole allowance from the command line', check: (f) => f.via.move === 'typed' && f.squares >= 4 },
    { id: 'too-much', text: 'Ask for more than she has (type 5) and see the helm turn you down', check: (f) => !!f.helm?.error && /\d/.test(f.raw) },
    {
      id: 'two-reaches',
      text: 'Sail her whole allowance two turns running',
      check: (f, run) => f.squares >= 4 && (run.turns.at(-2)?.squares ?? 0) >= 4,
    },
  ],
  // worried when the order asks for more than the card allows, or for two numbers in a row
  warn({ st, me, orders }) {
    const ms = st.ships[me];
    if (!orders.move || orders.move === 'd') return null;
    const v = validateMove(st, ms, orders.move);
    if (v.error) return 'That is more than she can sail this turn (see the first number on Move). The helm will drop the whole order and she will only drift. Ask for that number or less.';
    if (v.msgs.some((m) => /move that fast/.test(m))) return 'Two numbers in a row: she will sail the first and the helm will drop the second. Use one number — 3, not 1 and then 2.';
    return null;
  },
};
