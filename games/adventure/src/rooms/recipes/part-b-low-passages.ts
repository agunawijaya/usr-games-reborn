/**
 * Drafts for the low room and the crawls and pipes around it, reviewed by the art director before
 * they ship. Locations 72, 73 and 79. Crawling rooms keep their scenery short: the roof is close.
 */
import type { RoomRecipe } from '../recipe';

export const PART_B_LOW_PASSAGES: readonly RoomRecipe[] = [
  {
    location: 72,
    title: 'The Low Room',
    region: 'low-passages',
    page: 'cave',
    shape: 'chamber',
    size: 'large',
    features: [],
    openings: [
      { word: 'north', kind: 'crawl', where: 'ahead' },
      { word: 'se', kind: 'crawl', where: 'right' },
      { word: 'sw', kind: 'crawl', where: 'left' },
    ],
    spots: ['floor', 'left', 'right'],
    scenery: [
      {
        name: 'roof',
        words: ['roof', 'ceiling', 'low roof'],
        answers: {
          examine: 'Low enough that you have to decide whether to stand up or to pretend you did.',
          climb: 'You can reach it, but it does not reward the effort.',
        },
        like: 'ceiling',
      },
    ],
    ignore: [
      { word: 'crawls', reason: 'ways out, covered by the openings' },
      { word: 'room', reason: 'the room itself' },
    ],
    map: { x: 6, y: 4, level: 2 },
  },
  {
    location: 73,
    title: 'Crawl Dead End',
    region: 'low-passages',
    page: 'cave',
    shape: 'dead-end',
    size: 'cramped',
    features: [],
    openings: [{ word: 'south', kind: 'crawl', where: 'behind' }],
    spots: ['floor', 'left'],
    scenery: [
      {
        name: 'roof',
        words: ['roof', 'ceiling', 'rock above'],
        answers: {
          examine: 'A few inches above your nose. It has no intention of going higher.',
        },
        like: 'ceiling',
      },
    ],
    ignore: [
      { word: 'crawl', reason: 'the way out, covered by the openings' },
      { word: 'dead end', reason: 'a place, not a thing' },
    ],
    map: { x: 6, y: 3, level: 2 },
  },
  {
    location: 79,
    title: 'Sewer Pipe Outlet',
    region: 'low-passages',
    page: 'cave',
    shape: 'passage',
    size: 'cramped',
    features: [{ kind: 'tunnel', where: 'ahead', scale: 0.5, line: 0 }],
    openings: [{ word: 'out', kind: 'tunnel', where: 'ahead' }],
    spots: ['floor', 'left'],
    scenery: [
      {
        name: 'sewer pipes',
        words: ['pipe', 'pipes', 'sewer pipe', 'pair of pipes'],
        answers: {
          examine:
            'Two round pipes, each about a foot across, with the stream pouring out of them in a rumbling rush of white.',
          climb: 'Too smooth to climb, and the water is in too much of a rush to wait for you.',
          enter: 'You would be a very tight fit and a very wet one. Take the exit instead.',
        },
      },
      {
        name: 'stream',
        words: ['stream', 'rushing water'],
        answers: {
          examine:
            'Quick and cold, and it knows exactly where it is going, which is more than you can say.',
          drink: 'Cold and clean. It tastes better than the pipes look.',
          smell: 'Clean water and cold iron, with none of the sewer that the name promised.',
        },
      },
    ],
    ignore: [
      { word: 'pair', reason: 'a measure, not a thing' },
      { word: 'diameter', reason: 'a measure, not a thing' },
      { word: 'foot', reason: 'a measure, not a thing' },

      { word: 'exit', reason: 'a way out, covered by the openings' },
      { word: 'feet', reason: 'a measure, not a thing' },
    ],
    map: { x: 0, y: 4, level: 1 },
  },
];
