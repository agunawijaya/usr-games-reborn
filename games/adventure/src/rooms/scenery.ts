import type { RoomRecipe, SceneryEntry, SceneryVerb, SharedScenery } from './recipe';

/**
 * Scenery that answers. Everything the picture shows and the text mentions that the original
 * game does not handle answers the reader in our own voice: specific to the room where it can be,
 * shared and varied where the thing recurs (rock, water, walls). The original's own answers always
 * win: the parser only sends here what the engine does not know.
 */

type Answers = Partial<Record<SceneryVerb, readonly string[]>>;

/**
 * Recurring scenery, three to five ways of saying each answer. The caller picks the variant from
 * the turn, so the same turn always reads the same.
 */
export const SHARED: Record<SharedScenery, Answers> = {
  rock: {
    examine: [
      'Grey rock with a grain to it, like a page someone pressed too hard on.',
      'Old stone, patient and cold, with a few streaks of something darker running through it.',
      'Rock. Very much rock. It has had a long time to get good at it.',
      'A boulder the colour of old pewter, with a pale seam running across it like a vein.',
    ],
    take: [
      'It weighs about as much as a bad decision. It stays where it is.',
      'You try. The rock does not participate.',
      'The cave has more rock than you have pockets. This one stays.',
      'The boulder is twice your size and has been here since before the dwarves. It stays.',
    ],
    open: [
      'Rock does not open. It has never once been asked to.',
      'You look for a seam or a catch. It is rock all the way through.',
      'There is nothing to open, only more rock behind the rock.',
    ],
    climb: [
      'You find a toe-hold, then another, then the fact that there is nowhere to go.',
      'It is not that kind of rock.',
      'You get one boot up and think better of the other.',
    ],
    break: [
      'Rock has been winning that argument for a very long time.',
      'You would need a much bigger idea, and a much bigger hammer.',
      'You give it a thump. Your hand has more to say about it than the rock does.',
    ],
    eat: [
      'The cave is generous, but not that generous.',
      'You consider it. Your teeth consider it too, and veto it.',
      'Rock is the one thing here that is certainly not lunch.',
    ],
    push: [
      'It does not move. It was not planning to.',
      'You push. The cave pushes back, gently, with all of its weight.',
      'It has the stillness of something that has made up its mind.',
    ],
    listen: [
      'Rock keeps its own counsel.',
      'Nothing, unless you count the faint tick of water somewhere inside it.',
      'A low stillness, the kind with a lot of weight behind it.',
    ],
    smell: [
      'Cold dust and a mineral tang, like a coin held in the mouth.',
      'Stone, with a trace of damp. Mostly stone.',
      'It smells the way a church basement sounds.',
    ],
    enter: [
      'There is rock where the way in would be.',
      'You are in the cave. That will have to do.',
      'You look for a way in. The rock offers you its outside only.',
    ],
  },
  dripstone: {
    examine: [
      'Stone that grew a drop at a time, longer than anyone has been counting.',
      'A tooth of dripstone, wet at its tip, still very slowly getting on with things.',
      'Smooth, pale and ribbed like a candle that has been allowed to burn for a million years.',
    ],
    take: [
      'It took ten thousand years to grow. It can stay.',
      "You reach up. It's well out of reach, and you'd rather it stayed up there anyway.",
      'You reach for it, then think about how long it took to get there, and stop.',
    ],
    climb: [
      'It is slick with damp, and you slide down in about the time it takes to say so.',
      'Dripstone makes poor handholds and excellent warnings.',
      'You get as far as your own optimism, which is not far.',
    ],
    break: [
      'It would take you a moment and it a few thousand years. Leave it be.',
      'A moment for you, ten thousand years for it. You put the idea down.',
      'The stone is brittle, which is exactly why you ought not to try.',
    ],
    push: [
      'It is fixed to the cave as firmly as the cave is fixed to the hill.',
      'Dripstone does not budge. It only grows, and not in your direction.',
      'You lean on it. The cave leans on you right back.',
    ],
    eat: [
      'A drop of mineral water finds your tongue and lets you know where it has been.',
      'You decide that it is not that kind of candy.',
      'It tastes like a very old pebble you once thought about.',
    ],
    listen: [
      'Somewhere a drop gathers, falls, and starts again.',
      'A slow tick, tick, tick, with a very long wait before each.',
      'The sound of time, measured out in drops.',
    ],
    smell: [
      'Cold, wet stone, and a trace of something like rain on a hot road.',
      'Damp limestone and a great deal of patience.',
      'Clean and mineral, like the inside of an old well.',
    ],
  },
  water: {
    examine: [
      'Clear and cold, with the lamp shaking in it.',
      'Water, minding its own business and the shape of the stones.',
      'It shows you a wobbling copy of the ceiling, which is all it has to say.',
    ],
    take: [
      'It runs through your fingers, which is what it is best at.',
      'You would need something to carry it in.',
      'You scoop up a handful, which is a handful less in about two seconds.',
    ],
    drink: [
      'Cold enough to make your teeth ring, and clear as glass.',
      'A mouthful of the cave, tasting faintly of iron and long afternoons.',
      'You cup your hands and drink. It does you good, and says nothing.',
    ],
    push: [
      'The water gives way and closes up behind your hand, as though you were never there.',
      'You push. It goes round you, quite politely.',
      'It slips aside, and then slips back.',
    ],
    listen: [
      'A quiet, busy sound, like someone turning pages in the next room.',
      'Water talking to stones.',
      'A clear note, then another, then a run of small ones.',
    ],
    smell: [
      'Clean and cold, with a hint of iron.',
      'Wet stone and a faint green something.',
      'Nothing, which is how you know it is clean.',
    ],
    enter: [
      'You get your boots wet and learn nothing else.',
      'The cold goes up your legs like an argument.',
      'You wade in a step, then a step back. The water takes no offence.',
    ],
  },
  mud: {
    examine: [
      'Soft brown mud with the prints of nobody in particular.',
      "Mud, the cave's idea of a welcome mat.",
      'Wet, thick and shining a little, with a few small stones set in it like raisins.',
    ],
    take: [
      'A handful of mud is still mostly mud, and now it is also on you.',
      'It comes away in a lump and makes a very decided sound about it.',
      'You pick up a little and put it down again. It sticks to the idea.',
    ],
    eat: [
      'You think about it for roughly one second, which is plenty.',
      'The mud is not a meal, though it keeps looking at your boots as if it might be.',
      'You think it over, and the answer is a firm no.',
    ],
    climb: [
      'You get a little way and the mud gets a little more of you.',
      'It slides, so you slide, so the whole climb slides.',
      'The mud has no ledges, only enthusiasm.',
    ],
    push: [
      'It sinks under your hand and fills in behind it.',
      'The mud gives, takes your hand back, and gives again.',
      'You push, and the mud makes a small sound like a boot being pulled out of a field.',
    ],
    listen: [
      'A faint, wet sucking, as the cave settles a little further.',
      'Plip, and then a long pause, and then plip.',
      'It says very little, and what it says is damp.',
    ],
    smell: [
      'Wet earth and old leaves.',
      'It smells of rain on a road you walked down long ago.',
      'Rich, green, and a bit like the back of a garden shed.',
    ],
    enter: [
      'You take one step and the mud takes your boot. You get the boot back.',
      'You wade in a little way and decide that is enough mud for one visit.',
      'The mud closes round your ankle with great hospitality.',
    ],
  },
  wall: {
    examine: [
      'The wall goes up into the dark and keeps its secrets on the way.',
      'Rock, layered like a stack of old paper.',
      'The wall is cold, damp, and has been taking notes on every visitor.',
      'A wall of folded rock, with a faint polish where the cave has leaned on it a long time.',
    ],
    take: [
      'You work at it with your fingernails. The wall keeps all of itself.',
      'You take a long look, which is all the wall lets anyone take.',
      'The wall is not the removable kind.',
    ],
    open: [
      'You run your hands along it, looking for a seam. It is a wall all the way along.',
      'No door, no panel, no catch. Only wall.',
      'It stays shut, which is mostly what walls are for.',
    ],
    climb: [
      'It is smooth where you need it rough and rough where you need it smooth.',
      'You get a little way up, then think better of it.',
      'You find two handholds and run out of ideas for the third.',
    ],
    break: [
      'The wall is much thicker than your plans.',
      'You give it a good knock. The cave knocks back, with interest.',
      'It would take a mountain to move this wall, and you are not carrying one.',
    ],
    push: [
      'The wall is unimpressed.',
      'You push on the wall, which has been pushed on by experts.',
      'It does not move. It was here before you and means to be here after.',
    ],
    listen: [
      'You press an ear to it. The cave hums, very low, like a held note.',
      'Faint and far off, the tick of dripping water.',
      'Nothing but the soft pulse of your own ear against cold stone.',
    ],
    smell: [
      'Damp stone and a thin sweetness, like the inside of an old book.',
      'Cold and mineral, with a hint of lamp smoke from your own passing.',
      'Dust, slow water and time.',
    ],
    eat: [
      'The wall declines, and so do you.',
      'You are not that hungry.',
      'Not even the dwarves eat the wall.',
    ],
    enter: [
      'You walk into the wall, which makes the point for it.',
      'There is a wall where you would be going.',
      'You go as far as the wall lets you.',
    ],
  },
  ceiling: {
    examine: [
      'The roof hangs low and close, and you find yourself ducking anyway.',
      'Somewhere up there the lamp gives up and the dark takes over.',
    ],
    take: ['It is attached. Firmly. That is rather the point of it.'],
    climb: ['Even spiders would think twice.'],
  },
  floor: {
    examine: [
      'Worn smooth in places, as if a great many feet had passed this way, or water once.',
      'Grit and small stones, and your own footprints.',
    ],
    take: ['You pick up a pinch of grit. It is exactly as interesting as it looks.'],
    listen: ['Your own footsteps, and then a long nothing.'],
  },
  tree: {
    examine: [
      'A good tree, broad in the trunk, with bark like a map of somewhere else.',
      'Leaves turning in the light, the way they have all morning.',
    ],
    climb: ['The lowest branch is a good way up, and the bark has opinions about your hands.'],
    take: ['It has been growing here for a hundred years. It is not ready to leave.'],
    listen: ['Leaves, and a bird somewhere that will not show itself.'],
    eat: ['Bark is not food, however long the morning has been.'],
  },
};

