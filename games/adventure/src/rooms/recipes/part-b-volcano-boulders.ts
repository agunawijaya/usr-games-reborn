/**
 * Drafts for the rumbling corridor, the fork, the warm junction, the breath-taking view, the
 * chamber of boulders, the limestone passage and the barren room, reviewed by the art director
 * before they ship. Locations 123 to 130. The volcano, the geyser and the bear are game objects.
 */
import type { RoomRecipe } from '../recipe';

export const PART_B_VOLCANO_BOULDERS: readonly RoomRecipe[] = [
  {
    location: 123,
    title: 'Long Corridor',
    region: 'volcano-boulders',
    page: 'cave',
    shape: 'passage',
    size: 'medium',
    features: [],
    openings: [
      { word: 'west', kind: 'passage', where: 'behind' },
      { word: 'east', kind: 'passage', where: 'ahead' },
    ],
    spots: ['floor', 'left', 'right'],
    scenery: [
      {
        name: 'rumbling',
        words: ['rumble', 'rumbling', 'noise', 'faint rumbling', 'rumbling noise'],
        answers: {
          listen: 'A deep grumble, far off, like furniture being moved in another house.',
          examine: "You cannot see it, which is the rumbling's whole party trick.",
        },
      },
    ],
    ignore: [
      { word: 'corridor', reason: 'the room itself' },
      { word: 'distance', reason: 'positional' },
    ],
    map: { x: 23, y: 6, level: 2 },
  },
  {
    location: 124,
    title: 'Fork in the Path',
    region: 'volcano-boulders',
    page: 'cave',
    shape: 'passage',
    size: 'medium',
    features: [],
    openings: [
      { word: 'west', kind: 'passage', where: 'behind' },
      { word: 'left', kind: 'path', where: 'left' },
      { word: 'right', kind: 'path', where: 'right' },
    ],
    spots: ['floor', 'left', 'right'],
    scenery: [
      {
        name: 'rumbling',
        words: ['rumbling', 'dull rumbling', 'rumble'],
        answers: {
          listen:
            'A dull, patient rumble from the northeast, getting louder as you guess its source.',
        },
      },
      {
        name: 'slope',
        words: ['gentle slope', 'slope', 'sloping path'],
        answers: {
          examine: 'A gentle run downhill to the southeast, friendly enough for a long walk.',
        },
      },
    ],
    ignore: [
      { word: 'direction', reason: 'positional: says where things are, not a thing to examine' },
      { word: 'forks', reason: 'a way on, covered by the openings' },
      { word: 'corridor', reason: 'a way on, covered by the openings' },

      { word: 'fork', reason: 'the junction, covered by the openings' },
      { word: 'path', reason: 'the way itself, covered by the openings' },
    ],
    map: { x: 24, y: 6, level: 2 },
  },
  {
    location: 125,
    title: 'Junction With Warm Walls',
    region: 'volcano-boulders',
    page: 'cave',
    shape: 'passage',
    size: 'medium',
    features: [],
    openings: [
      { word: 'south', kind: 'passage', where: 'behind' },
      { word: 'north', kind: 'passage', where: 'ahead' },
      { word: 'east', kind: 'crawl', where: 'right' },
    ],
    spots: ['floor', 'left', 'right'],
    scenery: [
      {
        name: 'warm walls',
        words: ['walls', 'wall', 'warm walls'],
        answers: {
          examine: 'Warm to the touch, like a radiator somebody forgot to switch off.',
          climb: 'The rock is warm enough that you give up on climbing in favour of thinking.',
        },
        like: 'wall',
      },
      {
        name: 'roar',
        words: ['roar', 'steady roar', 'noise', 'trembling'],
        answers: {
          listen: 'A steady roar, so loud the stone itself seems to hum along.',
          examine: 'You cannot see the roar, but the floor is taking it personally.',
        },
      },
    ],
    ignore: [
      { word: 'crawl', reason: 'a way on, covered by the openings' },
      { word: 'passage', reason: 'a way on, covered by the openings' },

      { word: 'junction', reason: 'a place, not a thing' },
      { word: 'cave', reason: 'the whole place, not one thing in it' },
    ],
    map: { x: 24, y: 5, level: 2 },
  },
  {
    location: 126,
    title: 'Breath-taking View',
    region: 'volcano-boulders',
    page: 'cave',
    shape: 'hall',
    size: 'giant',
    signature: 'breath-taking-view',
    features: [
      { kind: 'volcano', where: 'ahead', scale: 2, line: 1 },
      { kind: 'boulders', where: 'left', scale: 1, line: 6 },
      { kind: 'chasm', where: 'left', scale: 2, line: 6 },
      { kind: 'pit', where: 'left', scale: 2, line: 7 },
      { kind: 'spring', where: 'right', scale: 2, line: 8 },
      { kind: 'lake', where: 'right', scale: 2, line: 8 },
      { kind: 'dripstone', where: 'ceiling', scale: 1, line: 5 },
    ],
    openings: [{ word: 'south', kind: 'passage', where: 'behind' }],
    spots: ['left', 'right', 'floor'],
    scenery: [
      {
        name: 'rock',
        words: ['rocks', 'stone'],
        answers: {
          examine: 'The glowing rock is the colour of an ember held very close to your eye.',
        },
        like: 'rock',
      },

      {
        name: 'lava river',
        words: ['river', 'river of fire', 'fire', 'lava', 'molten lava', 'gouts'],
        answers: {
          examine: 'Molten lava that has decided to be a river, and a very determined one.',
          take: 'It is hot enough to make the word take sound like a bad idea.',
          enter: 'You would be a very short-lived visitor. Stay on the edge.',
        },
      },
      {
        name: 'gorge',
        words: ['gorge', 'deep gorge', 'tortured rock', 'rock chaos', 'chaos'],
        answers: {
          examine: 'A tangle of broken rock that looks shaped by someone with a very bad temper.',
          climb: 'The rock is sharp, unstable and in no mood to help.',
        },
      },
      {
        name: 'alabaster formations',
        words: ['formations', 'alabaster', 'white formations', 'twisted formations', 'apparitions'],
        answers: {
          examine:
            'White, twisted and rather lovely for something hanging over your head. Their light throws ghostly shapes on the walls.',
          take: 'They are fixed to the roof and they are not going to be talked into it.',
        },
      },
      {
        name: 'ash',
        words: ['sparks', 'flickering sparks', 'ash', 'ashes'],
        answers: {
          examine:
            'Ash and sparks drift past, warm and gritty, and settle on your sleeves like a bad sort of snow.',
          take: 'You catch a spark, it bites, and you let it go.',
        },
      },
      {
        name: 'brimstone',
        words: ['brimstone', 'sulphur', 'sulfur', 'smell', 'smell of brimstone'],
        answers: {
          smell:
            'Sharp and rotten-egg bitter. Not pleasant, but exactly what you would expect from a volcano.',
          drink: 'You would not, and the air suggests you should not even try.',
        },
      },
      {
        name: 'steam',
        words: ['blistering steam', 'steam', 'steam jet'],
        answers: {
          examine:
            'A steady jet of steam from an island in the lake, hot enough to rule the island out as a picnic spot.',
          enter: 'Not unless you want to be cooked into a new kind of soup.',
        },
      },
      {
        name: 'sulfurous lake',
        words: ['lake', 'sulphur lake', 'sulfur lake', 'bubbling lake', 'island'],
        answers: {
          examine: 'A yellow lake bubbling ominously, as if it is thinking about something unkind.',
          drink: 'A mouthful of warm sulphur, which would be the worst bath you ever took.',
        },
      },
      {
        name: 'far wall',
        words: ['far right wall', 'far wall', 'glowing wall', 'incandescence'],
        answers: {
          examine: 'It glows with its own light, a sort of infernal wallpaper nobody asked for.',
          push: 'Not to be touched. The wall is hot enough to offer a warning all by itself.',
        },
      },
      {
        name: 'glow',
        words: ['glowing rock', 'blood-red glare', 'glare', 'light', 'red light'],
        answers: {
          examine:
            'The glowing rock fills the far end of the cavern with a red glare you can feel on your face.',
          smell:
            'The light has no smell, which is a relief in a room that smells of everything else.',
        },
      },
      {
        name: 'thunder',
        words: ['thundering', 'thunder', 'sounds', 'roar'],
        answers: {
          listen:
            'The volcano thundering at full voice, drowning out your thoughts and most of your opinions.',
        },
      },
      {
        name: 'walls',
        words: ['wall', 'walls'],
        answers: {
          examine: 'Hot to the touch, and the heat makes your hand reconsider its plans.',
        },
        like: 'wall',
      },
      {
        name: 'roof',
        words: ['roof', 'ceiling'],
        answers: {
          examine:
            'Far overhead, and hung with pale things that seem out of place in such a hot room.',
        },
        like: 'ceiling',
      },
    ],
    ignore: [
      { word: 'appearance', reason: 'abstract: how things look in the glare, not a thing' },
      { word: 'exits', reason: 'a way on, covered by the openings' },
      { word: 'splendor', reason: 'abstract: how the glow looks, covered by the glow' },
      { word: 'depths', reason: 'positional: the drop below, already drawn by the features' },
      { word: 'side', reason: 'positional: says where things are, not a thing to examine' },
      { word: 'center', reason: 'positional: says where things are, not a thing to examine' },
      { word: 'way', reason: 'abstract: the way the reader came in, covered by the openings' },
      { word: 'scene', reason: 'abstract: the view as a whole, covered by the other entries' },

      { word: 'volcano', reason: 'game object: the original handles it' },
      { word: 'geyser', reason: 'game object: the original handles it' },
      { word: 'view', reason: 'abstract' },
      { word: 'edge', reason: 'positional' },
      { word: 'cavern', reason: 'the room itself' },
      { word: 'passage', reason: 'a way out, covered by the openings' },
      { word: 'air', reason: 'the air, not a thing of its own' },
      { word: 'pit', reason: 'the drop, already drawn by the features' },
      { word: 'devil', reason: 'a figure of speech' },
      { word: 'left', reason: 'positional' },
      { word: 'right', reason: 'positional' },
    ],
    map: { x: 24, y: 4, level: 2 },
  },
  {
    location: 127,
    title: 'Chamber of Boulders',
    region: 'volcano-boulders',
    page: 'cave',
    shape: 'chamber',
    size: 'small',
    signature: 'chamber-of-boulders',
    features: [
      { kind: 'boulders', where: 'centre', scale: 2, line: 0 },
      { kind: 'boulders', where: 'floor', scale: 1, line: 0 },
    ],
    openings: [{ word: 'crawl', kind: 'crawl', where: 'left' }],
    spots: ['left', 'right', 'floor'],
    scenery: [
      {
        name: 'boulders',
        words: ['boulder', 'large boulders', 'rocks', 'stones'],
        answers: {
          examine: 'Large, round and stacked on one another with the air of a bad committee.',
          take: 'The smallest one is still a good deal heavier than your opinion of it.',
          push: 'They shift a hair, then remember that they are boulders and settle back.',
        },
      },
      {
        name: 'heat',
        words: ['heat', 'stifling air', 'air'],
        answers: {
          examine: 'Hot and still, the sort of air you have to chew before you can breathe it.',
          smell: 'Hot stone and a little scorch, as if something nearby has been close to burning.',
        },
      },
      {
        name: 'low rumbling',
        words: ['rumbling', 'low rumbling', 'noise', 'rumble'],
        answers: {
          listen: 'A low grumble from the crawl, steady as an engine in the next room.',
        },
      },
      {
        name: 'walls',
        words: ['wall', 'walls'],
        answers: {
          examine: 'Warm to the touch. The rock is sweating and so, by now, are you.',
        },
        like: 'wall',
      },
    ],
    ignore: [
      { word: 'crawl', reason: 'a way on, covered by the openings' },

      { word: 'room', reason: 'the room itself, or the place around it' },

      { word: 'chamber', reason: 'the room itself' },
      { word: 'exit', reason: 'a way out, covered by the openings' },
    ],
    map: { x: 25, y: 5, level: 2 },
  },
  {
    location: 128,
    title: 'Limestone Passage',
    region: 'volcano-boulders',
    page: 'cave',
    shape: 'passage',
    size: 'medium',
    features: [
      { kind: 'stalagmites', where: 'left', scale: 1, line: 1 },
      { kind: 'stalagmites', where: 'right', scale: 1, line: 1 },
    ],
    openings: [
      { word: 'north', kind: 'passage', where: 'ahead' },
      { word: 'south', kind: 'passage', where: 'behind' },
    ],
    spots: ['floor', 'left', 'right'],
    scenery: [
      {
        name: 'limestone formations',
        words: ['formations', 'limestone', 'limestone formations', 'shapes'],
        answers: {
          examine:
            'Pale, lumpy and shaped by water with a great fondness for the strange. Some look like sleeping animals; none look helpful.',
          climb: 'You try one. It is brittle and it complains about it.',
          listen: 'Somewhere in the stone, a slow drip, keeping time with nothing.',
        },
      },
      {
        name: 'slope',
        words: ['gentle slope', 'slope', 'sloping passage'],
        answers: {
          examine:
            'The passage drifts gently south, the kind of slope you only notice when you are carrying something.',
        },
      },
    ],
    ignore: [
      { word: 'passage', reason: 'the way itself, covered by the openings' },
      { word: 'north', reason: 'direction' },
      { word: 'south', reason: 'direction' },
    ],
    map: { x: 24, y: 7, level: 2 },
  },
  {
    location: 129,
    title: 'Front of the Barren Room',
    region: 'volcano-boulders',
    page: 'cave',
    shape: 'passage',
    size: 'medium',
    features: [{ kind: 'sign', where: 'ahead', scale: 1, line: 1 }],
    openings: [
      { word: 'in', kind: 'passage', where: 'ahead' },
      { word: 'west', kind: 'passage', where: 'behind' },
    ],
    spots: ['floor', 'left', 'right'],
    scenery: [
      {
        name: 'sign',
        words: ['caution sign', 'notice', 'sign above the entrance', 'sign', 'posted sign'],
        answers: {
          examine:
            'Hung over the doorway in letters that mean business. It warns that there is something in the room, and that you ought to believe it.',
          take: 'It is bolted above the doorway and has been left there on purpose.',
        },
      },
    ],
    ignore: [
      { word: 'front', reason: 'positional: the entrance is a way in, covered by the openings' },

      { word: 'entrance', reason: 'the way in, covered by the openings' },
      { word: 'room', reason: 'the room beyond, not this one' },
      { word: 'bear', reason: 'game object: the original handles it' },
    ],
    map: { x: 24, y: 8, level: 2 },
  },
  {
    location: 130,
    title: 'Barren Room',
    region: 'volcano-boulders',
    page: 'cave',
    shape: 'chamber',
    size: 'medium',
    signature: 'barren-room',
    features: [{ kind: 'debris', where: 'centre', scale: 0.5, line: 1 }],
    openings: [
      { word: 'out', kind: 'passage', where: 'behind' },
      { word: 'west', kind: 'passage', where: 'behind' },
    ],
    spots: ['floor', 'left', 'right'],
    scenery: [
      {
        name: 'dust',
        words: ['marks in the dust', 'marks', 'dust', 'dust marks', 'trail'],
        answers: {
          examine:
            'Trails of prints in the dust, all going one way. Whoever made them never came back the same way.',
          take: 'A pinch of dust, which leaves you with the feeling you have taken something you were not supposed to.',
          smell: 'Dry dust, and faintly of something large that has been walking.',
        },
      },
      {
        name: 'floor',
        words: ['floor', 'ground'],
        answers: {
          examine: 'Bare, dusty stone. There is nothing here to hide behind.',
        },
        like: 'floor',
      },
    ],
    ignore: [
      { word: 'center', reason: 'positional: says where things are, not a thing to examine' },
      { word: 'exit', reason: 'a way on, covered by the openings' },

      { word: 'centre', reason: 'positional' },
      { word: 'room', reason: 'the room itself' },
      { word: 'far end', reason: 'positional' },
      { word: 'end', reason: 'positional' },
      { word: 'way', reason: 'abstract' },
    ],
    map: { x: 25, y: 8, level: 2 },
  },
];
