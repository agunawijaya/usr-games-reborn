/**
 * Drafts for Bedquilt, the Swiss-cheese room, the slab room and the junction above them
 * (locations 64, 65, 66 and 68). Reviewed by the art director before they reach the book.
 */
import type { RoomRecipe } from '../recipe';

export const PART_A_BEDQUILT_SHELL: readonly RoomRecipe[] = [
  {
    location: 64,
    title: 'The Complex Junction',
    region: 'bedquilt-shell',
    page: 'cave',
    shape: 'passage',
    size: 'medium',
    features: [
      { kind: 'tunnel', where: 'right', line: 1 },
      { kind: 'tunnel', where: 'behind', line: 1 },
    ],
    openings: [
      { word: 'west', kind: 'passage', where: 'ahead' },
      { word: 'north', kind: 'passage', where: 'right' },
      { word: 'east', kind: 'crawl', where: 'behind' },
      { word: 'upwar', kind: 'hole', where: 'ceiling' },
    ],
    spots: ['floor', 'left', 'right'],
    scenery: [
      {
        name: 'junction',
        words: ['crossing', 'complex junction', 'crossroads'],
        answers: {
          examine:
            'Passages meeting from several directions, and the sort of place you pick a direction and hope for the best.',
          listen: 'Air moving between the passages in turns, as if it has to consult each one.',
        },
      },
      {
        name: 'passage',
        words: ['hands and knees passage', 'low passage', 'crawl', 'walking passage'],
        answers: {
          examine:
            'A low passage from the north, and a higher crawl from the east, joining to make a walking passage to the west.',
          climb:
            'There is no climbing here, only the slow business of knees and hands and patience.',
        },
      },
      {
        name: 'air',
        words: ['damp air', 'damp', 'moisture'],
        answers: {
          examine: 'Damp and cool, with the smell of wet stone and very little else.',
          smell: 'Cool, a little heavy, and good enough.',
        },
      },
      {
        name: 'room above',
        words: ['large room', 'room', 'above'],
        answers: {
          examine:
            'A large room somewhere overhead, which you can reach only by climbing and not by anything else you have tried.',
          climb: 'The way up is there for those who want it, and it is steeper than it looks.',
        },
      },
    ],
    ignore: [{ word: 'knees', reason: 'how the reader crawls here, not a thing' }],
    map: { x: -1, y: -1, level: 5 },
  },
  {
    location: 65,
    title: 'Bedquilt',
    region: 'bedquilt-shell',
    page: 'cave',
    shape: 'passage',
    size: 'large',
    features: [
      { kind: 'hole', where: 'floor', line: 0 },
      { kind: 'hole', where: 'ceiling', line: 0 },
    ],
    openings: [
      { word: 'east', kind: 'passage', where: 'right' },
      { word: 'west', kind: 'passage', where: 'left' },
      { word: 'north', kind: 'gap', where: 'ahead' },
      { word: 'south', kind: 'gap', where: 'behind' },
      { word: 'upwar', kind: 'hole', where: 'ceiling' },
      { word: 'd', kind: 'hole', where: 'floor' },
    ],
    spots: ['floor', 'left', 'right'],
    scenery: [
      {
        name: 'holes',
        words: ['hole', 'holes', 'pits', 'gaps'],
        answers: {
          examine:
            'Holes of every size, scattered through floor and ceiling as if someone was practising for a quilt.',
          climb:
            'Some of them go up and some of them go down, and none of them come with instructions.',
          push: 'Something pushed into one of them goes out of sight and makes no sound at all.',
        },
      },
      {
        name: 'passage',
        words: ['long passage', 'east west passage', 'bedquilt passage'],
        answers: {
          examine:
            'A long east-west passage, pocked with openings, and not a single one of them looking safe.',
          listen:
            'Your footsteps go off in several directions at once, none of them coming back the way you expected.',
        },
      },
    ],
    ignore: [
      {
        word: 'random',
        reason: "adverb: the choice of direction is the reader's, not a thing to examine",
      },
    ],
    map: { x: -2, y: -1, level: 5 },
  },
  {
    location: 66,
    title: 'The Swiss Cheese Room',
    region: 'bedquilt-shell',
    page: 'cave',
    shape: 'chamber',
    size: 'large',
    signature: 'swiss-cheese',
    features: [
      { kind: 'hole', where: 'left', line: 0 },
      { kind: 'hole', where: 'right', line: 1 },
      { kind: 'boulders', where: 'centre', scale: 2, line: 2 },
    ],
    openings: [
      { word: 'west', kind: 'passage', where: 'left' },
      { word: 'east', kind: 'passage', where: 'right' },
      { word: 'ne', kind: 'passage', where: 'ahead' },
      { word: 'nw', kind: 'passage', where: 'behind' },
    ],
    spots: ['floor', 'left', 'right'],
    scenery: [
      {
        name: 'walls',
        words: ['wall', 'cheese', 'swiss cheese', 'holes in the walls'],
        answers: {
          examine:
            'Every wall is pocked with holes, so it looks like a room made of very old crumpets.',
          climb:
            'With so many holes, there are holds everywhere. The question is which of them will hold you.',
          break:
            'Knocking on the walls only makes more holes, which the room does not seem to mind.',
        },
      },
      {
        name: 'bedrock block',
        words: ['block', 'bedrock', 'bedrock block', 'lump'],
        answers: {
          examine: 'A large block of bedrock, solid and settled and not interested in you at all.',
          climb: 'It has no handholds and no intention of giving any.',
          push: 'It does not move. You do.',
        },
      },
    ],
    ignore: [
      { word: 'passages', reason: 'a way on, covered by the openings' },
      { word: 'room', reason: 'the room itself, or the place around it' },
      { word: 'part', reason: 'positional: the part of the room the block occupies' },
    ],
    map: { x: -3, y: -1, level: 5 },
  },
  {
    location: 68,
    title: 'The Slab Room',
    region: 'bedquilt-shell',
    page: 'cave',
    shape: 'chamber',
    size: 'large',
    features: [
      { kind: 'boulders', where: 'left', line: 2 },
      { kind: 'boulders', where: 'right', line: 1 },
    ],
    openings: [
      { word: 'north', kind: 'passage', where: 'ahead' },
      { word: 'south', kind: 'passage', where: 'behind' },
      { word: 'upwar', kind: 'gap', where: 'ceiling' },
    ],
    spots: ['floor', 'left', 'right'],
    scenery: [
      {
        name: 'ceiling',
        words: ['roof'],
        answers: {
          examine:
            'The ceiling is low and a little bare in one patch, which is where the slab under your feet used to be.',
        },
        like: 'ceiling',
      },

      {
        name: 'slab',
        words: ['floor', 'immense slab', 'slab room', 'slab floor'],
        answers: {
          examine:
            'An immense flat slab that fell from the roof long ago and has been lying in the same spot ever since, unbothered.',
          climb:
            'The slab is an easy step up, and the roof above it is the place that needs more thought.',
          push: 'It is far too heavy to move, and you would only be pushing against a very old decision.',
        },
      },
      {
        name: 'boulders',
        words: ['boulder', 'old passages', 'filled passages', 'heap'],
        answers: {
          examine:
            'Grey boulders heaped where the old passages used to run, solid and perfectly content where they are.',
          break: 'Breaking boulders takes more patience than most people have spare.',
          take: 'Each one is bigger than your head and has no reason at all to move for you.',
          climb: 'They make a lumpy, unreliable staircase going nowhere useful.',
        },
      },
    ],
    ignore: [
      { word: 'chamber', reason: 'the room itself, or the place around it' },
      { word: 'room', reason: 'the room itself, or the place around it' },
      { word: 'passages', reason: 'the north and south openings are already listed' },
    ],
    map: { x: -2, y: -2, level: 5 },
  },
];
