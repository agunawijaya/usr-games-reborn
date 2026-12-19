// Lesson 11 · Close action. Our own words; facts checked against the engine (see docs/NOTES.md).

import { range, freeSections, snagged } from '../../engine/index.js';
import { SPOT } from './common.js';

/** The "Close action" box: it appears under the broadsides once a ship lies within a square. */
const CLOSE_BOX = '#orders fieldset:nth-of-type(5)';

const distanceOf = (a, b) => range({ row: a.row, col: a.col, dir: a.dir }, { row: b.row, col: b.col, dir: b.dir });
/** Squares between the player's ship and the nearest other ship. */
const gap = (f) => (f.others.length ? Math.min(...f.others.map((o) => distanceOf(f.mine.after, o.after))) : Infinity);
/** The ships the player holds a prize of. */
const prizes = (f) => f.others.filter((o) => o.after.captured === 0);
const boardingParties = (run) => run.turns.reduce((n, t) => n + t.count('board', (e) => e.ship === 0), 0);

export default {
  id: 'close-action',
  heading: 'Alongside',
  number: 11,
  title: 'Close action',
  teaches: 'Grappling, fouling, boarding, repelling, prizes and prisoners',
  setup: {
    scenarioId: 20,
    seed: 1111,
    // the President running east, the Endymion a school hulk drifting off ahead of her; the other two
    // British ships are hulks too, far away to the south, so taking the Endymion does not end the action
    positions: { 0: [12, 20, 3], 1: [11, 28, 3], 2: [60, 20, 3], 3: [60, 60, 3] },
    wind: [3, 3],
    hulks: [1, 2, 3],
    hulkName: 'school hulk',
  },
  tour: [
    {
      spot: SPOT.fleet,
      face: 'calm',
      say: 'The last thing a captain does with a ship is take her. Today the Endymion is a school hulk: no captain aboard, so she will not fire back, but she drifts down the wind a square a turn. We will tie ourselves to her and board her.',
    },
    {
      spot: '#orders',
      face: 'explaining',
      say: 'Once a ship lies within a square of you, a "Close action" box opens among your orders: Grapple, Unfoul, Board, Repel and Recall. It stays out of the way until you need it.',
    },
    {
      spot: '#orders',
      face: 'explaining',
      say: 'Two ways to be tied to a ship. Throw grapnels: a friend always takes them, an enemy only one throw in three, so be ready to try again. Or collide: run into her and there is an even chance you become fouled, tangled together. Either way neither ship can move, and boarders can cross. To cut free of a foul, try "u": one chance in three per foul. To let go a grapnel, use "g" again: one in three against an enemy, and a friend always lets go.',
    },
    {
      spot: '#orders',
      face: 'explaining',
      say: 'Boarding: "b", then her badge and a number of sections, one to three. They take the sections in order, first section first. Both crews fight, man for man and quality for quality. If the boarders get three times her strength inside four rounds, she is taken; otherwise they are thrown back. Sections that are away cannot work the guns, so the third section is the last you should send in a gunfight. Today she cannot shoot. Send the lot.',
    },
    {
      spot: '#orders',
      face: 'worried',
      say: 'If a ship ever boards you, order "b repel" and a number: sections that are ready fight twice as hard as a crew caught by surprise. "B" brings all your parties home. Keep it in mind. Today nobody will board us.',
    },
    {
      spot: SPOT.fleet,
      face: 'proud',
      say: 'A taken ship becomes yours: her badge changes to one of ours, and you leave a prize crew aboard, what is left of your first section. But beware the prisoners. If her crew ever outnumber the prize crew more than six to one, they rise, the prize crew is overthrown, and she is lost to you again. Shot that hits a prize thins her prize crew, too.',
    },
  ],
  tasks: [
    {
      id: 'alongside',
      face: 'calm',
      say: 'Sail up alongside her: within one square, with no collision. She drifts east a square a turn, so you gain on her as you go. The wind is behind you, so three squares a turn is the most it gives.',
      how: { button: 'press 2, 2, then 3 in the helm on three turns, each time Make it so', typed: '`2`, then `2`, then `3`, each with Enter, Enter' },
      spot: SPOT.helm,
      check: (f) => gap(f) <= 1,
    },
    {
      id: 'grapple',
      face: 'explaining',
      say: 'Throw a grapnel. One throw in three holds. When one misses, she has drifted away a square: sail one square after her and try again. It can take a few tries.',
      how: { button: 'press Grapple in the Close action box and 1 in the helm, then Make it so', typed: '`g b0` and `1`, Enter, Enter' },
      spot: CLOSE_BOX,
      check: (f) => f.mine.after.grapples + f.mine.after.fouls > 0,
    },
    {
      id: 'board',
      face: 'explaining',
      say: 'She is yours to board. Send all three sections: the more men, the better the odds, and she has no guns to shoot at you anyway.',
      how: { button: 'press Board 3 in the Close action box, then Make it so', typed: '`b b0 3`, Enter, Enter' },
      spot: CLOSE_BOX,
      check: (f) => prizes(f).length > 0,
    },
    {
      id: 'let-go',
      face: 'proud',
      say: 'She is a prize. See how the badge changed. Now let go of her: a friend always lets go, so it cannot fail, even though she was an enemy a moment ago.',
      how: { button: 'press Ungrapple in the Close action box, then Make it so', typed: '`g a& u`, Enter, Enter' },
      spot: CLOSE_BOX,
      check: (f) => f.count('ungrapple', (e) => e.a === 0) + f.count('unfoul', (e) => e.a === 0) > 0,
    },
  ],
  anchors: [
    { id: 'gentle', text: 'Come alongside without a collision', atPass: (run) => !run.turns.some((t) => t.count('collision') > 0) },
    { id: 'first-party', text: 'Take her with your first boarding party', atPass: (run) => boardingParties(run) === 1 && run.turns.some((t) => prizes(t).length > 0) },
    { id: 'swift', text: 'Take her within seven turns of the start', check: (f, run) => prizes(f).length > 0 && run.turns.length <= 7 },
  ],
  // worried when a party is too small for her crew, or when a helm order cannot be obeyed while tied
  warn({ st, me, orders }) {
    const ms = st.ships[me];
    if (snagged(ms) && orders.move && orders.move !== 'd') return 'You are tied to her: neither ship can move until you let go. Cut free first, or do not give a helm order.';
    for (const b of orders.board ?? []) {
      const foe = st.ships[b.target];
      const crew = freeSections(ms);
      const mine = [ms.specs.crew1, ms.specs.crew2, ms.specs.crew3];
      let left = b.sections;
      let sent = 0;
      for (let k = 0; k < 3 && left > 0; k++) {
        if (crew[k]) {
          sent += mine[k];
          left--;
        }
      }
      const theirs = foe.specs.crew1 + foe.specs.crew2 + foe.specs.crew3;
      if (sent * ms.specs.qual < 2 * theirs * foe.specs.qual) return `She has ${theirs} men aboard, and you are sending ${sent}. A small party may be thrown back: send more sections.`;
    }
    return null;
  },
};
