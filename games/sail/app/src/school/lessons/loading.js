// Lesson 7 · Shot and loading. Our own words; facts checked against the engine (see docs/NOTES.md).

import { fireOptions, LOAD_BY_WORD, L_EMPTY } from '../../engine/index.js';
import { SPOT } from './common.js';

// where the Lieutenant points that the shared list does not name: the Load line of the card, the
// load buttons of both batteries and the little L that unloads
const LOAD_ROW = '#slate tr:nth-child(1)';
const LOAD_BUTTONS = '#orders [data-load]';
const UNLOAD_BUTTON = '#orders [data-unload]';

const SIDE_KEY = { L: 'loadL', R: 'loadR' };

export default {
  id: 'loading',
  heading: 'Loading drill',
  number: 7,
  title: 'Shot and loading',
  teaches: 'Round, double, chain and grape; loading takes time; the ! and the *',
  setup: {
    scenarioId: 13,
    seed: 707,
    // the Chesapeake and the target hulk both head north, the hulk four squares off her starboard
    // beam. The wind blows north too, so after two idle turns they drift north side by side.
    positions: { 0: [16, 20, 1], 1: [16, 24, 1] },
    wind: [1, 3],
    hulks: [1],
    hulkName: 'target hulk',
  },
  tour: [
    {
      spot: LOAD_ROW,
      face: 'explaining',
      say: 'The Load line of your card says what each battery is loaded with: R round, D double, C chain, G grape, and a dash for empty. A ! after the letter means a careful first load: it was loaded with care before the battle, so the first shot is a little deadlier. Once it has been fired, the ! is gone for good. A * means the gun crews are still at work and the battery cannot fire yet.',
    },
    {
      spot: SPOT.broadsides,
      face: 'explaining',
      say: 'Every shot has a reach, in squares, and a job. Round reaches 10 and does an honest bit of everything. Double reaches only 1, hits hardest and takes two turns to load. Chain reaches 3 and tears down rigging, but cannot hurt hull or guns. Grape reaches only 1 and is aimed at her crew: it thins the hands who work her guns and sails. Past its reach, a shot is not fired at all: the box says the ship is out of range.',
    },
    {
      spot: LOAD_BUTTONS,
      face: 'explaining',
      say: 'You load with the R, D, C and G buttons in a battery’s box, or by typing: ld r c means load, starboard, chain (ld l g is port, grape; ld b r is both sides, round). You can only load an empty battery, and a battery is empty after it has fired. The guns fire before the loading is read, so you can fire a battery and reload it in the same order.',
    },
    {
      spot: SPOT.starboard,
      face: 'worried',
      say: 'Loading takes the turn. A round, chain or grape load is ready on the turn after you order it. Double is slower: you order it, the box shows D* for a turn, then D, and only then can you fire it. Watch for the star. A battery that has a star cannot fire, and the guns will refuse.',
    },
    {
      spot: UNLOAD_BUTTON,
      face: 'calm',
      say: 'To change shot you cannot just load over the old one. The L button (typed, a capital L) unloads both batteries at once; then you load again. It costs you the careful first load and a turn, so use it when the shot you have is the wrong one.',
    },
    {
      spot: SPOT.fleet,
      face: 'calm',
      say: 'Today the target hulk lies four squares off your starboard beam, with nobody aboard. Wind and hulk both drift north, and if you do not sail you drift north with her from the third turn on, side by side. To close the range, step toward her with r1l: turn right, sail one, turn back left.',
    },
  ],
  tasks: [
    {
      id: 'first-shot',
      face: 'calm',
      say: 'Fire your careful first broadside, the R! on the starboard side, at her hull. Afterwards the Load line shows a dash: the battery is empty.',
      how: { button: 'press Hull on the starboard side, then Make it so', typed: '`f r h` (fire, starboard, hull), Enter, Enter' },
      spot: SPOT.starboard,
      check: (f) => f.fired.some((s) => s.initial),
    },
    {
      id: 'load-chain',
      face: 'explaining',
      say: 'The side is empty, so load it, with chain: the rigging is what we want to tear down. Chain reaches 3 squares and she is 4 off, so step one square toward her in the same order.',
      how: { button: 'press C on the starboard side, then r ↷, 1, ↶ l, then Make it so', typed: '`ld r c`, Enter, then `r1l`, Enter, Enter' },
      spot: LOAD_BUTTONS,
      check: (f) => f.loads?.R === 'chain' && f.mine.after.loadR === LOAD_BY_WORD.chain,
    },
    {
      id: 'fire-chain',
      face: 'explaining',
      say: 'Chain is ready: the Load line shows a plain C. Fire it at her rigging. It cannot be aimed, so the button just says Fire.',
      how: { button: 'press Fire on the starboard side, then Make it so', typed: '`f r r` (fire, starboard, rigging), Enter, Enter' },
      spot: SPOT.starboard,
      check: (f) => f.fired.some((s) => s.load === LOAD_BY_WORD.chain),
    },
    {
      id: 'double',
      face: 'explaining',
      say: 'Now the heavy one. Load double. It takes two turns (D*, then D), so close in step by step while it loads: it reaches only one square. When the Load line shows a plain D and she is one square off, fire at her hull. Stop stepping in once she is one square away, or you will run into her.',
      how: { button: 'press D on the starboard side, step in with r1l each turn, then press Hull when it shows D', typed: '`ld r d`, `r1l` each turn, then `f r h` when it shows D' },
      spot: SPOT.starboard,
      check: (f) => f.fired.some((s) => s.load === LOAD_BY_WORD.double),
    },
  ],
  anchors: [
    {
      id: 'grape',
      text: 'Fire a grape broadside at point-blank, one square off',
      check: (f) => f.fired.some((s) => s.load === LOAD_BY_WORD.grape && s.range <= 1),
    },
    {
      id: 'fire-and-reload',
      text: 'Fire a battery and load it again in the same order',
      check: (f) => f.fired.some((s) => f.loads?.[s.side] && f.mine.after[SIDE_KEY[s.side]] !== L_EMPTY),
    },
    {
      id: 'swap',
      text: 'Change both batteries’ shot in one order: unload with L and load afresh',
      check: (f) => !!f.orders.unload && f.mine.after.loadL !== L_EMPTY && f.mine.after.loadR !== L_EMPTY,
    },
  ],
  // worried before a load order on a battery that is still loaded, or a broadside that cannot fire
  warn({ st, me, orders }) {
    const ms = st.ships[me];
    for (const [side, r] of [['L', 0], ['R', 1]]) {
      const loaded = ms[SIDE_KEY[side]] !== L_EMPTY;
      const name = r ? 'starboard' : 'port';
      if (orders.load?.[side] && loaded && !orders.fire?.[side] && !orders.unload) {
        return `Your ${name} battery is still loaded, so that load order would be ignored. Fire it first (you can reload in the same order), or unload with L.`;
      }
      if (!orders.fire?.[side]) continue;
      const o = fireOptions(st, ms, r);
      if (o.ok) {
        if (o.friendly) return 'Stop! The nearest ship on that side is a friend. Those guns would fire on your own side.';
        continue;
      }
      if (o.why === 'not loaded') return `Your ${name} battery is not ready: it is empty or the crews are still loading (the *). It cannot fire this turn.`;
      if (/out of range/.test(o.why)) return `She is out of reach of that shot on the ${name} side. Close in first, or the broadside will not fire.`;
    }
    return null;
  },
};
