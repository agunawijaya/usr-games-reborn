/**
 * Drafts for the two sides of the chasm and the corridor that joins them, reviewed by the art
 * director before they ship. Locations 117, 118 and 122. The troll and the chasm are game objects,
 * so the rooms only draw the edges, the mist and the way between.
 */
import type { RoomRecipe } from '../recipe';

export const PART_B_TROLL_FAR_SIDE: readonly RoomRecipe[] = [
  {
    location: 117,
    title: 'Southwest Side of the Chasm',
    region: 'troll-far-side',
    page: 'cave',
    shape: 'ledge',
    size: 'large',
    signature: 'troll-bridge',
    features: [
      { kind: 'chasm', where: 'ahead', scale: 2, line: 0 },
      { kind: 'mist', where: 'floor', scale: 2, line: 1 },
    ],
    openings: [{ word: 'sw', kind: 'path', where: 'behind' }],
    spots: ['left', 'right', 'floor'],
    scenery: [
      {
        name: 'white mist',
        words: ['mist', 'heavy white mist', 'mist rising', 'cloud'],
        answers: {
          examine:
            'Thick, white and rising slowly, it has hidden the far side the way a sheet hides a sofa.',
          smell: 'Cold stone and wet air, with the faint sharpness of something deep below.',
          enter: 'It thickens into nothing and gives you a very poor view of your own shoes.',
        },
      },
      {
        name: 'ground',
        words: ['ground', 'rock', 'edge'],
        answers: {
          examine:
            'Rock worn smooth at the very edge, the kind of edge you keep a little distance from.',
        },
        like: 'rock',
      },
    ],
    ignore: [
      { word: 'path', reason: 'a way on, covered by the openings' },

      { word: 'chasm', reason: 'game object: the original handles it' },
      { word: 'far side', reason: 'a place, not a thing' },
      { word: 'side', reason: 'positional' },
      { word: 'view', reason: 'abstract' },
      { word: 'corridor', reason: 'a way out, covered by the openings' },
    ],
    map: { x: 6, y: 7, level: 2 },
  },
  {
    location: 118,
    title: 'Sloping Corridor',
    region: 'troll-far-side',
    page: 'cave',
    shape: 'passage',
    size: 'large',
    features: [],
    openings: [
      { word: 'down', kind: 'passage', where: 'ahead' },
      { word: 'up', kind: 'passage', where: 'behind' },
    ],
    spots: ['floor', 'left', 'right'],
    scenery: [
      {
        name: 'walls',
        words: ['wall', 'walls', 'corridor walls'],
        answers: {
          examine:
            'Winding rock that bends out of sight in both directions, as if it cannot decide where it is going.',
        },
        like: 'wall',
      },
    ],
    ignore: [
      { word: 'corridor', reason: 'the room itself' },
      { word: 'directions', reason: 'the openings show every way out' },
      { word: 'sight', reason: 'abstract' },
    ],
    map: { x: 5, y: 8, level: 2 },
  },
  {
    location: 122,
    title: 'Far Side of the Chasm',
    region: 'troll-far-side',
    page: 'cave',
    shape: 'ledge',
    size: 'large',
    signature: 'troll-far-side',
    features: [{ kind: 'chasm', where: 'left', scale: 2, line: 0 }],
    openings: [{ word: 'ne', kind: 'path', where: 'ahead' }],
    spots: ['left', 'right', 'floor'],
    scenery: [
      {
        name: 'ground',
        words: ['ground', 'rock', 'edge'],
        answers: {
          examine:
            'Solid rock on this side, scuffed where other visitors have stood and wondered about the drop.',
        },
        like: 'rock',
      },
    ],
    ignore: [
      { word: 'chasm', reason: 'game object: the original handles it' },
      { word: 'far side', reason: 'a place, not a thing' },
      { word: 'path', reason: 'a way out, covered by the openings' },
    ],
    map: { x: 22, y: 6, level: 2 },
  },
];
