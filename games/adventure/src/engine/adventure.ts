/**
 * The public face of the engine: a resumable game that is fed one line at a time and answers
 * with what the original would have printed, plus events for the renderer.
 */

import { computeScore } from './endgame.ts';
import type { GameEvent } from './events.ts';
import { BOTTLE, PIRATE } from './constants.ts';
import { L } from './labels.ts';
import { playGame, READ_COMMAND_LINE } from './loop.ts';
import type { Routine } from './io.ts';
import { yes } from './io.ts';
import type { RuleBook } from './rules.ts';
import { ARRAY_FIELDS, GameOver, SCALAR_FIELDS, World } from './world.ts';
import type { Awaiting, RandomSource, ScalarField } from './world.ts';

export type { Awaiting, RandomSource } from './world.ts';

/** What one step of the game produced. */
export interface Turn {
  /** Exactly the characters the C program writes to stdout for this step, blank lines included. */
  readonly text: string;
  readonly events: readonly GameEvent[];
  readonly awaiting: Awaiting;
}

export interface ObjectView {
  readonly object: number;
  /** The object's property value (hdr.h prop[]); see the data's object descriptions for meanings. */
  readonly state: number;
}

export interface RoomView {
  readonly location: number;
  /** True when the player can see nothing here (subr.c dark()). */
  readonly dark: boolean;
  readonly objectsHere: readonly ObjectView[];
  readonly carried: readonly ObjectView[];
  /** Dwarves in the room and awake (not counting the pirate). */
  readonly dwarvesHere: number;
  readonly pirateHere: boolean;
  /** Turns of lamp light left; 0 when it has gone out. */
  readonly lampTurnsLeft: number;
  readonly score: number;
  readonly maxScore: number;
  /** Deaths so far (done.c numdie). */
  readonly deaths: number;
  readonly closing: 'open' | 'closing' | 'closed';
  readonly awaiting: Awaiting;
}

/** A game saved at a command prompt. JSON-serialisable. */
export interface SavedGame {
  readonly version: 1;
  readonly rules: RuleBook['id'];
  readonly scalars: Readonly<Record<string, number | boolean>>;
  readonly arrays: Readonly<Record<string, readonly (number | boolean)[]>>;
}

export interface AdventureOptions {
  readonly rules: RuleBook;
  readonly random: RandomSource;
  readonly saved?: SavedGame;
}

const FIRST_OBJECT = 1;
const LAST_OBJECT = 100;

type FieldBag = Record<string, number | boolean | (number | boolean)[]>;

export class Adventure {
  private readonly world: World;
  private readonly routine: Routine<void>;
  private waitingFor: Awaiting = 'command';
  private started = false;

  constructor(options: AdventureOptions) {
    this.world = new World(options.rules, options.random);
    if (options.saved !== undefined) {
      this.restore(options.saved);
      this.routine = playGame(this.world, READ_COMMAND_LINE);
    } else {
      this.routine = this.fromTheBeginning();
    }
  }

  /**
   * What the C prints before the first command prompt: the welcome and the instructions question.
   * A restored game prints nothing and waits for a command.
   */
  begin(): Turn {
    if (this.started) throw new Error('begin() was already called');
    this.started = true;
    return this.advance(undefined);
  }

  /** One line exactly as the C would read it: up to two words, case folded, first five letters kept. */
  input(line: string): Turn {
    if (!this.started) throw new Error('call begin() first');
    return this.advance(line);
  }

  /**
   * Whether the game waits at the ordinary command prompt. Some questions read the next line as a
   * command would ("With what?  Your bare hands?" when killing the dragon) but are not that prompt.
   */
  get canSave(): boolean {
    return this.waitingFor === 'command' && this.world.atCommandPrompt;
  }

  /** Writes the game down. Only valid while the game waits at the ordinary command prompt. */
  save(): SavedGame {
    if (!this.canSave) {
      throw new Error('a game can only be saved at a command prompt');
    }
    const bag = this.world as unknown as FieldBag;
    const scalars: Record<string, number | boolean> = {};
    for (const name of SCALAR_FIELDS) scalars[name] = bag[name] as number | boolean;
    const arrays: Record<string, (number | boolean)[]> = {};
    for (const name of ARRAY_FIELDS) arrays[name] = [...(bag[name] as (number | boolean)[])];
    return { version: 1, rules: this.world.rules.id, scalars, arrays };
  }

  /**
   * The objects lying at any location (the C's atloc/links chain), fixed objects included, each
   * with its state. Lets the renderer show what is inside the building from location 1.
   */
  objectsAt(location: number): readonly ObjectView[] {
    const w = this.world;
    const found: ObjectView[] = [];
    for (let i = w.atloc[location] ?? 0; i !== 0; i = w.links[i] ?? 0) {
      const object = i > 100 ? i - 100 : i;
      found.push({ object, state: w.prop[object] ?? 0 });
    }
    return found;
  }

