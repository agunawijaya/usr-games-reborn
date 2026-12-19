// Lesson 6 · Your broadsides. Our own words; facts checked against the engine (see docs/NOTES.md).

import { gunsbear, fireOptions } from '../../engine/index.js';
import { SPOT } from './common.js';

// the Hull / Rig(Fire) buttons of both batteries, and the line above them that names the target
const AIM_BUTTONS = '#orders [data-fire]';
const TARGET_LINES = '#orders .fireinfo';

const fired = (f, pred = () => true) => f.events.some((e) => e.t === 'fire' && e.from === 0 && pred(e));

export default {
  id: 'broadsides',
  heading: 'Gun drill',
  number: 6,
  title: 'Your broadsides',
  teaches: 'Port and starboard, what "bears on" means, the closest ship, hull or rigging',
  setup: {
    scenarioId: 13,
    seed: 606,
    // the Chesapeake heads north with the hulk almost dead ahead of her, seven squares off, heading
    // east: nothing bears until she swings her bow away. The wind blows west, so the hulk drifts
    // slowly across her path from the third turn on.
    positions: { 0: [18, 27, 1], 1: [11, 26, 3] },
    wind: [7, 3],
    hulks: [1],
    hulkName: 'target hulk',
  },
  tour: [
    {
      spot: SPOT.broadsides,
      face: 'calm',
      say: 'Your guns stand in two batteries, one down each side of the ship: port on your left, starboard on your right. Each battery has its own box here. On your card, Guns lists the port number first and the starboard number second.',
    },
    {
      spot: SPOT.broadsides,
      face: 'explaining',
      say: 'A battery bears on a ship when she lies inside its arc: off the bow, abeam or off the quarter on its own side. The only places that belong to neither arc are a wedge dead ahead and a wedge dead astern. You cannot shoot straight down your own bowsprit. The top line of each box tells you at once what the battery sees. Right now it says that nothing bears.',
    },
    {
      spot: TARGET_LINES,
      face: 'worried',
      say: 'You never choose a target. Each battery fires at the closest ship that bears on it, and it does not care whose flag she flies: a friend that is nearer than the enemy gets the shot. That is why the box names the ship, her range and the to-hit number. If the ship is a friend, it says FRIENDLY! in red. Then do not fire: move first.',
    },
    {
      spot: AIM_BUTTONS,
      face: 'explaining',
      say: 'Aim: Hull batters her hull and her guns, and Rig cuts her masts and sails. You can only choose when she is within five squares. Farther off the Hull button greys out, the other button says Fire, and the shot goes for her rigging. Chain and grape cannot be aimed at all; those say Fire as well.',
    },
    {
      spot: SPOT.go,
      face: 'calm',
      say: 'Remember the order of the turn: your guns fire first, then the ships move. So you may fire and turn in the same order, and the shot flies from where you stand now, not from where you will be.',
    },
  ],
  tasks: [
    {
      id: 'bear',
      face: 'calm',
      say: 'The target hulk is almost dead ahead, so nothing bears. Bring your starboard battery to bear: swing the bow so that she comes off your right-hand side.',
      how: { button: 'press ↶ l, then Make it so', typed: '`l`, Enter to give the order, Enter again to make it so' },
      spot: SPOT.starboard,
      check: (f) => gunsbear(f.mine.after, f.others[0].after) === 'r',
    },
    {
      id: 'hull',
      face: 'explaining',
      say: 'Close in until the Hull button wakes up, and fire your starboard battery at her hull. The nearer you are, the better the shot: three squares or fewer is ideal.',
      how: { button: 'sail towards her, then press Hull on the starboard side and Make it so', typed: '`f r h` (fire, starboard, hull), Enter, Enter' },
      spot: SPOT.starboard,
      check: (f) => fired(f, (e) => e.side === 'R' && e.aim === 'hull' && !e.miss),
    },
    {
      id: 'port',
      face: 'explaining',
      say: 'Now the other battery. Turn so that she comes off your left-hand side, and fire your port guns at her, at the hull or the rigging.',
      how: { button: 'press r ↷, 1, r ↷ to bring her round, then Hull or Rig on the port side', typed: '`r1r`, then next turn `f l h` (or `f l r` for the rigging)' },
      spot: SPOT.port,
      check: (f) => fired(f, (e) => e.side === 'L' && !e.miss),
    },
  ],
  anchors: [
    {
      id: 'nothing-bears',
      text: 'Order a broadside when nothing bears (type f r) and hear the guns refuse; nothing is wasted',
      check: (f) => f.events.some((e) => e.t === 'msg' && /unable to fire .*\(nothing bears\)/.test(e.text)),
    },
    {
      id: 'point-blank',
      text: 'Fire at her hull from two squares or less',
      check: (f) => fired(f, (e) => e.aim === 'hull' && e.range <= 2 && !e.miss),
    },
    {
      id: 'no-waste',
      text: 'Finish the drill without a single shot falling short',
      atPass: (run) => !run.turns.some((t) => t.fired.some((s) => s.fellShort)),
    },
  ],
  // worried before a broadside with nothing to bear on, at a friend, aimed at the hull beyond five squares, or too far to hit
  warn({ st, me, orders }) {
    const ms = st.ships[me];
    for (const [side, r] of [['L', 0], ['R', 1]]) {
      const aim = orders.fire?.[side];
      if (!aim) continue;
      const o = fireOptions(st, ms, r);
      const name = r ? 'starboard' : 'port';
      if (!o.ok) {
        if (o.why === 'nothing bears') return `Nothing bears on your ${name} side yet: those guns cannot fire. Turn her until the hulk lies off that side.`;
        continue;
      }
      if (o.friendly) return 'Stop! The nearest ship on that side is a friend. Those guns would fire on your own side.';
      if (aim === 'hull' && !o.canAim) return `She is ${o.range} squares off: beyond five you cannot aim at the hull, so those guns would take her rigging.`;
      if (o.hit < 0) return `Wait: at ${o.range} squares that broadside would fall short. Close the range first.`;
    }
    return null;
  },
};
