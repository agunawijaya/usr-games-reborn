/**
 * Drafts for the canyons and the dragon's room, reviewed by the art director before they ship.
 * Locations 71 to 78, 109 and 119 to 121: the secret canyons, the tight canyon below them and the
 * mirror canyon. Texts and answers are ours; the original only supplies where things stand.
 */
import type { RoomRecipe } from '../recipe';

export const PART_B_CANYONS_DRAGON: readonly RoomRecipe[] = [
  {
    location: 71,
    title: 'Three-Way Canyon',
    region: 'canyons-dragon',
    page: 'cave',
    shape: 'canyon',
    size: 'large',
    features: [],
    openings: [
      { word: 'north', kind: 'canyon', where: 'ahead' },
      { word: 'south', kind: 'canyon', where: 'behind' },
      { word: 'se', kind: 'canyon', where: 'right' },
    ],
    spots: ['left', 'right', 'floor'],
    scenery: [
      {
        name: 'canyon walls',
        words: ['wall', 'walls', 'canyon wall', 'rock wall'],
        answers: {
          examine:
            'Pale rock, banded in layers, as if the canyon has been slowly unpacking itself for ages.',
          climb:
            'The ledges are a polite suggestion, not a staircase. You decide to stay on the floor.',
        },
        like: 'wall',
      },
      {
        name: 'canyon',
        words: ['canyons', 'secret canyon', 'three canyons'],
        answers: {
          examine: 'Three canyons meet here and none of them agrees on which one is the main road.',
          take: "You can't carry a canyon. A long look is free, though, and you're welcome to it.",
        },
      },
    ],
    ignore: [
      { word: 'junction', reason: 'a place, not a thing' },
      { word: 'north', reason: 'direction' },
      { word: 'south', reason: 'direction' },
    ],
    map: { x: 1, y: 2, level: 1 },
  },
  {
    location: 74,
    title: 'Ledge Over the Tight Canyon',
    region: 'canyons-dragon',
    page: 'cave',
    shape: 'ledge',
    size: 'medium',
    features: [{ kind: 'crack', where: 'floor', scale: 2, line: 1 }],
    openings: [
      { word: 'east', kind: 'canyon', where: 'right' },
      { word: 'west', kind: 'canyon', where: 'left' },
      { word: 'down', kind: 'crack', where: 'floor' },
    ],
    spots: ['left', 'right', 'floor'],
    scenery: [
      {
        name: 'tight canyon',
        words: ['very tight canyon', 'canyon below', 'canyon', 'drop'],
        answers: {
          examine:
            'Fifteen feet down, the canyon is narrow enough to feel like a seam. Looking down it makes your stomach ask questions.',
          climb: 'Going down is easy. The canyon is less interested in helping you back up.',
          enter:
            'You could lower yourself in. Then you would have a long time to think about the ladder.',
        },
      },
    ],
    ignore: [
      { word: 'feet', reason: 'a measure, not a thing' },
      { word: 'end', reason: 'a stretch of canyon, covered by the openings' },
    ],
    map: { x: 3, y: 2, level: 1 },
  },
  {
    location: 75,
    title: 'Wide Place in the Tight Canyon',
    region: 'canyons-dragon',
    page: 'cave',
    shape: 'canyon',
    size: 'medium',
    features: [],
    openings: [
      { word: 'north', kind: 'canyon', where: 'ahead' },
      { word: 'south', kind: 'canyon', where: 'behind' },
    ],
    spots: ['left', 'right', 'floor'],
    scenery: [
      {
        name: 'tight canyon',
        words: ['canyon', 'canyons', 'very tight canyon'],
        answers: {
          examine:
            'Here the canyon finally has room to breathe. Both ways out of it are a good deal narrower.',
          take: 'Sadly, the canyon is not something you can fit into a bag.',
        },
      },
    ],
    ignore: [{ word: 'place', reason: 'a spot in the canyon, covered by the room itself' }],
    map: { x: 3, y: 3, level: 2 },
  },
  {
    location: 76,
    title: 'Too Tight to Go On',
    region: 'canyons-dragon',
    page: 'cave',
    shape: 'dead-end',
    size: 'cramped',
    features: [],
    openings: [{ word: 'north', kind: 'canyon', where: 'ahead' }],
    spots: ['floor', 'left'],
    scenery: [
      {
        name: 'tight canyon',
        words: ['canyon', 'canyons'],
        answers: {
          examine:
            'It narrows until a bottle would feel cramped. Going on would be a feat of squeezing, not of exploring.',
          climb: 'You could try, but the walls have already made their feelings clear about it.',
        },
      },
    ],
    ignore: [{ word: 'south', reason: 'direction' }],
    map: { x: 3, y: 4, level: 2 },
  },
  {
    location: 77,
    title: 'The Tall Canyon',
    region: 'canyons-dragon',
    page: 'cave',
    shape: 'canyon',
    size: 'large',
    features: [],
    openings: [
      { word: 'crawl', kind: 'crawl', where: 'ahead' },
      { word: 'east', kind: 'canyon', where: 'behind' },
      { word: 'west', kind: 'canyon', where: 'left' },
    ],
    spots: ['left', 'right', 'floor'],
    scenery: [
      {
        name: 'tall canyon',
        words: ['canyon', 'canyons', 'canyon walls'],
        answers: {
          examine:
            'So tall that the sky has to be asked politely to show itself, and it mostly declines.',
          listen: 'Nothing but your own footsteps coming back a little late.',
        },
      },
    ],
    ignore: [
      { word: 'crawl', reason: 'a way on, covered by the openings' },

      { word: 'feet', reason: 'a measure, not a thing' },
      { word: 'side', reason: 'positional' },
    ],
    map: { x: 2, y: 2, level: 2 },
  },
  {
    location: 78,
    title: 'Boulder Dead End',
    region: 'canyons-dragon',
    page: 'cave',
    shape: 'dead-end',
    size: 'medium',
    features: [{ kind: 'boulders', where: 'ahead', scale: 2, line: 0 }],
    openings: [{ word: 'south', kind: 'canyon', where: 'behind' }],
    spots: ['floor', 'left', 'right'],
    scenery: [
      {
        name: 'boulders',
        words: ['boulder', 'mass of boulders', 'mass', 'stones'],
        answers: {
          examine:
            'Stones piled higher than your head, fitted together like a jigsaw that has given up on its picture.',
          take: 'You lift one edge and the whole heap shifts its weight and looks at you with pity.',
          climb:
            'You manage three stones before the pile starts to slide. You come down a good deal faster.',
          push: 'It is not moving, and neither is the canyon that brought you here.',
        },
      },
    ],
    ignore: [
      { word: 'canyon', reason: 'a way on, covered by the openings' },
      { word: 'dead end', reason: 'a place, not a thing' },
    ],
    map: { x: 1, y: 3, level: 2 },
  },
  {
    location: 109,
    title: 'Mirror Canyon',
    region: 'canyons-dragon',
    page: 'cave',
    shape: 'canyon',
    size: 'large',
    signature: 'mirror-canyon',
    features: [
      { kind: 'mist', where: 'floor', line: 1 },
      { kind: 'mirror', where: 'centre', scale: 2, line: 3 },
      { kind: 'window', where: 'left', scale: 0.5, line: 5 },
      { kind: 'window', where: 'right', scale: 0.5, line: 5 },
    ],
    openings: [
      { word: 'north', kind: 'canyon', where: 'ahead' },
      { word: 'south', kind: 'canyon', where: 'behind' },
    ],
    spots: ['left', 'right', 'floor'],
    scenery: [
      {
        name: 'white mist',
        words: ['mist', 'white mist', 'mist floor'],
        answers: {
          examine: 'It rolls in from the north like cold milk poured slowly across the floor.',
          smell:
            'Damp stone and something like an old coin. Nothing dangerous, which is somehow worse.',
          enter:
            'You step in and can no longer see your own boots. You step back out, feeling sensible.',
        },
      },
      {
        name: 'walls',
        words: ['wall', 'canyon walls', 'canyon wall'],
        answers: {
          examine:
            'The walls climb far past the point where your lamp gives up, and the mist keeps their tops to itself.',
        },
        like: 'wall',
      },
      {
        name: 'window',
        words: ['windows', 'small window', 'window in the wall'],
        answers: {
          examine:
            'A narrow hole in the rock, high up and much too small for anything bigger than an idea.',
          climb: 'You would need a ladder, a rope or wings, and your bag has none of them.',
        },
      },
      {
        name: 'floor',
        words: ['ground', 'rock floor'],
        answers: {
          examine: 'Pale rock under a damp layer of mist, which keeps its secrets well.',
        },
        like: 'floor',
      },
    ],
    ignore: [
      { word: 'point', reason: 'positional: a spot in the air, not a thing' },

      { word: 'mirror', reason: 'game object: the original handles it' },
      { word: 'dwarves', reason: 'game object: the original handles them' },
      { word: 'feet', reason: 'a measure, not a thing' },
      { word: 'canyon', reason: 'the room itself' },
    ],
    map: { x: 1, y: 4, level: 1 },
  },
  {
    location: 119,
    title: 'Dragon Canyon',
    region: 'canyons-dragon',
    page: 'cave',
    shape: 'canyon',
    size: 'medium',
    // The canyon opens out where the dragon lies sprawled on its rug.
    widen: 2.3,
    signature: 'dragon-canyon',
    features: [],
    openings: [
      { word: 'north', kind: 'canyon', where: 'ahead' },
      { word: 'east', kind: 'canyon', where: 'right' },
    ],
    spots: ['left', 'floor', 'right'],
    scenery: [
      {
        name: 'canyon walls',
        words: ['wall', 'walls', 'canyon wall'],
        answers: {
          examine:
            'Smooth, cool rock that gives back your footsteps a moment late, as if it is listening.',
        },
        like: 'wall',
      },
    ],
    ignore: [
      { word: 'exits', reason: 'ways out, covered by the openings' },
      { word: 'canyon', reason: 'the room itself' },
    ],
    map: { x: 2, y: 1, level: 1 },
  },
  {
    location: 120,
    title: 'Canyon Bend, Lower',
    region: 'canyons-dragon',
    page: 'cave',
    shape: 'canyon',
    size: 'medium',
    // Where the original lays the dead dragon on its rug: as wide as the dragon's own canyon.
    widen: 2.3,
    features: [],
    openings: [
      { word: 'north', kind: 'canyon', where: 'ahead' },
      { word: 'east', kind: 'canyon', where: 'right' },
    ],
    spots: ['left', 'floor', 'right'],
    scenery: [
      {
        name: 'canyon walls',
        words: ['wall', 'walls', 'canyon wall'],
        answers: {
          examine:
            'Rock smoothed by water long gone. The bend has kept its shape better than most of the cave.',
        },
        like: 'wall',
      },
    ],
    ignore: [
      { word: 'exits', reason: 'a way on, covered by the openings' },
      { word: 'canyon', reason: 'the room itself' },
    ],
    map: { x: 2, y: 2, level: 1 },
  },
  {
    location: 121,
    title: 'Canyon Bend, Upper',
    region: 'canyons-dragon',
    page: 'cave',
    shape: 'canyon',
    size: 'medium',
    // The canyon opens out where the dragon lies sprawled on its rug.
    widen: 2.3,
    features: [],
    openings: [
      { word: 'east', kind: 'canyon', where: 'right' },
      { word: 'north', kind: 'canyon', where: 'ahead' },
    ],
    spots: ['left', 'floor', 'right'],
    scenery: [
      {
        name: 'canyon walls',
        words: ['wall', 'walls', 'canyon wall'],
        answers: {
          examine:
            'Rock with a fine dusting of the cave on it, as if nobody has leaned on these walls in years.',
        },
        like: 'wall',
      },
    ],
    ignore: [
      { word: 'exits', reason: 'a way on, covered by the openings' },
      { word: 'canyon', reason: 'the room itself' },
    ],
    map: { x: 3, y: 1, level: 1 },
  },
];
