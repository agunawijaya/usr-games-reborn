/**
 * Drafts for the Hall of the Mountain King and its side chambers (locations 19, 29, 30 and 32).
 * Reviewed by the art director before they reach the book.
 */
import type { RoomRecipe } from '../recipe';

export const PART_A_MOUNTAIN_KING: readonly RoomRecipe[] = [
  {
    location: 19,
    title: 'Hall of the Mountain King',
    region: 'mountain-king',
    page: 'cave',
    shape: 'hall',
    size: 'giant',
    signature: 'mountain-king',
    features: [],
    openings: [
      { word: 'north', kind: 'passage', where: 'ahead' },
      { word: 'east', kind: 'passage', where: 'behind' },
      { word: 'south', kind: 'passage', where: 'right' },
      { word: 'west', kind: 'passage', where: 'left' },
    ],
    spots: ['left', 'centre', 'right'],
    scenery: [
      {
        name: 'hall',
        words: ['mountain king', 'great hall', 'hall of the mountain king', 'room'],
        answers: {
          examine:
            'Big enough to hold a king and several of his worse moods besides, and it has been waiting for someone to notice.',
          listen:
            'The hall returns every footstep a moment late, as if it is checking you are still there.',
        },
      },
      {
        name: 'passages',
        words: ['passage', 'passageways', 'ways', 'tunnels'],
        answers: {
          examine:
            'Several dark openings in the walls, each looking as plausible as the next and none of them signposted.',
          climb:
            'You could try any of them, but a passage is at its most useful when it is not already full of your feet.',
        },
      },
    ],
    ignore: [
      { word: 'king', reason: "part of the place's name" },

      { word: 'snake', reason: 'game object: the original handles it' },
      { word: 'directions', reason: 'positional: the openings are the directions, already listed' },
    ],
    map: { x: 0, y: 0, level: 3 },
  },
  {
    location: 29,
    title: 'The South Side Chamber',
    region: 'mountain-king',
    page: 'cave',
    shape: 'chamber',
    size: 'small',
    features: [],
    openings: [{ word: 'north', kind: 'passage', where: 'ahead' }],
    spots: ['floor', 'left', 'right'],
    scenery: [
      {
        name: 'chamber',
        words: ['side chamber', 'room', 'alcove'],
        answers: {
          examine:
            'A small side room off the great hall, with the same dust and considerably less company.',
          listen:
            'Nothing but your own breath, and a faint sense that the hall next door is listening.',
        },
      },
    ],
    ignore: [{ word: 'side', reason: 'positional: it names where the chamber sits off the hall' }],
    map: { x: 0, y: 1, level: 3 },
  },
  {
    location: 30,
    title: 'The West Side Chamber',
    region: 'mountain-king',
    page: 'cave',
    shape: 'chamber',
    size: 'small',
    features: [],
    openings: [
      { word: 'west', kind: 'passage', where: 'ahead' },
      { word: 'upwar', kind: 'passage', where: 'right' },
      { word: 'east', kind: 'passage', where: 'behind' },
    ],
    spots: ['floor', 'left', 'centre'],
    scenery: [
      {
        name: 'passage',
        words: ['passages', 'way west', 'way up', 'continuation'],
        answers: {
          examine: 'It runs west and then climbs, which suggests it has business somewhere higher.',
          climb:
            'It rises gently, which is good, and then does not explain itself, which is less good.',
        },
      },
      {
        name: 'chamber',
        words: ['side chamber', 'room', 'alcove'],
        answers: {
          examine:
            'Smaller than the hall and quieter about it, with the dust settled in neat, uninterrupted drifts.',
        },
      },
    ],
    ignore: [
      { word: 'king', reason: "part of the place's name" },
      { word: 'hall', reason: 'the room itself, or the place around it' },
      { word: 'mountain', reason: "part of the place's name" },
      { word: 'side', reason: 'positional: it names where the chamber sits off the hall' },
    ],
    map: { x: -1, y: 0, level: 3 },
  },
  {
    location: 32,
    title: 'Blocked by the Snake',
    region: 'mountain-king',
    page: 'cave',
    shape: 'dead-end',
    size: 'medium',
    features: [],
    openings: [],
    spots: ['floor', 'centre'],
    scenery: [],
    ignore: [{ word: 'snake', reason: 'game object: the original handles it' }],
    map: { x: 1, y: -2, level: 3 },
  },
];
