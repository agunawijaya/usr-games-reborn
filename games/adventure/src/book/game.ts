import { Box3, Color, Group, Raycaster, Vector2, Vector3, type Camera, type Object3D } from 'three';
import { createRng, restoreRng, type Rng, type RngState } from '@usr-games/kit';
import {
  Adventure,
  CLASSIC,
  STORYBOOK,
  type GameEvent,
  type ObjectView,
  type RandomSource,
  type SavedGame,
  type Turn,
} from '../engine';
import { objects, vocabulary } from '../data';
import { chips, complete, interpret } from '../parser';
import { fullSpelling } from '../parser/lexicon';
import type { ParseContext, VisibleObject } from '../parser';
import { buildDwarf } from '../actors/dwarf';
import type { CueName } from '../audio/cues';
import { PaperStock } from '../paper/materials';
import { AIR, type Appearance, type PageKind } from '../paper/palette';
import { RECIPES } from '../rooms/recipes';
import { sceneFor, variantFor } from '../rooms/scenes';
import { clickedSceneryName, sceneryAnswer } from '../rooms/scenery';
import { clickTarget, type ClickTarget } from '../scenes/builder';
import type { RoomScene } from '../scenes/room';
import { CameraRig, framing, type Framing } from '../stage/camera';
import { Lighting } from '../stage/lighting';
import { Pages } from '../stage/pages';
import { Stage } from '../stage/stage';
import { sentences } from '../story/text';
import { Bag, Washes } from '../ui/overlays';
import { lookRoot } from '../ui/look-root';
import { TextPage } from '../ui/page';
import { ThingTag } from '../ui/tag';
import { Director, type Act, type Cue, type Unfolding } from './act';
import { Idles } from './idles';
import { defaultPlaces } from './places';
import {
  AXE,
  axeAct,
  beanstalkAct,
  BRIDGE,
  bridgeCollapseAct,
  closingAct,
  CLOSING_DIM,
  cutoutOf,
  DRAGON,
  dragonDiesAct,
  firstLightAct,
  STAND_IN_LOOT,
  floorTreasures,
  momentsFor,
  pirateAct,
  PLANTS,
  REPOSITORY,
  riffleMove,
  rustleAct,
  travelStyle,
  TROLL,
  trollAct,
  type FixtureLook,
  type Moment,
  type MomentStage,
  type Observed,
  type TravelStyle,
} from './moments';
import { freePieces } from './free-pieces';
import { noteMovedFromHome, objectText, ThingsLayer, thingArt, isFloorPlace } from './things';
import {
  crossfadeAct,
  heading,
  nudgeAct,
  openingAct,
  restingFraming,
  travelAct,
  type PlacedRoom,
  type Scenery,
} from './travel';
import type { Direction } from '../story/world';

/**
 * The book as a game: the 1977 engine decides everything, and the book shows it. Each line the
 * reader types (or picks from the chips) goes through the parser to the engine; the engine's
 * answer becomes acts on the stage (a move, a page turn, a nudge against a wall, a thing folded
 * into the bag) and words on the page, the original's words exactly.
 */

export type Mode = 'storybook' | 'classic';

/** Everything a journey needs to resume where it stopped. */
export interface Journey {
  version: 1;
  mode: Mode;
  engine: SavedGame;
  rng: RngState;
  visits: Record<number, number>;
  usedMagicWords: string[];
  hintsUsed: number;
  turns: number;
  /** The lamp has been lit in the cave before, so its first light is not shown again. */
  firstLightSeen?: boolean;
  /**
   * Objects that have left the place the game started them (the keys, lamp, food and bottle of the
   * well house): put down again, they land on the floor rather than back on the table.
   */
  moved?: number[];
}

export interface GameBookOptions {
  appearance: Appearance;
  reducedMotion: boolean;
  mode: Mode;
  seed: string;
  journey?: Journey;
  /** Called after every turn that ends at a command prompt, for the autosave. */
  onSave?(journey: Journey): void;
  /** Called when the engine asks for a hint (Storybook) so the page can offer the lamp button. */
  onHintAvailable?(hint: number): void;
  /** Called when the reader dies, with the original's question; `answer` replies yes or no. */
  onDeath?(text: string, answer: (yes: boolean) => void): void;
  /** Called after every move, with where the reader is now. */
  onMoved?(location: number): void;
  /** Every event of every turn, after the book has shown it (for sound and the like). */
  onEvent?(event: GameEvent): void;
  /** Just before a line is played, with the engine as it stands (to compare with `onTurn`). */
  onTurnStart?(engine: Adventure): void;
  /** Offered every typed line first; a reply keeps the line from the engine and is shown instead. */
  interceptCommand?(line: string): string | null;
  /** After a played turn, with the engine as it now stands and the turn's events. */
  onTurn?(engine: Adventure, events: readonly GameEvent[]): void;
  /** A sound the moments want played at the instant they reach it (a rumble, a chime). */
  onCue?(cue: CueName): void;
  /** Replaces the journey's dice, for replaying the original's logged numbers in the specs. */
  random?: RandomSource;
}

/** How far the next room lies across the sheet: far enough that the glide shows blank paper. */
const ROOM_SPACING = 64;
/**
 * How many built rooms the book keeps. Twelve covers going back and forth around a puzzle and
 * the mazes' nearest turns; a room forgotten is rebuilt the same from its seed when revisited.
 */
const ROOMS_KEPT = 12;
const ROAD = 1;
const MAGIC = ['xyzzy', 'plugh', 'plove', 'fee', 'fie', 'foe', 'foo'];