  /** What the renderer needs to draw the present moment. */
  view(): RoomView {
    const w = this.world;
    const objectsHere: ObjectView[] = [];
    for (let i = w.atloc[w.loc] ?? 0; i !== 0; i = w.links[i] ?? 0) {
      const object = i > 100 ? i - 100 : i;
      objectsHere.push({ object, state: w.prop[object] ?? 0 });
    }
    const carried: ObjectView[] = [];
    for (let object = FIRST_OBJECT; object <= LAST_OBJECT; object++) {
      if (w.toting(object)) carried.push({ object, state: w.prop[object] ?? 0 });
    }
    let dwarvesHere = 0;
    if (w.dflag >= 2) for (let i = 1; i <= 5; i++) if (w.dloc[i] === w.loc) dwarvesHere++;
    const { score, max } = computeScore(w);
    return {
      location: w.loc,
      dark: w.dark(),
      objectsHere,
      carried,
      dwarvesHere,
      pirateHere: (w.dseen[PIRATE] ?? false) && w.dloc[PIRATE] === w.loc,
      lampTurnsLeft: Math.max(w.limit, 0),
      score,
      maxScore: max,
      deaths: w.numdie,
      closing: w.closed ? 'closed' : w.closng ? 'closing' : 'open',
      awaiting: this.waitingFor,
    };
  }

  /** An object's property value (hdr.h prop[]); -1 is a treasure not yet found. */
  objectState(object: number): number {
    return this.world.prop[object] ?? 0;
  }

  /** Where an object lies (hdr.h place[]): a location, -1 when carried, 0 when gone. */
  objectPlace(object: number): number {
    return this.world.place[object] ?? 0;
  }

  /** Turns taken so far (done.c prints this beside the score). */
  get turnCount(): number {
    return this.world.turns;
  }

  /** Hints taken so far: the oyster hint and the numbered ones, not the instructions (hinted[3]). */
  get hintsTaken(): number {
    const w = this.world;
    let taken = w.hinted[2] ? 1 : 0;
    for (let hint = 4; hint <= w.hntmax; hint++) if (w.hinted[hint]) taken++;
    return taken;
  }

  /** The original's blast bonus (133 to 135) once the repository has been blown up, else 0 or the dwarves' 0. */
  get blastBonus(): number {
    return this.world.bonus;
  }

  /**
   * Puts the reader at `location` holding `carried`, with any scalar fields set, without playing
   * the way there. Only the dev page's capture hook calls it: the turn played next prints the
   * original's own words, so review images of late-game rooms still show the engine's text.
   */
  arrange(setup: {
    location: number;
    carried?: readonly number[];
    states?: Readonly<Record<number, number>>;
    fields?: Partial<Record<ScalarField, number>>;
  }): void {
    const w = this.world;
    for (const object of setup.carried ?? []) {
      const where = w.place[object] ?? 0;
      if (where > 0) w.carry(object, where);
    }
    for (const [object, state] of Object.entries(setup.states ?? {}))
      w.prop[Number(object)] = state;
    // A bottle in hand carries its liquid in hand too, as the C's fill leaves it.
    if (w.toting(BOTTLE) && w.liq() !== 0) w.place[w.liq()] = -1;
    const bag = w as unknown as FieldBag;
    for (const [name, value] of Object.entries(setup.fields ?? {})) bag[name] = value;
    w.loc = w.newloc = w.oldloc = w.oldlc2 = setup.location;
  }

  /** init.c startup(): ask about instructions, then set the lamp and start the main loop. */
  private *fromTheBeginning(): Routine<void> {
    const w = this.world;
    const wantsInstructions = yield* yes(w, 65, 1, 0);
    w.hinted[3] = wantsInstructions;
    w.newloc = 1;
    w.limit = wantsInstructions
      ? w.rules.lampTurnsWithInstructions
      : w.rules.lampTurnsWithoutInstructions;
    yield* playGame(w, L.top);
  }

  private advance(line: string | undefined): Turn {
    const w = this.world;
    if (this.waitingFor === 'ended') return { text: '', events: [], awaiting: 'ended' };
    const propsBefore = [...w.prop];
    try {
      const step = line === undefined ? this.routine.next() : this.routine.next(line);
      this.waitingFor = step.done === true ? 'ended' : step.value;
    } catch (error) {
      if (!(error instanceof GameOver)) throw error;
      this.waitingFor = 'ended';
    }
    const events = [...w.takeEvents(), ...changedStates(propsBefore, w.prop)];
    return { text: w.takeOutput(), events, awaiting: this.waitingFor };
  }

  private restore(saved: SavedGame): void {
    if (saved.version !== 1) throw new Error(`unknown save version ${String(saved.version)}`);
    if (saved.rules !== this.world.rules.id) throw new Error('save was made with other rules');
    const bag = this.world as unknown as FieldBag;
    for (const name of SCALAR_FIELDS) {
      const value = saved.scalars[name];
      if (value === undefined) throw new Error(`save is missing ${name}`);
      bag[name] = value;
    }
    for (const name of ARRAY_FIELDS) {
      const values = saved.arrays[name];
      if (values === undefined) throw new Error(`save is missing ${name}`);
      bag[name] = [...values];
    }
  }
}

function changedStates(before: readonly number[], after: readonly number[]): GameEvent[] {
  const events: GameEvent[] = [];
  for (let object = FIRST_OBJECT; object <= LAST_OBJECT; object++) {
    const state = after[object] ?? 0;
    if (state !== (before[object] ?? 0)) events.push({ type: 'object-state', object, state });
  }
  return events;
}
