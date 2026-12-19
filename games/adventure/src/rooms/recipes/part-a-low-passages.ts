/**
 * Drafts for the low passages: the Y2 room, the jumble, the hole room, the long hall and its
 * crossover (locations 18, 28, 33, 34, 60, 61, 62 and 63). Reviewed by the art director before
 * they reach the book.
 */
import type { RoomRecipe } from '../recipe';

export const PART_A_LOW_PASSAGES: readonly RoomRecipe[] = [
  {
    location: 18,
    title: 'The Low Room with a Note',
    region: 'low-passages',
    page: 'cave',
    shape: 'chamber',
    size: 'small',
    features: [{ kind: 'writing', where: 'ahead', line: 0 }],
    openings: [{ word: 'out', kind: 'passage', where: 'behind' }],
    spots: ['floor', 'left'],
    scenery: [
      {
        name: 'note',
        words: ['writing', 'crude note', 'sign', 'message'],
        answers: {
          examine:
            'Scrawled by someone who did not expect to be argued with. It is a warning and an opinion in one.',
          take: 'It is pinned to the wall, and it would rather you read it than carried it off.',
          break: 'Tearing a note off a wall is a poor start to any day in a cave.',
          climb: 'It is at a good height for reading and a bad height for climbing.',
        },
      },
      {
        name: 'wall',
        words: ['walls', 'side'],
        answers: {
          examine:
            "Low and rough, with nothing on it but the note and a faint smell of someone else's lunch.",
        },
        like: 'wall',
      },
    ],
    ignore: [
      { word: 'room', reason: 'the room itself, or the place around it' },
      { word: 'steps', reason: 'game object: the original handles it' },
    ],
    map: { x: 0, y: 1, level: 2 },
  },
  {
    location: 28,
    title: 'The Hole in the Floor',
    region: 'low-passages',
    page: 'cave',
    shape: 'passage',
    size: 'small',
    features: [
      { kind: 'tunnel', where: 'ahead', line: 0 },
      { kind: 'hole', where: 'floor', line: 0 },
    ],
    openings: [
      { word: 'hole', kind: 'hole', where: 'floor' },
      { word: 'north', kind: 'passage', where: 'ahead' },
      { word: 'south', kind: 'passage', where: 'behind' },
    ],
    spots: ['left', 'right', 'behind'],
    scenery: [
      {
        name: 'floor',
        words: ['ground'],
        answers: {
          examine: 'The floor has a hole in it, which is more than most floors can say.',
        },
        like: 'floor',
      },

      {
        name: 'hole',
        words: ['hole in the floor', 'opening', 'pit', 'shaft'],
        answers: {
          examine:
            'A round hole in the floor with a faint whisper rising out of it, too quiet to be sure of.',
          climb:
            'The sides are clean and smooth, and you would need a rope and a plan to try the drop.',
          push: 'It is too deep to push anything into, and too polite to push back.',
          listen: 'A soft, far-off sound from below, the sort that goes away when you lean closer.',
        },
      },
      {
        name: 'passage',
        words: ['low passage', 'tunnel', 'way'],
        answers: {
          examine:
            'Low and north to south, with the sort of ceiling that makes you bend without being asked.',
        },
      },
    ],
    map: { x: 0, y: -1, level: 3 },
  },
  {
    location: 33,
    title: 'The Room of the Y2 Sign',
    region: 'low-passages',
    page: 'cave',
    shape: 'chamber',
    size: 'large',
    signature: 'y2',
    features: [
      { kind: 'rubble', where: 'right', line: 0 },
      { kind: 'writing', where: 'centre', line: 1 },
    ],
    openings: [
      { word: 'south', kind: 'passage', where: 'behind' },
      { word: 'west', kind: 'passage', where: 'left' },
      { word: 'broke', kind: 'gap', where: 'right' },
    ],
    spots: ['floor', 'left', 'centre'],
    scenery: [
      {
        name: 'rock',
        words: ['boulder', 'stone'],
        answers: {
          examine:
            'A table-sized rock with a large "Y2" painted on its face, in the confident hand of someone who meant it.',
        },
        like: 'rock',
      },

      {
        name: 'Y2',
        words: ['y-two', 'y two', 'sign', 'rock sign'],
        answers: {
          examine:
            'Big, cheerful letters painted on a rock in the middle of the room, the kind of thing someone leaves to be found.',
          take: 'It is painted on the rock, and the rock is not going anywhere.',
          climb: 'The rock is a perfectly good stone, but it is not a ladder.',
          push: 'The rock does not move, and it is clearly enjoying that.',
        },
      },
      {
        name: 'rubble',
        words: ['broken rock', 'wall of rock', 'rock wall', 'wall'],
        answers: {
          examine:
            'A heap of broken rock forming the east wall, with cracks running through it like a map of the ground.',
          break:
            'Knocking at broken rock only makes more broken rock, which is no kind of improvement.',
          climb:
            'You could scramble over the heap, but it shifts underfoot and you would rather not.',
        },
      },
      {
        name: 'room',
        words: ['large room', 'chamber'],
        answers: {
          examine:
            'Wide enough to echo and free of furniture, which makes it feel bigger than it is.',
          listen: 'A slight echo of your own voice, polite and a little behind.',
        },
      },
      {
        name: 'passages',
        words: ['passage', 'passages'],
        answers: {
          examine:
            'One leads south and one leads west, and neither has a sign pointing to anything helpful.',
        },
      },
    ],
    ignore: [
      { word: 'center', reason: 'positional: says where things are, not a thing to examine' },
    ],
    map: { x: 0, y: -2, level: 3 },
  },
  {
    location: 34,
    title: 'A Jumble of Rock',
    region: 'low-passages',
    page: 'cave',
    shape: 'chamber',
    size: 'medium',
    features: [
      { kind: 'rubble', where: 'floor', line: 0 },
      { kind: 'crack', where: 'ahead', line: 0 },
    ],
    openings: [
      { word: 'upwar', kind: 'crack', where: 'ceiling' },
      { word: 'd', kind: 'crack', where: 'floor' },
      { word: 'y2', kind: 'passage', where: 'behind' },
    ],
    spots: ['floor', 'left', 'right'],
    scenery: [
      {
        name: 'jumble',
        words: ['rock', 'rubble', 'broken rock', 'stones'],
        answers: {
          examine:
            'Pieces of cave stacked as if they fell all at once and have not yet settled on the way they want to be.',
          take: 'You pull at a piece and the whole heap considers whether to go with it. It decides not.',
          climb: 'It is all footing that moves, which is good for pottery and poor for people.',
        },
        like: 'rock',
      },
      {
        name: 'cracks',
        words: ['crack', 'crevices', 'gaps', 'splits'],
        answers: {
          examine:
            'Cracks running in every direction, as if the cave was pulled apart once and has not yet forgiven itself.',
          climb:
            'Some of them go up and some of them go down, and the rest are only for the bravest hands.',
          listen:
            'Air moving through the cracks, with a faint hum like a teapot thinking about it.',
        },
      },
    ],
    map: { x: 1, y: -3, level: 3 },
  },
  {
    location: 60,
    title: 'The Long Hall, East End',
    region: 'low-passages',
    page: 'cave',
    shape: 'hall',
    size: 'large',
    features: [{ kind: 'hole', where: 'ahead', line: 2 }],
    openings: [
      { word: 'crawl', kind: 'crawl', where: 'right' },
      { word: 'north', kind: 'hole', where: 'ahead' },
      { word: 'west', kind: 'passage', where: 'behind' },
    ],
    spots: ['floor', 'left', 'centre'],
    scenery: [
      {
        name: 'hall',
        words: ['long hall', 'very long hall', 'featureless hall'],
        answers: {
          examine:
            'Long and plain, with no side rooms to hide in, which is more honest than most halls manage.',
          listen:
            'The hall carries your voice away down its length and does not bother to bring it back.',
        },
      },
      {
        name: 'crawl',
        words: ['low wide crawl', 'passage', 'low passage'],
        answers: {
          examine:
            'A low, wide crawl that slants upward to the east, as if it was dug on purpose and has been waiting for visitors.',
          climb:
            'Climbing is not the right word for a crawl; it is more of a long conversation with your knees.',
        },
      },
      {
        name: 'hole',
        words: ['round hole', 'two foot hole', 'opening'],
        answers: {
          examine:
            'A neat round hole, two feet across, sloping down into the dark like a drain for something very polite.',
          climb:
            'It is far too small to climb into politely, so you had better think about going down it another way.',
          push: 'Whatever you push down there will take a long time arriving anywhere.',
        },
      },
    ],
    ignore: [
      { word: 'chambers', reason: 'the room itself, or the place around it' },
      { word: 'end', reason: 'positional: says where things are, not a thing to examine' },
      { word: 'foot', reason: 'a measure, not a thing' },

      {
        word: 'side',
        reason: 'positional: the hall has no side chambers, so there is nothing to name',
      },
    ],
    map: { x: -4, y: 0, level: 2 },
  },
  {
    location: 61,
    title: 'The Long Hall, West End',
    region: 'low-passages',
    page: 'cave',
    shape: 'hall',
    size: 'large',
    features: [{ kind: 'tunnel', where: 'ahead', line: 1 }],
    openings: [
      { word: 'east', kind: 'passage', where: 'behind' },
      { word: 'north', kind: 'passage', where: 'left' },
      { word: 'south', kind: 'passage', where: 'ahead' },
    ],
    spots: ['floor', 'left', 'centre'],
    scenery: [
      {
        name: 'hall',
        words: ['long hall', 'featureless hall', 'floor'],
        answers: {
          examine:
            'Long, grey and featureless, the kind of hall that makes you count your steps for something to do.',
          listen: 'Your footsteps go off down the hall and never quite come back.',
        },
      },
      {
        name: 'passage',
        words: ['narrow passage', 'north south passage', 'narrow'],
        answers: {
          examine:
            'Narrow and straight, running north and south with no interest in the hall it joins.',
          climb:
            'A narrow passage is not a climbing wall, however much it seems to want to be one.',
        },
      },
    ],
    ignore: [{ word: 'end', reason: 'positional: says where things are, not a thing to examine' }],
    map: { x: -5, y: 0, level: 2 },
  },
  {
    location: 62,
    title: 'The Crossover',
    region: 'low-passages',
    page: 'cave',
    shape: 'passage',
    size: 'medium',
    features: [{ kind: 'tunnel', where: 'ahead', line: 0 }],
    openings: [
      { word: 'north', kind: 'passage', where: 'ahead' },
      { word: 'south', kind: 'passage', where: 'behind' },
      { word: 'east', kind: 'crawl', where: 'right' },
      { word: 'west', kind: 'crawl', where: 'left' },
    ],
    spots: ['floor', 'left', 'right'],
    scenery: [
      {
        name: 'passage',
        words: ['passages', 'crossing', 'crossover', 'junction'],
        answers: {
          examine: 'Two passages meet here: one high enough to stand in, the other clearly not.',
          listen:
            'The air moves differently at a crossing, as if it has to think about which way to go.',
        },
      },
    ],
    map: { x: -2, y: 1, level: 3 },
  },
  {
    location: 63,
    title: 'The Dead End',
    region: 'low-passages',
    page: 'cave',
    shape: 'dead-end',
    size: 'cramped',
    features: [],
    openings: [{ word: 'south', kind: 'passage', where: 'behind' }],
    spots: ['floor', 'centre'],
    scenery: [
      {
        name: 'wall',
        words: ['walls', 'dead end', 'end wall', 'back wall'],
        answers: {
          examine:
            'A wall, and a wall that is not going to be more interesting if you look at it for longer.',
          break: 'You could knock on it for a while. It would still be a wall.',
          listen: 'The wall is silent, and it is not pretending to be anything else.',
        },
        like: 'wall',
      },
    ],
    ignore: [
      { word: 'end', reason: 'positional: the dead end is the wall, which is already listed' },
    ],
    map: { x: -2, y: 2, level: 3 },
  },
];
