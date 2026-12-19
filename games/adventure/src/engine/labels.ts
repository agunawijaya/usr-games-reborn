/**
 * The numbered labels of the original Fortran, kept by the C port as the "return codes" of the
 * action routines (main.c and subr.c). An action routine finishes by naming the label the main
 * loop should continue at, so the port keeps those numbers and the code reads side by side.
 */
export const L = {
  /** Top of the main command loop ("label 2"). */
  top: 2,
  /** Take a step: look the motion word up in the travel table. */
  march: 8,
  /** Describe the room and its contents. */
  describe: 2000,
  /** Say the default "OK"-style message 54 and carry on. */
  okay: 2009,
  /** Speak message number k, then carry on. */
  speakK: 2010,
  /** Speak message number spk, then carry on. */
  speakSpk: 2011,
  /** Reset verb and object, then read a command. */
  nextCommand: 2012,
  /** Check for hints, then read a command (the verb and object are kept). */
  readCommand: 2600,
  /** The word has been read; start the turn. */
  startTurn: 2608,
  /** Look the first word up. */
  lookupWord: 2630,
  /** "What?" for a verb that needs an object. */
  whatObject: 8000,
  /** Throw something. */
  toss: 9170,
  /** Drop. */
  dropIt: 9020,
  /** Kill. */
  kill: 9120,
  /** Feed. */
  feed: 9210,
  /** Fill. */
  fill: 9220,
  /** Ends in the dwarves' hands (done(3)). */
  caught: 19000,
} as const;