/** The original's object words, by object number, for the parser. */
const OBJECT_WORDS = new Map<number, string[]>();
for (const entry of vocabulary) {
  if (Math.floor(entry.code / 1000) !== 1) continue;
  const object = entry.code % 1000;
  OBJECT_WORDS.set(object, [...(OBJECT_WORDS.get(object) ?? []), entry.word]);
}

/** The engine's own words for an object, cleaned for display ("*Snake" is "snake"). */
function objectName(object: number): string {
  const raw = objects[object]?.inventoryName ?? '';
  const words = OBJECT_WORDS.get(object);
  const plain = raw
    .replace(/^\*/, '')
    .replace(/\s*>.*$/, '')
    .trim();
  const word = words?.[0];
  return word ? fullSpelling(word) : (plain.split(' ').pop() ?? '').toLowerCase();
}

/** The top middle of the cutout a piece belongs to, in the camera's normalised screen space. */
function thingTop(piece: Object3D, camera: Camera): Vector3 | null {
  let root: Object3D | null = piece;
  while (root && !/^thing-\d+$/.test(root.name)) root = root.parent;
  if (!root) return null;
  const bounds = new Box3().setFromObject(root);
  const centre = bounds.getCenter(new Vector3());
  return new Vector3(centre.x, bounds.max.y, centre.z).project(camera);
}

/** Whether a piece is drawn: it and every group it hangs in are visible. */
function shown(piece: Object3D): boolean {
  for (let node: Object3D | null = piece; node; node = node.parent) if (!node.visible) return false;
  return true;
}

export class GameBook implements Scenery, MomentStage {
  readonly stage: Stage;
  readonly rig: CameraRig;
  readonly pages: Pages;
  readonly text: TextPage;
  readonly stock = new PaperStock();
  readonly lighting: Lighting;
  readonly director = new Director();
  readonly bag = new Bag();
  readonly washes = new Washes();
  private readonly tag = new ThingTag((line) => this.command(line));
  private readonly things: ThingsLayer;
  /** The creatures' small loops, flowing water and lava, falling drops: the page's breath. */
  private readonly idles = new Idles((name) => this.cue(name));
  private readonly worlds: Record<PageKind, Group> = { surface: new Group(), cave: new Group() };
  private readonly scenes = new Map<string, RoomScene>();
  private readonly engine: Adventure;
  private readonly rng: Rng;
  private readonly visits = new Map<number, number>();
  private readonly usedMagicWords = new Set<string>();
  private current: PlacedRoom | null = null;
  /** A named closer view of the current room (such as the well-house doorway), until the next move. */
  private closerView: string | null = null;
  private page: PageKind = 'surface';
  private appearance: Appearance;
  private dwarf: Group | null = null;
  private lastLine: string | undefined;
  private hintsUsed = 0;
  private readonly moved = new Set<number>();
  private turns = 0;
  /** What the picture showed just before the turn being played, to see what the turn changed. */
  private observedBefore: Observed | null = null;
  /** The cave has closed and the reader is about to be sent to the repository. */
  private caveClosed = false;
  private firstLightSeen = false;
  /** Until the reader answers the opening question, the room's words wait. */
  private atWelcome = false;

  constructor(
    stageHost: HTMLElement,
    pageHost: HTMLElement,
    private readonly options: GameBookOptions,
  ) {
    this.appearance = options.appearance;
    this.stage = new Stage(stageHost);
    this.rig = new CameraRig(this.stage.camera);
    this.lighting = new Lighting(this.stage.scene);
    this.pages = new Pages(this.stock);
    this.stage.scene.add(this.pages.group, this.worlds.surface, this.worlds.cave);
    const journey = options.journey;
    this.rng = journey ? restoreRng(journey.rng) : createRng(options.seed);
    this.things = new ThingsLayer(this.stock, createRng(`${options.seed}:things`));
    // The engine's random source: wizard.c ran(range), an integer in [0, range).
    const random = options.random ?? {
      ran: (range: number) => Math.min(range - 1, Math.floor(this.rng.next() * range)),
    };
    this.engine = new Adventure({
      rules: options.mode === 'classic' ? CLASSIC : STORYBOOK,
      random,
      saved: journey?.engine,
    });
    if (journey) {
      for (const [location, count] of Object.entries(journey.visits))
        this.visits.set(Number(location), count);
      for (const word of journey.usedMagicWords) this.usedMagicWords.add(word);
      this.hintsUsed = journey.hintsUsed;
      for (const object of journey.moved ?? []) this.moved.add(object);
      this.turns = journey.turns;
      this.firstLightSeen = journey.firstLightSeen ?? false;
    }
    this.text = new TextPage({
      onCommand: (line) => this.command(line),
      complete: (prefix) => this.complete(prefix),
    });
    pageHost.append(this.text.element);
    stageHost.append(
      this.bag.element,
      this.washes.hurt,
      this.washes.fade,
      this.washes.skipHint,
      this.tag.element,
    );
    stageHost.addEventListener('click', (event) => this.pick(event, stageHost));

    this.stage.onFrame((now) => this.frame(now));
    this.listenForSkips(stageHost);
  }

  /** Opens the book: a new journey at the welcome, or a saved one where it stopped. */
  open(): void {
    this.setAppearance(this.appearance);
    this.stage.start();
    if (this.options.journey) {
      const view = this.engine.view();
      // A journey saved while the cave was closing comes back in its lower light.
      if (view.closing === 'closing') {
        this.lighting.setDim(CLOSING_DIM);
        this.text.setClosing(true);
      }
      this.arrive(null, view.location, '', null);
      this.refresh();
      return;
    }
    // The original asks first whether the reader wants instructions; the room's words come after.
    const turn = this.engine.begin();
    // The original places the reader at the road only after the question; the road shows meanwhile.
    this.arrive(null, this.engine.view().location || ROAD, '', '');
    // The opening act opens the page on its first frame, which clears it; the question waits
    // for the act, so it is written on the page the reader sees.
    const question = turn.text.trim();
    this.director.play(() => {
      this.text.say(question);
      return { length: 0, update() {} };
    }, this.stage.clock.now);
    this.atWelcome = true;
    this.afterTurn(turn);
  }

