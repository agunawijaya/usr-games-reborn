/**
 * Drafts for the Hall of Mists, its fissure and the low crawls around it (locations 15, 17, 21,
 * 22, 27, 40, 41 and 59). Reviewed by the art director before they reach the book.
 */
import type { RoomRecipe } from '../recipe';

export const PART_A_MISTS: readonly RoomRecipe[] = [
  {
    location: 15,
    title: 'Hall of Mists',
    region: 'mists',
    page: 'cave',
    shape: 'hall',
    size: 'giant',
    signature: 'hall-of-mists',
    features: [
      { kind: 'mist', where: 'centre', line: 3 },
      { kind: 'staircase', where: 'right', line: 2 },
      { kind: 'dome', where: 'ceiling', line: 5 },
    ],
    openings: [
      { word: 'west', kind: 'passage', where: 'ahead' },
      { word: 'left', kind: 'passage', where: 'left' },
      { word: 'stair', kind: 'stairs', where: 'right' },
      { word: 'dome', kind: 'gap', where: 'ceiling' },
    ],
    spots: ['left', 'centre', 'right'],
    scenery: [
      {
        name: 'hall',
        words: ['vast hall', 'chamber', 'room', 'walls'],
        answers: {
          examine:
            'It runs off into the gloom to the west with no sign of its far end, which is either very large or very shy.',
          listen: 'The hall takes every sound you make and hands it back a little late.',
        },
      },
      {
        name: 'mist',
        words: ['wisps', 'white mist', 'mists', 'wisp'],
        answers: {
          examine:
            'White wisps swaying to and fro, almost as if they have their own opinions about which way to drift.',
          take: 'You close your hand and find only cold air and a faint tickle. The mist holds its shape without your help.',
          smell: 'Cold and clean, with a hint of stone and a long, long way from anywhere.',
          drink: 'You would mostly drink air, and the air is not much of a meal.',
        },
      },
      {
        name: 'staircase',
        words: ['stairs', 'stair', 'stone stairs', 'wide stair'],
        answers: {
          examine:
            'A wide stone staircase going down into a darker part of the hall, worn in the middle by feet that were more sure of themselves.',
          climb:
            'Down is easy. Up is a question for later, and you will have to be quick about it.',
          push: 'It is stone and does not move for pushing. Your shoulder is the only thing that moves.',
        },
      },
      {
        name: 'dome',
        words: ['roof', 'ceiling', 'top', 'passage at the top'],
        answers: {
          examine:
            'Far above, a dome of pale rock with a dark opening at its top, too high for you to reach from here.',
          climb:
            'It is much too smooth and steep to climb, and the top is not somewhere you would get to on foot.',
        },
      },
      {
        name: 'wind',
        words: ['draught', 'breeze', 'air', 'cold wind'],
        answers: {
          examine:
            'A cold breath coming up the stairs with the patience of something that has nowhere else to be.',
          listen: 'A low, steady moan up the staircase, as if the wind is clearing its throat.',
        },
      },
    ],
    ignore: [
      { word: 'sight', reason: 'positional: says where things are, not a thing to examine' },
      { word: 'openings', reason: 'a way on, covered by the openings' },

      { word: 'end', reason: 'positional: the reader stands at one end of the hall' },
      { word: 'side', reason: 'positional: the openings lie to either side of the hall' },
    ],
    map: { x: 0, y: 0, level: 2 },
  },
  {
    location: 17,
    title: 'East Bank of the Fissure',
    region: 'mists',
    page: 'cave',
    shape: 'ledge',
    size: 'large',
    signature: 'fissure',
    features: [
      { kind: 'fissure', where: 'ahead', line: 0 },
      { kind: 'mist', where: 'centre', line: 1 },
    ],
    openings: [
      { word: 'hall', kind: 'passage', where: 'behind' },
      { word: 'jump', kind: 'gap', where: 'ahead' },
      { word: 'over', kind: 'gap', where: 'ahead' },
    ],
    spots: ['left', 'centre', 'behind'],
    scenery: [
      {
        name: 'fissure',
        words: ['crack', 'chasm', 'gap', 'split'],
        answers: {
          examine:
            'It slices clear across the hall, too wide to jump and too deep to see the bottom of through the mist.',
          climb:
            'The walls drop straight down to nothing you want to meet. The far side is no closer for trying.',
          listen: 'A far-off trickle and then only the hush of the mist.',
          smell:
            'Cold stone, and the faint tang of something that has been down there a very long time.',
        },
      },
      {
        name: 'mist',
        words: ['thick mist', 'fog', 'wisps', 'white mist'],
        answers: {
          examine:
            'Thick, white and slow, lying along the fissure like wool that has been left out in the rain.',
          take: 'Your fingers close on cold nothing, and the mist considers it a fair trade.',
          smell: 'Damp and cold, and somehow a little bit of chalk.',
        },
      },
    ],
    ignore: [
      { word: 'hall', reason: 'the room itself, or the place around it' },
      { word: 'bank', reason: 'positional: the east bank is where the reader stands' },
    ],
    map: { x: -1, y: 0, level: 2 },
  },
  {
    location: 21,
    title: 'Not Quite Across',
    region: 'mists',
    page: 'cave',
    shape: 'dead-end',
    size: 'small',
    features: [],
    openings: [],
    spots: ['floor', 'centre'],
    scenery: [],
    map: { x: -1, y: 1, level: 2 },
  },
  {
    location: 22,
    title: 'Beneath the Dome',
    region: 'mists',
    page: 'cave',
    shape: 'dead-end',
    size: 'large',
    features: [{ kind: 'dome', where: 'ceiling', line: 0 }],
    openings: [],
    spots: ['floor', 'centre'],
    scenery: [
      {
        name: 'dome',
        words: ['roof', 'ceiling', 'top'],
        answers: {
          examine: 'Smooth, pale and unclimbable, with no handholds for anyone at all.',
          climb:
            'Every handhold you could want is somewhere else. The dome is not going to be talked into it.',
        },
      },
    ],
    map: { x: 1, y: 0, level: 2 },
  },
  {
    location: 27,
    title: 'West Bank of the Fissure',
    region: 'mists',
    page: 'cave',
    shape: 'ledge',
    size: 'large',
    signature: 'fissure-west',
    features: [{ kind: 'fissure', where: 'ahead', line: 0 }],
    openings: [
      { word: 'north', kind: 'passage', where: 'right' },
      { word: 'west', kind: 'crawl', where: 'left' },
      { word: 'over', kind: 'gap', where: 'behind' },
    ],
    spots: ['left', 'centre', 'behind'],
    scenery: [
      {
        name: 'fissure',
        words: ['crack', 'chasm', 'gap', 'split'],
        answers: {
          examine:
            'From this side it is just as wide as it was from the other, which is some comfort and no help at all.',
          climb: 'Sheer on this side too, and the wall has no friends.',
          listen: 'The far bank is silent, and the silence has a slightly smug quality.',
        },
      },
    ],
    ignore: [
      { word: 'hall', reason: 'the room itself, or the place around it' },
      { word: 'mists', reason: "part of the place's name" },

      { word: 'side', reason: 'positional: the west side is simply where the reader stands' },
    ],
    map: { x: -2, y: 0, level: 2 },
  },
  {
    location: 40,
    title: 'Low Crawl Above the Mists',
    region: 'mists',
    page: 'cave',
    shape: 'crawl',
    size: 'small',
    features: [],
    openings: [{ word: 'passa', kind: 'passage', where: 'ahead' }],
    spots: ['floor', 'centre'],
    scenery: [
      {
        name: 'passage',
        words: ['crawl', 'low passage', 'wide passage', 'tunnel'],
        answers: {
          examine:
            'Very low and surprisingly wide, which is an odd combination that someone must have planned on purpose.',
          climb: 'There is no climbing in a crawl. There is just forward, one elbow at a time.',
        },
      },
    ],
    ignore: [
      { word: 'hall', reason: 'the room itself, or the place around it' },
      { word: 'mists', reason: "part of the place's name" },
    ],
    map: { x: -2, y: -1, level: 2 },
  },
  {
    location: 41,
    title: 'West End of the Hall',
    region: 'mists',
    page: 'cave',
    shape: 'passage',
    size: 'medium',
    features: [{ kind: 'tunnel', where: 'behind', line: 2 }],
    openings: [
      { word: 'west', kind: 'crawl', where: 'left' },
      { word: 'north', kind: 'crawl', where: 'right' },
      { word: 'passa', kind: 'passage', where: 'behind' },
      { word: 'east', kind: 'passage', where: 'ahead' },
    ],
    spots: ['floor', 'left', 'right'],
    scenery: [
      {
        name: 'floor',
        words: ['ground'],
        answers: {
          examine:
            'The floor of the hall runs on west, and the little passage to the south sits well above it.',
        },
        like: 'floor',
      },

      {
        name: 'passage',
        words: ['little passage', 'high passage', 'opening', 'ledge'],
        answers: {
          examine:
            'A little passage set six feet up the wall, the sort of door you only use if someone gives you a leg up.',
          climb:
            'Six feet is a fair stretch from a standing start. Reaching it would be a matter of effort and some hope.',
        },
      },
      {
        name: 'crawl',
        words: ['low wide crawl', 'crawls'],
        answers: {
          examine:
            'Two low ways out of the hall, both looking as though they would rather you crawled than stood.',
        },
      },
    ],
    ignore: [
      { word: 'feet', reason: 'a measure, not a thing' },
      { word: 'hall', reason: 'the room itself, or the place around it' },
      { word: 'mists', reason: "part of the place's name" },
      { word: 'end', reason: "positional: the west end is the reader's spot in the hall" },
    ],
    map: { x: -3, y: 0, level: 2 },
  },
  {
    location: 59,
    title: 'Second Crawl North of the Hall',
    region: 'mists',
    page: 'cave',
    shape: 'crawl',
    size: 'small',
    features: [],
    openings: [{ word: 'passa', kind: 'passage', where: 'behind' }],
    spots: ['floor', 'centre'],
    scenery: [
      {
        name: 'passage',
        words: ['crawl', 'low passage', 'wide passage'],
        answers: {
          examine:
            'It is the same low wide passage you crawled through a moment ago, and it would be cruel to make you crawl back.',
          climb:
            'Climbing is not on the menu in a crawl. Forward and backward are the only directions available.',
        },
      },
    ],
    ignore: [
      { word: 'hall', reason: 'the room itself, or the place around it' },
      { word: 'mists', reason: "part of the place's name" },
    ],
    map: { x: -3, y: -1, level: 2 },
  },
];
