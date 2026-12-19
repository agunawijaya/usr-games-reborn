/**
 * Drafts for the upper cave: the cobble crawl, debris room, awkward canyon, bird chamber and the
 * small pit (locations 9 to 16 and 20). Reviewed by the art director before they reach the book.
 */
import type { RoomRecipe } from '../recipe';

export const PART_A_UPPER_CAVE: readonly RoomRecipe[] = [
  {
    location: 9,
    title: 'Below the Grate',
    region: 'upper-cave',
    page: 'cave',
    shape: 'chamber',
    size: 'small',
    signature: 'below-grate',
    features: [
      { kind: 'grate', where: 'ceiling', line: 0 },
      { kind: 'cobbles', where: 'floor', line: 1 },
    ],
    openings: [
      { word: 'upwar', kind: 'hole', where: 'ceiling' },
      { word: 'crawl', kind: 'crawl', where: 'left' },
    ],
    spots: ['floor', 'left', 'right'],
    scenery: [
      {
        name: 'grate',
        words: ['steel grate', 'grill', 'bars', 'ceiling grate'],
        answers: {
          examine:
            'Three feet of steel bars, with daylight leaking round the edges like a visitor who will not come in.',
          climb:
            'You could reach it and get your fingers through the bars, but the lock is not going to give up its secret that way.',
          open: 'The bars are locked from the outside, which is the sort of thing grates are very good at.',
          break:
            'Steel that has been set in concrete for a long time does not care how you feel about it.',
        },
      },
      {
        name: 'cobbles',
        words: ['cobble', 'stones', 'stone', 'cobblestones'],
        answers: {
          examine: 'Round, smooth stones fitted tight, the kind of floor a crawl is made of.',
          take: 'They are the wrong size for a pocket and exactly the right size to trip over.',
          listen: 'Your own knees make most of the noise down here.',
        },
        like: 'floor',
      },
      {
        name: 'surface',
        words: ['daylight', 'light', 'sky', 'outside'],
        answers: {
          examine:
            'The grey square overhead is the outside world, and it looks as if it would like you back.',
          climb:
            'The bars are close enough to climb towards, but the grate is the lid and it is shut.',
        },
      },
    ],
    ignore: [
      { word: 'crawl', reason: 'a way on, covered by the openings' },

      {
        word: 'chamber',
        reason: 'the room itself: described by the scene, not an object to examine',
      },
    ],
    map: { x: 0, y: 3, level: 1 },
  },
  {
    location: 10,
    title: 'The Cobble Crawl',
    region: 'upper-cave',
    page: 'cave',
    shape: 'crawl',
    size: 'cramped',
    features: [
      { kind: 'cobbles', where: 'floor', line: 0 },
      { kind: 'tunnel', where: 'ahead', line: 0 },
    ],
    openings: [
      { word: 'east', kind: 'crawl', where: 'behind' },
      { word: 'west', kind: 'crawl', where: 'ahead' },
    ],
    spots: ['floor', 'left', 'right'],
    scenery: [
      {
        name: 'passage',
        words: ['low passage', 'tunnel', 'crawl', 'passageway'],
        answers: {
          examine:
            'Low enough that your nose is a serious consideration, and long enough to make you wish it were shorter.',
          climb:
            'There is no climbing in a crawl. There is only going forward on your elbows, with dignity optional.',
        },
      },
      {
        name: 'light',
        words: ['dim light', 'glow', 'lamp light'],
        answers: {
          examine:
            'A faint, greyish glow at the far end, more like a rumour of daylight than the real thing.',
          smell: 'It has no smell. It is light, and it is quite pleased with itself about that.',
        },
        dark: 'You cannot see anything at all, not even the cobbles under your nose.',
      },
      {
        name: 'cobbles',
        words: ['stones', 'cobble', 'floor'],
        answers: {
          examine: 'Smooth, round stones, worn down by a few centuries of water and the odd boot.',
          take: 'Your fingers close on one and it refuses to be anything other than a stone.',
          listen: 'Knees on stone, one after the other, which is the only music the crawl makes.',
        },
        like: 'floor',
      },
    ],
    ignore: [{ word: 'end', reason: 'positional: says where things are, not a thing to examine' }],
    map: { x: -1, y: 3, level: 1 },
  },
  {
    location: 11,
    title: 'The Debris Room',
    region: 'upper-cave',
    page: 'cave',
    shape: 'chamber',
    size: 'medium',
    signature: 'debris-room',
    features: [
      { kind: 'debris', where: 'floor', line: 0 },
      { kind: 'cobbles', where: 'behind', line: 1 },
      { kind: 'mud', where: 'floor', line: 1 },
      { kind: 'writing', where: 'ahead', line: 2 },
    ],
    openings: [
      { word: 'upwar', kind: 'canyon', where: 'ahead' },
      { word: 'west', kind: 'canyon', where: 'left' },
      { word: 'east', kind: 'crawl', where: 'right' },
    ],
    spots: ['floor', 'left', 'right'],
    scenery: [
      {
        name: 'cobbles',
        words: ['cobble', 'stones', 'pebbles'],
        answers: {
          examine:
            'Round stones, polished by a long-gone stream and packed in tight as loaf crust.',
          take: 'You pocket one, then notice there are about ten thousand more, and put it back.',
        },
        like: 'floor',
      },
      {
        name: 'mud',
        words: ['muddy', 'sludge'],
        answers: {
          examine:
            'Brown, sticky and well mixed with leaves, twigs and the occasional lost mitten of the surface world.',
        },
        like: 'mud',
      },

      {
        name: 'debris',
        words: ['stuff', 'rubbish', 'junk', 'mess', 'rubble'],
        answers: {
          examine:
            'Leaves, sticks, bits of rope and a sock that has clearly seen better days. The surface sent all of it down here.',
          take: 'You take a stick. It is the only thing down here that seems to want to go anywhere.',
          smell: 'Wet leaves and old rope, which is the smell of a bucket that has been left out.',
        },
      },
      {
        name: 'note',
        words: ['writing', 'message', 'wall note', 'capitals', 'sign'],
        answers: {
          examine:
            'Careful capitals, the way a note is written when someone wants the next visitor to manage without them.',
          take: 'It is pinned to the wall, and the wall has no intention of letting it go.',
          break: 'Tearing it down would be a bit like tearing a map out of a book.',
        },
      },
      {
        name: 'canyon',
        words: ['awkward canyon', 'slot', 'gap', 'chimney'],
        answers: {
          examine:
            'A tilted slot in the wall, wide at the bottom and narrowing as it goes up, with no obvious plan for you.',
          climb:
            'It leans in and gives you a difficult squeeze, but the holds are sound. You will need both hands and some nerve.',
        },
      },
      {
        name: 'wall',
        words: ['walls', 'side'],
        answers: {
          examine: 'Dark and damp, with the note pinned on it and nothing else to say for itself.',
        },
        like: 'wall',
      },
    ],
    ignore: [
      { word: 'surface', reason: 'the world above, not a thing in the room' },
      { word: 'word', reason: "part of the note's wording, which the note answers for" },
      { word: 'passage', reason: 'a way on, covered by the openings' },
      { word: 'room', reason: 'the room itself, or the place around it' },
      { word: 'here', reason: 'positional: the spot the reader stands on, not a thing' },
    ],
    map: { x: -2, y: 3, level: 1 },
  },
  {
    location: 12,
    title: 'The Awkward Canyon',
    region: 'upper-cave',
    page: 'cave',
    shape: 'canyon',
    size: 'small',
    features: [],
    openings: [
      { word: 'east', kind: 'canyon', where: 'behind' },
      { word: 'west', kind: 'canyon', where: 'ahead' },
    ],
    spots: ['floor', 'left', 'right'],
    scenery: [
      {
        name: 'canyon',
        words: ['slope', 'walls', 'sides', 'canyon walls'],
        answers: {
          examine:
            'The walls close in on either side, and the floor slopes as though the cave is making up its mind.',
          climb:
            'Too steep to walk and too tight to climb properly. You would need to be on your way somewhere else.',
        },
      },
      {
        name: 'floor',
        words: ['ground', 'slope floor', 'rock'],
        answers: {
          examine: 'Packed grit with a slick of damp along the low side.',
        },
        like: 'floor',
      },
    ],
    map: { x: -2, y: 2, level: 1 },
  },
  {
    location: 13,
    title: 'The Bird Chamber',
    region: 'upper-cave',
    page: 'cave',
    shape: 'chamber',
    size: 'large',
    signature: 'bird-chamber',
    features: [
      { kind: 'orange-stone', where: 'left', line: 1 },
      { kind: 'orange-stone', where: 'right', line: 1 },
    ],
    openings: [
      { word: 'east', kind: 'canyon', where: 'left' },
      { word: 'passa', kind: 'passage', where: 'right' },
    ],
    spots: ['floor', 'left', 'right'],
    scenery: [
      {
        name: 'orange stone',
        words: ['rivers', 'walls', 'wall', 'stone', 'rippled stone', 'orange rock'],
        answers: {
          examine:
            'Orange stone folded into long ripples, as if a slow river had stopped halfway and set hard.',
          take: 'It is part of the wall, and the wall has been doing its job for longer than you have been about.',
          climb:
            'The ripples make decent handholds, which is not something you should be proud of.',
          listen: 'Silence, the kind that goes on for a long time between drips.',
        },
      },
      {
        name: 'chamber',
        words: ['room', 'splendid chamber', 'height', 'roof'],
        answers: {
          examine:
            'Thirty feet of cave above you, and room enough for a whole family of arguments.',
          listen: 'A soft fluttering somewhere high up, and then nothing.',
        },
      },
    ],
    ignore: [
      { word: 'feet', reason: 'a measure, not a thing' },
      { word: 'canyon', reason: 'a way on, covered by the openings' },
      { word: 'exit', reason: 'a way on, covered by the openings' },
      { word: 'sides', reason: 'positional: says where things are, not a thing to examine' },
      { word: 'passage', reason: 'a way on, covered by the openings' },
      { word: 'bird', reason: 'game object: the original handles it' },
    ],
    map: { x: -3, y: 2, level: 1 },
  },
  {
    location: 14,
    title: 'The Small Pit',
    region: 'upper-cave',
    page: 'cave',
    shape: 'pit',
    size: 'small',
    features: [
      { kind: 'pit', where: 'floor', line: 0 },
      { kind: 'mist', where: 'centre', line: 0 },
      { kind: 'crack', where: 'ahead', line: 1 },
    ],
    openings: [
      { word: 'd', kind: 'stairs', where: 'floor' },
      { word: 'crack', kind: 'crack', where: 'ahead' },
      { word: 'east', kind: 'passage', where: 'behind' },
    ],
    spots: ['left', 'right', 'floor'],
    scenery: [
      {
        name: 'pit',
        words: ['hole', 'well', 'small pit'],
        answers: {
          examine: 'A small, deep pit with nothing in it but mist and a long way down.',
          climb: 'The sides are no help at all. Let the pit keep its own counsel.',
          listen: 'The pit breathes slowly, a soft sigh that never quite becomes a word.',
        },
      },
      {
        name: 'mist',
        words: ['traces', 'white mist', 'breath', 'vapour', 'fog'],
        answers: {
          examine: 'Thin, white, and curling up out of the pit like breath on a cold morning.',
          take: 'Your hand closes on nothing at all, which is about what the mist expected.',
          smell: 'Cold and faintly sharp, like the air just before rain.',
        },
      },
      {
        name: 'crack',
        words: ['slit', 'gap', 'crevice'],
        answers: {
          examine: 'A narrow split in the rock, too thin for anything bigger than a thought.',
          listen:
            'Air moves through it, faint and steady, as if somebody on the far side is breathing carefully.',
        },
      },
    ],
    ignore: [
      { word: 'feet', reason: 'a measure, not a thing' },
      { word: 'ends', reason: "the ends of the rods; the rods' entry covers them" },
      { word: 'passage', reason: 'a way on, covered by the openings' },
      { word: 'top', reason: 'positional: says where things are, not a thing to examine' },
    ],
    map: { x: -4, y: 2, level: 1 },
  },
  {
    location: 16,
    title: 'The Too-Small Crack',
    region: 'upper-cave',
    page: 'cave',
    shape: 'dead-end',
    size: 'cramped',
    features: [{ kind: 'crack', where: 'ahead', line: 0 }],
    openings: [{ word: 'crack', kind: 'crack', where: 'ahead' }],
    spots: ['floor', 'centre'],
    scenery: [
      {
        name: 'crack',
        words: ['gap', 'slit', 'opening', 'fissure'],
        answers: {
          examine:
            'Far too small. A hand would fit in it, and a hand is all the crack is ever going to get.',
          listen:
            'Air moving through it, cold and careful, as if someone on the far side is holding their breath.',
          smell: 'Stone, and a little wet. Nothing you would miss.',
        },
      },
    ],
    map: { x: -5, y: 2, level: 1 },
  },
  {
    location: 20,
    title: 'The Bottom of the Pit',
    region: 'upper-cave',
    page: 'cave',
    shape: 'dead-end',
    size: 'small',
    features: [{ kind: 'pit', where: 'floor', line: 0 }],
    openings: [],
    spots: ['floor', 'centre'],
    scenery: [
      {
        name: 'pit',
        words: ['bottom', 'floor', 'pit wall'],
        answers: {
          examine:
            'A long way up, and the bottom is hard and unforgiving. You are not in a position to argue with it.',
        },
      },
    ],
    ignore: [{ word: 'neck', reason: "the reader's own, in the death scene" }],
    map: { x: -4, y: 2, level: 2 },
  },
];