/** When nothing in the room answers a verb: short, in the same voice, naming the thing. */
const FALLBACK: Record<SceneryVerb, (name: string) => string> = {
  examine: (name) => `The ${name} is just as the page shows it, and no more.`,
  take: (name) => `The ${name} stays where it is. It belongs to the room.`,
  open: (name) => `There is nothing on the ${name} to open.`,
  climb: (name) => `The ${name} is not something to climb.`,
  break: (name) => `The ${name} has been here a long time and means to stay in one piece.`,
  eat: (name) => `You decide against eating the ${name}.`,
  drink: (name) => `You cannot drink the ${name}.`,
  push: (name) => `The ${name} does not budge.`,
  listen: (name) => `The ${name} says nothing at all.`,
  smell: (name) => `The ${name} smells of cave, mostly.`,
  enter: (name) => `There is no way into the ${name}.`,
};

/** What the room sounds or smells like as a whole, when the reader names nothing. */
const AMBIENT: Partial<
  Record<SceneryVerb, { surface: readonly string[]; cave: readonly string[] }>
> = {
  listen: {
    surface: ['Birdsong, wind in the leaves, and the stream going about its business.'],
    cave: [
      'Water dripping somewhere, and the hush of a lot of rock.',
      'A faint draught, breathing in and out of the dark.',
    ],
  },
  smell: {
    surface: ['Grass, pine and a little woodsmoke.'],
    cave: ['Cold stone and wet earth.', 'Damp rock, and very faintly, lamp oil.'],
  },
};

