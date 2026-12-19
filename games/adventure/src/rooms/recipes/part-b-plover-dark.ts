/**
 * Drafts for the alcove, the Plover Room and the Dark-Room, reviewed by the art director before
 * they ship. Locations 99 to 101. The green light and the dark are the room's own; the words are ours.
 */
import type { RoomRecipe } from '../recipe';

export const PART_B_PLOVER_DARK: readonly RoomRecipe[] = [
  {
    location: 99,
    title: 'Alcove',
    region: 'plover-dark',
    page: 'cave',
    shape: 'passage',
    size: 'cramped',
    features: [{ kind: 'tunnel', where: 'right', scale: 0.5, line: 2 }],
    openings: [
      { word: 'nw', kind: 'path', where: 'left' },
      { word: 'east', kind: 'tunnel', where: 'right' },
    ],
    spots: ['floor', 'left'],
    scenery: [
      {
        name: 'tunnel',
        words: ['extremely tight tunnel', 'tight tunnel', 'tight squeeze', 'squeeze', 'tunnel'],
        answers: {
          examine:
            'So narrow it is more of a suggestion than a tunnel, with an eerie light waiting at the far end.',
          take: 'You would have to be thinner first, and even then it would be a squeeze.',
          enter:
            'You turn sideways, hold your breath and wriggle. It is not a dignified way to travel.',
        },
      },
      {
        name: 'eerie light',
        words: ['light', 'eerie light', 'far light'],
        answers: {
          examine: 'Greenish and faint, as if someone left a lamp on for a friend at the far end.',
          smell: 'The light has no smell, which makes it feel a little untrustworthy.',
        },
      },
      {
        name: 'alcove walls',
        words: ['wall', 'walls'],
        answers: {
          examine: 'Smooth, close rock on both sides, leaning in a little, the way alcoves do.',
        },
        like: 'wall',
      },
    ],
    ignore: [
      { word: 'distance', reason: 'positional: says where things are, not a thing to examine' },
      { word: 'path', reason: 'a way on, covered by the openings' },

      { word: 'alcove', reason: 'the room itself' },
      { word: 'end', reason: 'positional' },
    ],
    map: { x: 6, y: 1, level: 1 },
  },
  {
    location: 100,
    title: 'Plover Room',
    region: 'plover-dark',
    page: 'cave',
    shape: 'chamber',
    size: 'cramped',
    signature: 'plover-room',
    features: [{ kind: 'crystal', where: 'ceiling', scale: 0.5, line: 0 }],
    openings: [
      { word: 'west', kind: 'tunnel', where: 'left' },
      { word: 'ne', kind: 'passage', where: 'right' },
    ],
    spots: ['floor', 'left', 'right'],
    scenery: [
      {
        name: 'green light',
        words: ['eerie light', 'light', 'eerie green light', 'green light'],
        answers: {
          examine:
            'It has no lamp you can see, and it is a pleasant green, like the light through a leaf.',
          smell: 'Nothing at all, which is more than can be said for the rest of this cave.',
        },
      },
      {
        name: 'narrow tunnel',
        words: ['tunnel', 'extremely narrow tunnel', 'narrow tunnel'],
        answers: {
          examine: 'Narrow enough to make you plan your shoulders before you ever try it.',
          enter: 'You turn sideways and wriggle west. It is not dignified, but it is quick.',
        },
      },
      {
        name: 'dark corridor',
        words: ['corridor', 'dark corridor'],
        answers: {
          examine:
            'A dim passage the green light does not reach, which does not stop you knowing it is there.',
        },
      },
      {
        name: 'floor',
        words: ['floor', 'ground'],
        answers: {
          examine:
            'Swept clean, as though the room is kept for visitors who have something to say.',
        },
        like: 'floor',
      },
    ],
    ignore: [
      { word: 'room', reason: 'the room itself, or the place around it' },
      { word: 'exits', reason: 'a way on, covered by the openings' },

      { word: 'chamber', reason: 'the room itself' },
      { word: 'northeast', reason: 'direction' },
    ],
    map: { x: 5, y: 1, level: 1 },
  },
  {
    location: 101,
    title: 'Dark-Room',
    region: 'plover-dark',
    page: 'cave',
    shape: 'chamber',
    size: 'cramped',
    signature: 'dark-room',
    features: [],
    openings: [{ word: 'south', kind: 'passage', where: 'behind' }],
    spots: ['floor', 'left', 'right'],
    scenery: [
      {
        name: 'darkness',
        words: ['dark', 'the dark', 'gloom', 'blackness', 'darkness'],
        answers: {
          examine: 'Not a shadow, not a shape: just dark, thick enough to lean on.',
          take: 'You grab handfuls of nothing. The dark is not for sale.',
          smell: 'Cool, dry and faintly of nothing at all.',
          listen: 'Your own breathing, very loud, and nothing else.',
        },
      },
      {
        name: 'corridor',
        words: ['passage', 'south corridor', 'corridor'],
        answers: {
          examine:
            'You cannot see it, but the floor slopes toward it, so it is where the way out must be.',
        },
        dark: 'You can feel the slope of the floor toward it. That will have to do.',
      },
      {
        name: 'floor',
        words: ['floor', 'ground'],
        answers: {
          examine: 'Somewhere under you, a floor. You are taking it on trust.',
        },
        dark: 'Somewhere under you, a floor. You are taking it on trust.',
        like: 'floor',
      },
    ],
    ignore: [
      { word: 'exit', reason: 'a way on, covered by the openings' },
      { word: 'room', reason: 'the room itself' },
    ],
    map: { x: 5, y: 0, level: 1 },
  },
];
