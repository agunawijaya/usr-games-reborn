/**
 * Everything the renderer may want to react to. The engine decides the rules and raises these
 * events; the renderer only listens. Events describe what happened, never what to draw.
 */

/** Why the adventurer died (the C code funnels all of these through done.c die()). */
export type DeathCause =
  /** Walked on in the dark and fell into a pit (main.c, die(90)). */
  | 'pit'
  /** Dwarves with knives hit (subr.c fdwarf returning 99). */
  | 'knife'
  /** The troll bridge collapsed under the bear (subr.c trbridge). */
  | 'bridge'
  /** A move that leads to location 0: a fall or a similar fatal move (main.c l2000). */
  | 'fall'
  /** The cave was closing and the dwarves were on the player (done.c die with closng). */
  | 'closing-time'
  /** Woke the sleeping dwarves, or broke the mirror, in the closed cave (main.c done(3)). */
  | 'cave-closed';

export type LampEvent = 'on' | 'off' | 'low' | 'out';

export type GameEvent =
  /** The player is now somewhere else. `word` is the last motion word typed ('' for a forced move). */
  | { readonly type: 'moved'; readonly from: number; readonly to: number; readonly word: string }
  /** A motion command did not change the location: no travel entry, a refusal message, a dwarf in the way. */
  | { readonly type: 'blocked'; readonly word: string; readonly location: number }
  /** The player picked up an object (subr.c trtake). */
  | { readonly type: 'took'; readonly object: number }
  /** The player put an object down, or it fell from their hands (subr.c dropper). */
  | { readonly type: 'dropped'; readonly object: number }
  /** An object's property value (hdr.h prop[]) changed during the step; -1 means a treasure not yet found. */
  | { readonly type: 'object-state'; readonly object: number; readonly state: number }
  | { readonly type: 'lamp'; readonly state: LampEvent }
  | { readonly type: 'died'; readonly cause: DeathCause }
  /** The player was brought back to the building (done.c die, after the player said yes). */
  | { readonly type: 'reincarnated'; readonly location: number }
  /** Dwarves are in the room with the player; `count` of them (subr.c fdwarf, dtotal). */
  | { readonly type: 'dwarf-appears'; readonly count: number }
  /** One dwarf threw a knife; `hit` says whether it found the player. */
  | { readonly type: 'knife'; readonly hit: boolean }
  /** A thrown axe killed a dwarf (subr.c trtoss). */
  | { readonly type: 'dwarf-killed' }
  /** A thrown axe missed and the dwarf got out of the way. */
  | { readonly type: 'dwarf-dodged' }
  /** The pirate showed up; `stole` is true when he took treasure (subr.c fdwarf, rtext 128). */
  | { readonly type: 'pirate'; readonly stole: boolean }
  /** A magic word was spoken in the right order: fee, fie, foe or foo. */
  | { readonly type: 'magic'; readonly word: string }
  /** Classic only: the game asked whether the player wants a hint (checkhints). */
  | { readonly type: 'hint-offered'; readonly hint: number }
  /** Storybook only: the player has been stuck long enough that a free hint may be shown. */
  | { readonly type: 'hint-available'; readonly hint: number; readonly text: string }
  /** The treasure count ran out and the cave is about to close (subr.c closing). */
  | { readonly type: 'closing' }
  /** The cave closed and the endgame began (subr.c caveclose). */
  | { readonly type: 'closed' }
  /** The player asked for their score (main.c, verb "score"). */
  | { readonly type: 'scored'; readonly score: number; readonly max: number }
  /** The game is over (done.c done). `rank` is the one-based class number of done.c. */
  | { readonly type: 'game-over'; readonly score: number; readonly rank: number };
