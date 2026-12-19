/**
 * Drafts for the two secret canyons above the Bedquilt rooms (locations 69 and 70). Reviewed by
 * the art director before they reach the book.
 */
import type { RoomRecipe } from '../recipe';

export const PART_A_CANYONS_DRAGON: readonly RoomRecipe[] = [
  {
    location: 69,
    title: 'A Secret Canyon over the Hall',
    region: 'canyons-dragon',
    page: 'cave',
    shape: 'canyon',
    size: 'medium',
    features: [],
    openings: [
      { word: 'north', kind: 'canyon', where: 'ahead' },
      { word: 'south', kind: 'canyon', where: 'behind' },
      { word: 'd', kind: 'hole', where: 'floor' },
    ],
    spots: ['floor', 'left', 'right'],
    scenery: [
      {
        name: 'canyon',
        words: ['secret canyon', 'walls', 'sides'],
        answers: {
          examine:
            'Narrow and tall, with the feel of a place that was meant to be overlooked and was not.',
          climb:
            'Too tight to climb easily and too smooth to climb well. The canyon is not interested in your plans.',
        },
        like: 'wall',
      },
      {
        name: 'room below',
        words: ['large room', 'room', 'floor below'],
        answers: {
          examine:
            'You cannot see the room below from here, only feel that it is big and that it is waiting.',
          listen: 'A faint, wide echo drifting up from far beneath your boots.',
        },
      },
    ],
    ignore: [{ word: 'secret', reason: "adjective: the canyon's name already says it is secret" }],
    map: { x: -2, y: -2, level: 4 },
  },
  {
    location: 70,
    title: 'A Secret Canyon above the Passage',
    region: 'canyons-dragon',
    page: 'cave',
    shape: 'canyon',
    size: 'medium',
    features: [],
    openings: [
      { word: 'north', kind: 'canyon', where: 'ahead' },
      { word: 'south', kind: 'canyon', where: 'behind' },
      { word: 'd', kind: 'hole', where: 'floor' },
    ],
    spots: ['floor', 'left', 'right'],
    scenery: [
      {
        name: 'canyon',
        words: ['walls', 'sides', 'secret canyon'],
        answers: {
          examine:
            'Tall, narrow walls that keep a secret well, and a stone floor that is only ever found by people who are looking.',
          climb: 'The walls are tall and smooth, and the canyon would rather you went along it.',
        },
        like: 'wall',
      },
      {
        name: 'passage below',
        words: ['passage', 'sizable passage', 'floor below'],
        answers: {
          examine:
            'A sizable passage you can only sense beneath your feet, not at all keen to be seen.',
          listen: 'The soft sound of air moving through a passage somewhere underneath.',
        },
      },
    ],
    ignore: [{ word: 'secret', reason: "adjective: the canyon's name already says it is secret" }],
    map: { x: -2, y: -1, level: 4 },
  },
];
