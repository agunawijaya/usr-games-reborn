/**
 * Drafts for the above-ground rooms of Underfold (locations 1 to 8). Reviewed by the art director
 * before they reach the book; titles, scenery and answers are ours, not the original's.
 */
import type { RoomRecipe } from '../recipe';

export const PART_A_SURFACE: readonly RoomRecipe[] = [
  {
    location: 1,
    title: 'The End of the Road',
    region: 'surface',
    page: 'surface',
    shape: 'open',
    size: 'large',
    signature: 'end-of-road',
    features: [
      { kind: 'road', where: 'behind', line: 0 },
      { kind: 'building', where: 'ahead', line: 0 },
      { kind: 'forest', where: 'centre', line: 1 },
      { kind: 'stream', where: 'right', line: 2 },
      { kind: 'streambed', where: 'right', line: 2 },
    ],
    openings: [
      { word: 'road', kind: 'road', where: 'left' },
      { word: 'enter', kind: 'door', where: 'ahead' },
      { word: 'fores', kind: 'path', where: 'centre' },
      { word: 'gully', kind: 'path', where: 'right' },
      { word: 'depre', kind: 'gap', where: 'right' },
    ],
    spots: ['left', 'centre', 'right'],
    scenery: [
      {
        name: 'building',
        words: ['brick building', 'small building', 'brick', 'house'],
        answers: {
          examine:
            'Small and brick, with a door that has been used far more than the rest of the place.',
          break: 'It is brick and it is sensible about it. You would only make a mess and a fuss.',
          climb:
            'The roof is a long way up, and the mortar has nothing you would trust your fingers to.',
        },
      },
      {
        name: 'forest',
        words: ['forest', 'trees', 'tree', 'woods', 'wood'],
        answers: {
          examine:
            'Tall trees close in on every side, and the path is the only thing among them that stays put.',
          climb: 'The lowest branch looks climbable, but the bark is rough and disapproving.',
        },
        like: 'tree',
      },
      {
        name: 'stream',
        words: ['water', 'brook', 'creek'],
        answers: {
          examine: 'Cold and quick, and keen to be somewhere else.',
          drink: 'Cold and clean, with a faint taste of stone.',
          listen: 'Water talking to stones, the way it has all morning.',
          take: 'Water does not stay in hands. It is out between your fingers before you have finished the thought.',
        },
        like: 'water',
      },
      {
        name: 'gully',
        words: ['cut', 'ditch', 'gulch'],
        answers: {
          examine: 'A narrow cut in the earth, worn smooth by the water that uses it.',
          climb:
            'It is steep but kindly. Getting down is easy; the sums for getting back up are a different matter.',
        },
      },
      {
        name: 'road',
        words: ['path', 'gravel', 'track'],
        answers: {
          examine: 'Packed earth and gravel, going back over the hill the way you came.',
          take: 'You could pocket a handful of gravel, but the road would still be there in the morning.',
        },
      },
    ],
    ignore: [{ word: 'end', reason: 'positional: the end of the road is where the reader stands' }],
    map: { x: 0, y: 0, level: 0 },
  },
  {
    location: 2,
    title: 'Over the Hill',
    region: 'surface',
    page: 'surface',
    shape: 'open',
    size: 'medium',
    features: [
      { kind: 'hill', where: 'centre', line: 0 },
      { kind: 'forest', where: 'behind', line: 0 },
      { kind: 'road', where: 'ahead', line: 1 },
      { kind: 'building', where: 'ahead', scale: 0.5, line: 2 },
    ],
    openings: [
      { word: 'd', kind: 'road', where: 'ahead' },
      { word: 'build', kind: 'path', where: 'ahead' },
      { word: 'fores', kind: 'path', where: 'left' },
      { word: 'north', kind: 'path', where: 'right' },
    ],
    spots: ['left', 'right', 'centre'],
    scenery: [
      {
        name: 'hill',
        words: ['slope', 'rise', 'top'],
        answers: {
          examine: 'Grassy and steep enough to be respected, and not steep enough to argue with.',
          climb:
            'You are already on it. The top is a matter of a few more steps and no great drama.',
        },
      },
      {
        name: 'road',
        words: ['path', 'gravel'],
        answers: {
          examine:
            'The road tips over the crest and drops away on the far side, as sensible roads do.',
          take: 'Gravel, as before. It is going its own way and so is the rest of the road.',
        },
      },
      {
        name: 'building',
        words: ['far building', 'distant building', 'house'],
        answers: {
          examine: 'A small shape in the distance, too far to be anything but a promise.',
          listen:
            'Nothing comes from it, which is about as much as you could expect from a distant building.',
        },
      },
      {
        name: 'forest',
        words: ['trees', 'tree', 'woods'],
        answers: {
          examine: 'Trees go on for a long way in every direction, with no particular plan.',
          climb:
            'The nearest trunk would take all afternoon, and you have a hill to be getting on with.',
        },
        like: 'tree',
      },
    ],
    ignore: [
      { word: 'side', reason: 'positional: the far side of the hill is only a direction' },
      { word: 'distance', reason: 'positional: it says where the building is, not what it is' },
    ],
    map: { x: -1, y: 0, level: 0 },
  },
  {
    location: 3,
    title: 'Inside the Well House',
    region: 'surface',
    page: 'surface',
    shape: 'chamber',
    size: 'small',
    signature: 'well-house',
    features: [
      { kind: 'spring', where: 'floor', line: 0 },
      { kind: 'building', where: 'ceiling', line: 0 },
    ],
    openings: [
      { word: 'out', kind: 'door', where: 'behind' },
      { word: 'west', kind: 'door', where: 'behind' },
      { word: 'downs', kind: 'path', where: 'floor' },
    ],
    spots: ['left', 'centre', 'right'],
    scenery: [
      {
        name: 'spring',
        words: ['well', 'water', 'pool', 'basin'],
        answers: {
          examine:
            'Water wells up in a stone basin, cold enough to make your teeth ache, and carries on regardless of you.',
          drink: 'Cold and sweet. It is the best thing you have tasted all day.',
          take: 'The spring is not something you can carry. Your bottle, though, would fill nicely.',
          listen: 'A steady bubbling, like someone patient and very old telling the same story.',
        },
      },
      {
        name: 'well house',
        words: ['house', 'building', 'walls', 'room'],
        answers: {
          examine:
            'Stone and timber, dry and dim, built round the spring so the water has its own room.',
          break:
            'The walls have stood here longer than you have been wanting to knock them down. Leave them be.',
        },
      },
    ],
    ignore: [
      { word: 'inside', reason: 'positional: it says where the reader is, not a thing to examine' },
    ],
    map: { x: 1, y: 0, level: 0 },
  },
  {
    location: 4,
    title: 'The Stream Valley',
    region: 'surface',
    page: 'surface',
    shape: 'open',
    size: 'medium',
    variants: 3,
    features: [
      { kind: 'valley', where: 'centre', line: 0 },
      { kind: 'forest', where: 'behind', line: 0 },
      { kind: 'stream', where: 'floor', line: 0 },
      { kind: 'streambed', where: 'floor', line: 0 },
    ],
    openings: [
      { word: 'upstr', kind: 'path', where: 'behind' },
      { word: 'downs', kind: 'path', where: 'ahead' },
      { word: 'up', kind: 'path', where: 'left' },
      { word: 'depre', kind: 'gap', where: 'right' },
    ],
    spots: ['left', 'right', 'floor'],
    scenery: [
      {
        name: 'forest',
        words: ['trees', 'woods', 'wood'],
        answers: {
          examine:
            'Pine and oak stand shoulder to shoulder down both banks, with just enough gap for the stream to slip through.',
          enter: 'You are in it already, as far as anyone gets before the trees close ranks.',
          take: 'The forest is not the pocket-sized kind.',
        },
        like: 'tree',
      },

      {
        name: 'stream',
        words: ['water', 'brook', 'stones'],
        answers: {
          examine: 'Quick and cheerful over a bed of stones, going wherever it has decided.',
          drink: 'Cold, fast, and tasting of the hills it came from.',
          listen: 'Water talking to stones, rather more loudly down here.',
          take: 'It would run out of your hands and laugh about it all the way to the sea.',
        },
        like: 'water',
      },
      {
        name: 'valley',
        words: ['dip', 'hollow', 'vale'],
        answers: {
          examine:
            'A green dip between the trees, cut by the water that runs through the bottom of it.',
          climb:
            'The slopes are easy enough to climb, but you are already at the bottom of the best part.',
        },
      },
      {
        name: 'rocky bed',
        words: ['bed', 'rocks', 'rock', 'rocky bed'],
        answers: {
          examine: 'Round grey stones, polished by years of water and shrugging off all attention.',
          take: 'Each stone is the size of a loaf, and the stream has already decided they belong here.',
        },
        like: 'rock',
      },
    ],
    map: { x: 0, y: 1, level: 0 },
  },
  {
    location: 5,
    title: 'Open Forest by the Valley',
    region: 'surface',
    page: 'surface',
    shape: 'open',
    size: 'large',
    variants: 3,
    features: [
      { kind: 'forest', where: 'centre', line: 0 },
      { kind: 'valley', where: 'left', line: 0 },
    ],
    openings: [
      { word: 'valle', kind: 'path', where: 'left' },
      { word: 'fores', kind: 'path', where: 'ahead' },
      { word: 'north', kind: 'path', where: 'ahead' },
      { word: 'south', kind: 'path', where: 'behind' },
      { word: 'west', kind: 'path', where: 'right' },
    ],
    spots: ['left', 'centre', 'right'],
    scenery: [
      {
        name: 'forest',
        words: ['trees', 'tree', 'woods', 'wood'],
        answers: {
          examine: 'Trees with plenty of room and no strong opinions about where you ought to go.',
          climb: 'The lowest branch is a good way up, and the bark has views on your hands.',
        },
        like: 'tree',
      },
      {
        name: 'valley',
        words: ['dip', 'hollow'],
        answers: {
          examine:
            'The ground falls away on one side into a deep valley you can hear more than see.',
          listen: 'A stream somewhere below, going about its business without any help from you.',
        },
      },
    ],
    ignore: [
      { word: 'side', reason: 'positional: the valley lies to one side of you, nothing more' },
    ],
    map: { x: 0, y: -1, level: 0 },
  },
  {
    location: 6,
    title: 'The Forest Beside the Road',
    region: 'surface',
    page: 'surface',
    shape: 'open',
    size: 'medium',
    variants: 3,
    features: [
      { kind: 'forest', where: 'centre', line: 0 },
      { kind: 'valley', where: 'left', line: 0 },
      { kind: 'road', where: 'right', line: 0 },
    ],
    openings: [
      { word: 'road', kind: 'road', where: 'ahead' },
      { word: 'valle', kind: 'path', where: 'left' },
      { word: 'fores', kind: 'path', where: 'centre' },
      { word: 'south', kind: 'path', where: 'behind' },
    ],
    spots: ['left', 'right', 'centre'],
    scenery: [
      {
        name: 'forest',
        words: ['trees', 'tree', 'woods'],
        answers: {
          examine:
            'The trees here lean slightly towards the road, as if they had been waiting for someone to notice.',
          climb: 'A reasonable branch, if you do not mind a little bark in your hair.',
        },
        like: 'tree',
      },
      {
        name: 'road',
        words: ['path', 'gravel'],
        answers: {
          examine:
            'The road runs close enough that you could walk back to the building without thinking about it.',
        },
      },
      {
        name: 'valley',
        words: ['dip', 'hollow'],
        answers: {
          examine:
            'Somewhere below the trees, the valley keeps its secrets and a small amount of damp.',
        },
      },
    ],
    map: { x: -1, y: 1, level: 0 },
  },
  {
    location: 7,
    title: 'The Slit in the Streambed',
    region: 'surface',
    page: 'surface',
    shape: 'open',
    size: 'small',
    features: [
      { kind: 'stream', where: 'centre', line: 0 },
      { kind: 'slit', where: 'floor', line: 0 },
      { kind: 'streambed', where: 'behind', line: 1 },
    ],
    openings: [
      { word: 'downs', kind: 'hole', where: 'floor' },
      { word: 'upstr', kind: 'path', where: 'behind' },
      { word: 'fores', kind: 'path', where: 'left' },
      { word: 'east', kind: 'path', where: 'right' },
    ],
    spots: ['left', 'right', 'behind'],
    scenery: [
      {
        name: 'slit',
        words: ['crack', 'opening', 'gap', 'hole'],
        answers: {
          examine:
            'Two inches wide and no wider. The whole stream goes in there and does not seem to mind.',
          take: 'The rock has no intention of letting go of it, and it is not your business to ask.',
          listen: 'A hollow gurgle, as if the water is swallowing itself with some satisfaction.',
          smell: 'Damp stone and cold water, with nothing unusual about it.',
        },
      },
      {
        name: 'stream',
        words: ['water', 'brook'],
        answers: {
          examine: 'All of it pours down to the slit and disappears in a single neat slide.',
          drink:
            'You would have to lie down on the streambed, and the water would still be quicker.',
        },
        like: 'water',
      },
      {
        name: 'streambed',
        words: ['bed', 'rock', 'bare rock', 'rocks'],
        answers: {
          examine:
            'Bare, grey, and polished. There is nothing here for the stream to leave behind.',
        },
        like: 'rock',
      },
    ],
    ignore: [
      { word: 'feet', reason: 'a measure, not a thing' },
      { word: 'inch', reason: 'a measure, not a thing' },
    ],
    map: { x: 0, y: 2, level: 0 },
  },
  {
    location: 8,
    title: 'Outside the Steel Grate',
    region: 'surface',
    page: 'surface',
    shape: 'open',
    size: 'medium',
    signature: 'grate',
    features: [
      { kind: 'depression', where: 'centre', line: 0 },
      { kind: 'grate', where: 'floor', line: 1 },
      { kind: 'streambed', where: 'behind', line: 2 },
    ],
    openings: [
      { word: 'upstr', kind: 'path', where: 'behind' },
      { word: 'fores', kind: 'path', where: 'left' },
      { word: 'east', kind: 'path', where: 'right' },
      { word: 'enter', kind: 'gap', where: 'floor' },
      { word: 'downs', kind: 'hole', where: 'floor' },
    ],
    spots: ['left', 'right', 'centre'],
    scenery: [
      {
        name: 'concrete',
        words: ['cement', 'collar'],
        answers: {
          examine:
            'A grey collar poured round the grate, square and neat, the tidiest thing on the whole hillside.',
          take: 'It is rather firmly attached to the hill.',
          break: 'Someone meant it to last, and it has so far.',
          climb: 'You step up onto the collar and back down again. Nothing new from up there.',
        },
      },

      {
        name: 'grate',
        words: ['steel grate', 'steel', 'lock', 'metal grate', 'gate'],
        answers: {
          examine:
            'Strong steel, set in concrete, with a hardened lock that has no interest in your opinion.',
          open: 'It is locked, and the lock wants a key, not persuasion.',
          break:
            'You could rap on it all afternoon. Steel is the one thing that does not get tired.',
          take: 'It is bolted into the concrete and the concrete is bolted into the dirt.',
          climb:
            'The grate is flat and set level with the ground. There is nothing to get a grip on.',
        },
      },
      {
        name: 'depression',
        words: ['hollow', 'pit', 'dip', 'bowl'],
        answers: {
          examine:
            'Twenty feet across and floored with bare dirt, like a yard that was once meant for something.',
          climb: 'The sides are gentle enough. Going down is easy, but you would need a reason.',
        },
      },
      {
        name: 'dirt',
        words: ['floor', 'ground', 'earth', 'soil'],
        answers: {
          examine: 'Hard, dry dirt, with the grate set into it like a full stop.',
        },
        like: 'mud',
      },
      {
        name: 'streambed',
        words: ['bed', 'dry streambed', 'stream', 'gully'],
        answers: {
          examine:
            'A dry streambed, with stones that remember the water and do not have much to say about it.',
          listen: 'Nothing at all, which is itself a kind of answer.',
        },
        like: 'rock',
      },
    ],
    ignore: [{ word: 'foot', reason: 'a measure, not a thing' }],
    map: { x: 0, y: 3, level: 0 },
  },
];