  /** One line from the reader: typed, picked from the chips, or clicked in the scene. */
  command(input: string): void {
    const line = input.trim();
    if (line === '') return;
    this.director.skipAll(this.stage.clock.now);
    this.text.say(line, 'echo');
    const intercepted = this.options.interceptCommand?.(line);
    if (intercepted !== null && intercepted !== undefined) {
      this.text.say(intercepted);
      return;
    }
    // A question the engine reads raw (a yes or no, or the dragon's "With what? Your bare hands?",
    // which the C reads with getin and compares to "y" and "yes") gets the line as typed.
    if (this.engine.view().awaiting === 'yes-no' || !this.engine.canSave) {
      this.play(line);
      return;
    }
    const meaning = interpret(line, this.parseContext());
    switch (meaning.kind) {
      case 'engine':
        this.play(meaning.line);
        return;
      case 'scenery':
        this.answerScenery(meaning.verb, meaning.noun);
        return;
      case 'unknown':
        this.text.say(
          meaning.suggestion
            ? `I don't know the word "${meaning.word}". Did you mean "${meaning.suggestion}"?`
            : `I don't know the word "${meaning.word}".`,
        );
        return;
      case 'meta':
        this.text.say(
          meaning.action === 'hint'
            ? 'The lamp button by the page offers a hint.'
            : 'Try a word or two: go north, take lamp, look.',
        );
        return;
      default:
        return;
    }
  }

  /** Sends a line to the engine and shows what comes back. */
  private play(line: string): void {
    for (const word of line.split(' '))
      if (MAGIC.includes(word.slice(0, 5))) this.usedMagicWords.add(word.slice(0, 5));
    this.lastLine = line;
    this.observedBefore = this.observe();
    this.options.onTurnStart?.(this.engine);
    const turn = this.engine.input(line);
    this.turns++;
    const moved = turn.events.find(
      (event): event is Extract<GameEvent, { type: 'moved' }> => event.type === 'moved',
    );
    const died = turn.events.some((event) => event.type === 'died');
    if (died && turn.awaiting === 'yes-no') {
      // The book turns to its death page; the reader answers there or on the chips.
      this.options.onDeath?.(turn.text.trim(), (yes) => this.command(yes ? 'yes' : 'no'));
    }
    const reincarnated = turn.events.find((event) => event.type === 'reincarnated');
    if (turn.events.some((event) => event.type === 'closed')) {
      this.caveClosed = true;
      // The closing is over: the Repository is lit as any room.
      this.lighting.setDim(1);
      this.text.setClosing(false);
    }
    const style = moved ? travelStyle(moved, this.caveClosed) : 'page-turn';
    if (moved?.to === REPOSITORY) this.caveClosed = false;
    if (died) {
      // The original moves the dead to location 0, which is no place to draw: the picture stays
      // where it happened until the reader is brought back (or the journey ends).
      if (turn.text.trim()) this.text.say(turn.text.trim());
    } else if (this.atWelcome && turn.awaiting === 'command') {
      // The answer to the opening question is followed by the first room, which is already here.
      this.atWelcome = false;
      const title = this.current?.scene.title ?? '';
      this.text.openRoom(title, sentences(turn.text));
      this.text.revealAll();
    } else if (moved && this.slewDragon(turn)) {
      this.dragonFalls(turn.text);
    } else if (moved || reincarnated) {
      const to = this.engine.view().location;
      this.arrive(this.current, to, moved?.word ?? '', turn.text, style);
    } else {
      if (turn.text.trim()) this.text.say(turn.text.trim());
      for (const event of turn.events) this.showEvent(event);
    }
    this.afterTurn(turn);
  }

  /** The turn in which the reader killed the dragon (it lies dead: state 2). */
  private slewDragon(turn: Turn): boolean {
    return turn.events.some(
      (event) => event.type === 'object-state' && event.object === DRAGON && event.state === 2,
    );
  }

  /**
   * The original congratulates the reader and at once carries them, the body and the rug to the
   * canyon between the dragon's two places. The book lets the moment land first: the dragon
   * slumps onto its rug on its own page beside the original's words, then the page turns.
   */
  private dragonFalls(text: string): void {
    const congratulations = (objects[DRAGON]?.states[1] ?? '').replace(/\s+/g, ' ').trim();
    const flat = text.replace(/\s+/g, ' ').trim();
    const rest = flat.startsWith(congratulations)
      ? flat.slice(congratulations.length).trim()
      : flat;
    if (flat.startsWith(congratulations)) this.text.say(congratulations, 'event');
    const drawn = this.current?.scene.fixedObjects?.[DRAGON];
    if (drawn)
      this.director.play(
        dragonDiesAct(this, drawn, this.options.reducedMotion),
        this.stage.clock.now,
      );
    this.arrive(this.current, this.engine.view().location, '', rest);
  }

  /** The answer of the room's scenery, in our words. */
  private answerScenery(verb: Parameters<typeof sceneryAnswer>[1], noun: string): void {
    const view = this.engine.view();
    const recipe = RECIPES.get(view.location);
    const answer = recipe ? sceneryAnswer(recipe, verb, noun, this.turns, view.dark) : null;
    this.text.say(answer ?? `I see no ${noun} here.`);
  }