/** The original matches words on their first five letters; so does the scenery. */
const stem = (word: string) => word.toLowerCase().slice(0, 5);

export function findScenery(recipe: RoomRecipe, noun: string): SceneryEntry | undefined {
  const wanted = stem(noun);
  return recipe.scenery.find(
    (entry) =>
      stem(entry.name) === wanted ||
      entry.words.some(
        (word) => stem(word) === wanted || word.toLowerCase() === noun.toLowerCase(),
      ),
  );
}

/**
 * The scenery a click on the picture means: the first of a piece's words (most specific first)
 * that this room's scenery answers to by name, synonym or shared kind. Undefined when the room has
 * nothing to say about that piece, and the click is ignored.
 */
export function clickedSceneryName(
  recipe: RoomRecipe,
  words: readonly string[],
): string | undefined {
  for (const word of words) {
    const entry = findScenery(recipe, word) ?? recipe.scenery.find((each) => each.like === word);
    if (entry) return entry.name;
  }
  return undefined;
}

/** Picks one of several answers, the same one for the same turn. */
function pick(answers: string | readonly string[], turn: number): string {
  return typeof answers === 'string'
    ? answers
    : (answers[turn % answers.length] ?? answers[0] ?? '');
}

/**
 * The scenery's answer to `verb noun` in this room, or null if the noun is not scenery here.
 * `noun` may be empty for the room as a whole ("listen", "smell").
 */
export function sceneryAnswer(
  recipe: RoomRecipe,
  verb: SceneryVerb,
  noun: string,
  turn: number,
  dark: boolean,
): string | null {
  if (noun === '') {
    const ambient = AMBIENT[verb];
    return ambient ? pick(ambient[recipe.page], turn) : null;
  }
  const entry = findScenery(recipe, noun);
  if (!entry) return null;
  if (dark && entry.dark) return entry.dark;
  const own = entry.answers[verb];
  if (own) return pick(own, turn);
  const shared = entry.like ? SHARED[entry.like][verb] : undefined;
  if (shared) return pick(shared, turn);
  return FALLBACK[verb](entry.name);
}
