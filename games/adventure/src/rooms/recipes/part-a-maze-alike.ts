/**
 * Drafts for the maze of twisty little passages, all alike (locations 42 to 58). The "all alike"
 * rooms share one set of features, openings and scenery on purpose, so the maze reads as one maze
 * and the layout is drawn with a single seeded variant. Reviewed by the art director before they
 * reach the book.
 */
import type { RoomRecipe, Opening, SceneryEntry } from '../recipe';

const ALIKE_OPENINGS: readonly Opening[] = [
  { word: 'north', kind: 'passage', where: 'ahead' },
  { word: 'east', kind: 'passage', where: 'right' },
  { word: 'south', kind: 'passage', where: 'behind' },
  { word: 'west', kind: 'passage', where: 'left' },
];

const ALIKE_SCENERY: readonly SceneryEntry[] = [
  {
    name: 'maze',
    words: ['passages', 'passage', 'twisty passages', 'little passages'],
    answers: {
      examine:
        'Twisty, narrow and all exactly the same, which is either a design flaw or the entire point.',
      climb: 'Climbing a maze is only useful if you can see over the top of it, and you cannot.',
      listen: 'Your own footsteps, coming back from three directions at once.',
    },
    dark: 'You cannot see much in the dark, except that everything looks like everything else.',
  },
  {
    name: 'walls',
    words: ['wall', 'rock', 'sides'],
    answers: {
      examine:
        'Plain rock on every side, and not one of the walls is going to tell you which way it leads.',
      smell: 'Stone and a little damp, the same as the last twenty passages.',
    },
    dark: 'The walls are cold under your hand and say nothing at all.',
    like: 'wall',
  },
];

const alikeRoom = (location: number, map: RoomRecipe['map']): RoomRecipe => ({
  location,
  title: 'Twisty Passages, All Alike',
  region: 'maze-alike',
  page: 'cave',
  shape: 'maze',
  size: 'medium',
  variants: 1,
  features: [],
  openings: ALIKE_OPENINGS,
  spots: ['floor', 'left', 'right'],
  scenery: ALIKE_SCENERY,
  map,
});

