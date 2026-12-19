// Lesson 10 · Damage and repair. Our own words; facts checked against the engine (see docs/NOTES.md).

import { closestenemy, range, validateMove } from '../../engine/index.js';
import { SPOT, anyLanded } from './common.js';

/** The three repair buttons, in the "Sail · repair" box. */
const REPAIR = '#orders [data-repair]';

const hullMended = (f) => f.events.some((e) => e.t === 'repair' && e.ship === 0 && e.kind === 'hull' && e.after.hull > e.before.hull);
/** Her hull before the first turn: nothing can have hurt her yet, so this is her full strength. */
const fullHull = (run) => run.turns[0].mine.before.hull;
const gap = (f) => f.others.length ? Math.min(...f.others.map((o) => distanceOf(f.mine.after, o.after))) : Infinity;
const distanceOf = (a, b) => range({ row: a.row, col: a.col, dir: a.dir }, { row: b.row, col: b.col, dir: b.dir });

export default {
  id: 'repair',
  heading: 'Damage control',
  number: 10,
  title: 'Damage and repair',
  teaches: 'Hull, guns, crew, rigging; striking, sinking, fire; repairs need all hands',
  setup: {
    scenarioId: 21,
    seed: 1010,
    // the Lydia and the Natividad sailing side by side, three squares apart, the wind on the quarter;
    // the Natividad is a sparring ship: a computer captain, slow but with a heavy broadside
    positions: { 0: [14, 30, 4], 1: [12, 32, 4] },
    wind: [3, 3],
    hulks: [],
  },
  tour: [
    {
      spot: SPOT.slate,
      face: 'explaining',
      say: 'Four things on your card can be hurt. Hull is the strength of the ship herself. Crew, in three sections, are the men: the third section works the guns, and with none of it left you cannot fire. Guns are the guns on each side. Rigging is the masts, and every mast shot down to 0 costs you a square of speed.',
    },
    {
      spot: SPOT.slate,
      face: 'worried',
      say: 'When the hull reaches 0 the ship strikes her colours: she is out of the fight. A struck ship may then sink (one chance in three), or catch fire and blow up (one in three), or simply drift (one in three). Once she is sinking or burning, each turn brings a one-in-three chance that the end comes. An exploding ship hurts every ship within three squares, so keep your distance. I will not show you that today!',
    },
    {
      spot: REPAIR,
      face: 'explaining',
      say: 'You can mend some of it. The three ⚒ buttons repair the hull, the guns or the rigging, and it takes all hands: on a turn you repair, you cannot fire, load, change sail or turn. You can still sail straight ahead. Every third repair order mends two points.',
    },
    {
      spot: REPAIR,
      face: 'explaining',
      say: 'There are limits. A hull can be patched only up to a quarter of her gun count (for the Lydia, that is her whole 9). Broken masts are given a jury rig, back to a strength of 2 each and no more. Crew cannot be mended at all. And the computer captains never repair: that is one thing you can do that they cannot.',
    },
    {
      spot: SPOT.fleet,
      face: 'calm',
      say: 'So repairs are for when the guns have fallen quiet. Never repair under fire: she would keep hitting you. Pull out of range first. The Natividad is a big, slow ship with a heavy broadside, sailing alongside you now. She is a sparring ship: she will shoot back.',
    },
  ],
  tasks: [
    {
      id: 'hurt',
      face: 'calm',
      say: 'Trade broadsides with her until your hull has lost two points. Fire the broadside that faces her and load it again. No more than that: one or two turns will do.',
      how: { button: 'press Hull on the side facing her, R to load it, then Make it so', typed: '`f l h`, then `ld l r`, Enter, Enter' },
      spot: SPOT.broadsides,
      check: (f, run) => f.mine.after.hull <= fullHull(run) - 2,
    },
    {
      id: 'break-off',
      face: 'worried',
      say: 'That is enough. Break off. Set full sails and sail away from her until she is at least six squares off, where her shot falls short. Use the wind rose: the quarter and the beam are your fast points of sail.',
      how: { button: 'press Full, press 5 in the helm, then Make it so', typed: '`c full`, then `5`, Enter, Enter' },
      spot: SPOT.vane,
      check: (f) => !f.over && gap(f) >= 6,
    },
    {
      id: 'mend',
      face: 'explaining',
      say: 'Now mend her hull. Order a repair, three turns running. Keep sailing straight ahead so she cannot catch you, but do not turn, fire, load or touch the sails: all hands are at the pumps.',
      how: { button: 'press ⚒ H and the number 5 in the helm, then Make it so, three times', typed: '`rp h`, then `5`, Enter, Enter, three times' },
      spot: REPAIR,
      check: (f) => hullMended(f),
    },
  ],
  anchors: [
    { id: 'hit-back', text: 'Land a broadside on her before you break off', check: (f, run) => anyLanded(f) && !run.done[1] },
    { id: 'underway', text: 'Mend her hull while still sailing: a straight run ordered with the repair', check: (f) => hullMended(f) && f.squares > 0 },
    {
      id: 'unhit',
      text: 'Finish the repair without being hit while you work',
      atPass: (run) => !run.turns.some((t) => t.orders.repair && t.events.some((e) => e.t === 'fire' && e.to === 0 && e.damage && Object.values(e.damage.table).some((n) => n > 0))),
    },
  ],
  // worried when a repair is ordered with something that takes the hands away, or under her guns
  warn({ st, me, orders }) {
    const ms = st.ships[me];
    if (!orders.repair) return null;
    const busy = [];
    if (orders.fire && Object.values(orders.fire).some(Boolean)) busy.push('fire');
    if (orders.load && Object.values(orders.load).some(Boolean)) busy.push('load');
    if (orders.sails && (orders.sails === 'full') !== !!ms.FS) busy.push('change sail');
    if (orders.move && /[lr]/.test(validateMove(st, ms, orders.move).movebuf)) busy.push('turn');
    if (busy.length) return `All hands are needed to repair: you cannot ${busy.join(' or ')} on the same turn, so the repair would be refused. Clear the other orders.`;
    const foe = closestenemy(st, ms, 0, 0);
    if (foe && range(ms, foe) <= 4) return 'She is still within range: she will keep hitting you while you work. Pull out of range first.';
    return null;
  },
};
