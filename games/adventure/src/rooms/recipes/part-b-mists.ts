/**
 * Drafts for the Oriental Room, the Misty Cavern and the reservoir, reviewed by the art director
 * before they ship. Locations 97, 98 and 113: the cave's mist rooms. Mist is the room's, the words are ours.
 */
import type { RoomRecipe } from '../recipe';

export const PART_B_MISTS: readonly RoomRecipe[] = [
  {
    location: 97,
    title: 'Oriental Room',
    region: 'mists',
    page: 'cave',
    shape: 'chamber',
    size: 'large',
    signature: 'oriental-room',
    features: [{ kind: 'writing', where: 'left', scale: 2, line: 1 }],
    openings: [
      { word: 'north', kind: 'passage', where: 'ahead' },
      { word: 'se', kind: 'passage', where: 'right' },
      { word: 'crawl', kind: 'crawl', where: 'left' },
    ],
    spots: ['floor', 'left', 'right'],
    scenery: [
      {
        name: 'drawings',
        words: ['drawing', 'pictures', 'paintings', 'figures'],
        answers: {
          examine:
            'Ochre and black figures: long-necked birds, a boat, a sun with too many rays. Whoever drew them took their time.',
          take: 'They are part of the wall now, and the wall is not coming.',
          smell: 'Dust, and the ghost of old charcoal.',
        },
      },

      {
        name: 'walls',
        words: ['wall', 'walls', 'painted walls'],
        answers: {
          examine:
            'Figures crowd the walls shoulder to shoulder, painted or scratched long ago, and they have plenty to say.',
          smell: 'Old pigment and cave dust, which is a surprisingly warm smell.',
        },
        like: 'wall',
      },
      {
        name: 'floor',
        words: ['floor', 'ground'],
        answers: {
          examine:
            'Smooth, worn stone, with the look of a place that has been walked in for a very long time.',
        },
        like: 'floor',
      },
    ],
    ignore: [
      { word: 'crawl', reason: 'a way on, covered by the openings' },

      { word: 'hands', reason: 'how the reader crawls here, not a thing' },
      { word: 'knees', reason: 'how the reader crawls here, not a thing' },
      {
        word: 'cave',
        reason: 'the whole place, or part of a phrase (cave drawings, cave-in), not one thing',
      },

      { word: 'room', reason: 'the room itself' },
      { word: 'passage', reason: 'a way out, covered by the openings' },
    ],
    map: { x: 7, y: 3, level: 1 },
  },
  {
    location: 98,
    title: 'Misty Cavern',
    region: 'mists',
    page: 'cave',
    shape: 'hall',
    size: 'large',
    features: [
      { kind: 'mist', where: 'floor', scale: 2, line: 1 },
      { kind: 'fissure', where: 'ceiling', scale: 1, line: 2 },
      { kind: 'ledge', where: 'right', scale: 1, line: 0 },
      { kind: 'pool', where: 'floor', scale: 2, line: 1 },
    ],
    openings: [
      { word: 'south', kind: 'path', where: 'behind' },
      { word: 'west', kind: 'path', where: 'left' },
    ],
    spots: ['left', 'right', 'floor'],
    scenery: [
      {
        name: 'white mist',
        words: ['mist', 'heavy white mist', 'mist rising', 'cloud'],
        answers: {
          examine: 'Thick and white, rising slowly as if the cavern is taking a long breath out.',
          take: 'It slides through your fingers and leaves them wet and faintly cold.',
          smell: 'Like the inside of a cold cloud, which is a smell you do not get to use much.',
          enter: 'You would see your own hand at best. Stay on the path.',
        },
      },
      {
        name: 'splashing',
        words: ['splashing noises', 'splash', 'splashing', 'noises', 'sounds'],
        answers: {
          listen: 'Far below, something is splashing away cheerfully in a place you cannot see.',
        },
      },
      {
        name: 'fissure',
        words: ['crack', 'split in the ceiling', 'hole in the ceiling', 'fissure'],
        answers: {
          examine:
            'The mist pours up through a crack in the roof, as if the cave is exhaling through it.',
          enter: 'Far too narrow for you, and the mist is already using it.',
        },
      },
      {
        name: 'ceiling',
        words: ['ceiling', 'roof'],
        answers: {
          examine: "Out of the lamp's reach, and the mist seems to know it.",
        },
        like: 'ceiling',
      },
    ],
    ignore: [
      { word: 'exits', reason: 'a way on, covered by the openings' },

      { word: 'path', reason: 'the walkway round the edge, covered by the openings' },
      { word: 'edge', reason: 'positional' },
      { word: 'cavern', reason: 'the room itself' },
    ],
    map: { x: 7, y: 2, level: 1 },
  },
  {
    location: 113,
    title: 'Reservoir',
    region: 'mists',
    page: 'cave',
    shape: 'hall',
    size: 'large',
    features: [
      { kind: 'lake', where: 'floor', scale: 2, line: 0 },
      { kind: 'mist', where: 'centre', scale: 2, line: 1 },
      { kind: 'hole', where: 'right', scale: 0.5, line: 2 },
      { kind: 'waterfall', where: 'right', scale: 1, line: 2 },
    ],
    openings: [
      { word: 'south', kind: 'passage', where: 'behind' },
      { word: 'out', kind: 'passage', where: 'behind' },
    ],
    spots: ['left', 'right', 'floor'],
    scenery: [
      {
        name: 'hole',
        words: ['opening', 'mouth'],
        answers: {
          examine:
            'A dark opening high in the wall, with the stream leaping out of it into the mist.',
          listen: 'Water falling a long way and landing somewhere you cannot see.',
        },
      },

      {
        name: 'reservoir',
        words: ['reservoir', 'underground reservoir', 'lake'],
        answers: {
          examine:
            'Dark, still water that has been waiting underground far longer than anyone has been counting.',
          drink:
            'It looks deep and cold. You would rather not find out what else it has been drinking.',
          take: 'You could scoop some up, but the bag would only complain about it.',
        },
      },
      {
        name: 'stream',
        words: ['stream', 'hole in the wall'],
        answers: {
          examine:
            'It comes out of a hole high in the wall and lands somewhere in the mist. You can hear it far better than you can see it.',
          listen: 'A busy splashing, very close, and then nothing you can see.',
        },
      },
      {
        name: 'cloud',
        words: ['cloud', 'opaque cloud', 'white mist', 'mist'],
        answers: {
          examine:
            'A cloud that has decided to stay indoors. It rises faster than you can pretend it does not.',
          smell: "Cold wet stone, with a hint of the lake's old opinions.",
          enter:
            'You step into the cloud, see nothing, and step back out with new respect for fog.',
        },
      },
      {
        name: 'wall',
        words: ['wall', 'walls'],
        answers: {
          examine:
            'Rough and wet, and the stream has been carving it for longer than you would like to know.',
        },
        like: 'wall',
      },
    ],
    ignore: [
      { word: 'edge', reason: 'positional: says where things are, not a thing to examine' },

      { word: 'room', reason: 'the room itself' },
      { word: 'passage', reason: 'a way out, covered by the openings' },
      { word: 'feet', reason: 'a measure, not a thing' },
    ],
    map: { x: 1, y: 3, level: 1 },
  },
];
