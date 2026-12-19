// Lesson 8 · Gunnery: making shots count. Our own words; facts checked against the engine (see docs/NOTES.md).

import { broadsideOdds } from '../../engine/index.js';
import { weightWord } from '../harness.js';
import { SPOT, anyLanded } from './common.js';

export default {
  id: 'gunnery',
  heading: 'Range practice',
  number: 8,
  title: 'Gunnery: making shots count',
  teaches: 'Range, careful loads, shot, seas and crews — and the gauge that adds them up',
  setup: {
    scenarioId: 13,
    seed: 808,
    // the Chesapeake heading north with the hulk ahead on her starboard bow; the wind blows north,
    // so once the hulk starts to drift she drifts up the Chesapeake's own course
    positions: { 0: [19, 20, 1], 1: [10, 22, 1] },
    wind: [1, 3],
    hulks: [1],
    hulkName: 'target hulk',
  },
  tour: [
    {
      spot: SPOT.gauge,
      face: 'explaining',
      say: 'Every broadside rolls a die against a number, and this gunnery gauge works that number out before you fire, from the very rules the battle uses. It shows what your shot would do right now: whether it reaches, how hard it lands, and what makes the difference.',
    },
    {
      spot: SPOT.broadsides,
      face: 'explaining',
      say: 'Your guns point out to the sides, so a broadside only bears on a ship off your beam. The hulk is ahead of you, off the starboard bow: nothing bears yet. Sail on and she will come onto your starboard side.',
    },
    {
      spot: SPOT.gauge,
      face: 'worried',
      say: 'Watch the gauge as she comes abeam. A frigate’s broadside is not a long gun: with this crew it reaches about four squares, and it only bites hard at two or less. Further off, it "falls short" — the shot drops into the sea.',
    },
    {
      spot: SPOT.gauge,
      face: 'explaining',
      say: 'What changes a broadside: range (closer is far better); a careful first load (the ! by your load, +1 or +2, only for the first shot of a battle); the shot (double is heavier but reaches one square, chain tears rigging, grape is for crews at point-blank); heavy seas (they spoil your aim, and in a full gale a two-decker shuts her lower gun ports); your crew’s quality; and raking — firing down a ship’s length from her bow or stern.',
    },
    {
      spot: SPOT.fleet,
      face: 'calm',
      say: 'Two things about the hulk. She has no crew, so after a couple of turns she drifts with the wind — north, the way you are sailing: keep her abeam. And remember you never choose your target: a broadside fires at the closest ship it bears on.',
    },
  ],
  tasks: [
    {
      id: 'close-in',
      face: 'calm',
      say: 'Sail on until the gauge says your starboard broadside will land.',
      how: { button: 'press 3 in the helm, then Make it so', typed: '`3`, Enter, Enter' },
      spot: SPOT.gauge,
      check: (f) => f.odds.some((o) => o.ok && o.chance > 0),
    },
    {
      id: 'first-broadside',
      face: 'explaining',
      say: 'Fire your careful first broadside at her hull while it counts extra. Get to two squares if you can — your guns fire before anything moves.',
      how: { button: 'press Hull on the starboard side, then Make it so', typed: '`f r h` (fire, right side, at the hull), Enter, Enter' },
      spot: SPOT.starboard,
      check: (f) => anyLanded(f),
    },
    {
      id: 'reload',
      face: 'explaining',
      say: 'That side is empty now (R-). Load it again with round shot. Loading takes the turn and the guns are ready the turn after — you can still sail meanwhile, so keep her abeam.',
      how: { button: 'press R on the starboard side, sail 1, then Make it so', typed: '`ld r r` (load, right side, round), then `1`, Enter, Enter' },
      spot: SPOT.starboard,
      check: (f) => !!f.loads && Object.values(f.loads).some((w) => w === 'round'),
    },
    {
      id: 'second-broadside',
      face: 'calm',
      say: 'Keep within two squares and land a second broadside. Watch the gauge: no careful-load bonus this time, so range matters even more.',
      how: { button: 'press Hull, sail 1, then Make it so', typed: '`f r h`, then `1`, Enter, Enter' },
      spot: SPOT.gauge,
      check: (f) => anyLanded(f, (s) => !s.initial && s.range <= 2),
    },
  ],
  anchors: [
    { id: 'double', text: 'Land a double-shot broadside at point-blank (load D, two turns)', check: (f) => anyLanded(f, (s) => s.load === 4) },
    { id: 'heavy', text: 'Land a broadside the gauge called "heavy" or better', check: (f) => anyLanded(f, (s) => s.hit >= 4) },
    {
      id: 'no-waste',
      text: 'Finish the drill without a single shot falling short',
      atPass: (run) => !run.turns.some((t) => t.fired.some((s) => s.fellShort)),
    },
  ],
  // worried when a broadside is ordered that the gauge says will fall short
  warn({ st, me, orders }) {
    const ms = st.ships[me];
    for (const [side, r] of [['L', 0], ['R', 1]]) {
      const aim = orders.fire?.[side];
      if (!aim) continue;
      const o = broadsideOdds(st, ms, r, aim);
      if (o.ok && o.hit < 0) return `Hold your fire! At ${o.range} squares that broadside ${weightWord(o.hit)} — close the range first.`;
      if (o.ok && o.friendly) return 'Belay that — the nearest ship on that side is a friend!';
    }
    return null;
  },
};
