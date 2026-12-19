/**
 * Drafts for the Twopit Room, its two pits, the plant and the blank room between them (locations
 * 23 to 26, 31 and 67). Reviewed by the art director before they reach the book.
 */
import type { RoomRecipe } from '../recipe';

export const PART_A_TWO_PIT: readonly RoomRecipe[] = [
  {
    location: 23,
    title: 'West End of the Two Pits',
    region: 'two-pit',
    page: 'cave',
    shape: 'chamber',
    size: 'large',
    features: [
      { kind: 'pit', where: 'floor', line: 0 },
      { kind: 'hole', where: 'right', line: 1 },
    ],
    openings: [
      { word: 'acros', kind: 'path', where: 'ahead' },
      { word: 'west', kind: 'passage', where: 'behind' },
      { word: 'pit', kind: 'hole', where: 'floor' },
      { word: 'hole', kind: 'hole', where: 'right' },
    ],
    spots: ['floor', 'left', 'right'],
    scenery: [
      {
        name: 'wall',
        words: ['walls'],
        answers: {
          examine:
            'The wall above the pit rises into shadow, and somewhere high in it is a hole you keep looking at.',
        },
        like: 'wall',
      },

      {
        name: 'pit',
        words: ['west pit', 'pits', 'hole in the floor', 'drop'],
        answers: {
          examine: 'Deep and dark, with the mist curling up from somewhere out of sight.',
          climb: 'The edge is no place to climb from. Go down by the thin slabs, or not at all.',
          listen: 'Something far below is breathing, slowly, as pits do.',
        },
      },
      {
        name: 'hole',
        words: ['large hole', 'hole in the wall', 'window'],
        answers: {
          examine:
            'A large hole in the wall above the pit at this end, too high to get to from where you stand.',
          climb:
            'The wall is sheer above the pit, and the hole is a long way beyond the sheerness.',
        },
      },
      {
        name: 'room',
        words: ['twopit room', 'two pit room', 'chamber'],
        answers: {
          examine:
            'A wide room with two pits in it, and the sort of place that makes you check where you put your feet.',
          listen: 'The pits take your voice and answer it, very faintly, from somewhere below.',
        },
      },
    ],
    ignore: [{ word: 'end', reason: 'positional: the west end is simply where the reader stands' }],
    map: { x: 0, y: 0, level: 2 },
  },
  {
    location: 24,
    title: 'Bottom of the East Pit',
    region: 'two-pit',
    page: 'cave',
    shape: 'pit',
    size: 'medium',
    features: [
      { kind: 'pool', where: 'left', line: 1 },
      { kind: 'pit', where: 'centre', line: 0 },
    ],
    openings: [{ word: 'upwar', kind: 'hole', where: 'ceiling' }],
    spots: ['floor', 'right', 'centre'],
    scenery: [
      {
        name: 'pool',
        words: ['small pool', 'puddle', 'pool of oil', 'pool'],
        answers: {
          examine:
            'Thick and dark, with a slick shine that does not look as though it wants company.',
          take: 'You could scoop some up, but the oil would be very pleased to stay exactly where it is.',
          drink: 'Please do not. Some things are for lamps and not for mouths.',
          smell: 'Heavy and a little sweet, the smell of a workshop left to itself.',
        },
      },
      {
        name: 'pit',
        words: ['bottom', 'floor', 'pit floor', 'walls'],
        answers: {
          examine:
            'Smooth, sloping sides and a floor that has been swept by nothing but dust for a long time.',
          climb:
            'The walls are smooth and slope inward. Going up means going the way you came, by the slabs.',
        },
        like: 'floor',
      },
    ],
    ignore: [
      { word: 'room', reason: 'the room itself, or the place around it' },

      { word: 'corner', reason: 'positional: the oil sits in one corner of the pit' },
      { word: 'oil', reason: 'game object: the original handles it' },
    ],
    map: { x: 2, y: 0, level: 3 },
  },
  {
    location: 25,
    title: 'Bottom of the West Pit',
    region: 'two-pit',
    page: 'cave',
    shape: 'pit',
    size: 'medium',
    features: [
      { kind: 'pit', where: 'centre', line: 0 },
      { kind: 'hole', where: 'ceiling', line: 1 },
    ],
    openings: [
      { word: 'upwar', kind: 'hole', where: 'ceiling' },
      { word: 'climb', kind: 'path', where: 'ahead' },
    ],
    spots: ['floor', 'left', 'right'],
    scenery: [
      {
        name: 'hole',
        words: ['opening', 'mouth'],
        answers: {
          examine: 'A dark mouth in the wall, a long way above your head.',
          take: 'A hole is mostly an absence. There is nothing to carry off.',
          climb: 'It is well out of reach from down here.',
        },
      },

      {
        name: 'wall',
        words: ['walls', 'pit wall', 'hole in the wall', 'large hole'],
        answers: {
          examine:
            'Twenty-five feet of dusty wall, and the hole sitting up there like a window with a very good view.',
          climb: 'The wall is smooth and dusty, and there is nothing on it to hold but hope.',
          break: 'Dust comes off in a cloud, and the wall keeps every other part of itself.',
        },
        like: 'wall',
      },
      {
        name: 'pit',
        words: ['floor', 'bottom', 'cold floor'],
        answers: {
          examine: 'A cold, dusty floor, quiet except for the mist drifting across the far side.',
          take: 'Dust and grit come up in your fingers. The pit keeps the rest.',
        },
        like: 'floor',
      },
    ],
    ignore: [
      { word: 'feet', reason: 'a measure, not a thing' },
      { word: 'room', reason: 'the room itself, or the place around it' },
      { word: 'plant', reason: 'game object: the original handles it' },
    ],
    map: { x: 0, y: 0, level: 3 },
  },
  {
    location: 26,
    title: 'Up the Plant',
    region: 'two-pit',
    page: 'cave',
    shape: 'passage',
    size: 'small',
    features: [{ kind: 'hole', where: 'ahead', line: 0 }],
    openings: [{ word: 'hole', kind: 'hole', where: 'ahead' }],
    spots: ['floor', 'centre'],
    scenery: [
      {
        name: 'hole',
        words: ['opening', 'hole at the top', 'top'],
        answers: {
          examine:
            'Round and dark at the top of the climb, the sort of opening that leads somewhere you have not been yet.',
          climb:
            'You have already climbed far enough to be standing next to it. Scurrying through is the next step.',
        },
      },
    ],
    ignore: [{ word: 'plant', reason: 'game object: the original handles it' }],
    map: { x: 1, y: 0, level: 3 },
  },
  {
    location: 31,
    title: 'Between the Pits',
    region: 'two-pit',
    page: 'cave',
    shape: 'dead-end',
    size: 'small',
    features: [],
    openings: [],
    spots: ['floor', 'centre'],
    scenery: [],
    /*
     * The original gives location 31 no description at all: it is the instant between the climb
     * and the top, so the book shows only the shell of the room. The text is deliberately empty.
     */
    map: { x: -1, y: 1, level: 3 },
  },
  {
    location: 67,
    title: 'East End of the Two Pits',
    region: 'two-pit',
    page: 'cave',
    shape: 'chamber',
    size: 'large',
    features: [
      { kind: 'rubble', where: 'floor', line: 1 },
      { kind: 'pit', where: 'floor', line: 0 },
      { kind: 'hole', where: 'ceiling', line: 3 },
    ],
    openings: [
      { word: 'east', kind: 'passage', where: 'right' },
      { word: 'west', kind: 'passage', where: 'left' },
      { word: 'acros', kind: 'path', where: 'ahead' },
      { word: 'd', kind: 'hole', where: 'floor' },
    ],
    spots: ['floor', 'left', 'right'],
    scenery: [
      {
        name: 'floor',
        words: ['ground'],
        answers: {
          examine:
            'The thin slabs are strewn about like pages from a spilled book, and they make the floor easier on the feet.',
        },
        like: 'floor',
      },
      {
        name: 'wall',
        words: ['walls'],
        answers: {
          examine:
            'The wall over the west pit is dotted with holes, and the only big one is out of reach.',
        },
        like: 'wall',
      },

      {
        name: 'slabs',
        words: ['rock', 'slab', 'rock slabs', 'thin rock', 'thin slabs'],
        answers: {
          examine:
            'Thin, flat rock lying about like dropped plates. They make the descent gentle, which is a kindness the cave does not often show.',
          take: 'Heavy, flat and unwilling to be carried far. Leave them where they make the most sense.',
          climb:
            'Stepping down them is easy. The question of coming back is the one to keep an eye on.',
        },
      },
      {
        name: 'pits',
        words: ['pit', 'west pit', 'east pit', 'drop'],
        answers: {
          examine: 'Deep, dark and honest about being deep.',
          listen: 'A faint breathing from one of them, and then the other answers it.',
        },
      },
      {
        name: 'holes',
        words: ['hole', 'holes', 'big hole', 'opening'],
        answers: {
          examine:
            'Holes everywhere, but the big one sits high on the west wall where it cannot be reached from here.',
          climb:
            'The holes in the floor are no help, and the one in the wall is out of your reach.',
        },
      },
    ],
    ignore: [
      { word: 'passages', reason: 'a way on, covered by the openings' },
      { word: 'path', reason: 'a way on, covered by the openings' },
      { word: 'end', reason: 'positional: says where things are, not a thing to examine' },
      { word: 'room', reason: 'the room itself, or the place around it' },
    ],
    map: { x: 2, y: 0, level: 2 },
  },
];