  // --- Moving ------------------------------------------------------------------------------------

  /**
   * The reader is now at `location`. Lays its room on the page beside the last one, in the
   * direction they went (or under it, for up and down), and plays the move.
   */
  private arrive(
    from: PlacedRoom | null,
    location: number,
    word: string,
    text: string | null,
    style: TravelStyle = 'page-turn',
  ): void {
    this.closerView = null;
    const visit = this.visits.get(location) ?? 0;
    this.visits.set(location, visit + 1);
    const scene = this.sceneAt(location, variantFor(location, visit));
    // A room the reader cannot see keeps its name to itself.
    const dark = this.engine.view().dark && scene.page === 'cave';
    scene.title = dark ? 'Somewhere in the Dark' : (RECIPES.get(location)?.title ?? scene.title);
    const origin = from ? this.nextOrigin(from, scene, word) : new Vector3();
    scene.group.position.copy(origin);
    this.worlds[scene.page].add(scene.group);
    // The original's words for this room are the page's text, sentence by sentence.
    if (text !== null) scene.lines = text === '' ? [] : sentences(text);
    this.stockThings(scene, location);
    const to: PlacedRoom = { scene, origin };
    this.lighting.follow(origin, scene.sunTurn);
    this.lighting.setRoomFill(scene.fill);
    this.lighting.setLowRoom(scene.lowRoom ?? false);
    const reduced = this.options.reducedMotion;
    if (!from)
      this.director.play(
        reduced ? crossfadeAct(this, null, to) : openingAct(this, to),
        this.stage.clock.now,
      );
    else if (from.scene === scene) this.director.play(openingAct(this, to), this.stage.clock.now);
    else this.director.play(this.moveAct(from, to, word, style), this.stage.clock.now);
    this.current = to;
    this.forgetOldRooms(from ? [from.scene, scene] : [scene]);
    this.options.onMoved?.(location);
    this.dropDwarf();
    this.applyDarkness();
  }

  /** The act that carries the reader from one room to the next: a page turn, or a riffle. */
  private moveAct(from: PlacedRoom, to: PlacedRoom, word: string, style: TravelStyle): Act {
    const direction = this.travelDirection(from, to.scene, word);
    if (style !== 'page-turn')
      return riffleMove(this, from, to, direction, style, this.options.reducedMotion);
    return this.options.reducedMotion
      ? crossfadeAct(this, from, to)
      : travelAct(this, from, to, direction);
  }

  /** Down into the cave or up out of it turns the page whatever word took the reader there. */
  private travelDirection(from: PlacedRoom, scene: RoomScene, word: string): Direction {
    if (from.scene.page === 'surface' && scene.page === 'cave') return 'down';
    if (from.scene.page === 'cave' && scene.page === 'surface') return 'up';
    const way = heading(word);
    if (way.y < 0) return 'down';
    if (way.y > 0) return 'up';
    return 'north';
  }

  /** Same page: the next room lies ahead in the direction of travel. Up or down: the same spot. */
  private nextOrigin(from: PlacedRoom, scene: RoomScene, word: string): Vector3 {
    if (from.scene.page !== scene.page) return from.origin.clone();
    const way = heading(word);
    way.y = 0;
    if (way.lengthSq() < 0.01) way.set(0, 0, -1);
    const origin = from.origin.clone().addScaledVector(way.normalize(), ROOM_SPACING);
    // The sheets follow the reader, so there is always paper under both rooms.
    this.pages.group.position.set(
      (from.origin.x + origin.x) / 2,
      0,
      (from.origin.z + origin.z) / 2,
    );
    return origin;
  }

  /** How many rooms are built and kept, for the memory measurement. */
  get roomsBuilt(): number {
    return this.scenes.size;
  }

  private sceneAt(location: number, variant: number): RoomScene {
    const key = `${location}:${variant}`;
    let scene = this.scenes.get(key);
    // The map keeps rooms in the order they were last used: this one moves to the end.
    if (scene) this.scenes.delete(key);
    if (!scene) {
      scene = sceneFor(
        location,
        this.stock,
        createRng(`${this.options.seed}:room:${key}`),
        variant,
      );
      if (!scene.places) scene.places = defaultPlaces(scene);
      scene.group.visible = false;
      scene.setAppearance?.(this.appearance);
    }
    this.scenes.set(key, scene);
    return scene;
  }

  /**
   * Forgets the rooms used longest ago once more than `ROOMS_KEPT` are built, never the room the
   * reader is in or the one the page is turning away from (owner item 30).
   */
  private forgetOldRooms(keep: readonly RoomScene[]): void {
    for (const [key, scene] of this.scenes) {
      if (this.scenes.size <= ROOMS_KEPT) return;
      if (keep.includes(scene)) continue;
      this.scenes.delete(key);
      freePieces(scene.group, this.stock);
    }
  }

  private stockThings(scene: RoomScene, location: number): void {
    this.noteMoved();
    // First the objects drawn into the room: each shows only while the engine has it here, in a
    // state it draws.
    const here = this.engine.objectsAt(location);
    for (const [object, drawn] of Object.entries(scene.fixedObjects ?? {})) {
      const view = here.find((thing) => thing.object === Number(object));
      // A drawing can name the states it shows (the crystal bridge only while it spans the gap);
      // otherwise it shows whenever the original describes the object.
      const states = drawn.userData.states as number[] | undefined;
      // A fixture redraws itself for the state (the door open, the plant grown).
      const setState = drawn.userData.setState as ((state: number) => void) | undefined;
      if (view) setState?.(view.state);
      drawn.userData.absent =
        !view ||
        drawn.userData.hiddenByState === true ||
        (states ? !states.includes(view.state) : objectText(view.object, view.state) === '');
      if (drawn.userData.absent) drawn.visible = false;
    }
    // Objects a drawing already shows while it is here (the rug under the dragon) get no cutout.
    const shownByScenery = new Set(
      Object.values(scene.fixedObjects ?? {})
        .filter((drawn) => !drawn.userData.absent)
        .flatMap((drawn) => (drawn.userData.represents as number[] | undefined) ?? []),
    );
    const objectsAt = (where: number) =>
      this.engine
        .objectsAt(where)
        .filter((thing) => where !== location || !shownByScenery.has(thing.object));
    this.things.stockRoom(scene, objectsAt, location, this.moved, this.stage.clock.now);
  }

