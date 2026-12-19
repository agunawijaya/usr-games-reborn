/**
 * Drafts for the window over the pit and the dusty rock rooms beneath the Hall of Mists (locations
 * 35 to 39). Reviewed by the art director before they reach the book.
 */
import type { RoomRecipe } from '../recipe';

export const PART_A_PIT_WINDOW: readonly RoomRecipe[] = [
  {
    location: 35,
    title: 'The Window over the Pit',
    region: 'pit-window',
    page: 'cave',
    shape: 'ledge',
    size: 'giant',
    features: [
      { kind: 'window', where: 'ahead', line: 0 },
      { kind: 'pit', where: 'centre', line: 0 },
      { kind: 'mist', where: 'floor', line: 2 },
    ],
    openings: [
      { word: 'east', kind: 'passage', where: 'right' },
      { word: 'jump', kind: 'gap', where: 'ahead' },
      { word: 'y2', kind: 'passage', where: 'left' },
    ],
    spots: ['floor', 'left', 'right'],
    scenery: [
      {
        name: 'floor',
        words: ['ground', 'bottom'],
        answers: {
          examine:
            'A pale floor, a long way down, with the mist lying across it like a thin sheet.',
          take: 'It is fifty feet below you. You settle for looking.',
        },
      },

      {
        name: 'window',
        words: ['low window', 'opening', 'lit room', 'window opening'],
        answers: {
          examine:
            'A low square opening in the cave wall, with the pit yawning beyond it and a lit room on the far side.',
          climb:
            'You are already at the window. The rest of the wall is a different proposition, and a worse one.',
          break:
            'The stone around it has been here far longer than you have, and it is not going to be argued out of its frame.',
        },
      },
      {
        name: 'pit',
        words: ['huge pit', 'drop', 'void'],
        answers: {
          examine:
            'So huge that the top and the bottom are both somewhere you cannot see from here.',
          take: 'The pit is not for taking, and the mist in it is not for sharing.',
          listen: 'A slow, wide sound from the bottom of it, like a long breath let out.',
        },
      },
      {
        name: 'dust',
        words: ['marks', 'footprints', 'dust marks', 'dusty ledge'],
        answers: {
          examine:
            'Fine grey dust, full of footprints that are not yours and not from so very long ago.',
          take: 'It slips through your fingers and leaves a thin grey line on your sleeve.',
          smell: 'Old chalk and a little bit of leather.',
        },
      },
      {
        name: 'mist',
        words: ['white mist', 'traces', 'mists'],
        answers: {
          examine:
            'Pale traces lying along the floor of the pit, drifting thicker towards the right.',
          smell: 'Cool and faintly sweet, like a cupboard that has been shut for years.',
        },
      },
    ],
    ignore: [
      { word: 'feet', reason: 'a measure, not a thing' },
      { word: 'sight', reason: 'positional: says where things are, not a thing to examine' },
      { word: 'room', reason: 'the room itself, or the place around it' },
      { word: 'figure', reason: 'game object: the original handles the shadowy figure' },
    ],
    map: { x: -2, y: -2, level: 3 },
  },
  {
    location: 36,
    title: 'The Dirty Broken Passage',
    region: 'pit-window',
    page: 'cave',
    shape: 'passage',
    size: 'medium',
    features: [
      { kind: 'mud', where: 'floor', line: 0 },
      { kind: 'hole', where: 'ceiling', line: 3 },
    ],
    openings: [
      { word: 'crawl', kind: 'crawl', where: 'right' },
      { word: 'west', kind: 'passage', where: 'left' },
      { word: 'hole', kind: 'hole', where: 'ceiling' },
    ],
    spots: ['floor', 'left', 'right'],
    scenery: [
      {
        name: 'passage',
        words: ['broken passage', 'dirty passage', 'passageway'],
        answers: {
          examine:
            'Broken and grimy, as if it was mended once and the mending was not taken seriously.',
          climb:
            'It is level enough to walk, which is a relief. The passage has no opinion about climbing.',
        },
      },
      {
        name: 'hole',
        words: ['hole above', 'opening above', 'ceiling hole'],
        answers: {
          examine:
            'A hole in the roof with another passage beyond it, and a film of dust blocking the view.',
          climb:
            'It is a stretch from the floor. You would need a boost, or a very good reason, and somebody to hold your ankles.',
        },
      },
      {
        name: 'dirt',
        words: ['grime', 'grit', 'muck'],
        answers: {
          examine: 'Grey grit and grime, the kind of dirt that has settled in for good.',
          take: 'It sticks to your fingers with a determination you can only admire.',
        },
        like: 'mud',
      },
    ],
    ignore: [{ word: 'crawl', reason: 'a way on, covered by the openings' }],
    map: { x: 0, y: -1, level: 4 },
  },
  {
    location: 37,
    title: 'The Brink of the Small Pit',
    region: 'pit-window',
    page: 'cave',
    shape: 'ledge',
    size: 'small',
    features: [{ kind: 'pit', where: 'floor', line: 0 }],
    openings: [
      { word: 'climb', kind: 'hole', where: 'floor' },
      { word: 'west', kind: 'crawl', where: 'left' },
    ],
    spots: ['floor', 'left'],
    scenery: [
      {
        name: 'pit',
        words: ['small pit', 'clean pit', 'hole'],
        answers: {
          examine: 'Small, clean and climbable, which is a rare thing for a pit to admit.',
          climb:
            'It is clean enough to climb down, and you would have to climb back up, so consider both halves before you start.',
          listen:
            'A tiny trickle from the bottom, too quiet to be a stream and too busy to be nothing.',
        },
      },
      {
        name: 'brink',
        words: ['edge', 'rim', 'lip'],
        answers: {
          examine:
            'A neat, level lip of rock, clean enough to sit on and not quite safe enough to forget about.',
        },
      },
    ],
    ignore: [
      { word: 'crawl', reason: 'a way on, covered by the openings' },

      {
        word: 'brink',
        reason: 'positional: the brink is where the reader stands, described above',
      },
    ],
    map: { x: 1, y: -1, level: 4 },
  },
  {
    location: 38,
    title: 'The Bottom of the Small Pit',
    region: 'pit-window',
    page: 'cave',
    shape: 'pit',
    size: 'small',
    features: [
      { kind: 'stream', where: 'floor', line: 0 },
      { kind: 'slit', where: 'left', line: 0 },
      { kind: 'slit', where: 'right', line: 0 },
    ],
    openings: [
      { word: 'climb', kind: 'path', where: 'ceiling' },
      { word: 'slit', kind: 'crack', where: 'left' },
    ],
    spots: ['left', 'right', 'floor'],
    scenery: [
      {
        name: 'pit',
        words: ['hole', 'bowl'],
        answers: {
          examine:
            'A small clean pit, with the stream running in at one side and out of the other like a very tidy sink.',
          enter: 'You are already in it.',
        },
      },

      {
        name: 'stream',
        words: ['little stream', 'water', 'trickle'],
        answers: {
          examine:
            'A little stream that comes in through one slit and goes out through another, as if it is only visiting.',
          drink: 'Cold and clean, and quite unbothered by your interest.',
          take: 'A bottle might catch some if you are quick about it. Your hands would only be a rumour.',
          listen: 'A busy little chatter, like a neighbour who has nothing to hide.',
        },
        like: 'water',
      },
      {
        name: 'slits',
        words: ['slit', 'tiny slits', 'cracks', 'openings'],
        answers: {
          examine:
            'Tiny slits in the rock, each one far too narrow for anything you would like to follow.',
          smell: 'Damp stone, with the cool edge of running water.',
        },
      },
    ],
    ignore: [
      { word: 'bottom', reason: 'positional: says where things are, not a thing to examine' },
      { word: 'exits', reason: 'a way on, covered by the openings' },
    ],
    map: { x: 1, y: -1, level: 5 },
  },
  {
    location: 39,
    title: 'The Room of Dusty Rocks',
    region: 'pit-window',
    page: 'cave',
    shape: 'chamber',
    size: 'large',
    features: [
      { kind: 'rubble', where: 'floor', line: 0 },
      { kind: 'hole', where: 'floor', line: 1 },
      { kind: 'crack', where: 'ahead', line: 2 },
    ],
    openings: [
      { word: 'passa', kind: 'passage', where: 'right' },
      { word: 'hole', kind: 'hole', where: 'floor' },
    ],
    spots: ['floor', 'left', 'right'],
    scenery: [
      {
        name: 'floor',
        words: ['ground'],
        answers: {
          examine:
            'The floor is crowded with dusty rocks, and has one big hole in it, which is the interesting part.',
        },
        like: 'floor',
      },

      {
        name: 'rocks',
        words: ['rock', 'dusty rocks', 'dust', 'stones', 'rubble'],
        answers: {
          examine:
            'Grey and dusty, each one wearing a fine coat that shows every fingerprint you leave on it.',
          take: 'You lift one and a small cloud rises with it, very pleased with the arrangement.',
        },
        like: 'rock',
      },
      {
        name: 'hole',
        words: ['big hole', 'hole in the floor', 'opening'],
        answers: {
          examine: 'A big, dark hole in the floor, with the cave smell coming up out of it.',
          climb: 'There is no ladder and the sides are not getting any friendlier.',
          push: 'You can push dust and small stones in, and they all go quietly.',
        },
      },
      {
        name: 'cracks',
        words: ['crack', 'splits', 'lines'],
        answers: {
          examine:
            'Cracks everywhere, running off in all directions as if the floor could not decide where to go.',
          listen:
            'A faint creak from somewhere in the cracks, the sound of old stone thinking about settling.',
        },
      },
    ],
    ignore: [
      { word: 'passage', reason: 'a way on, covered by the openings' },
      { word: 'room', reason: 'the room itself, or the place around it' },
    ],
    map: { x: -1, y: -1, level: 4 },
  },
];
