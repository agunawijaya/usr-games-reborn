/**
 * Drafts for the maze of twisty little passages, all alike, and its dead ends, reviewed by the art
 * director before they ship. Locations 80 to 87 and 114. The maze is built alike on purpose: the
 * four open rooms share their features and openings, and every room carries one variant so the
 * assembler never draws the same page twice running.
 */
import type { RoomRecipe } from '../recipe';

const ALIKE_WALLS: readonly string[] = [
  'Every wall looks like the one you just passed, which is exactly the trouble.',
  'The rock is the same grey all the way round, and so are your options.',
  'Cold stone, identical to the stone behind you and the stone ahead of you.',
];

const ALIKE_SCENERY: RoomRecipe['scenery'] = [
  {
    name: 'walls',
    words: ['wall', 'walls', 'passage walls'],
    answers: { examine: ALIKE_WALLS },
    like: 'wall',
  },
];

const OPEN_MAZE_ROOM = {
  shape: 'maze',
  size: 'medium',
  features: [],
  openings: [
    { word: 'north', kind: 'passage', where: 'ahead' },
    { word: 'south', kind: 'passage', where: 'behind' },
    { word: 'east', kind: 'passage', where: 'right' },
    { word: 'west', kind: 'passage', where: 'left' },
  ],
  spots: ['floor', 'left', 'right'],
  scenery: ALIKE_SCENERY,
  ignore: [
    { word: 'passages', reason: 'ways out, covered by the openings' },
    { word: 'maze', reason: 'the room itself' },
  ],
  variants: 1,
} as const;

export const PART_B_MAZE_ALIKE: readonly RoomRecipe[] = [
  {
    location: 80,
    title: 'Alike Maze, Entry',
    region: 'maze-alike',
    page: 'cave',
    ...OPEN_MAZE_ROOM,
    map: { x: 8, y: 12, level: 2 },
  },
  {
    location: 81,
    title: 'Alike Maze, East Pocket',
    region: 'maze-alike',
    page: 'cave',
    shape: 'dead-end',
    size: 'cramped',
    features: [],
    openings: [{ word: 'west', kind: 'passage', where: 'ahead' }],
    spots: ['floor', 'left', 'right'],
    scenery: ALIKE_SCENERY,
    ignore: [{ word: 'dead end', reason: 'a place, not a thing' }],
    variants: 1,
    map: { x: 9, y: 12, level: 2 },
  },
  {
    location: 82,
    title: 'Alike Maze, South Pocket',
    region: 'maze-alike',
    page: 'cave',
    shape: 'dead-end',
    size: 'cramped',
    features: [],
    openings: [{ word: 'south', kind: 'passage', where: 'ahead' }],
    spots: ['floor', 'left', 'right'],
    scenery: ALIKE_SCENERY,
    ignore: [{ word: 'dead end', reason: 'a place, not a thing' }],
    variants: 1,
    map: { x: 7, y: 11, level: 2 },
  },
  {
    location: 83,
    title: 'Alike Maze, Turn One',
    region: 'maze-alike',
    page: 'cave',
    ...OPEN_MAZE_ROOM,
    map: { x: 8, y: 14, level: 2 },
  },
  {
    location: 84,
    title: 'Alike Maze, Turn Two',
    region: 'maze-alike',
    page: 'cave',
    ...OPEN_MAZE_ROOM,
    map: { x: 9, y: 14, level: 2 },
  },
  {
    location: 85,
    title: 'Alike Maze, West Pocket',
    region: 'maze-alike',
    page: 'cave',
    shape: 'dead-end',
    size: 'cramped',
    features: [],
    openings: [{ word: 'east', kind: 'passage', where: 'ahead' }],
    spots: ['floor', 'left', 'right'],
    scenery: ALIKE_SCENERY,
    ignore: [{ word: 'dead end', reason: 'a place, not a thing' }],
    variants: 1,
    map: { x: 7, y: 14, level: 2 },
  },
  {
    location: 86,
    title: 'Alike Maze, Upward Pocket',
    region: 'maze-alike',
    page: 'cave',
    shape: 'dead-end',
    size: 'cramped',
    features: [],
    openings: [{ word: 'up', kind: 'passage', where: 'ceiling' }],
    spots: ['floor', 'left', 'right'],
    scenery: ALIKE_SCENERY,
    ignore: [{ word: 'dead end', reason: 'a place, not a thing' }],
    variants: 1,
    map: { x: 10, y: 11, level: 2 },
  },
  {
    location: 87,
    title: 'Alike Maze, Upper Turn',
    region: 'maze-alike',
    page: 'cave',
    ...OPEN_MAZE_ROOM,
    map: { x: 10, y: 14, level: 2 },
  },
  {
    location: 114,
    title: 'Alike Maze, Corner Pocket',
    region: 'maze-alike',
    page: 'cave',
    shape: 'dead-end',
    size: 'cramped',
    features: [],
    openings: [{ word: 'se', kind: 'passage', where: 'right' }],
    spots: ['floor', 'left', 'right'],
    scenery: ALIKE_SCENERY,
    ignore: [{ word: 'dead end', reason: 'a place, not a thing' }],
    variants: 1,
    map: { x: 8, y: 13, level: 2 },
  },
];