  /** Remembers which of the well-house things have ever left the place they started. */
  private noteMoved(): void {
    noteMovedFromHome((where) => this.engine.objectsAt(where), this.moved);
  }

  // --- Events ------------------------------------------------------------------------------------

  private showEvent(event: GameEvent): void {
    switch (event.type) {
      case 'blocked':
        if (this.current)
          this.director.play(
            nudgeAct(this, this.current, event.word, this.options.reducedMotion),
            this.stage.clock.now,
          );
        return;
      case 'took':
        this.bag.bump();
        return;
      case 'lamp':
        this.applyDarkness();
        this.lighting.setLow(event.state === 'low');
        return;
      case 'dwarf-appears':
        this.showDwarf();
        return;
      case 'knife':
        if (event.hit) this.washes.flashHurt();
        if (!this.options.reducedMotion)
          this.rig.shakeAt(this.stage.clock.now, event.hit ? 0.3 : 0.12, 0.4);
        return;
      case 'dwarf-killed':
        this.dropDwarf();
        return;
      case 'hint-available':
        this.options.onHintAvailable?.(event.hint);
        return;
      default:
        return;
    }
  }

  /** The dwarf leaves the page, and its pieces are freed: each appearance cuts a new one. */
  private dropDwarf(): void {
    if (this.dwarf) freePieces(this.dwarf, this.stock);
    this.dwarf = null;
  }

  /** A dwarf pops up at the back of the room, small and cross, and stays while the engine says so. */
  private showDwarf(): void {
    if (!this.current || this.dwarf) return;
    const dwarf = buildDwarf(
      this.stock,
      createRng(`${this.options.seed}:dwarf:${this.turns}`),
    ).root;
    dwarf.position.copy(this.dwarfSpot(this.current.scene));
    this.current.scene.group.add(dwarf);
    this.dwarf = dwarf;
  }

  /**
   * Where a dwarf stands: on the floor at the back of the room, beside the farthest place things
   * stand, so it is on the floor however high the room's floor is raised (the Hall of Mists).
   */
  private dwarfSpot(scene: RoomScene): Vector3 {
    scene.group.updateWorldMatrix(true, true);
    const backmost = Object.entries(scene.places ?? {})
      .filter(([name]) => isFloorPlace(name))
      .map(([, place]) => scene.group.worldToLocal(place.getWorldPosition(new Vector3())))
      .sort((a, b) => a.z - b.z)[0];
    return backmost ? backmost.add(new Vector3(1.2, 0, 0)) : new Vector3(2.4, 0, -3.5);
  }

  /** Lamp on, lamp off, lamp gone: the cave's light follows the engine's idea of darkness. */
  private applyDarkness(): void {
    this.lighting.setPitchDark(this.engine.view().dark);
  }

  private afterTurn(turn: Turn): void {
    // Whatever the turn did, the room shows what the engine now has in it.
    const settled = !turn.events.some(
      (e) => e.type === 'moved' || e.type === 'reincarnated' || e.type === 'died',
    );
    if (this.current && settled) {
      this.stockThings(this.current.scene, this.engine.view().location);
    }
    for (const event of turn.events) {
      if (event.type === 'moved' || event.type === 'reincarnated') continue;
      // Events on a move turn are shown once the new room is laid out.
      if (turn.events.some((e) => e.type === 'moved')) this.showEvent(event);
    }
    this.playMoments(turn, settled);
    this.refresh();
    for (const event of turn.events) this.options.onEvent?.(event);
    this.options.onTurn?.(this.engine, turn.events);
    if (turn.awaiting === 'command' && this.engine.canSave) this.options.onSave?.(this.journey());
  }

  // --- Moments -----------------------------------------------------------------------------------

  /** What the picture shows of the room the reader is in, and of the axe. */
  private observe(): Observed {
    const view = this.engine.view();
    const here = this.engine.objectsAt(view.location);
    const fixtures = new Map<number, FixtureLook>();
    for (const [object, drawn] of Object.entries(this.current?.scene.fixedObjects ?? {})) {
      fixtures.set(Number(object), {
        shown: drawn.userData.absent !== true,
        state: here.find((thing) => thing.object === Number(object))?.state ?? null,
        art: drawn.children[0],
      });
    }
    return {
      fixtures,
      axeHere: here.some((thing) => thing.object === AXE),
      axeCarried: view.carried.some((thing) => thing.object === AXE),
    };
  }

  /** The turn's signature moments, if it had any, queued after whatever else the turn played. */
  private playMoments(turn: Turn, sameRoom: boolean): void {
    const before = this.observedBefore;
    this.observedBefore = null;
    if (!before || !this.current) return;
    const moments = momentsFor({
      events: turn.events,
      text: turn.text,
      before,
      after: this.observe(),
      sameRoom,
      inCave: this.current.scene.page === 'cave',
      firstLightSeen: this.firstLightSeen,
    });
    for (const moment of moments) {
      if (moment.kind === 'first-light') this.firstLightSeen = true;
      if (moment.kind === 'axe') this.hideAxeUntilThrown();
      this.restoreFixture(moment, before);
      this.director.play(this.momentCue(moment, before), this.stage.clock.now);
    }
  }

