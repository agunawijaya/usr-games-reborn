/**
 * Drafts for the window over the pit and the top of the great stalactite, reviewed by the art
 * director before they ship. Locations 110 and 111: the dusty rock rooms above the pit.
 */
import type { RoomRecipe } from '../recipe';

export const PART_B_PIT_WINDOW: readonly RoomRecipe[] = [
  {
    location: 110,
    title: 'Window on the Pit',
    region: 'pit-window',
    page: 'cave',
    shape: 'ledge',
    size: 'large',
    features: [
      { kind: 'window', where: 'left', scale: 1, line: 0 },
      { kind: 'pit', where: 'ahead', scale: 2, line: 1 },
      { kind: 'mist', where: 'floor', scale: 1, line: 2 },
      { kind: 'window', where: 'ahead', scale: 0.5, line: 4 },
    ],
    openings: [
      { word: 'west', kind: 'passage', where: 'right' },
      { word: 'jump', kind: 'hole', where: 'floor' },
    ],
    spots: ['floor', 'left', 'right'],
    scenery: [
      {
        name: 'low window',
        words: ['window', 'windows', 'low window'],
        answers: {
          examine:
            'A square hole in the rock at knee height, looking down into the pit and across to a lit room.',
          climb: 'Climbing through it gets you a view of the drop and nothing else.',
          enter:
            'You would fall a long way, and the mist would not even have the courtesy to catch you.',
        },
      },
      {
        name: 'pit',
        words: ['huge pit', 'pit', 'pit below', 'drop'],
        answers: {
          examine: 'A drop so deep the mist rests on its bottom like a lid on a pan.',
          listen: 'Nothing comes up from the pit, which is itself a kind of answer.',
          push: 'You lean out and the pit does not notice you at all.',
        },
      },
      {
        name: 'dust',
        words: ['marks', 'dust', 'marks in the dust', 'footprints'],
        answers: {
          examine:
            'Footprints, or something with a very similar opinion of the floor. Someone came this way recently.',
          take: 'Dust takes your fingerprints and gives nothing back.',
          smell: "Old dust, and an odd sweetness, like someone else's lunch.",
        },
      },
      {
        name: 'mist',
        words: ['white mist', 'traces of mist', 'mist'],
        answers: {
          examine:
            'Thin white traces that thicken toward the left, as if the pit is keeping a draught to itself.',
          smell: 'Cold and faintly metallic, like an old coin in a pocket.',
        },
      },
      {
        name: 'pit floor',
        words: ['floor', 'pit floor', 'floor of the pit'],
        answers: {
          examine: 'Far below, a grey floor you can only guess at through the mist.',
        },
        like: 'floor',
      },
    ],
    ignore: [
      { word: 'sight', reason: 'positional: says where things are, not a thing to examine' },

      { word: 'shadowy figure', reason: 'game object: the original handles it' },
      { word: 'lighted room', reason: 'a place across the pit, not a thing here' },
      { word: 'feet', reason: 'a measure, not a thing' },
      { word: 'distance', reason: 'positional' },
    ],
    map: { x: 2, y: 5, level: 1 },
  },
  {
    location: 111,
    title: 'Top of the Stalactite',
    region: 'pit-window',
    page: 'cave',
    shape: 'ledge',
    size: 'medium',
    features: [
      { kind: 'dripstone', where: 'centre', scale: 2, line: 0 },
      { kind: 'ledge', where: 'floor', scale: 1, line: 0 },
    ],
    openings: [
      { word: 'down', kind: 'path', where: 'centre' },
      { word: 'north', kind: 'passage', where: 'behind' },
    ],
    spots: ['left', 'right', 'floor'],
    scenery: [
      {
        name: 'roof',
        words: ['roof', 'ceiling'],
        answers: {
          examine: "Out of the lamp's reach, and happy to stay that way.",
        },
        like: 'ceiling',
      },
      {
        name: 'floor',
        words: ['floor', 'ground'],
        answers: {
          examine:
            "The floor sits below the stalactite's tip, close enough to tempt you and far enough to be a poor idea.",
        },
        like: 'floor',
      },
      {
        name: 'top',
        words: ['top', 'ledge', 'top of the stalactite'],
        answers: {
          examine:
            'A rough, sloping lip of rock, with the stalactite growing out of it like a stone icicle.',
          climb:
            'You could get down that way, but getting back up is a job for a rope and a better mood.',
        },
      },
    ],
    ignore: [{ word: 'stalactite', reason: 'game object: the original handles it' }],
    map: { x: 2, y: 6, level: 1 },
  },
];
