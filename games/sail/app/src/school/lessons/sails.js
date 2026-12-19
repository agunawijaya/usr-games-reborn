// Lesson 5 · Sails. Our own words; facts checked against the engine (see docs/NOTES.md).

import { validateMove } from '../../engine/index.js';
import { SPOT } from './common.js';

// where the Lieutenant points that the shared list does not name: the Rigg line of the card, and
// the two sail buttons themselves
const RIGGING_ROW = '#slate tr:nth-child(5)';
const SAIL_BUTTONS = '#orders [data-sails]';

export default {
  id: 'sails',
  heading: 'Sail drill',
  number: 5,
  title: 'Sails',
  teaches: 'Battle sails and full sails: speed against damage, and gales',
  setup: {
    scenarioId: 13,
    seed: 505,
    // the Chesapeake heads east with the wind over her quarter: Move (4, 3) under battle sails, (6, 3)
    // under full sails; the hulk is far off to the south-east and drifts north-east, well clear
    positions: { 0: [12, 4, 3], 1: [19, 62, 7] },
    wind: [2, 3],
    hulks: [1],
    hulkName: 'school hulk',
  },
  tour: [
    {
      spot: SPOT.slate,
      face: 'calm',
      say: 'Two ways to carry her canvas. Battle sails are the ones she wears to fight; full sails are every scrap of canvas she owns. Look at the badge at the top of your card: a0, with a small letter, and "battle sail" under her name. That small letter is the sign of battle sails.',
    },
    {
      spot: SPOT.sails,
      face: 'explaining',
      say: 'Two buttons, Battle and Full, change them. On the command line it is c full or c battle, and c on its own switches to the other one. The change is made at the start of the turn, before the ships move.',
    },
    {
      spot: SPOT.vane,
      face: 'explaining',
      say: 'The number in brackets on the wind rose is the allowance under full sails. On her quarter that is 4 under battle sails and 6 under full; on the beam 3 and 5; close to the wind 1 and 2. More canvas, more speed, at every heading.',
    },
    {
      spot: RIGGING_ROW,
      face: 'worried',
      say: 'The price: a sail stretched full is easy to tear. Every rigging hit on a ship under full sails counts double, and the badge shows it, because a ship under full sails wears a capital letter: A0 instead of a0. Hull, guns and crew are not doubled, only the rigging, but rigging is what she sails with. The computer captains crowd on canvas when the enemy is far off, and take it in as he comes close.',
    },
    {
      spot: SPOT.vane,
      face: 'worried',
      say: 'And full sails are not for storms. In a full gale (wind 6) the order is refused, and any full sails she carries are taken in at the end of the turn. In a plain gale (5) a frigate may still crowd on, but small ships such as sloops and brigs may not. She cannot set them either once the first number on her Rigg line has dropped to nothing.',
    },
  ],
  tasks: [
    {
      id: 'crowd-on',
      face: 'calm',
      say: 'Set full sails. Watch the badge turn from a0 to A0, and the Move line grow.',
      how: { button: 'press Full in the Sail box, then Make it so', typed: '`c full`, Enter to give the order, Enter again to make it so' },
      spot: SAIL_BUTTONS,
      check: (f) => f.orders.sails === 'full' && f.fullSails,
    },
    {
      id: 'bracket',
      face: 'explaining',
      say: 'Sail the number in brackets: her whole new allowance, straight ahead.',
      how: { button: 'press 6, then Make it so', typed: '`6`, Enter, Enter' },
      spot: SPOT.helm,
      check: (f) => f.fullSails && f.squares >= 6,
    },
    {
      id: 'reef',
      face: 'explaining',
      say: 'Now take the canvas in again. The guns will speak soon, and you do not want to give the enemy double damage on your rigging.',
      how: { button: 'press Battle in the Sail box, then Make it so', typed: '`c battle`, Enter, Enter' },
      spot: SAIL_BUTTONS,
      check: (f) => f.orders.sails === 'battle' && !f.fullSails && f.mine.before.FS > 0,
    },
  ],
  anchors: [
    {
      id: 'same-turn',
      text: 'Set full sails and sail 6 in the same turn (the sails change first)',
      check: (f) => f.mine.before.FS === 0 && f.orders.sails === 'full' && f.fullSails && f.squares >= 6,
    },
    {
      id: 'long-reach',
      text: 'Make a long reach: 6 squares under full sails, three turns running',
      check: (f, run) => {
        const last = run.turns.slice(-3);
        return last.length === 3 && last.every((t) => t.fullSails && t.squares >= 6);
      },
    },
    {
      id: 'close-hauled',
      text: 'Read the rose: sail 2 under full sails with the wind close on her bow, where full sails give the least',
      check: (f) => f.fullSails && f.pointBefore === 'close-hauled' && f.squares >= 2,
    },
  ],
  // worried before an order the sails cannot honour: crowding on in a blow, or sailing further than the canvas allows
  warn({ st, me, orders }) {
    const ms = st.ships[me];
    const gale = st.windspeed === 6 || (st.windspeed === 5 && ms.specs.class > 4);
    if (orders.sails === 'full' && !ms.FS && gale) return 'In this wind she cannot carry full sails: the order will be refused. Keep her on battle sails.';
    if (!orders.move || orders.move === 'd') return null;
    const sailsNow = orders.sails === 'full' ? 1 : orders.sails === 'battle' ? 0 : ms.FS;
    const v = validateMove(st, { ...ms, FS: sailsNow }, orders.move);
    if (!v.error) return null;
    return sailsNow
      ? 'That is further than she can sail, even under full sails. The helm will drop the whole order.'
      : 'That is further than battle sails allow. Set full sails (c full) in the same order, or sail fewer squares, or the helm will drop the whole order.';
  },
};