  /** The axe already lies on its place when the turn ends; it must not show before it is thrown. */
  private hideAxeUntilThrown(): void {
    const cutout = this.current && cutoutOf(this.current.scene, AXE);
    if (cutout && !this.options.reducedMotion) cutout.visible = false;
  }

  /**
   * A troll who has come back stands up again where he was hidden: the book hid the drawing while
   * the engine had him gone, and nothing else would show it.
   */
  private restoreFixture(moment: Moment, before: Observed): void {
    if (moment.kind !== 'troll-returns' || !this.current) return;
    const drawn = this.current.scene.fixedObjects?.[moment.object];
    if (drawn && before.fixtures.get(moment.object)?.shown === false) drawn.visible = true;
  }

  /** The act for a moment, set up when its turn comes so nothing shows early. */
  private momentCue(moment: Moment, before: Observed): Cue {
    const reduced = this.options.reducedMotion;
    const room = this.current!;
    const drawn = (object: number) => room.scene.fixedObjects?.[object];
    return () => {
      switch (moment.kind) {
        case 'closing':
          return closingAct(this, reduced);
        case 'pirate':
          return moment.stole
            ? pirateAct(this, room, createRng(`${this.options.seed}:pirate:${this.turns}`), reduced)
            : rustleAct(this, reduced);
        case 'troll-leaves':
        case 'troll-returns':
          return trollAct(drawn(moment.object)!, moment.kind === 'troll-leaves', reduced);
        case 'bridge-collapse':
          return bridgeCollapseAct(this, drawn(moment.object)!, reduced);
        case 'dragon-dies':
          return dragonDiesAct(this, drawn(moment.object)!, reduced);
        case 'beanstalk-grows':
          return beanstalkAct(
            drawn(moment.object)!,
            before.fixtures.get(moment.object)?.art,
            reduced,
          );
        case 'axe': {
          const cutout = cutoutOf(room.scene, AXE);
          if (!cutout) return { length: 0, update() {} };
          return axeAct(this, room, cutout, createRng(`${this.options.seed}:axe`), reduced);
        }
        case 'first-light':
          return firstLightAct(this, reduced);
      }
    };
  }

  // --- For the moments' acts ---------------------------------------------------------------------

  cue(name: CueName): void {
    this.options.onCue?.(name);
  }

  shake(strength: number, length: number): void {
    // The unfolding pace speeds acts up; a shake over its own seconds must keep in step.
    this.rig.shakeAt(this.stage.clock.now, strength, length / this.director.speed);
  }

  claim(cutout: Group): void {
    this.things.claim(cutout);
  }

  /**
   * Plays one signature moment in the room the reader is in, with stand-in data (the dev hook for
   * the captures). Returns false when the room has nothing for it (no troll in this room).
   */
  /**
   * For the dev page's review captures only: lays room `location` on the page as if the reader
   * had walked in, without moving the game itself.
   */
  /**
   * For the review captures: sets the engine up as `Adventure.arrange` does, then plays `line` as
   * an ordinary turn, so the room that follows shows the original's words and the moment it plays.
   */
  arrange(setup: Parameters<Adventure['arrange']>[0], line: string): void {
    this.engine.arrange(setup);
    this.command(line);
  }

  showRoom(location: number): void {
    this.arrive(this.current, location, '', null);
  }

  playMoment(name: string): boolean {
    const room = this.current;
    if (!room) return false;
    // A dwarf standing in the room as the engine shows one, for the captures of its idle life.
    if (name === 'dwarf-stands') {
      this.showDwarf();
      return true;
    }
    const now = this.stage.clock.now;
    const reduced = this.options.reducedMotion;
    const fixed = (object: number) => room.scene.fixedObjects?.[object];
    const direction = this.travelDirection(room, room.scene, '');
    const act = ((): Act | null => {
      switch (name) {
        case 'riffle':
        case 'long-riffle':
          return riffleMove(this, room, room, direction, name, reduced);
        case 'closing':
          return closingAct(this, reduced);
        case 'pirate':
          this.lendTreasures(room.scene);
          return pirateAct(this, room, createRng(`${this.options.seed}:pirate`), reduced);
        case 'pirate-rustle':
          return rustleAct(this, reduced);
        case 'troll-leaves':
        case 'troll-returns':
          return fixed(TROLL) ? trollAct(fixed(TROLL)!, name === 'troll-leaves', reduced) : null;
        case 'bridge-collapse':
          return fixed(BRIDGE) ? bridgeCollapseAct(this, fixed(BRIDGE)!, reduced) : null;
        case 'dragon-dies':
          return fixed(DRAGON) ? dragonDiesAct(this, fixed(DRAGON)!, reduced) : null;
        case 'beanstalk-grows':
          return this.growPlant(room.scene, reduced);
        case 'axe':
          return this.throwStandInAxe(room, reduced);
        case 'first-light':
          return firstLightAct(this, reduced);
        default:
          return null;
      }
    })();
    if (!act) return false;
    this.director.play(act, now);
    // Whatever the stand-in moved or redrew goes back as the engine has it.
    this.director.play(
      {
        length: 0,
        update() {},
        finish: () => this.stockThings(room.scene, this.engine.view().location),
      },
      now,
    );
    return true;
  }

