/**
 * Drafts for the giant room, the waterfall cavern and the pit by the plant, reviewed by the art
 * director before they ship. Locations 88 to 95: the narrow corridor, the steep incline above the
 * great hall, the cave-in and the immense passage. The original supplies only the layout.
 */
import type { RoomRecipe } from '../recipe';

export const PART_B_GIANT_WATERFALL: readonly RoomRecipe[] = [
  {
    location: 88,
    title: 'Narrow Corridor Above the Leaves',
    region: 'giant-waterfall',
    page: 'cave',
    shape: 'passage',
    size: 'medium',
    features: [{ kind: 'hole', where: 'right', scale: 1, line: 1 }],
    openings: [
      { word: 'west', kind: 'passage', where: 'ahead' },
      { word: 'east', kind: 'passage', where: 'behind' },
      { word: 'down', kind: 'hole', where: 'right' },
    ],
    spots: ['floor', 'left', 'ahead'],
    scenery: [
      {
        name: 'hole',
        words: ['opening', 'window'],
        answers: {
          examine:
            'A round gap at the eastern end, and through it a tangle of green leaves, the first living colour in a long while.',
          listen: 'Leaves, rustling very faintly, as if from the far side of a wall.',
        },
      },

      {
        name: 'leaves',
        words: ['profusion of leaves', 'leaf', 'leaves', 'foliage'],
        answers: {
          examine: 'A thick green tangle seen through the hole, far below and very much alive.',
          smell: 'Green and sweet. It is the only fresh smell you have had in a while.',
          take: 'They are well out of reach down there, which is a relief for them.',
        },
      },
    ],
    ignore: [
      { word: 'sight', reason: 'positional: says where things are, not a thing to examine' },

      { word: 'corridor', reason: 'the room itself' },
      { word: 'end', reason: 'positional' },
    ],
    map: { x: 5, y: 9, level: 1 },
  },
  {
    location: 89,
    title: 'Plant Pit',
    region: 'giant-waterfall',
    page: 'cave',
    shape: 'pit',
    size: 'cramped',
    features: [{ kind: 'pit', where: 'floor', scale: 1, line: 0 }],
    openings: [
      { word: 'up', kind: 'hole', where: 'ahead' },
      { word: 'out', kind: 'hole', where: 'ahead' },
    ],
    spots: ['floor', 'left', 'right'],
    scenery: [
      {
        name: 'pit',
        words: ['pit', 'pit walls', 'pit sides', 'sides'],
        answers: {
          examine:
            'Smooth sides about the height of a tall man. The pit keeps its handholds to itself.',
          climb: 'You look for handholds and find only smooth rock and a mild sense of regret.',
          enter: 'You are already in it. The pit seems pleased about that.',
        },
      },
    ],
    ignore: [{ word: 'nothing', reason: 'not a thing you can examine' }],
    map: { x: 6, y: 10, level: 2 },
  },
  {
    location: 90,
    title: 'Out of the Pit',
    region: 'giant-waterfall',
    page: 'cave',
    shape: 'ledge',
    size: 'cramped',
    features: [{ kind: 'pit', where: 'floor', scale: 1, line: 0 }],
    openings: [{ word: 'out', kind: 'gap', where: 'ahead' }],
    spots: ['floor', 'left'],
    scenery: [
      {
        name: 'pit',
        words: ['pit', 'the pit'],
        answers: {
          examine: 'Behind you now, a pit that has lost its grip on you and knows it.',
          listen: 'Nothing from below. It has gone quiet in a sulky way.',
        },
      },
    ],
    ignore: [{ word: 'plant', reason: 'game object: the original handles it' }],
    map: { x: 6, y: 11, level: 2 },
  },
  {
    location: 91,
    title: 'Steep Incline',
    region: 'giant-waterfall',
    page: 'cave',
    shape: 'ledge',
    size: 'medium',
    features: [{ kind: 'ledge', where: 'floor', scale: 1, line: 0 }],
    openings: [
      { word: 'north', kind: 'passage', where: 'behind' },
      { word: 'down', kind: 'path', where: 'floor' },
    ],
    spots: ['left', 'floor'],
    scenery: [
      {
        name: 'incline',
        words: ['steep incline', 'slope', 'top', 'incline'],
        answers: {
          examine:
            'Steep enough to make the decision for you. Down is easy; up would be a long argument with gravity.',
          climb:
            'Going down, you would manage. Coming back up is a story for someone with better grip.',
          push: 'It is the incline that does the pushing, and it has been doing it for ages.',
        },
      },
      {
        name: 'large room',
        words: ['room below', 'room', 'big room'],
        answers: {
          examine: 'A large room below, quiet enough that you can almost hear it waiting for you.',
          listen: 'Faint, even breathing from the room below, or possibly just the rock settling.',
        },
      },
    ],
    ignore: [{ word: 'passage', reason: 'a way out, covered by the openings' }],
    map: { x: 4, y: 6, level: 1 },
  },
  {
    location: 92,
    title: 'The Giant Room',
    region: 'giant-waterfall',
    page: 'cave',
    shape: 'hall',
    size: 'giant',
    signature: 'giant-room',
    features: [
      { kind: 'dome', where: 'ceiling', scale: 2, line: 1 },
      { kind: 'writing', where: 'left', scale: 1, line: 3 },
    ],
    openings: [
      { word: 'south', kind: 'passage', where: 'behind' },
      { word: 'east', kind: 'passage', where: 'right' },
      { word: 'north', kind: 'passage', where: 'ahead' },
    ],
    spots: ['left', 'right', 'floor'],
    scenery: [
      {
        name: 'ceiling',
        words: ['roof', 'ceiling', 'high ceiling', 'top'],
        answers: {
          examine: 'Somewhere up there is a roof. Your lamp has stopped trying to find it.',
          climb: 'It is much too far up, and the lamp has already said so.',
        },
        like: 'ceiling',
      },
      {
        name: 'inscription',
        words: ['writing', 'scrawl', 'scrawled writing', 'words', 'rhyme', 'inscription'],
        answers: {
          examine:
            'Big, careless letters in a rhyme that no one bothered to check for sense. Someone was very proud of it.',
          take: 'It is on the wall, not in your hand, and it is staying there.',
          smell: 'Chalk or paint, and no smell at all, which is restful for a change.',
        },
      },
      {
        name: 'west wall',
        words: ['wall', 'walls', 'west wall'],
        answers: {
          examine:
            'Rough rock, scrawled on for the benefit of whoever comes next. It is hard to miss.',
        },
        like: 'wall',
      },
    ],
    ignore: [
      { word: 'lamp', reason: 'game object: the original handles it' },
      { word: 'passages', reason: 'ways out, covered by the openings' },
      { word: 'giant room', reason: 'the room itself' },
    ],
    map: { x: 5, y: 8, level: 1 },
  },
  {
    location: 93,
    title: 'Cave-In Passage',
    region: 'giant-waterfall',
    page: 'cave',
    shape: 'passage',
    size: 'medium',
    features: [{ kind: 'debris', where: 'ahead', scale: 2, line: 0 }],
    openings: [{ word: 'south', kind: 'passage', where: 'behind' }],
    spots: ['floor', 'left'],
    scenery: [
      {
        name: 'cave-in',
        words: [
          'cave',
          'rubble',
          'rock fall',
          'fall',
          'blockage',
          'collapse',
          'cave in',
          'cave-in',
        ],
        answers: {
          examine:
            'Rock and grit piled from floor to roof, with a gap no bigger than a letterbox. It happened recently, and it is not finished settling.',
          climb: 'The pile is loose, so you give up before it gives up on you.',
          push: 'It moves a crumb-sized amount, then settles back, unimpressed.',
          break: 'You hit the rubble with your bare hands. The rubble wins.',
        },
      },
    ],
    ignore: [{ word: 'passage', reason: 'a way out, covered by the openings' }],
    map: { x: 6, y: 8, level: 1 },
  },
  {
    location: 94,
    title: 'Immense Passage',
    region: 'giant-waterfall',
    page: 'cave',
    shape: 'passage',
    size: 'giant',
    features: [],
    openings: [
      { word: 'north', kind: 'passage', where: 'ahead' },
      { word: 'south', kind: 'passage', where: 'behind' },
    ],
    spots: ['left', 'right', 'floor'],
    scenery: [
      {
        name: 'passage walls',
        words: ['wall', 'walls', 'passage walls'],
        answers: {
          examine: 'The walls are so far apart you have to take the middle on trust.',
        },
        like: 'wall',
      },
    ],
    ignore: [
      { word: 'end', reason: 'positional' },
      { word: 'north', reason: 'direction' },
      { word: 'south', reason: 'direction' },
    ],
    map: { x: 5, y: 7, level: 1 },
  },
  {
    location: 95,
    title: 'Waterfall Cavern',
    region: 'giant-waterfall',
    page: 'cave',
    shape: 'hall',
    size: 'large',
    signature: 'waterfall-cavern',
    features: [
      { kind: 'waterfall', where: 'left', scale: 2, line: 1 },
      { kind: 'pool', where: 'floor', scale: 1, line: 1 },
      { kind: 'hole', where: 'floor', scale: 0.5, line: 1 },
    ],
    openings: [
      { word: 'south', kind: 'passage', where: 'behind' },
      { word: 'west', kind: 'passage', where: 'left' },
    ],
    spots: ['left', 'right', 'floor'],
    scenery: [
      {
        name: 'waterfall',
        words: ['sparkling waterfall', 'falls', 'cascade'],
        answers: {
          examine:
            'The water falls in one unbroken sheet, and the noise is so steady it stops being noise.',
          climb: 'The water is faster than you are, and it has a head start.',
          listen: 'A roar so steady it sounds like something holding its breath.',
        },
      },
      {
        name: 'stream',
        words: ['rushing stream', 'stream'],
        answers: {
          examine:
            'Brisk, bright, and certain of where it is going, which is more than you can say.',
          drink: 'Cold and clean, and it has no interest in being bottled, thank you.',
          smell:
            'Cold stone and clean air, with none of the damp sulk the rest of the cave keeps up.',
        },
      },
      {
        name: 'whirlpool',
        words: ['roaring whirlpool', 'whirlpool', 'whirl'],
        answers: {
          examine:
            'The water spins round and round a drain in the floor with great enthusiasm and no sign of tiring.',
          enter: 'Not an invitation. The whirlpool has no interest in giving anything back.',
          push: 'Pushing water into a whirlpool is a good way to get wet and learn nothing.',
        },
      },
      {
        name: 'hole in the floor',
        words: ['hole', 'drain', 'hole in the floor'],
        answers: {
          examine: 'It swallows the whirlpool whole and does not say where the water goes next.',
          take: 'It is a hole. It stays with the floor, where it belongs.',
        },
      },
      {
        name: 'floor',
        words: ['ground', 'floor'],
        answers: {
          examine:
            'Wet stone and a sprinkling of spray, slick enough to remind you to keep your feet.',
        },
        like: 'floor',
      },
    ],
    ignore: [
      { word: 'exit', reason: 'a way on, covered by the openings' },

      { word: 'cavern', reason: 'the room itself' },
      { word: 'passages', reason: 'ways out, covered by the openings' },
    ],
    map: { x: 5, y: 6, level: 1 },
  },
];
