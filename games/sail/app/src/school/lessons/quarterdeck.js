// Lesson 1 · The quarterdeck. Our own words; facts checked against the engine (see docs/NOTES.md).

import { SPOT } from './common.js';

export default {
  id: 'quarterdeck',
  heading: 'The quarterdeck',
  number: 1,
  title: 'The quarterdeck',
  teaches: 'Reading the screen, and giving an order two ways',
  setup: {
    scenarioId: 13,
    seed: 101,
    // the Chesapeake heading east with the wind on her quarter; the Shannon far off as a hulk
    positions: { 0: [12, 14, 3], 1: [5, 44, 3] },
    wind: [4, 3],
    hulks: [1],
    hulkName: 'school hulk',
  },
  tour: [
    {
      spot: null,
      face: 'calm',
      say: 'Welcome aboard. I am Lieutenant Ashby, and for the next few lessons I am your teacher. This is the quarterdeck: everything you need to command a ship is on this one screen. Let me walk you round it before you take the helm.',
    },
    {
      spot: SPOT.slate,
      face: 'explaining',
      say: 'This card is your ship. The badge (a0) is how the screen writes her name in short. Below it: what she is loaded with on each side, her hull, her crew in three sections, her guns on the left and right sides, her masts, and "Move" — how many squares she may sail this turn, and how many turns she may make.',
    },
    {
      spot: SPOT.vane,
      face: 'explaining',
      say: 'The wind rose. The blue arrow runs from + (where the wind comes from) to − (where it is going); the number in the middle is how strong it blows. The numbers round the ring say how far you could sail if you pointed that way. The wind decides everything at sea — it gets a whole lesson of its own.',
    },
    {
      spot: SPOT.fleet,
      face: 'calm',
      say: 'The Fleet lists every ship in the battle. The coloured badge says whose side she is on, and the r with a number says how many squares away she is. Today the other ship is a school hulk: nobody aboard, so she will not fire back.',
    },
    {
      spot: SPOT.log,
      face: 'calm',
      say: 'The log writes down every signal, every order you give and every shot fired. When something surprising happens, look here first.',
    },
    {
      spot: SPOT.helm,
      face: 'explaining',
      say: 'Your orders go along the bottom. The helm: ↶ l turns to port (left), r ↷ turns to starboard (right), and the numbers sail that many squares ahead.',
    },
    {
      spot: SPOT.broadsides,
      face: 'explaining',
      say: 'Your two broadsides — all the guns down each side. Port is the left side, starboard the right. Each can fire at a ship’s hull or her rigging, and the letters R, D, C, G load round, double, chain or grape shot.',
    },
    {
      spot: SPOT.cmd,
      face: 'explaining',
      say: 'Every button has a typed twin on this command line — the way captains gave orders in the original game. Typing 2 means "sail two squares ahead"; l1 means "turn to port, then sail one". Press / to jump here from anywhere.',
    },
    {
      spot: SPOT.go,
      face: 'calm',
      say: '"Make it so" ends your turn (so does Enter on an empty command line). Then the turn plays out in this order: your broadsides fire first, then every ship moves at once, then the computer captains fire, and any broadside that was loading is ready.',
    },
  ],
  tasks: [
    {
      id: 'button',
      face: 'calm',
      say: 'Your turn. Sail two squares ahead using the buttons.',
      how: { button: 'press 2 in the helm, then Make it so', typed: null },
      spot: SPOT.helm,
      check: (f) => f.moved && f.via.move === 'button',
    },
    {
      id: 'typed',
      face: 'explaining',
      say: 'Now the same thing the other way: type the order on the command line.',
      how: { button: null, typed: 'type `2`, press Enter to give the order, Enter again to make it so' },
      spot: SPOT.cmd,
      check: (f) => f.moved && f.via.move === 'typed',
    },
  ],
  anchors: [
    { id: 'whole-tour', text: 'Hear the whole tour without skipping', atPass: (run) => !run.tourSkipped },
    { id: 'lookout', text: 'Ask the lookout about the other ship: type i', check: (f) => (f.via.asked ?? []).includes('identify') },
    { id: 'enter', text: 'Make a turn so from the keyboard, with Enter', check: (f) => f.via.commit === 'enter' },
  ],
};