  /**
   * Stand-in treasures on the floor, if the room has none, so the pirate has something to take:
   * the nugget, the diamonds and the coins. Never the treasure chest, which is the pirate's own.
   */
  private lendTreasures(scene: RoomScene): void {
    if (floorTreasures(scene).length > 0) return;
    const floor = Object.entries(scene.places ?? {}).filter(([name]) => isFloorPlace(name));
    STAND_IN_LOOT.forEach((object, i) => {
      const place = floor[i % Math.max(1, floor.length)]?.[1];
      const art = thingArt(object, 0, this.stock, createRng(`${this.options.seed}:stand-in`));
      if (!place || !art) return;
      art.name = `thing-${object}`;
      place.add(art);
    });
  }

  private throwStandInAxe(room: PlacedRoom, reduced: boolean): Act | null {
    const floor = Object.entries(room.scene.places ?? {}).find(([name]) => isFloorPlace(name));
    const art = thingArt(AXE, 0, this.stock, createRng(`${this.options.seed}:stand-in`));
    if (!floor || !art) return null;
    art.name = `thing-${AXE}`;
    floor[1].add(art);
    return axeAct(this, room, art, createRng(`${this.options.seed}:axe`), reduced);
  }

  /** The plant on show redrawn a step on, so the old drawing can fold down and the new one rise. */
  private growPlant(scene: RoomScene, reduced: boolean): Act | null {
    const object = PLANTS.find((plant) => scene.fixedObjects?.[plant]);
    const holder = object && scene.fixedObjects?.[object];
    if (!holder) return null;
    const old = holder.children[0];
    const setState = holder.userData.setState as ((state: number) => void) | undefined;
    const state = this.engine
      .objectsAt(this.engine.view().location)
      .find((t) => t.object === object);
    setState?.(((state?.state ?? 0) + 2) % 6);
    return beanstalkAct(holder, old, reduced);
  }

  private refresh(): void {
    const view = this.engine.view();
    this.text.setStatus({
      score: view.score,
      turns: this.turns,
      // Before the opening question is answered the original has not filled the lamp yet.
      lamp: this.atWelcome
        ? 1
        : Math.min(1, view.lampTurnsLeft / (this.options.mode === 'classic' ? 330 : 1000)),
    });
    this.bag.set(view.carried.length);
    if (view.awaiting === 'yes-no') {
      this.text.setChips({ verbs: ['yes', 'no'], here: [] });
      return;
    }
    this.text.setChips(chips(this.parseContext()));
  }

  journey(): Journey {
    return {
      version: 1,
      firstLightSeen: this.firstLightSeen,
      mode: this.options.mode,
      engine: this.engine.save(),
      rng: this.rng.state(),
      visits: Object.fromEntries(this.visits),
      usedMagicWords: [...this.usedMagicWords],
      hintsUsed: this.hintsUsed,
      moved: [...this.moved],
      turns: this.turns,
    };
  }

  /** What the parser needs to know about the room the reader is in. */
  parseContext(): ParseContext {
    const view = this.engine.view();
    const visible: VisibleObject[] = [...view.objectsHere, ...view.carried].map(({ object }) => ({
      number: object,
      name: objectName(object),
      words: OBJECT_WORDS.get(object) ?? [],
    }));
    const recipe = RECIPES.get(view.location);
    return {
      visibleObjects: view.dark
        ? [...view.carried].map(({ object }) => ({
            number: object,
            name: objectName(object),
            words: OBJECT_WORDS.get(object) ?? [],
          }))
        : visible,
      scenery: recipe?.scenery.map((entry) => ({ name: entry.name, words: entry.words })) ?? [],
      usedMagicWords: this.usedMagicWords,
      lastLine: this.lastLine,
    };
  }

  /** Autocomplete for the command line. */
  complete(prefix: string): string[] {
    return complete(prefix, this.parseContext());
  }

  // --- Scenery, for the acts ---------------------------------------------------------------------

  showPage(page: PageKind): void {
    this.page = page;
    this.pages.show(page);
    this.worlds.surface.visible = page === 'surface';
    this.worlds.cave.visible = page === 'cave';
    this.lighting.set(page, this.appearance);
    const air = AIR[page][this.appearance];
    const haze = this.current?.scene.page === page ? this.current.scene.haze : undefined;
    this.stage.setAir(air.background, haze?.colour?.[this.appearance] ?? air.fog);
    this.stage.setHaze(haze?.near ?? 34, haze?.far ?? 90);
  }

  blendAir(from: PageKind, to: PageKind, u: number): void {
    this.worlds[from].visible = u < 0.5;
    this.worlds[to].visible = true;
    const a = AIR[from][this.appearance];
    const b = AIR[to][this.appearance];
    this.stage.setAir(
      new Color(a.background).lerp(new Color(b.background), u).getHex(),
      new Color(a.fog).lerp(new Color(b.fog), u).getHex(),
    );
  }

  roomRising(): void {}

  extraLines(): { text: string; at: number }[] {
    return [];
  }

  fade(amount: number): void {
    this.washes.setFade(amount);
  }

  setAppearance(appearance: Appearance): void {
    this.appearance = appearance;
    lookRoot(this.stage.renderer.domElement).dataset.look = appearance;
    this.stock.setAppearance(appearance);
    for (const scene of this.scenes.values()) scene.setAppearance?.(appearance);
    this.showPage(this.page);
  }

  // --- Clicking the picture ---------------------------------------------------------------------

