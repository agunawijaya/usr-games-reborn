// Lesson 3 · The helm. Our own words; facts checked against the engine (see docs/NOTES.md).

import { validateMove } from '../../engine/index.js';
import { SPOT } from './common.js';

const turnsIn = (movebuf) => (movebuf.match(/[lr]/g) ?? []).length;

export default {
  id: 'helm',
  heading: 'The helm',
  number: 3,
  title: 'The helm',
  teaches: 'Turning 45°, combining turns and moves, drifting on purpose',
  setup: {
    scenarioId: 13,
    seed: 303,
    // the Chesapeake heads north with the wind dead astern, so a turn either way brings it onto her
    // quarter; the hulk is far off to the east and drifts away north
    positions: { 0: [18, 24, 1], 1: [12, 56, 3] },
    wind: [1, 3],
    hulks: [1],
    hulkName: 'school hulk',
  },
  tour: [
    {
      spot: SPOT.helm,
      face: 'explaining',
      say: 'Now to steer. ↶ l turns her to port, the left, and r ↷ turns her to starboard, the right. One press is one point of the compass: 45 degrees, no more.',
    },
    {
      spot: SPOT.vane,
      face: 'calm',
      say: 'Watch the little ship in the middle of the wind rose. When she turns, her bow stays in its square and her stern swings round it, like a door on its hinge. So a turn on its own never moves her bow; it only changes where the next number will take her.',
    },
    {
      spot: SPOT.helm,
      face: 'explaining',
      say: 'An order reads from left to right, like a sentence. "l2" turns to port, then sails two. "2l" sails two, then turns. "l1r1r2" is a whole route: turn, one, turn, one, turn, two. Every turn costs one square of her allowance and one of her turns, so a long route runs out quickly. The helm takes as much of it as she can sail and drops the rest.',
    },
    {
      spot: SPOT.helm,
      face: 'worried',
      say: 'One rule: she cannot turn twice in a row. "rr" is not allowed; the helm stops after the first r. Put a number between the turns instead. "r1r" turns her a full 90 degrees in a single turn of the game.',
    },
    {
      spot: SPOT.moveRow,
      face: 'explaining',
      say: 'Now drifting. If she does not sail ahead for two turns in a row (resting, or only turning) she loses her way, and a ’ appears in Move. After that the wind carries her one square down-wind every turn, and she must sail ahead before she may turn again, except for one single turn. The d order, or the d button, means "do nothing and drift". Giving no order does the same, but d says it plainly.',
    },
  ],
  tasks: [
    {
      id: 'pivot',
      face: 'calm',
      say: 'Turn her bow one point to starboard, and only turn: no number. Watch the ship on the wind rose swing round.',
      how: { button: 'press r ↷ (or ↶ l), then Make it so', typed: '`r` (or `l`), Enter to give the order, Enter again to make it so' },
      spot: SPOT.helm,
      check: (f) => f.turned && f.squares === 0 && !f.moved,
    },
    {
      id: 'turn-and-sail',
      face: 'explaining',
      say: 'Turn first, then sail: swing her back the other way and sail two squares in the same order.',
      how: { button: 'press ↶ l (or r ↷), then 2, then Make it so', typed: '`l2` (or `r2`), Enter, Enter' },
      spot: SPOT.helm,
      check: (f) => f.turned && f.squares >= 1 && /^[lr]/.test(f.helm?.movebuf ?? ''),
    },
    {
      id: 'quarter-turn',
      face: 'explaining',
      say: 'Turn her a full 90 degrees in one go. Two turns need a number between them.',
      how: { button: 'press r ↷, 1, r ↷ (or ↶ l, 1, ↶ l), then Make it so', typed: '`r1r` (or `l1l`), Enter, Enter' },
      spot: SPOT.helm,
      check: (f) => {
        const turn = (f.dirAfter - f.dirBefore + 8) % 8;
        return (turn === 2 || turn === 6) && f.squares >= 1 && !f.helmCut;
      },
    },
    {
      id: 'drift',
      face: 'calm',
      say: 'Now let her drift on purpose: order d three turns running. After the second the ’ shows on her card; on the third she slides one square with the wind.',
      how: { button: 'press d, then Make it so, three times', typed: '`d`, Enter, Enter, three times' },
      spot: SPOT.moveRow,
      check: (f) => f.driftedNow,
    },
  ],
  anchors: [
    {
      id: 'zigzag',
      text: 'Weave an S: turn one way, sail a square and turn back, all in one order (l1r), ending on the heading you began with',
      check: (f) => {
        const mb = f.helm?.movebuf ?? '';
        return f.dirAfter === f.dirBefore && /l/.test(mb) && /r/.test(mb) && f.squares >= 1 && !f.helmCut;
      },
    },
    {
      id: 'too-fast',
      text: 'Type two turns in a row (rr) and see the helm stop her after the first',
      check: (f) => (f.helm?.msgs ?? []).some((m) => /turn that fast/.test(m)),
    },
    {
      id: 'way-back',
      text: 'Once she is drifting, sail a number first and then turn, in the same order',
      check: (f, run) => {
        const mb = f.helm?.movebuf ?? '';
        return !!run.turns.at(-2)?.drifting && /^\d/.test(mb) && /[lr]/.test(mb) && f.turned && !f.helmCut;
      },
    },
  ],
  // worried before turns in a row, before a turn while drifting, or before a route longer than she can sail
  warn({ st, me, orders }) {
    const ms = st.ships[me];
    const raw = orders.move;
    if (!raw || raw === 'd') return null;
    const v = validateMove(st, ms, raw);
    if (v.msgs.some((m) => /turn that fast/.test(m))) return 'She cannot turn twice in a row: put a number between the turns, like r1r.';
    if (ms.drift > 1 && /^[lr]/.test(raw) && /\d/.test(raw)) return 'She has lost her way (the ’ on her card): she must sail ahead before she can turn again. Put a number first, like 1r1.';
    if (v.movebuf.length < raw.length && v.movebuf !== 'd') {
      return turnsIn(raw) > turnsIn(v.movebuf)
        ? 'The helm will not take all of that: every turn costs one square of her allowance, and she may only turn so often.'
        : 'The helm will not take all of that: it is more than her allowance for this turn.';
    }
    if (v.error) return 'The helm will refuse that order: it is more than her allowance for this turn.';
    return null;
  },
};