export const PART_A_MAZE_ALIKE: readonly RoomRecipe[] = [
  alikeRoom(42, { x: 0, y: 0, level: 3 }),
  alikeRoom(43, { x: 1, y: 0, level: 3 }),
  alikeRoom(44, { x: 2, y: 0, level: 3 }),
  alikeRoom(45, { x: 1, y: 1, level: 3 }),
  alikeRoom(49, { x: 0, y: -1, level: 3 }),
  alikeRoom(50, { x: 3, y: -1, level: 3 }),
  alikeRoom(51, { x: -1, y: -1, level: 3 }),
  alikeRoom(52, { x: 3, y: -2, level: 3 }),
  alikeRoom(53, { x: 4, y: -2, level: 3 }),
  alikeRoom(55, { x: 3, y: -3, level: 3 }),
  {
    location: 46,
    title: 'A Dead End of Passages',
    region: 'maze-alike',
    page: 'cave',
    shape: 'dead-end',
    size: 'cramped',
    features: [],
    openings: [{ word: 'west', kind: 'passage', where: 'behind' }],
    spots: ['floor', 'centre'],
    scenery: [
      {
        name: 'wall',
        words: ['end', 'dead end', 'back wall'],
        answers: {
          examine:
            'A wall where the passage gives up. Somebody came this way and decided not to stay.',
          break: 'It is rock and it is staying where it is.',
        },
        dark: 'A cold wall, close enough to touch from every side.',
        like: 'wall',
      },
    ],
    map: { x: 2, y: 1, level: 3 },
  },
  {
    location: 47,
    title: 'Another Dead End',
    region: 'maze-alike',
    page: 'cave',
    shape: 'dead-end',
    size: 'cramped',
    features: [],
    openings: [{ word: 'east', kind: 'passage', where: 'ahead' }],
    spots: ['floor', 'centre'],
    scenery: [
      {
        name: 'wall',
        words: ['end', 'dead end'],
        answers: {
          examine:
            'The end of the line, and a wall that has heard every excuse you could make for coming here.',
        },
        dark: 'Nothing here but the wall, cold and certain.',
        like: 'wall',
      },
    ],
    map: { x: 1, y: 2, level: 3 },
  },
  {
    location: 48,
    title: 'The Bottom of a Short Drop',
    region: 'maze-alike',
    page: 'cave',
    shape: 'dead-end',
    size: 'small',
    features: [],
    openings: [{ word: 'upwar', kind: 'hole', where: 'ceiling' }],
    spots: ['floor', 'centre'],
    scenery: [
      {
        name: 'drop',
        words: ['hole', 'shaft', 'opening'],
        answers: {
          examine: 'A short drop above you and an end that is no improvement on the top.',
          climb: 'The rock is steep but there are holds, and they go back the way you came.',
        },
        dark: 'Above you, somewhere, is the way you came down.',
      },
    ],
    ignore: [{ word: 'end', reason: 'positional: says where things are, not a thing to examine' }],
    map: { x: 2, y: -1, level: 3 },
  },
  {
    location: 54,
    title: 'Dead End Beside the Maze',
    region: 'maze-alike',
    page: 'cave',
    shape: 'dead-end',
    size: 'cramped',
    features: [],
    openings: [{ word: 'west', kind: 'passage', where: 'behind' }],
    spots: ['floor', 'centre'],
    scenery: [
      {
        name: 'wall',
        words: ['end', 'dead end'],
        answers: {
          examine:
            'An ordinary wall at an ordinary end, with nothing written on it and nothing to add.',
        },
        dark: 'A plain wall, which is all it has ever wanted to be.',
        like: 'wall',
      },
    ],
    map: { x: 5, y: -2, level: 3 },
  },
  {
    location: 56,
    title: 'Bottom of the Lower Drop',
    region: 'maze-alike',
    page: 'cave',
    shape: 'dead-end',
    size: 'small',
    features: [],
    openings: [{ word: 'upwar', kind: 'hole', where: 'ceiling' }],
    spots: ['floor', 'centre'],
    scenery: [
      {
        name: 'drop',
        words: ['hole', 'shaft'],
        answers: {
          examine:
            'The bottom of a small drop, and the wall is about as dull as the rest of the maze.',
          climb: 'It is a steep way up and a short way back to somewhere you already know.',
        },
        dark: 'Above you is the way back, and it is not very far.',
      },
    ],
    ignore: [{ word: 'end', reason: 'positional: says where things are, not a thing to examine' }],
    map: { x: 3, y: -4, level: 3 },
  },
  {
    location: 57,
    title: 'The Brink of the Thirty Foot Pit',
    region: 'maze-alike',
    page: 'cave',
    shape: 'ledge',
    size: 'medium',
    features: [
      { kind: 'pit', where: 'ahead', line: 0 },
      { kind: 'orange-stone', where: 'left', line: 1 },
    ],
    openings: [
      { word: 'climb', kind: 'hole', where: 'ahead' },
      { word: 'west', kind: 'passage', where: 'left' },
      { word: 'east', kind: 'passage', where: 'right' },
      { word: 'north', kind: 'passage', where: 'behind' },
      { word: 'south', kind: 'passage', where: 'behind' },
    ],
    spots: ['left', 'right', 'behind'],
    scenery: [
      {
        name: 'wall',
        words: ['walls', 'side'],
        answers: {
          examine:
            'One wall of the pit is rough rock; the other is half hidden by the great orange column.',
        },
        like: 'wall',
      },

      {
        name: 'pit',
        words: ['thirty foot pit', 'drop', 'brink'],
        answers: {
          examine:
            'Thirty feet of shadow with the bottom out of sight and keeping itself to itself.',
          climb:
            'You could climb down, and then you would have no way back up. Think about the order of things.',
          listen: 'Nothing from the bottom at all, which is not as comforting as it sounds.',
        },
        dark: 'The pit is only a feeling of emptiness in front of your boots.',
      },
      {
        name: 'column',
        words: ['orange column', 'pillar', 'orange stone', 'massive column'],
        answers: {
          examine:
            'A massive column of orange stone running down one wall, thick as a tree and about as keen to move.',
          climb:
            'It looks climbable, but the going down would be easy and the coming back up is the bit to worry about.',
          break: 'Stone that old does not take kindly to being told what to do.',
        },
        dark: 'A rough orange column under your hand, warm and solid.',
      },
    ],
    ignore: [
      { word: 'level', reason: 'positional: the maze carries on at this depth' },
      { word: 'maze', reason: 'the room itself, or the place around it' },
      { word: 'foot', reason: 'a measure, not a thing' },
    ],
    map: { x: 4, y: -3, level: 3 },
  },
  {
    location: 58,
    title: 'Dead End at the Brink',
    region: 'maze-alike',
    page: 'cave',
    shape: 'dead-end',
    size: 'cramped',
    features: [],
    openings: [{ word: 'east', kind: 'passage', where: 'behind' }],
    spots: ['floor', 'centre'],
    scenery: [
      {
        name: 'wall',
        words: ['end', 'dead end'],
        answers: {
          examine: 'A wall at the end of a short passage, plain and unhelpful about everything.',
        },
        dark: 'A plain wall, and you are glad of one thing at least: you know where it is.',
        like: 'wall',
      },
    ],
    map: { x: 4, y: -4, level: 3 },
  },
];