  /**
   * A click on a thing opens its tag; a click on scenery examines it; a click on a dark opening
   * walks through it (prompt 21 §3.5). Anything else closes any open tag. The click only ever
   * types a command the reader could have typed, so nothing about the next room shows early.
   */
  private pick(event: MouseEvent, stageHost: HTMLElement): void {
    if (
      this.director.busy ||
      !this.current ||
      (event.target as HTMLElement).closest('button, input, .thing-tag, .screen')
    )
      return;
    const box = stageHost.getBoundingClientRect();
    const hit = this.pieceAt(event.clientX, event.clientY, box);
    const target = hit ? clickTarget(hit.object) : null;
    if (!hit || !target) {
      this.tag.hide();
      return;
    }
    if (target.kind !== 'thing') {
      this.tag.hide();
      // In the dark a click could walk the reader into a pit; there it must be typed.
      if (!this.engine.view().dark) this.clickedScenery(target);
      return;
    }
    const object = target.object;
    const carried = this.engine.view().carried.some((view) => view.object === object);
    // The tag hangs just above the thing itself, so it never covers what it names.
    const top = thingTop(hit.object, this.stage.camera);
    this.tag.show(
      objectName(object),
      carried ? ['drop', 'examine'] : ['take', 'examine'],
      top ? ((top.x + 1) / 2) * box.width : event.clientX - box.left,
      top ? ((1 - top.y) / 2) * box.height : event.clientY - box.top,
    );
  }

  /** The nearest drawn piece of the current room under a point on the screen. */
  private pieceAt(clientX: number, clientY: number, box: DOMRect) {
    if (!this.current) return undefined;
    const pointer = new Vector2(
      ((clientX - box.left) / box.width) * 2 - 1,
      -((clientY - box.top) / box.height) * 2 + 1,
    );
    const raycaster = new Raycaster();
    raycaster.setFromCamera(pointer, this.stage.camera);
    return raycaster
      .intersectObject(this.current.scene.group, true)
      .find((each) => shown(each.object));
  }

  /** What a click at this point of the screen would do, for the specs: a thing, a way or scenery. */
  clickAt(clientX: number, clientY: number): string | null {
    const host = this.stage.renderer.domElement;
    const hit = this.pieceAt(clientX, clientY, host.getBoundingClientRect());
    const target = hit ? clickTarget(hit.object) : null;
    if (!target) return null;
    if (target.kind === 'thing') return `thing ${target.object}`;
    if (target.kind === 'way') return `way ${target.word}`;
    const recipe = RECIPES.get(this.engine.view().location);
    const noun = recipe ? clickedSceneryName(recipe, target.words) : undefined;
    return noun ? `examine ${noun}` : null;
  }

  private clickedScenery(target: Exclude<ClickTarget, { kind: 'thing' }>): void {
    if (target.kind === 'way') {
      this.command(target.word);
      return;
    }
    const recipe = RECIPES.get(this.engine.view().location);
    const noun = recipe ? clickedSceneryName(recipe, target.words) : undefined;
    if (noun) this.command(`examine ${noun}`);
  }

  // --- Frames and skipping -----------------------------------------------------------------------

  /** The objects in the room the reader is in, as the engine has them. */
  thingsHere(): readonly ObjectView[] {
    return this.engine.objectsAt(this.engine.view().location);
  }

  /** The unfolding speed setting. */
  setUnfolding(unfolding: Unfolding): void {
    this.director.setUnfolding(unfolding);
  }

  /** The reduced-motion setting, from the next frame on. */
  setReducedMotion(reduced: boolean): void {
    this.options.reducedMotion = reduced;
  }

  /** Frames one of the room's named closer views, or the room as a whole again with null. */
  lookCloser(view: string | null): void {
    this.closerView = view;
  }

  private restingView(room: PlacedRoom): Framing {
    const closer = this.closerView ? room.scene.views?.[this.closerView] : undefined;
    if (!closer) return restingFraming(room);
    return framing(closer.eye.clone().add(room.origin), closer.look.clone().add(room.origin));
  }

  private frame(now: number): void {
    this.director.frame(now);
    this.things.update(now, this.options.reducedMotion);
    for (const drawn of Object.values(this.current?.scene.fixedObjects ?? {})) {
      if (drawn.userData.absent) drawn.visible = false;
    }
    if (this.current) this.current.scene.animate?.(now, this.options.reducedMotion);
    this.idles.run(this.current?.scene.group ?? null, now, this.options.reducedMotion);
    if (!this.director.busy && this.current) this.rig.current = this.restingView(this.current);
    this.rig.apply(now);
    this.lighting.update(now, this.rig.current, this.options.reducedMotion);
    this.washes.showSkip(this.director.busy);
  }

  private listenForSkips(stageHost: HTMLElement): void {
    stageHost.addEventListener('pointerdown', () => {
      if (this.director.busy) this.director.skipAll(this.stage.clock.now);
    });
    // Any key skips the room's unfolding to its finished state; Enter belongs to the command line.
    window.addEventListener('keydown', this.skipOnKey);
  }

  private readonly skipOnKey = (event: KeyboardEvent): void => {
    if (event.key !== 'Enter' && this.director.busy) this.director.skipAll(this.stage.clock.now);
  };

  /** Closes the book for good: no more frames, no listeners left on the window. */
  destroy(): void {
    window.removeEventListener('keydown', this.skipOnKey);
    this.stage.dispose();
  }

  get busy(): boolean {
    return this.director.busy;
  }

  skip(): void {
    this.director.skipAll(this.stage.clock.now);
  }

  view() {
    return this.engine.view();
  }

  /** Every location the reader has been to, for the map. */
  visited(): number[] {
    return [...this.visits.keys()];
  }

  /** What the reader carries, by name, for the bag drawer. */
  carriedNames(): string[] {
    return this.engine.view().carried.map(({ object }) => objectName(object));
  }

  noteHintUsed(): void {
    this.hintsUsed++;
  }
}
