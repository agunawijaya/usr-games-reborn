// Lesson 4 · The wind. Our own words; facts checked against the engine (see docs/NOTES.md).

import { validateMove, pointOfSail } from '../../engine/index.js';
import { SPOT } from './common.js';

export default {
  id: 'wind',
  heading: 'The wind',
  number: 4,
  title: 'The wind',
  teaches: 'Points of sail, in irons, turning, and drifting',
  setup: {
    scenarioId: 13,
    seed: 404,
    // the wind blows toward the south and the Chesapeake points north: straight into it
    positions: { 0: [14, 22, 1], 1: [2, 54, 3] },
    wind: [5, 3],
    hulks: [1],
    hulkName: 'school hulk',
  },
  tour: [
    {
      spot: SPOT.vane,
      face: 'worried',
      say: 'Look at the wind rose. The wind comes from the north (the +) and blows south. Your bow points north — straight into it. Sailors call that "in irons": the sails just flap, and the number at your heading is 0.',
    },
    {
      spot: SPOT.vane,
      face: 'explaining',
      say: 'Each number round the ring is the squares you may sail on that heading with battle sails; the number in brackets is with full sails. Wind on the quarter — coming over a back corner of the ship — is the fastest: 4 here. Wind on the beam (from the side) gives 3, wind dead astern 3, close-hauled (as near into the wind as she will go) only 1.',
    },
    {
      spot: SPOT.moveRow,
      face: 'explaining',
      say: 'Your card says Move (0, 3): no squares at this heading, and up to 3 turns. Each turn of the helm costs one square of the allowance, and a ship can’t turn twice in a row: l1r1 is fine, rr is not.',
    },
    {
      spot: SPOT.helm,
      face: 'calm',
      say: 'So how do you get out of irons? With no way on her, a ship can still swing her bow one point a turn. Turn away from the wind, then keep turning until it fills your sails.',
    },
  ],
  tasks: [
    {
      id: 'fall-off',
      face: 'calm',
      say: 'Turn away from the wind, one point.',
      how: { button: 'press r ↷ (or ↶ l), then Make it so', typed: '`r` (or `l`), Enter, Enter' },
      spot: SPOT.helm,
      check: (f) => f.pointAfter !== 'in irons',
    },
    {
      id: 'beam',
      face: 'explaining',
      say: 'Keep turning the same way until the wind is on your beam — the rose will show 3 at your heading. If a ’ appears in "Move" on your card, she has lost her way after two turns without sailing; it goes as soon as she sails ahead.',
      how: { button: 'press the same turn again, then Make it so', typed: '`r` (or `l`), Enter, Enter' },
      spot: SPOT.vane,
      check: (f) => ['beam', 'quarter', 'running'].includes(f.pointAfter),
    },
    {
      id: 'quarter-reach',
      face: 'explaining',
      say: 'One more point and the wind is on your quarter, the best point of sail. Get there, then sail your whole allowance in one turn.',
      how: { button: 'turn once more, then next turn press 4 and Make it so', typed: '`r1` (or `l1`) this turn, then `4` next turn' },
      spot: SPOT.vane,
      check: (f) => f.pointBefore === 'quarter' && !f.turned && f.squares >= 4,
    },
    {
      id: 'drift',
      face: 'calm',
      say: 'Now stop giving orders. Make two turns so with nothing ordered and watch "Move" on your card: a ’ appears when the ship has lost her way and starts to drift with the wind.',
      how: { button: 'Make it so twice, with no orders', typed: 'Enter on the empty command line, twice' },
      spot: SPOT.moveRow,
      check: (f) => f.drifting,
    },
  ],
  anchors: [
    {
      id: 'out-fast',
      text: 'Reach the beam in two turns from in irons',
      check: (f, run) => run.turns.length <= 2 && ['beam', 'quarter', 'running'].includes(f.pointAfter),
    },
    {
      id: 'wind-stops-helm',
      text: 'Type an order that turns into the wind, and see the helm stop it',
      check: (f) => f.via.move === 'typed' && f.intoWind && f.helmCut,
    },
    {
      id: 'full-sails',
      text: 'Sail the number in brackets: set full sails (c) and sail 6 on the quarter',
      check: (f) => f.fullSails && f.pointBefore === 'quarter' && f.squares >= 6,
    },
  ],
  // worried when the next order would leave her in irons, or the helm will cut it short
  warn({ st, me, orders }) {
    const ms = st.ships[me];
    if (!orders.move || orders.move === 'd') return null;
    const v = validateMove(st, ms, orders.move);
    let dir = ms.dir;
    for (const c of v.movebuf) dir = c === 'l' ? (dir === 1 ? 8 : dir - 1) : c === 'r' ? (dir === 8 ? 1 : dir + 1) : dir;
    const irons = pointOfSail(st.winddir, dir) === 'in irons';
    if (irons && dir === ms.dir) return 'In irons she can’t sail ahead — the order will only let her drift. Turn her bow away from the wind first.';
    if (irons) return 'That order turns her straight back into the wind — she will be in irons again.';
    if (v.movebuf.length < orders.move.replace(/^m\s*/, '').length) {
      if (v.msgs.some((m) => /turn that fast/.test(m))) return 'She can’t turn twice in a row: put a move between the turns, like r1r1.';
      if (pointOfSail(st.winddir, ms.dir) === 'in irons') return 'In irons she can swing her bow this turn, but not sail as well: give just the turn for now.';
      if (ms.drift > 1) return 'She has lost her way (the ’ on your card): she must sail ahead before she can turn again.';
      return 'The helm won’t take all of that: it is further than she can sail at this heading.';
    }
    return null;
  },
};
