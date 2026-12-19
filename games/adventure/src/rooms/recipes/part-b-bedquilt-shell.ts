/**
 * Drafts for the soft room, the shell room and the ragged corridors below the arched hall,
 * reviewed by the art director before they ship. Locations 96 and 102 to 105. The original gives
 * the layout; every line of scenery and every answer here is ours.
 */
import type { RoomRecipe } from '../recipe';

export const PART_B_BEDQUILT_SHELL: readonly RoomRecipe[] = [
  {
    location: 96,
    title: 'Soft Room',
    region: 'bedquilt-shell',
    page: 'cave',
    shape: 'chamber',
    size: 'medium',
    signature: 'soft-room',
    features: [],
    openings: [
      { word: 'west', kind: 'passage', where: 'left' },
      { word: 'out', kind: 'passage', where: 'behind' },
    ],
    spots: ['floor', 'left', 'right'],
    scenery: [
      {
        name: 'carpet',
        words: ['pile', 'rug'],
        answers: {
          examine:
            'Thick enough that your boots sink a little, and your footsteps stop being a sound at all.',
          take: 'It is wall-to-wall in the most literal sense.',
          smell: 'Wool, dust and a faint whiff of somewhere that was once much grander.',
        },
      },
      {
        name: 'moss',
        words: ['mosses'],
        answers: {
          examine:
            'A soft green cushion spread across the ceiling, the kind of thing that needs no sun to be happy.',
          take: 'It is out of reach, and you would only get in its way.',
          eat: 'Cave moss is not a meal.',
          smell: 'Damp, green and quietly alive.',
        },
      },

      {
        name: 'curtains',
        words: ['heavy curtains', 'curtain', 'curtains', 'drapes', 'hangings'],
        answers: {
          examine:
            'Heavy, dusty curtains that take the edge off every sound and keep their own counsel.',
          climb: 'Climbing curtains is a fine idea in a film and a poor one here.',
          take: 'They are heavy, and they are attached to the wall with conviction.',
          push: 'You push, the curtain pushes back softly, and you both agree to stop.',
        },
      },
      {
        name: 'walls',
        words: ['wall', 'walls'],
        answers: {
          examine:
            "You cannot see the rock for the curtains, which is clearly the room's whole idea.",
        },
        like: 'wall',
      },
      {
        name: 'ceiling',
        words: ['ceiling', 'roof'],
        answers: {
          examine:
            'A soft, damp mat of growth up there. Nice to look at, and nobody is taking it home.',
        },
        like: 'ceiling',
      },
      {
        name: 'floor',
        words: ['floor', 'ground'],
        answers: {
          examine:
            'Springy underfoot, like a lawn that has been well looked after. Your steps make no sound at all.',
        },
        like: 'floor',
      },
    ],
    ignore: [{ word: 'room', reason: 'the room itself' }],
    map: { x: 8, y: 4, level: 2 },
  },
  {
    location: 102,
    title: 'Arched Hall',
    region: 'bedquilt-shell',
    page: 'cave',
    shape: 'hall',
    size: 'large',
    features: [{ kind: 'debris', where: 'right', scale: 1, line: 1 }],
    openings: [{ word: 'down', kind: 'passage', where: 'floor' }],
    spots: ['floor', 'left', 'right'],
    scenery: [
      {
        name: 'coral passage',
        words: ['coral', 'coral passage', 'coral way'],
        answers: {
          examine:
            'Coral, a long way from any sea that could have grown it. You can still see its lines in the stone.',
          take: 'It is part of the rock now and has no plans to leave.',
        },
      },
      {
        name: 'debris',
        words: ['rubble', 'rock', 'pile', 'debris'],
        answers: {
          examine:
            'Broken stone heaped in the way of the old passage. Whoever closed it did not want visitors.',
          take: "You can have one small stone. The rest is wedged in too tight to be anybody's.",
          push: 'It is not going to move because you asked it nicely.',
        },
      },
      {
        name: 'sea air',
        words: ['sea water', 'seawater', 'salt air', 'air', 'smell', 'sea'],
        answers: {
          examine:
            'Salt air, with a faint trace of something that was alive recently and went back to the sea.',
          smell: 'Cold, clean salt. The sea has come a long way to tell you something.',
          drink: 'You get a mouthful of the sea and you wish you had not.',
        },
      },
    ],
    ignore: [
      { word: 'passage', reason: 'a way on, covered by the openings' },

      { word: 'up', reason: 'a blocked way, covered by the debris' },
      { word: 'east', reason: 'a blocked way, covered by the debris' },
      { word: 'hall', reason: 'the room itself' },
    ],
    map: { x: 9, y: 6, level: 2 },
  },
  {
    location: 103,
    title: 'Shell Room',
    region: 'bedquilt-shell',
    page: 'cave',
    shape: 'chamber',
    size: 'large',
    signature: 'shell-room',
    features: [
      { kind: 'shell', where: 'floor', scale: 1, line: 1 },
      { kind: 'shell', where: 'right', scale: 0.5, line: 1 },
      { kind: 'stalagmites', where: 'left', scale: 0.5, line: 2 },
    ],
    openings: [
      { word: 'up', kind: 'stairs', where: 'ahead' },
      { word: 'down', kind: 'passage', where: 'floor' },
      { word: 'south', kind: 'crawl', where: 'behind' },
    ],
    spots: ['left', 'right', 'floor'],
    scenery: [
      {
        name: 'shells',
        words: ['bits of shells', 'shell', 'shells', 'bits'],
        answers: {
          examine:
            'Tiny fossil shells pressed into the stone like currants in a bun. This was a seabed once.',
          take: 'One comes loose with a little pressure, then you think better of it. It is older than you.',
          smell: 'Faintly of the sea, which is nice, but you do not need to remember it.',
        },
      },
      {
        name: 'sedimentary rock',
        words: ['sedimentary rock', 'stone', 'rock', 'walls'],
        answers: {
          examine:
            'Layered stone laid down slowly in calm water, long before anybody came to look.',
        },
        like: 'rock',
      },
      {
        name: 'floor',
        words: ['floor', 'ground'],
        answers: {
          examine:
            'Shells underfoot, crunching softly, all of them polished by no one in particular.',
        },
        like: 'floor',
      },
    ],
    ignore: [
      { word: 'knees', reason: 'how the reader crawls here, not a thing' },
      { word: 'hands', reason: 'how the reader crawls here, not a thing' },

      { word: 'passage', reason: 'a way out, covered by the openings' },
      { word: 'room', reason: 'the room itself' },
    ],
    map: { x: 9, y: 6, level: 3 },
  },
  {
    location: 104,
    title: 'Ragged Corridor',
    region: 'bedquilt-shell',
    page: 'cave',
    shape: 'passage',
    size: 'medium',
    features: [
      { kind: 'dripstone', where: 'left', scale: 1, line: 0 },
      { kind: 'dripstone', where: 'right', scale: 1, line: 0 },
    ],
    openings: [
      { word: 'up', kind: 'passage', where: 'behind' },
      { word: 'down', kind: 'passage', where: 'ahead' },
    ],
    spots: ['floor', 'left', 'right'],
    scenery: [
      {
        name: 'ragged walls',
        words: ['walls', 'wall', 'sharp walls', 'ragged walls'],
        answers: {
          examine: 'Uneven, sharp rock that looks torn rather than cut. Mind your elbows.',
          climb: 'You could, if you enjoy tearing your sleeves for no reason.',
        },
        like: 'wall',
      },
    ],
    ignore: [{ word: 'corridor', reason: 'the room itself' }],
    map: { x: 9, y: 7, level: 4 },
  },
  {
    location: 105,
    title: 'Cul-de-Sac',
    region: 'bedquilt-shell',
    page: 'cave',
    shape: 'dead-end',
    size: 'cramped',
    features: [],
    openings: [{ word: 'up', kind: 'passage', where: 'behind' }],
    spots: ['floor', 'left', 'right'],
    scenery: [
      {
        name: 'walls',
        words: ['wall', 'walls'],
        answers: {
          examine: 'Close walls, close enough to make you feel very well acquainted with them.',
        },
        like: 'wall',
      },
    ],
    ignore: [
      { word: 'cul-de-sac', reason: 'the room itself' },
      { word: 'feet', reason: 'a measure, not a thing' },
    ],
    map: { x: 9, y: 8, level: 5 },
  },
];
