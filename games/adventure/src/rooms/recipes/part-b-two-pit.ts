/**
 * Drafts for the anteroom and Witt's End, reviewed by the art director before they ship. Locations
 * 106 and 108. The sign and the construction joke are ours; the original only sets the scene.
 */
import type { RoomRecipe } from '../recipe';

export const PART_B_TWO_PIT: readonly RoomRecipe[] = [
  {
    location: 106,
    title: 'Anteroom',
    region: 'two-pit',
    page: 'cave',
    shape: 'chamber',
    size: 'medium',
    features: [
      { kind: 'debris', where: 'floor', scale: 1, line: 1 },
      { kind: 'sign', where: 'ceiling', scale: 1, line: 2 },
    ],
    openings: [
      { word: 'east', kind: 'passage', where: 'right' },
      { word: 'west', kind: 'passage', where: 'left' },
      { word: 'up', kind: 'passage', where: 'ceiling' },
    ],
    spots: ['floor', 'left', 'right'],
    scenery: [
      {
        name: 'sign',
        words: ['sign', 'notice', 'signboard', 'sign in midair'],
        answers: {
          examine:
            'It hangs in thin air with nothing holding it up, which is the most honest thing about it. It warns you that the cave is unfinished and that you go on at your own risk.',
          take: 'It is fixed to nothing at all. Trying to take it is like trying to take a hint.',
          break: 'It is not going to break, and you are not going to win that argument.',
        },
      },
      {
        name: 'digging',
        words: ['remnants', 'digging', 'diggings', 'dug earth', 'scrapes'],
        answers: {
          examine:
            'Fresh scrapes in the floor and the smell of hard work that has only just stopped.',
          take: 'A handful of loose earth, which runs out of your fist as fast as it arrived.',
          smell: 'Fresh earth and a little sweat, like a garden that has been worked over.',
        },
      },
    ],
    ignore: [
      { word: 'company', reason: "part of the sign's wording, which the sign answers for" },
      { word: 'risk', reason: "part of the sign's wording, which the sign answers for" },
      { word: 'construction', reason: "part of the sign's wording, which the sign answers for" },
      { word: 'point', reason: 'positional: a spot in the air, not a thing' },
      {
        word: 'cave',
        reason: 'the whole place, or part of a phrase (cave drawings, cave-in), not one thing',
      },

      { word: 'passages', reason: 'ways out, covered by the openings' },
      { word: 'large passage', reason: 'a way out, covered by the openings' },
      { word: 'anteroom', reason: 'the room itself' },
    ],
    map: { x: 12, y: 4, level: 1 },
  },
  {
    location: 108,
    title: "Witt's End",
    region: 'two-pit',
    page: 'cave',
    shape: 'chamber',
    size: 'medium',
    signature: 'witts-end',
    features: [],
    openings: [
      { word: 'east', kind: 'passage', where: 'right' },
      { word: 'west', kind: 'passage', where: 'left' },
      { word: 'north', kind: 'passage', where: 'ahead' },
      { word: 'south', kind: 'passage', where: 'behind' },
    ],
    spots: ['floor', 'left', 'right'],
    scenery: [
      {
        name: 'walls',
        words: ['wall', 'walls', 'end walls'],
        answers: {
          examine: 'Whichever way you look, the walls seem to be expecting you back.',
        },
        like: 'wall',
      },
    ],
    ignore: [
      { word: 'directions', reason: 'the openings show every way out' },
      { word: 'passages', reason: 'ways out, covered by the openings' },
      { word: 'end', reason: 'a name, not a thing' },
    ],
    map: { x: 13, y: 4, level: 1 },
  },
];
