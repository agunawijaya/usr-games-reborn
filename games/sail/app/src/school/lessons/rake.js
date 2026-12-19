// Lesson 9 · The rake. Our own words; facts checked against the engine (see docs/NOTES.md).

import { gunsbear, tracePath, validateMove, range } from '../../engine/index.js';
import { SPOT, anyLanded } from './common.js';

/** The line under each broadside that names its target, the range, and "rake" when it is one. */
const FIRE_LINE = '#orders .fireinfo';

const rakeLanded = (f) => f.fired.filter((s) => s.rake && s.landed).length;

export default {
  id: 'rake',
  heading: 'Crossing the bow',
  number: 9,
  title: 'The rake',
  teaches: 'Crossing a bow or stern, and why a rake hits harder',
  setup: {
    scenarioId: 11,
    seed: 909,
    // two frigates head to head on a beam reach, ten squares apart; the Macedonian is a sparring
    // ship: a computer captain who sails at you and fires back, as in any battle
    positions: { 0: [16, 30, 1], 1: [6, 30, 5] },
    wind: [3, 3],
    hulks: [],
  },
  tour: [
    {
      spot: SPOT.fleet,
      face: 'calm',
      say: 'Today we fight. The other ship is a sparring ship: a real computer captain, who sails at you and fires back, just as in a battle. She is the Macedonian, ten squares off and coming straight for you. Meeting her well is the whole lesson.',
    },
    {
      spot: SPOT.broadsides,
      face: 'explaining',
      say: 'A ship’s guns all point out of her two sides. Nothing points ahead and nothing points astern. So a ship that shows you only her bow or her stern cannot fire at you at all, while your broadside, if it bears on her, fires freely.',
    },
    {
      spot: FIRE_LINE,
      face: 'explaining',
      say: 'That is a rake. When your guns bear and hers do not, the line under your broadside says "rake". The shot runs the length of her deck instead of hitting her side-on, and it does far more harm.',
    },
    {
      spot: SPOT.gauge,
      face: 'explaining',
      say: 'See how much more? A raking broadside is read off a stronger table than an ordinary one: from one to four points of to-hit better, and the bigger your broadside, the bigger the gain. The gauge shows "raking" where it would show "range". A rake can even land at a range where a plain broadside would fall short.',
    },
    {
      spot: SPOT.gauge,
      face: 'proud',
      say: 'Best of all is a stern rake, from dead astern of her: one more point on top. A ship’s bow is strong and a small target; her stern is bigger and much weaker. The gauge adds "stern rake" when you have it.',
    },
    {
      spot: SPOT.helm,
      face: 'worried',
      say: 'It works against you too, and the computer captains know it. If you point your bow at her while she is turned side-on, she rakes you. So never sail straight at a broadside. Swing your own side across her path, as she comes to you, and let her bow meet your guns.',
    },
  ],
  tasks: [
    {
      id: 'across',
      face: 'calm',
      say: 'She is coming at you head on. Turn your side to her bow, and watch the fire line under the broadside that faces her: it should say "rake".',
      how: { button: 'press ↶ l, then 1, then Make it so (r, then 1, works too, with the other side)', typed: '`l1`, Enter, Enter' },
      spot: FIRE_LINE,
      check: (f) => f.odds.some((o) => o.ok && o.rake && o.chance > 0),
    },
    {
      id: 'rake',
      face: 'explaining',
      say: 'Rake her now. Your guns fire before anything moves, so what the line says is what you get. At six squares you can only aim at her rigging; reload the same side as you fire it.',
      how: { button: 'press Fire on the raking side, R to load it again, then Make it so', typed: '`f r r` (fire, right side, rigging), then `ld r r`, Enter, Enter' },
      spot: SPOT.broadsides,
      check: (f) => anyLanded(f, (s) => s.rake),
    },
    {
      id: 'again',
      face: 'explaining',
      say: 'She is still closing, and her bow still points at you. Hold your place, and rake her again. This time she is near enough to aim at her hull.',
      how: { button: 'press Hull on the same side, R to load it, then Make it so', typed: '`f r h`, then `ld r r`, Enter, Enter' },
      spot: SPOT.broadsides,
      check: (f, run) => run.turns.filter((t) => rakeLanded(t) > 0).length >= 2,
    },
  ],
  anchors: [
    { id: 'far', text: 'Land a rake from four squares or farther', check: (f) => anyLanded(f, (s) => s.rake && s.range >= 4) },
    { id: 'heavy', text: 'Land a rake the gauge would call "heavy" or better', check: (f) => anyLanded(f, (s) => s.rake && s.hit >= 4) },
    {
      id: 'clean',
      text: 'Finish the drill without being raked yourself',
      atPass: (run) => !run.turns.some((t) => t.events.some((e) => e.t === 'fire' && e.from !== 0 && e.rake)),
    },
  ],
  // worried when the helm order would leave her broadside to face the player's bow or stern
  warn({ st, me, orders }) {
    const ms = st.ships[me];
    const foe = st.ships.find((sp) => sp.index !== me && sp.nationality !== ms.nationality && sp.dir);
    if (!foe) return null;
    const v = validateMove(st, ms, orders.move ?? 'd');
    const end = tracePath(ms, v.movebuf).at(-1);
    const there = { ...ms, ...end };
    if (range(there, foe) > 5) return null;
    if (gunsbear(foe, there) && !gunsbear(there, foe)) {
      return 'Careful — that leaves your bow (or stern) to her broadside, and she will rake you. Turn your side to her instead.';
    }
    return null;
  },
};
