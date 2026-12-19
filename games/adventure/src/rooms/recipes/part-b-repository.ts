/**
 * Drafts for the two ends of the Repository, reviewed by the art director before they ship.
 * Locations 115 and 116. Nearly everything in the room is a game object, so the scenery here is
 * only the torches, the sign and the floor; the rest the original handles.
 */
import type { RoomRecipe } from '../recipe';

export const PART_B_REPOSITORY: readonly RoomRecipe[] = [
  {
    location: 115,
    title: 'Repository, Northeast End',
    region: 'repository',
    page: 'cave',
    shape: 'hall',
    size: 'giant',
    signature: 'repository-ne',
    features: [
      { kind: 'dome', where: 'ceiling', scale: 2, line: 0 },
      { kind: 'shelf', where: 'left', scale: 1, line: 3 },
      { kind: 'sign', where: 'right', scale: 1, line: 5 },
      { kind: 'mirror', where: 'left', scale: 2, line: 6 },
    ],
    openings: [{ word: 'sw', kind: 'passage', where: 'behind' }],
    spots: ['left', 'right', 'floor'],
    scenery: [
      {
        name: 'wall',
        words: ['walls'],
        answers: {
          examine:
            'The wall is lost behind the mirror, which hangs along it like a long still pond.',
        },
        like: 'wall',
      },
      {
        name: 'rods',
        words: ['rod', 'stars'],
        answers: {
          examine:
            'A bundle of black iron rods, each with a rusty star on one end, tied together with the air of a very old sheaf.',
          take: 'They are well bundled, and so is the cave. You leave them be.',
        },
      },
      {
        name: 'beanstalks',
        words: ['beanstalk', 'nursery', 'plants', 'seedlings'],
        answers: {
          examine:
            'A bed of young beanstalks, soft and green, rustling together as if having a small private conversation.',
          listen: 'A murmur of leaves, and every now and then what might be a giggle.',
          eat: 'You decide the beanstalks have plans of their own.',
        },
      },

      {
        name: 'torches',
        words: ['torch', 'torches', 'massive torches', 'light'],
        answers: {
          examine:
            'Huge torches high above, burning with a smoky yellow flame that has clearly never been let out.',
          climb: 'They are bolted far above the reach of any sensible ladder.',
          smell: 'Smoke, and a warm, old-fashioned sort of heat.',
        },
      },
      {
        name: 'sign',
        words: ['sign', 'notice'],
        answers: {
          examine:
            'Neat capitals asking, very politely, for quiet. The dwarves are clearly the people to listen to here.',
          take: 'It is fixed to the rock and it intends to stay that way.',
        },
      },
      {
        name: 'floor',
        words: ['floor', 'ground'],
        answers: {
          examine:
            'Flat, cool stone that has been walked over by a great many feet, most of them dwarvish.',
        },
        like: 'floor',
      },
    ],
    ignore: [
      { word: 'ends', reason: "the ends of the rods; the rods' entry covers them" },
      { word: 'stars', reason: "the marks on the rods; the rods' entry covers them" },
      { word: 'side', reason: 'positional: says where things are, not a thing to examine' },
      { word: 'room', reason: 'the room itself, or the place around it' },

      { word: 'bottles', reason: 'game object: the original handles it' },
      { word: 'oysters', reason: 'game object: the original handles it' },
      { word: 'lanterns', reason: 'game object: the original handles it' },
      { word: 'dwarves', reason: 'game object: the original handles them' },
      { word: 'mirror', reason: 'game object: the original handles it' },
      { word: 'pile', reason: 'a heap of game objects, not a thing of its own' },
      { word: 'bed', reason: 'a heap of game objects, not a thing of its own' },
      { word: 'bundle', reason: 'a heap of game objects, not a thing of its own' },
      { word: 'collection', reason: 'a heap of game objects, not a thing of its own' },
      { word: 'objects', reason: 'game objects: the original handles them' },
      { word: 'program', reason: 'a name, not a thing' },
      { word: 'repository', reason: 'the room itself' },
      { word: 'end', reason: 'positional' },
      { word: 'distance', reason: 'positional' },
    ],
    map: { x: 20, y: 4, level: 1 },
  },
  {
    location: 116,
    title: 'Repository, Southwest End',
    region: 'repository',
    page: 'cave',
    shape: 'hall',
    size: 'giant',
    signature: 'repository-sw',
    features: [
      { kind: 'pit', where: 'left', scale: 1, line: 1 },
      { kind: 'shelf', where: 'right', scale: 1, line: 2 },
      { kind: 'pillows', where: 'floor', scale: 1, line: 4 },
      { kind: 'mirror', where: 'ahead', scale: 2, line: 5 },
      { kind: 'grate', where: 'floor', scale: 1, line: 6 },
      { kind: 'sign', where: 'right', scale: 0.5, line: 6 },
    ],
    openings: [
      { word: 'ne', kind: 'passage', where: 'ahead' },
      { word: 'down', kind: 'hole', where: 'floor' },
    ],
    spots: ['left', 'right', 'floor'],
    scenery: [
      {
        name: 'rods',
        words: ['rod', 'marks', 'bundle'],
        answers: {
          examine:
            'A bundle of black rods with rusty marks on their ends, each mark a little different from the next.',
          take: 'They are bundled tight, and you have no use for a bundle of rods.',
        },
      },
      {
        name: 'cages',
        words: ['cage', 'wicker'],
        answers: {
          examine:
            'A row of small wicker cages, woven with great patience. Each holds one very sulky bird.',
          open: 'The little doors are fastened, and the birds look as though they have an opinion about it.',
          listen: 'A row of small, unimpressed sounds.',
        },
      },

      {
        name: 'pit',
        words: ['pit', 'snake pit', 'pit of snakes'],
        answers: {
          examine:
            'A pit with a fierce green population. You would like to keep the population in there.',
          listen: 'A dry, busy rustle from down in the pit, and then a sudden lot of quiet.',
          push: 'Not a chance. The pit is well-guarded by its own residents.',
        },
      },
      {
        name: 'sign',
        words: ['sign', 'notice', 'sign by the grate'],
        answers: {
          examine:
            'A sign by the grate makes a promise about a vault and its keys. The promise is being kept somewhere else.',
          take: 'It is screwed to the floor and not interested in moving.',
        },
      },
      {
        name: 'floor',
        words: ['floor', 'ground'],
        answers: {
          examine:
            'Dusty stone scattered with velvet cushions, which look more comfortable than anything else in the cave.',
        },
        like: 'floor',
      },
    ],
    ignore: [
      { word: 'feet', reason: 'a measure, not a thing' },
      { word: 'vault', reason: "part of the sign's wording, which the sign answers for" },
      { word: 'marks', reason: "the marks on the rods; the rods' entry covers them" },
      { word: 'ends', reason: "the ends of the rods; the rods' entry covers them" },
      { word: 'number', reason: 'a measure, not a thing' },
      { word: 'office', reason: "part of the sign's wording, which the sign answers for" },

      { word: 'snakes', reason: 'game object: the original handles them' },
      { word: 'bird', reason: 'game object: the original handles it' },
      { word: 'pillows', reason: 'game object: the original handles them' },
      { word: 'mirror', reason: 'game object: the original handles it' },
      { word: 'grate', reason: 'game object: the original handles it' },
      { word: 'row', reason: 'positional' },
      { word: 'corner', reason: 'positional' },
      { word: 'side', reason: 'positional' },
      { word: 'repository', reason: 'the room itself' },
      { word: 'end', reason: 'positional' },
    ],
    map: { x: 19, y: 5, level: 1 },
  },
];
