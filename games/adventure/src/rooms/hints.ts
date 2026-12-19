/**
 * Storybook hint ladders for Underfold: each stuck point gets three steps (a nudge, a clue and the
 * plain answer), and the reader asks for the next step only when they want it. The original's
 * hints 2 to 9 are here, with their places from the condition bits; the early stuck points (the
 * grate, the bird, the snake, the dark and the fissure) reuse the matching original hint where one
 * exists. Drafts reviewed by the art director before they reach the book.
 */

export interface HintLadder {
  id: string;
  /** The original's hint number, when this ladder is one of them. */
  hint?: number;
  /** Locations where the reader can be standing when the ladder applies. */
  locations: readonly number[];
  /** A gentle question or observation that points the way without naming the answer. */
  nudge: string;
  /** Names the thing to think about. */
  clue: string;
  /** Says plainly what to do. */
  answer: string;
}

export const HINT_LADDERS: readonly HintLadder[] = [
  {
    id: 'oyster-words',
    hint: 2,
    locations: [115],
    nudge: 'The oyster here is not quite the one you met before. Have you looked at it closely?',
    clue: 'There is writing on it now, and reading it costs a little of your score.',
    answer:
      'Read the oyster. It costs ten points, and it says that one of the words you have always known does something new in this place.',
  },
  {
    id: 'lamp-instructions',
    hint: 3,
    locations: [1],
    nudge: 'A lamp burns only so long. Did the game offer you something at the very start?',
    clue: 'The instructions offered at the beginning are about more than reading; they change how long your light lasts.',
    answer: 'Start again and say yes when asked for instructions. The lamp then lasts much longer.',
  },
  {
    id: 'grate',
    hint: 4,
    locations: [8, 9],
    nudge:
      'The grate is locked, and locks like that have keys. Have you looked inside the building?',
    clue: 'A set of keys is kept in the well house, and the grate is the only thing they are for.',
    answer: 'Fetch the keys from the well house, come back to the depression and unlock the grate.',
  },
  {
    id: 'bird',
    hint: 5,
    locations: [13],
    nudge:
      'The little bird is nervous, and force will not win it over. What are you holding in your hands?',
    clue: 'The black rod frightens the bird off, while the wicker cage is the thing that will keep it.',
    answer: 'Put the black rod down, pick up the wicker cage, and then take the bird.',
  },
  {
    id: 'snake',
    hint: 6,
    locations: [19],
    nudge:
      'The snake is not a creature you can argue with. Is there anything in this cave that frightens it?',
    clue: "A bird is the snake's natural enemy, and a caged bird can change the snake's plans.",
    answer:
      "Carry the caged bird into the snake's room and let it go there (drop the bird). It drives the snake away.",
  },
  {
    id: 'maze-drops',
    hint: 7,
    locations: [42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56],
    nudge:
      'Every passage in this maze looks the same, so the walls will not tell you where you have been. What could you leave behind?',
    clue: 'Dropping things makes the passages look less alike, so you can tell one from another.',
    answer:
      'Drop an object in each new passage as you go, and let what you left behind show you which ways you have already tried.',
  },
  {
    id: 'plover-passage',
    hint: 8,
    locations: [99, 100, 101],
    nudge:
      'The tunnel into the Plover Room lets almost nothing through, not even your lamp. Is there another way in?',
    clue: "Nothing you carry will help you find it. The room's own name is the key, spoken in the right place.",
    answer:
      'Say "plover" at Y2 and you arrive here with your lamp and everything else, ready for the dark beyond. The emerald is the exception: it leaves only the way it came, through the narrow tunnel, carried on its own.',
  },
  {
    id: 'wittsend-west',
    hint: 9,
    locations: [108],
    nudge:
      "Witt's End has passages in every direction. Which of them has been most trouble for other visitors?",
    clue: 'One direction from here only leads to more trouble, and it is the one you might be tempted by first.',
    answer: 'Do not go west from here. Choose another way out.',
  },
  {
    id: 'dark-lamp',
    locations: [11, 12, 14],
    nudge:
      'The debris room is not showing you much at all. What do you carry that gives off light?',
    clue: 'Only the first few rooms are lit by their own light; beyond them the dark takes over.',
    answer:
      'Light the brass lamp before you go into the dark, and keep an eye on how long it burns.',
  },
  {
    id: 'fissure-bridge',
    locations: [17, 27],
    nudge:
      'The fissure is too wide to jump. Is there anything you carry that is more than it looks?',
    clue: 'The black rod with a rusty star on its end can do more than point; it has a use over the fissure.',
    answer:
      'Wave the black rod with the star over the fissure, and a crystal bridge will form across it.',
  },
];
