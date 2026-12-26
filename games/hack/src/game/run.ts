import * as THREE from 'three';
import { MONSTER_NAMES, pluralizeName } from '../data/names';
import { OBJECTS } from '../data/objects.generated';
import { POTION_APPEARANCES, type BottleShape } from '../data/appearances';
import {
  act,
  biomeForFloor,
  canDescend,
  displayName,
  fieldOfView,
  findPath,
  itemsAt,
  lanternRadius,
  newGame,
  scoreOf,
  visibleTiles,
} from '../engine';
import type { Action, GameEvent, GameState, Item, Role } from '../engine/types';
import { HEIGHT, WIDTH } from '../engine/types';
import { cameraRig, type CameraRig } from '../render/camera';
import { buildHero, type Hero } from '../render/hero/hero';
import { potionBottle, type Potion } from '../render/props/items';
import { DEFAULT_LOOKS, type HeroLook } from '../render/hero/look';
import type { Look } from '../render/looks';
import type { Stage } from '../render/stage';
import { workAhead } from '../render/workshop';
import { BIOME_ROOMS, biomeLook } from '../render/world/biomes';
import { buildFloorView, type FloorView } from '../render/world/floor-view';
import { createBag, type Bag, type BagAction, type BagModel } from '../ui/bag';
import { createHud, type Hud, type HudAction, type HudState } from '../ui/hud';
import { itemIcon } from '../ui/item-icon';
import { wordEvent } from '../ui/messages';
import { drawMinimap } from '../ui/minimap';
import { itemModel } from '../render/props/item-models';
import { causeOfDeath } from '../ui/death-line';
import { createPops } from '../ui/pops';
import {
  composeShare,
  type ResultReceipt,
  type ShareInput,
  type ShareOutcome,
} from '@usr-games/kit';
import { receiptLine } from './receipt';
import { renderEscapeCard } from '../ui/escape-card';
import { renderSliceEnd } from '../ui/slice-end';
import { renderTombstone } from '../ui/tombstone';
import type { Soundscape } from '../audio/soundscape';
import { createActors, type Actors, type GhostLooks } from './actors';
import {
  aimNeed,
  choosesLanding,
  directionToward,
  guardWaiting,
  iceBoxMoves,
  isGuardName,
  itemActions,
  owesKeeper,
} from './commands';
import { HUD_COMMANDS, KEYMAP, directionOf, type BagFocus, type KeyCommand } from './keys';
import { isRingWorn } from '../engine/properties';
import { openDirectionPrompt, openLandingPrompt, openTextPrompt, type Prompt } from '../ui/prompts';

/**
 * One run of Deepwick, played: the engine's state and its turn loop, the floor and the creatures
 * on it, the hero, the camera, the HUD and the bag, input from keys and pointer, and auto-walk.
 *
 * Every action goes through `act`, which returns the next state and what happened; the run then
 * plays those events out (steps, lunges, doors, washes of colour) before taking the next action,
 * so the screen never runs ahead of the rules or behind them.
 */
export interface RunOptions {
  stage: Stage;
  host: HTMLElement;
  look: Look;
  seed: string;
  role?: Role;
  heroName?: string;
  petName?: string;
  petSpecies?: 'dog' | 'cat';
  mode?: 'expedition' | 'daily' | 'classic';
  relaxed?: boolean;
  /** Seconds per auto-walk step (the Walking speed setting). */
  stepSeconds?: number;
  /** Gentle scares: no stings, no sudden moves. */
  gentle?: boolean;
  /** Looks of fallen heroes, for their ghosts. */
  ghostLooks?: GhostLooks;
  /** A saved run to carry on with, in place of a new game. */
  resume?: GameState;
  /** The Journal, saves and bones, kept current around every action. */
  hooks?: RunHooks;
  /** How the player dressed the hero; the role's default look otherwise. */
  heroLook?: HeroLook;
  /** The game's sound; absent in tests and stills. */
  sound?: Soundscape;
  /** Workbench only: adjust the new game before play (a frail hero to see the tombstone). */
  prepare?: (state: GameState) => GameState;
  /** The slice ends at the stairs down from this floor. */
  lastFloor?: number;
  /** Replaces the slice's end card when the last stairs are taken (the walk-through ends there). */
  onLastStairs?: () => void;
  /** Reports the finished run to the Hall; the receipt it returns is shown on the results card. */
  onEnd(result: RunResult): ResultReceipt | void;
  /** Daily only: the share card for a finished run, and how to send it. */
  share?: {
    inputFor(result: RunResult): ShareInput;
    send(input: ShareInput): Promise<ShareOutcome>;
  };
  /** Names a package for the receipt line. */
  packageTitle?: (id: string) => string;
  /** From the results: play again, the game menu, or the Hall. */
  onNavigate(target: 'again' | 'menu' | 'hall'): void;
}

export interface RunResult {
  outcome: 'loss' | 'complete' | 'win';
  depth: number;
  turns: number;
  score: number;
  /** The final state, for the Hall's stats and the Daily's share card. */
  state: GameState;
  /** The floor where the Amulet was lifted, when it was. */
  amuletFloor?: number;
}

export interface Run {
  /** Feed an action from outside (tests, recordings). */
  perform(action: Action): void;
  /** Walk to a tile by the shortest remembered path. */
  walkTo(x: number, y: number): void;
  state(): GameState;
  /** True while actions are queued, a walk is under way or a step is still playing out. */
  busy(): boolean;
  /** Open or close the bag, as the `i` key does. */
  toggleBag(open?: boolean): void;
  setLook(look: Look): void;
  /** The Hall's pause: the world holds still and input is ignored. */
  setPaused(paused: boolean): void;
  /** Settings: seconds per auto-walk step, and whether scares are gentle. */
  setPace(stepSeconds: number): void;
  setGentle(gentle: boolean): void;
  dispose(): void;
}

/** How long the results card ignores R and H after it appears. */
const RESULTS_KEY_GUARD_MS = 600;
const STEP_SECONDS = 0.16;
const SHARE_LABELS: Record<ShareOutcome, string> = {
  shared: 'Shared',
  copied: 'Copied',
  unavailable: 'Could not share',
};
const BY_KEY = new Map(OBJECTS.map((o) => [o.key, o]));

export interface RunHooks {
  /** May hand the engine a stored ghost for a floor about to be made. */
  beforeAct?(state: GameState): GameState;
  afterAct(events: readonly GameEvent[], before: GameState, after: GameState): void;
}

export function startRun(options: RunOptions): Run {
  const { stage, host } = options;
  let look = options.look;
  let state =
    options.resume ??
    newGame({
      seed: options.seed,
      mode: options.mode ?? 'expedition',
      relaxed: options.relaxed ?? false,
      role: options.role ?? 'caver',
      heroName: options.heroName ?? 'Raka',
      petName: options.petName ?? 'Kopi',
      petSpecies: options.petSpecies ?? 'dog',
    });
  if (options.prepare && !options.resume) state = options.prepare(state);
  const heroLook: HeroLook =
    options.heroLook?.role === state.hero.role ? options.heroLook : DEFAULT_LOOKS[state.hero.role];
  const hero: Hero = buildHero(heroLook);
  stage.scene.add(hero.root);
  stage.watchShadowLight(hero.lantern.light);
  const hud: Hud = createHud(host);
  // The bag lives on its own layer: the HUD redraws its panels on every turn.
  const overlay = document.createElement('div');
  host.append(overlay);
  const actors: Actors = createActors(stage, () => state, options.ghostLooks);
  let floorView: FloorView = buildFloorView(stage, currentFloor());
  applyLook();
  const heroTarget = new THREE.Vector3(state.hero.x, 0, state.hero.y);
  hero.root.position.copy(heroTarget);
  // The rig gets its own target: it follows the body every frame, which must not move the goal.
  const rig: CameraRig = cameraRig(stage.camera, heroTarget.clone());
  rig.snap();

  const log: string[] = ['The cellar door creaks shut behind you.'];
  let queue: Action[] = [];
  let path: { x: number; y: number }[] = [];
  let animating = 0;
  let heroFrom = heroTarget.clone();
  let heroT = 1;
  let bag: Bag | null = null;
  let bagSelected = 0;
  let labelling = false;
  let ended = false;
  /** When the results card appeared; R and H just after it are keys meant for the cellar (h walks left). */
  let resultsShownAt = 0;
  let paused = false;
  let stepSeconds = options.stepSeconds ?? STEP_SECONDS;
  let gentle = options.gentle ?? false;
  const washColour = new THREE.Color();
  const lanternWorld = new THREE.Vector3();

  /** The appearance's look shifted for this floor's biome (and Classic's variant). */
  function applyLook(): void {
    const floor = currentFloor();
    const shifted = biomeLook(look, floor.biome, (floor as { variant?: number }).variant ?? 0);
    stage.setLook(shifted);
    floorView.setLook(shifted);
  }

  function currentFloor() {
    return state.floors[state.depth]!;
  }

  function knowledge() {
    const visible = visibleTiles(state);
    const glimpsed = fieldOfView(
      currentFloor(),
      { x: state.hero.x, y: state.hero.y },
      lanternRadius(state.hero.oil) + 2,
    );
    return { visible, glimpsed };
  }

  function refreshWorld(): void {
    const { visible, glimpsed } = knowledge();
    floorView.setKnowledge(currentFloor().remembered, visible);
    floorView.syncTraps(currentFloor().traps ?? []);
    actors.sync(currentFloor(), visible, glimpsed);
    hero.lantern.setOil(Math.min(1, state.hero.oil / 1000));
    frameView(visible);
  }

  /**
   * Composition, decided once a turn: the camera drifts towards what the hero knows (lit ground
   * weighs double), a fight within three tiles is framed whole, and in a narrow tunnel the camera
   * leans in so carved stone, not the unexplored void, fills the screen.
   */
  function frameView(visible: ReadonlySet<number>): void {
    const floor = currentFloor();
    const remembered = new Set(floor.remembered);
    const { x: hx, y: hy } = state.hero;
    let sumX = 0;
    let sumY = 0;
    let weight = 0;
    let known = 0;
    let cells = 0;
    for (let dy = -5; dy <= 4; dy += 1) {
      for (let dx = -8; dx <= 8; dx += 1) {
        cells += 1;
        const x = hx + dx;
        const y = hy + dy;
        if (x < 0 || y < 0 || x >= WIDTH || y >= HEIGHT) continue;
        const index = y * WIDTH + x;
        const w = visible.has(index) ? 2 : remembered.has(index) ? 1 : 0;
        if (w === 0) continue;
        known += 1;
        sumX += dx * w;
        sumY += dy * w;
        weight += w;
      }
    }
    let towardsX = weight > 0 ? sumX / weight : 0;
    let towardsY = weight > 0 ? sumY / weight : 0;
    const foes = floor.monsters.filter(
      (m) =>
        !m.pet &&
        visible.has(m.y * WIDTH + m.x) &&
        Math.max(Math.abs(m.x - hx), Math.abs(m.y - hy)) <= 3,
    );
    subject = nearestOf(foes, hx, hy);
    if (foes.length > 0) {
      const fightX = foes.reduce((sum, m) => sum + (m.x - hx), 0) / (foes.length + 1);
      const fightY = foes.reduce((sum, m) => sum + (m.y - hy), 0) / (foes.length + 1);
      towardsX = towardsX * 0.3 + fightX * 0.7;
      towardsY = towardsY * 0.3 + fightY * 0.7;
    }
    // The pet close by stays in the picture too.
    const pet = floor.monsters.find(
      (m) => m.pet && Math.max(Math.abs(m.x - hx), Math.abs(m.y - hy)) <= 3,
    );
    if (pet) {
      towardsX = towardsX * 0.6 + ((pet.x - hx) / 2) * 0.4;
      towardsY = towardsY * 0.6 + ((pet.y - hy) / 2) * 0.4;
    }
    if (foes.length === 0) {
      // Eyes at the edge of the light: the camera turns a little towards what is watching.
      const ring = fieldOfView(floor, { x: hx, y: hy }, lanternRadius(state.hero.oil) + 2);
      const watchers = floor.monsters.filter(
        (m) =>
          !m.pet &&
          !m.asleep &&
          ring.has(m.y * WIDTH + m.x) &&
          Math.max(Math.abs(m.x - hx), Math.abs(m.y - hy)) <= 6,
      );
      for (const m of watchers) {
        towardsX += (m.x - hx - towardsX) * 0.35;
        towardsY += (m.y - hy - towardsY) * 0.35;
      }
      subject = nearestOf(watchers, hx, hy);
    }
    // Small enough that the hero always stays well inside the frame at the near distance.
    rig.frame.set(
      THREE.MathUtils.clamp(towardsX, -1.6, 1.6),
      0,
      THREE.MathUtils.clamp(towardsY, -1.4, 0.8),
    );
    rig.zoomGoal = known / cells < 0.45 ? -0.2 : 0;
  }

  /** What the hero is facing up to this turn: the nearest foe close by, or eyes at the edge. */
  let subject: { x: number; y: number } | null = null;
  function nearestOf(
    monsters: readonly { x: number; y: number }[],
    hx: number,
    hy: number,
  ): { x: number; y: number } | null {
    let best: { x: number; y: number } | null = null;
    for (const m of monsters)
      if (!best || Math.hypot(m.x - hx, m.y - hy) < Math.hypot(best.x - hx, best.y - hy)) best = m;
    return best ? { x: best.x, y: best.y } : null;
  }

  /**
   * Standing still with something to face, the hero turns to it, cheated towards the camera (never
   * further round than side-on), and when it is ahead of them, up the screen, the camera swings to
   * the side they face. Together that is a three-quarter view from above: under a helmet's brim a
   * true profile would hide the face. So a fight or a pair of eyes in the dark shows the hero's face
   * and what they are looking at, never just their back.
   */
  function faceTheSubject(dt: number, reduced: boolean): void {
    if (!subject || heroT < 1 || bag || amuletTime >= 0) return;
    const toward = Math.atan2(subject.x - state.hero.x, subject.y - state.hero.y);
    const side = toward >= 0 ? 1 : -1;
    const goal = Math.abs(toward) > 1.5 ? side * 1.5 : toward;
    const turn = Math.atan2(
      Math.sin(goal - hero.root.rotation.y),
      Math.cos(goal - hero.root.rotation.y),
    );
    hero.root.rotation.y += turn * (reduced ? 1 : Math.min(1, dt * 6));
    const ahead = Math.max(0, -Math.cos(toward));
    rig.lean = side * 0.5 * ahead;
  }

  /**
   * Each frame: when the lantern is beyond the hero (the camera would see their unlit back), the
   * camera swings a little towards the lantern's side and the hero's camera-side fill rises.
   */
  const toLantern = new THREE.Vector2();
  const toCamera = new THREE.Vector2();
  function keepTheHeroLit(): void {
    toLantern.set(lanternWorld.x - hero.root.position.x, lanternWorld.z - hero.root.position.z);
    toCamera.set(
      stage.camera.position.x - hero.root.position.x,
      stage.camera.position.z - hero.root.position.z,
    );
    if (toLantern.lengthSq() < 1e-6 || toCamera.lengthSq() < 1e-6) return;
    toLantern.normalize();
    toCamera.normalize();
    const backlit = Math.max(0, -toLantern.dot(toCamera));
    rig.lean = THREE.MathUtils.clamp(toLantern.x * 0.3, -0.2, 0.2) * backlit;
    const base = look.name === 'night' ? 0.1 : 0.06;
    hero.fill.uFill.value = base + backlit * (look.name === 'night' ? 0.24 : 0.14);
  }

  function itemLabel(item: Item): string {
    // For an unknown item the engine's name is already its look ("grey cloudy bottle").
    return displayName(state, item).name;
  }

  // Events are worded after the turn: a monster killed in it is only in the state before.
  let wordingBefore: GameState = state;
  const monsterById = (id: number) =>
    currentFloor().monsters.find((m) => m.id === id) ??
    wordingBefore.floors[wordingBefore.depth]?.monsters.find((m) => m.id === id);
  const words = {
    monsterName: (id: number) => {
      const monster = monsterById(id);
      return monster ? (MONSTER_NAMES[monster.kind]?.name ?? monster.kind) : null;
    },
    isPet: (id: number) => Boolean(monsterById(id)?.pet),
    get petName() {
      return options.petName ?? 'Kopi';
    },
    itemName: (item: Item) =>
      item.quantity > 1
        ? `${item.quantity} ${pluralizeName(itemLabel(item))}`
        : `the ${itemLabel(item)}`,
  };

  function actions(): HudAction[] {
    const list: HudAction[] = [];
    if (itemsAt(currentFloor(), { x: state.hero.x, y: state.hero.y }).length > 0)
      list.push({ command: 'pickUp', key: ',', label: 'Pick up', icon: 'hand', primary: true });
    if (canDescend(state))
      list.push({
        command: 'descend',
        key: '>',
        label: 'Go down',
        icon: 'stairs',
        primary: list.length === 0,
      });
    // Shown only while a keeper is owed something, so the bar stays short the rest of the time.
    if (owesKeeper(state)) list.push({ command: 'pay', key: 'p', label: 'Pay', icon: 'hand' });
    list.push({ command: 'search', key: 's', label: 'Search', icon: 'search' });
    list.push({ command: 'bag', key: 'i', label: bag ? 'Close bag' : 'Bag', icon: 'bag' });
    return list.slice(0, 5);
  }

  function hudState(): HudState {
    const h = state.hero;
    const inventory = h.inventory.slice(0, 6);
    return {
      appearance: look.name,
      messages: log.slice(-3),
      floor: state.depth,
      floors: state.floorCount,
      mode: `${state.mode === 'classic' ? 'Classic' : state.mode === 'daily' ? 'Daily' : 'Expedition'} · turn ${state.turn}`,
      hero: {
        name: h.name,
        role: ROLE_NAMES[h.role],
        level: h.level,
        look: heroLook,
        hp: Math.max(0, h.hp),
        hpMax: h.hpMax,
        hunger: Math.max(0, Math.min(1, h.nutrition / 1000)),
        oil: Math.max(0, Math.min(1, h.oil / 1000)),
      },
      bag: [
        ...inventory.map((item) => ({
          icon: itemIcon(item, state.appearances[item.type]),
          name: itemLabel(item),
          count: item.quantity,
          unknown: !displayName(state, item).known,
        })),
        ...Array(Math.max(0, 6 - inventory.length)).fill(null),
      ],
      actions: actions(),
    };
  }

  function renderHud(): void {
    hud.render(hudState());
    hud.root.classList.toggle('dw-bag-open', bag !== null);
    overlay.className = `dw-hud dw-${look.name}`;
    const floor = currentFloor();
    const remembered = new Set(floor.remembered);
    const pet = floor.monsters.find((m) => m.pet);
    drawMinimap(hud.minimap, {
      map: floorView.mapForMinimap(),
      remembered: (x, y) => remembered.has(y * WIDTH + x),
      hero: { x: state.hero.x, z: state.hero.y },
      ...(pet ? { pet: { x: pet.x, z: pet.y } } : {}),
      ...(floor.down && remembered.has(floor.down.y * WIDTH + floor.down.x)
        ? { stairs: { x: floor.down.x, z: floor.down.y } }
        : {}),
      appearance: look.name,
    });
    if (bag) bag.render(bagModel());
  }

  // ----- the bag -----
  function bagModel(): BagModel {
    const items = state.hero.inventory;
    const selected = items[bagSelected];
    return {
      entries: items.map((item) => ({
        id: item.id,
        icon: itemIcon(item, state.appearances[item.type]),
        name: itemLabel(item),
        count: item.quantity,
        unknown: !displayName(state, item).known,
        inUse: state.hero.wielded === item.id || state.hero.worn.includes(item.id),
      })),
      selected: bagSelected,
      capacity: 52,
      labelling,
      page: selected ? itemPage(selected) : null,
    };
  }

  function itemPage(item: Item): NonNullable<BagModel['page']> {
    const shown = displayName(state, item);
    const data = BY_KEY.get(item.type);
    const cls = data?.objectClass;
    const actionsHere: BagAction[] = itemActions(state, item, shown.known);
    return {
      icon: itemIcon(item, state.appearances[item.type], true),
      name: shown.name,
      ...(shown.label ? { label: shown.label } : {}),
      note: noteFor(cls, shown.known),
      actions: actionsHere,
    };
  }

  function toggleBag(open = !bag): void {
    if (open && !bag) {
      bag = createBag(overlay, {
        select: (i) => {
          bagSelected = i;
          renderHud();
        },
        command: (c) => bagCommand(c),
        submitLabel: (text) => submitLabel(text),
      });
    } else if (!open && bag) {
      bag.remove();
      bag = null;
      labelling = false;
    }
    renderHud();
  }

  function bagCommand(rawCommand: string): void {
    const item = state.hero.inventory[bagSelected];
    if (!item) return;
    // The ice box has no plain Apply; its letter puts food in.
    const command = rawCommand === 'apply' && item.type === 'tool:ice box' ? 'iceIn' : rawCommand;
    if (command === 'engrave') {
      const offered = itemActions(state, item, true).some((a) => a.command === 'engrave');
      toggleBag(false);
      if (offered) askEngraving(item.id, `Scratch it with the ${itemLabel(item)}.`);
      else askEngraving(null, 'You will write with a finger.');
      return;
    }
    if (command === 'label') {
      labelling = true;
      renderHud();
      return;
    }
    if (ITEM_USES.has(command)) {
      const offered = itemActions(state, item, displayName(state, item).known);
      if (!offered.some((a) => a.command === command)) return;
      toggleBag(false);
      useItem(command, item);
      return;
    }
    const map: Record<string, Action['type']> = {
      quaff: 'quaff',
      read: 'read',
      eat: 'eat',
      wield: 'wield',
      wear: 'wear',
      takeOff: 'takeOff',
      drop: 'drop',
      refill: 'refill',
    };
    const type = map[command];
    if (!type) return;
    toggleBag(false);
    if (type === 'read' && choosesLanding(state, item, displayName(state, item).known)) {
      askLanding({ type: 'read', item: item.id });
      return;
    }
    queue.push({ type, item: item.id } as Action);
  }

  // ----- questions the game asks: a direction, a line of text, a place to land -----
  let aiming: { vertical: boolean; pick(dx: number, dy: number, dz: -1 | 0 | 1): void } | null =
    null;
  let landing: ((spot: { x: number; y: number } | null) => void) | null = null;
  let textPrompt: { prompt: Prompt; dismissable: boolean; cancel(): void } | null = null;
  let guardPrompt = false;
  let questionPrompt: Prompt | null = null;

  function closeQuestion(): void {
    questionPrompt?.remove();
    questionPrompt = null;
    aiming = null;
    landing = null;
    textPrompt = null;
  }

  function submitAction(action: Action): void {
    path = [];
    queue.push(action);
  }

  function askDirection(
    detail: string,
    vertical: boolean,
    make: (dx: number, dy: number, dz: -1 | 0 | 1) => Action,
  ): void {
    closeQuestion();
    const pick = (dx: number, dy: number, dz: -1 | 0 | 1) => {
      closeQuestion();
      submitAction(make(dx, dy, dz));
    };
    aiming = { vertical, pick };
    questionPrompt = openDirectionPrompt(overlay, {
      detail,
      vertical,
      pick,
      cancel: closeQuestion,
    });
  }

  function askEngraving(itemId: number | null, what: string): void {
    closeQuestion();
    const cancel = () => closeQuestion();
    const prompt = openTextPrompt(overlay, {
      title: 'Write in the dust',
      hint: `${what} Short words last longest.`,
      placeholder: 'ad aerarium',
      maxLength: 60,
      submitLabel: 'Engrave',
      dismissable: true,
      problem: (text) => (text.trim() ? null : 'Write at least a word.'),
      submit: (text) => {
        closeQuestion();
        submitAction({ type: 'engrave', item: itemId, text: text.trim() });
      },
      cancel,
    });
    questionPrompt = prompt;
    textPrompt = { prompt, dismissable: true, cancel };
  }

  /** Reading a known teleport scroll with control: pick the landing first, then read. */
  function askLanding(read: Action): void {
    closeQuestion();
    const finish = (spot: { x: number; y: number } | null) => {
      closeQuestion();
      if (spot) queue.push({ type: 'chooseTeleport', x: spot.x, y: spot.y });
      submitAction(read);
    };
    landing = finish;
    questionPrompt = openLandingPrompt(overlay, { anywhere: () => finish(null) });
  }

  /** The vault guard's question blocks every other action, so it stays until it is answered. */
  function askGuard(): void {
    closeQuestion();
    guardPrompt = true;
    const prompt = openTextPrompt(overlay, {
      title: 'A guard steps out of the wall',
      hint: '"Hold on there. Who are you?" Tell him your name.',
      placeholder: 'Your name',
      maxLength: 24,
      submitLabel: 'Answer',
      dismissable: false,
      problem: (text) => (isGuardName(text) ? null : 'Start with a letter, please.'),
      submit: (text) => {
        closeQuestion();
        guardPrompt = false;
        step({ type: 'answerGuard', name: text.trim() });
      },
      cancel: () => undefined,
    });
    questionPrompt = prompt;
    textPrompt = { prompt, dismissable: false, cancel: () => undefined };
  }

  /** Called after every turn, and once at the start, for questions the engine is waiting on. */
  function syncQuestions(): void {
    if (ended || guardPrompt || !guardWaiting(state)) return;
    queue = [];
    path = [];
    toggleBag(false);
    askGuard();
  }

  function useItem(command: string, item: Item): void {
    const name = itemLabel(item);
    switch (command) {
      case 'putOn':
        submitAction({ type: 'putOn', item: item.id });
        return;
      case 'remove':
        submitAction({ type: 'remove', item: item.id });
        return;
      case 'iceIn':
      case 'iceOut':
        submitAction({ type: 'apply', item: item.id, iceBox: iceBoxMoves(state, item, command) });
        return;
      case 'engrave':
        askEngraving(item.id, `Scratch it with the ${name}.`);
        return;
      case 'throw':
        askDirection(`Throw the ${name}`, false, (dx, dy) => ({
          type: 'throw',
          item: item.id,
          dx,
          dy,
        }));
        return;
      case 'zap':
      case 'apply': {
        const need = aimNeed(item, command);
        if (!need) {
          submitAction({ type: command, item: item.id });
          return;
        }
        askDirection(
          `${command === 'zap' ? 'Zap' : 'Use'} the ${name}`,
          need.vertical,
          (dx, dy, dz) => ({ type: command, item: item.id, dx, dy, dz }),
        );
        return;
      }
      default:
        return;
    }
  }

  function submitLabel(text: string): void {
    const item = state.hero.inventory[bagSelected];
    labelling = false;
    if (item) step({ type: 'label', objectType: item.type, text: text.trim() });
    renderHud();
  }

  // ----- turns -----
  function step(action: Action): void {
    if (ended) return;
    // The slice's last stairs lead to its end card, not to a floor that is not built yet.
    if (action.type === 'descend' && options.lastFloor === state.depth && canDescend(state)) {
      finishSlice();
      return;
    }
    const before = state;
    const result = act(options.hooks?.beforeAct?.(state) ?? state, action);
    state = result.state;
    options.hooks?.afterAct(result.events, before, state);
    play(result.events, before);
    if (state.depth !== before.depth) changeFloor();
    refreshWorld();
    renderHud();
    if (state.status === 'dead' && !ended) die();
    syncQuestions();
  }

  /**
   * Combat lands within the frame: the number rises from whoever was struck, and a heavy blow
   * (a quarter of the hero's health, or six and more) nudges the camera.
   */
  const pops = createPops(host);
  let nudge = 0;
  function feedback(event: Extract<GameEvent, { type: 'attack' }>): void {
    const struck = event.target === 'hero' ? hero.root.position : actors.positionOf(event.target);
    if (!struck) return;
    if (!event.hit) pops.pop(struck, 'miss', 'miss');
    else if (event.damage > 0)
      pops.pop(struck, String(event.damage), event.target === 'hero' ? 'taken' : 'dealt');
    const heavy =
      event.hit &&
      (event.damage >= 6 || (event.target === 'hero' && event.damage >= state.hero.hpMax / 4));
    if (heavy && !stage.reducedMotion) nudge = Math.max(nudge, 0.08);
  }

  /**
   * Something that was hiding shows itself: a mimic's box opens, a spike dropper falls. Full scares
   * lunge with a sting and a jolt; Gentle shows the creature still and quiet; reduced motion keeps
   * the sting but not the movement.
   */
  function jumpScare(monster: number): void {
    if (gentle) return;
    options.sound?.cue('jumpScare');
    if (stage.reducedMotion) return;
    actors.lunge(monster, { x: state.hero.x, y: state.hero.y });
    nudge = Math.max(nudge, 0.14);
  }

  /** What the hero's boots meet, for footsteps. */
  function surface(): string {
    const floor = currentFloor();
    const tile = floor.tiles[state.hero.y * WIDTH + state.hero.x];
    if (floor.biome === 'boilerWorks') return 'grate';
    if (floor.biome === 'catacomb') return 'stone';
    if (floor.biome === 'deepHollows') return tile === 'pool' ? 'puddle' : 'cave';
    return tile === 'corridor' ? 'brick' : 'concrete';
  }

  /** Creatures heard and first seen: the "into the light" sting plays once per creature. */
  const seenOnce = new Set<number>();
  function soundTurn(events: readonly GameEvent[], before: GameState): void {
    const sound = options.sound;
    if (!sound) return;
    const floor = currentFloor();
    for (const event of events) {
      const id =
        'monster' in event && typeof event.monster === 'number'
          ? event.monster
          : 'attacker' in event && typeof event.attacker === 'number'
            ? event.attacker
            : null;
      const monster = id === null ? undefined : monsterById(id);
      sound.event(event, {
        surface: surface(),
        ...(monster
          ? {
              heroDistance: Math.hypot(monster.x - state.hero.x, monster.y - state.hero.y),
              monsterKind: monster.kind,
              isPet: Boolean(monster.pet),
            }
          : {}),
      });
      if (event.type === 'levelUp') sound.cue('levelUp');
      if (event.type === 'oil' && (event.state === 'low' || event.state === 'flickering'))
        sound.cue('lowOil');
      if (event.type === 'hunger' && (event.state === 'hungry' || event.state === 'weak'))
        sound.cue('hungry');
      if (
        (event.type === 'quaffed' || event.type === 'read' || event.type === 'zapped') &&
        event.identified
      )
        sound.cue('reveal');
      if (event.type === 'amuletTaken') sound.cue('amulet');
    }
    const { visible } = knowledge();
    for (const m of floor.monsters) {
      if (m.pet || seenOnce.has(m.id) || !visible.has(m.y * WIDTH + m.x)) continue;
      seenOnce.add(m.id);
      // Gentle scares keep the sight of a creature but drop the sting that marks it.
      if (!gentle && Math.max(Math.abs(m.x - state.hero.x), Math.abs(m.y - state.hero.y)) >= 2)
        sound.cue('intoTheLight');
    }
    const pet = floor.monsters.find((m) => m.pet);
    sound.setPet(
      pet?.pet?.species ?? null,
      Boolean(pet && Math.max(Math.abs(pet.x - state.hero.x), Math.abs(pet.y - state.hero.y)) <= 3),
    );
    sound.setState({
      oil: state.hero.oil / 1000,
      health: state.hero.hp / Math.max(1, state.hero.hpMax),
    });
    if (state.depth !== before.depth) sound.setPlace(floor.biome, floor.layout === 'sanctum');
  }

  function play(events: readonly GameEvent[], before: GameState): void {
    const hpBefore = before.hero.hp;
    wordingBefore = before;
    soundTurn(events, before);
    for (const event of events) {
      const line = wordEvent(event, words, state.turn);
      if (line) log.push(line);
      switch (event.type) {
        case 'heroMoved':
          // Tile to tile, from where the move began: a body running late must never cut a corner
          // through a wall (and carry the lantern into the masonry).
          heroFrom = new THREE.Vector3(event.from.x, 0, event.from.y);
          heroTarget.set(event.to.x, 0, event.to.y);
          heroT = 0;
          animating = Math.max(animating, stepSeconds);
          hero.root.rotation.y = Math.atan2(event.to.x - event.from.x, event.to.y - event.from.y);
          break;
        case 'monsterMoved':
          actors.move(event.monster, event.from, event.to, stage.reducedMotion ? 0 : stepSeconds);
          break;
        case 'attack':
          if (typeof event.attacker === 'number') {
            const target =
              event.target === 'hero'
                ? { x: state.hero.x, y: state.hero.y }
                : (currentFloor().monsters.find((m) => m.id === event.target) ?? { x: 0, y: 0 });
            actors.lunge(event.attacker, target);
          }
          if (typeof event.target === 'number' && event.hit) actors.flinch(event.target);
          if (event.attacker === 'hero') hero.pose.brace = 1;
          feedback(event);
          animating = Math.max(animating, 0.22);
          break;
        case 'disguiseRevealed':
        case 'hiddenRevealed':
          jumpScare(event.monster);
          break;
        case 'killed':
          actors.defeat(event.monster);
          break;
        case 'doorOpened':
          floorView.openDoor(event.at.y * WIDTH + event.at.x);
          break;
        case 'found':
          floorView.rebuildTiles();
          break;
        case 'amuletTaken':
          amuletFloor = state.depth;
          amuletMoment();
          break;
        case 'escaped':
          window.setTimeout(() => escapeCard(event.withAmulet), stage.reducedMotion ? 100 : 900);
          break;
        case 'quaffed': {
          const appearance = POTION_APPEARANCES.find(
            (a) => a.key === before.appearances[event.item.type],
          );
          washColour.set(appearance?.liquid ?? '#7fd0b8');
          startDrinking(appearance?.shape ?? 'round', washColour.getHex());
          animating = Math.max(animating, 0.9);
          break;
        }
        default:
          break;
      }
    }
    if (state.hero.hp < hpBefore) path = [];
    while (log.length > 40) log.shift();
  }

  /** Has the next floor's walls and ground painted before the hero gets there. */
  function prepareFloorBelow(): void {
    if (state.depth >= state.floorCount) return;
    const { wall, floor } = BIOME_ROOMS[biomeForFloor(state.depth + 1, state.floorCount)];
    workAhead(() => {
      wall();
      floor();
    });
  }

  function changeFloor(): void {
    floorView.dispose();
    actors.clear();
    floorView = buildFloorView(stage, currentFloor());
    applyLook();
    heroTarget.set(state.hero.x, 0, state.hero.y);
    hero.root.position.copy(heroTarget);
    // Arriving, the hero turns from the ladder to face the new floor (and the camera).
    hero.root.rotation.y = 0.3;
    heroT = 1;
    rig.snap();
    stage.invalidateShadows();
    prepareFloorBelow();
  }

  function die(): void {
    ended = true;
    path = [];
    queue = [];
    const killer = causeOfDeath(state.death?.by ?? 'other');
    const score = scoreOf(state);
    window.setTimeout(
      () => {
        hud.root.remove();
        overlay.remove();
        const result = finish({ outcome: 'loss', depth: state.depth, score });
        renderTombstone(host, {
          appearance: look.name,
          look: heroLook,
          name: state.hero.name,
          role: ROLE_NAMES[state.hero.role],
          level: state.hero.level,
          pet: options.petName ?? 'Kopi',
          deathLine: `${state.hero.name} fell on floor ${state.depth} to ${killer}.`,
          epitaph: EPITAPHS[state.turn % EPITAPHS.length]!,
          floor: state.depth,
          floors: state.floorCount,
          turns: state.turn,
          score,
          badges: badgesOf(state),
          ...cardExtras(result),
        });
        wireResults(result);
      },
      stage.reducedMotion ? 200 : 1400,
    );
  }

  /**
   * The Amulet moment: as it is lifted, the sanctum's otherworldly light dies over two seconds,
   * the camera draws in, a dark violet breath passes over the room, and only the lantern is left.
   */
  let amuletFloor: number | undefined;
  let amuletTime = -1;
  let heldAmulet: THREE.Object3D | null = null;
  function amuletMoment(): void {
    amuletTime = 0;
    // The hero turns to us and lifts the Amulet to look at it, as the light it fed goes out.
    heldAmulet = itemModel('amulet:amulet of Yendor');
    heldAmulet.position.set(0, -0.06, 0.05);
    heldAmulet.scale.setScalar(1.3);
    hero.rightHand.add(heldAmulet);
    animating = Math.max(animating, stage.reducedMotion ? 0.2 : 2.4);
  }
  function updateAmulet(dt: number, reduced: boolean): void {
    if (amuletTime < 0) return;
    amuletTime += reduced ? dt * 4 : dt;
    const t = Math.min(1, amuletTime / 2.2);
    floorView.sanctum?.quench(t);
    rig.zoomGoal = amuletTime < 3 ? -0.35 : 0;
    stage.post.setWash(
      washColour.setHex(0x3a1a6a),
      Math.sin(Math.min(1, amuletTime / 2.4) * Math.PI) * 0.35,
    );
    const lift = Math.min(1, amuletTime / 0.5) * Math.max(0, Math.min(1, (3.2 - amuletTime) / 0.6));
    hero.pose.drink = lift * 0.75;
    const turn = Math.atan2(
      Math.sin(0.2 - hero.root.rotation.y),
      Math.cos(0.2 - hero.root.rotation.y),
    );
    hero.root.rotation.y += turn * (reduced ? 1 : Math.min(1, dt * 4));
    if (amuletTime > 3.2) {
      amuletTime = -1;
      hero.pose.drink = 0;
      if (heldAmulet) hero.rightHand.remove(heldAmulet);
      heldAmulet = null;
      stage.post.setWash(washColour, 0);
    }
  }

  /** Out alive: the results card of a run that ends in daylight. */
  function escapeCard(withAmulet: boolean): void {
    if (ended) return;
    ended = true;
    path = [];
    queue = [];
    const score = scoreOf(state);
    hud.root.remove();
    overlay.remove();
    const pet = state.floors[state.depth]?.monsters.find((m) => m.pet);
    const result = finish({
      outcome: withAmulet ? 'win' : 'complete',
      depth: state.depth,
      score,
    });
    renderEscapeCard(host, {
      appearance: look.name,
      name: state.hero.name,
      pet: options.petName ?? 'Kopi',
      petAlive: Boolean(pet),
      withAmulet,
      deepest: Math.max(...Object.keys(state.floors).map(Number)),
      floors: state.floorCount,
      turns: state.turn,
      score,
      badges: badgesOf(state),
      ...cardExtras(result),
    });
    wireResults(result);
  }

  function finishSlice(): void {
    ended = true;
    path = [];
    queue = [];
    if (options.onLastStairs) {
      options.onLastStairs();
      return;
    }
    const score = scoreOf(state);
    hud.root.remove();
    overlay.remove();
    renderSliceEnd(host, {
      appearance: look.name,
      floor: state.depth,
      name: state.hero.name,
      pet: options.petName ?? 'Kopi',
      turns: state.turn,
      score,
    });
    wireResults(finish({ outcome: 'complete', depth: state.depth, score }));
  }

  let receipt: ResultReceipt | null = null;

  /** Reports the end to the Hall once and keeps its receipt for the card. */
  function finish(core: Pick<RunResult, 'outcome' | 'depth' | 'score'>): RunResult {
    const result: RunResult = {
      ...core,
      turns: state.turn,
      state,
      ...(amuletFloor ? { amuletFloor } : {}),
    };
    receipt = options.onEnd(result) ?? null;
    return result;
  }

  /** What the Hall added to the results: its receipt line and, on a Daily, the share preview. */
  function cardExtras(result: RunResult): { receipt: string; share?: string } {
    const line = receiptLine(receipt, options.packageTitle ?? ((id) => id));
    const preview = options.share ? composeShare(options.share.inputFor(result)) : undefined;
    return { receipt: line, ...(preview ? { share: preview } : {}) };
  }

  function wireResults(result: RunResult): void {
    const results = host.querySelector<HTMLElement>('.dw-results');
    resultsShownAt = performance.now();
    results?.querySelector<HTMLButtonElement>('.dw-primary')?.focus();
    results?.addEventListener('click', (event) => {
      const go = (event.target as HTMLElement).closest<HTMLElement>('[data-go]')?.dataset.go;
      if (go === 'again' || go === 'menu' || go === 'hall') options.onNavigate(go);
      if (go === 'share' && options.share) {
        const button = results?.querySelector<HTMLButtonElement>('[data-go="share"]');
        void options.share.send(options.share.inputFor(result)).then((outcome) => {
          if (button) button.textContent = SHARE_LABELS[outcome];
        });
      }
    });
  }

  // ----- drinking: the bottle in hand, the head back, the room washed in its colour -----
  let drinkTime = -1;
  let heldBottle: Potion | null = null;
  function startDrinking(shape: BottleShape, colour: number): void {
    if (heldBottle) hero.rightHand.remove(heldBottle.root);
    heldBottle = potionBottle(shape, colour, 2.2, false);
    heldBottle.root.position.set(0, -0.05, 0.03);
    heldBottle.root.rotation.set(1.9, 0, -0.3);
    heldBottle.root.scale.setScalar(0.85);
    hero.rightHand.add(heldBottle.root);
    drinkTime = 0;
  }
  /** Rises fast, holds while the bottle is up, then fades: about two seconds in all. */
  function drinkEnvelope(t: number): number {
    if (t < 0.15) return t / 0.15;
    if (t < 0.9) return 1;
    return Math.max(0, 1 - (t - 0.9) / 1.1);
  }
  function updateDrinking(dt: number, reduced: boolean): void {
    if (drinkTime < 0) return;
    drinkTime += reduced ? dt * 3 : dt;
    const k = drinkEnvelope(drinkTime);
    hero.pose.drink = Math.min(1, k * 1.2);
    stage.post.setWash(washColour, k * (look.name === 'night' ? 0.24 : 0.15));
    if (heldBottle && drinkTime > 1.1) {
      hero.rightHand.remove(heldBottle.root);
      heldBottle = null;
    }
    if (k <= 0 && drinkTime > 1) drinkTime = -1;
  }

  // ----- input -----
  function onKey(event: KeyboardEvent): void {
    if (paused) return;
    if (ended) {
      if (!host.querySelector('.dw-results')) return;
      if (event.repeat || performance.now() - resultsShownAt < RESULTS_KEY_GUARD_MS) return;
      if (event.key === 'r' || event.key === 'R') options.onNavigate('again');
      if (event.key === 'h' || event.key === 'H') options.onNavigate('hall');
      return;
    }
    if (aiming) {
      aimKey(event);
      return;
    }
    if (landing) {
      if (event.key === 'Escape') {
        event.preventDefault();
        landing(null);
      }
      return;
    }
    if (textPrompt) {
      // The field has the focus; only Escape is ours, and never for the guard's question.
      if (event.key === 'Escape' && textPrompt.dismissable) {
        event.preventDefault();
        textPrompt.cancel();
      }
      return;
    }
    if (labelling) {
      if (event.key === 'Escape') {
        labelling = false;
        renderHud();
        event.preventDefault();
      }
      return;
    }
    if (bag) {
      if (event.key === 'Escape' || event.key === 'i') {
        toggleBag(false);
        event.preventDefault();
        return;
      }
      const count = state.hero.inventory.length;
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown')
        bagSelected = Math.min(count - 1, bagSelected + (event.key === 'ArrowDown' ? 4 : 1));
      else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp')
        bagSelected = Math.max(0, bagSelected - (event.key === 'ArrowUp' ? 4 : 1));
      else if (/^[1-9]$/.test(event.key)) bagSelected = Math.min(count - 1, Number(event.key) - 1);
      else {
        const command = BAG_KEYS[event.key];
        if (command) bagCommand(command);
        else return;
      }
      event.preventDefault();
      renderHud();
      return;
    }
    const direction = directionOf(event);
    if (direction) {
      event.preventDefault();
      path = [];
      queue.push({ type: 'move', dx: direction[0], dy: direction[1] });
      return;
    }
    const command = KEYMAP[event.key];
    if (!command) return;
    event.preventDefault();
    runKeyCommand(command);
  }

  /** What a key does outside the bag; the HUD's buttons do the same through here. */
  function runKeyCommand(command: KeyCommand): void {
    if ('action' in command) {
      submitAction(command.action);
      return;
    }
    if ('engrave' in command) {
      askEngraving(null, 'You will write with a finger.');
      return;
    }
    toggleBag(true);
    if (command.bag !== 'open') {
      const wanted = command.bag;
      const index = state.hero.inventory.findIndex((item) => matchesFocus(item, wanted));
      if (index >= 0) bagSelected = index;
    }
    renderHud();
  }

  function matchesFocus(item: Item, focus: Exclude<BagFocus, 'open'>): boolean {
    if (focus === 'oil') return item.type === 'tool:flask of oil';
    if (focus === 'tool')
      return BY_KEY.get(item.type)?.objectClass === 'tool' && item.type !== 'tool:flask of oil';
    if (focus === 'ring' || focus === 'worn-ring')
      return (
        BY_KEY.get(item.type)?.objectClass === 'ring' &&
        isRingWorn(state.hero, item.id) === (focus === 'worn-ring')
      );
    return BY_KEY.get(item.type)?.objectClass === focus;
  }

  function aimKey(event: KeyboardEvent): void {
    if (!aiming) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      closeQuestion();
      return;
    }
    const direction = directionOf(event);
    if (direction) {
      event.preventDefault();
      aiming.pick(direction[0], direction[1], 0);
    } else if (aiming.vertical && (event.key === '<' || event.key === '>')) {
      event.preventDefault();
      aiming.pick(0, 0, event.key === '<' ? -1 : 1);
    }
  }

  /** The HUD's action buttons and bag slots, which work like their keys. */
  function onHudClick(event: MouseEvent): void {
    if (paused || ended || aiming || landing || textPrompt) return;
    const target = (event.target as HTMLElement).closest<HTMLElement>('[data-command],[data-slot]');
    if (!target) return;
    const { command, slot } = target.dataset;
    if (slot !== undefined) {
      if (!bag) toggleBag(true);
      bagSelected = Number(slot);
      renderHud();
      return;
    }
    if (command === 'bag') {
      toggleBag();
      return;
    }
    const keyCommand = command ? HUD_COMMANDS[command] : undefined;
    if (!keyCommand) return;
    toggleBag(false);
    runKeyCommand(keyCommand);
  }

  const raycaster = new THREE.Raycaster();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const pointer = new THREE.Vector2();
  const hit = new THREE.Vector3();
  function tileUnder(event: PointerEvent): { x: number; y: number } | null {
    const rect = stage.canvas.getBoundingClientRect();
    pointer.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
    raycaster.setFromCamera(pointer, stage.camera);
    if (!raycaster.ray.intersectPlane(ground, hit)) return null;
    return { x: Math.round(hit.x), y: Math.round(hit.z) };
  }
  function onPointer(event: PointerEvent): void {
    if (paused || ended || event.button !== 0) return;
    if (aiming || landing) {
      const aimed = tileUnder(event);
      if (aimed) answerWithTile(aimed);
      return;
    }
    if (bag || textPrompt) return;
    const tile = tileUnder(event);
    if (tile) walkTo(tile.x, tile.y);
  }

  /** A click while a question is open: a direction along a line, or a remembered landing. */
  function answerWithTile(tile: { x: number; y: number }): void {
    if (aiming) {
      const direction = directionToward(state.hero, tile);
      if (direction) aiming.pick(direction[0], direction[1], 0);
      return;
    }
    if (landing && currentFloor().remembered.includes(tile.y * WIDTH + tile.x)) landing(tile);
  }

  function walkTo(x: number, y: number): void {
    const dx = x - state.hero.x;
    const dy = y - state.hero.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) === 1) {
      queue.push({ type: 'move', dx, dy });
      return;
    }
    path = findPath(state, { x, y });
  }

  function seenMonsters(): Set<number> {
    const { visible } = knowledge();
    return new Set(
      currentFloor()
        .monsters.filter((m) => !m.pet && visible.has(m.y * WIDTH + m.x))
        .map((m) => m.id),
    );
  }

  /** Auto-walk takes the next step unless something new is in sight or underfoot. */
  function continueWalk(): void {
    const next = path.shift();
    if (!next) return;
    const seenBefore = seenMonsters();
    step({ type: 'move', dx: next.x - state.hero.x, dy: next.y - state.hero.y });
    const seenAfter = seenMonsters();
    const newcomer = [...seenAfter].some((id) => !seenBefore.has(id));
    const underfoot = itemsAt(currentFloor(), { x: state.hero.x, y: state.hero.y }).length > 0;
    if (newcomer || underfoot || state.hero.x !== next.x || state.hero.y !== next.y) path = [];
  }

  // Capture, so the bag and the label field see Escape before the Hall's pause does.
  window.addEventListener('keydown', onKey, true);
  stage.canvas.addEventListener('pointerdown', onPointer);
  hud.root.addEventListener('click', onHudClick);
  syncQuestions();

  const stopFrames = stage.onFrame((time, dt) => {
    // A tick of no time still settles the lights and the camera while the run waits to begin.
    if (paused && dt > 0) return;
    const reduced = stage.reducedMotion;
    animating = Math.max(0, animating - dt);
    if (animating <= 0 && !ended) {
      const action = queue.shift();
      if (action) step(action);
      else if (path.length > 0) continueWalk();
    }
    if (heroT < 1) {
      heroT = reduced ? 1 : Math.min(1, heroT + dt / stepSeconds);
      const k = heroT * heroT * (3 - 2 * heroT);
      hero.root.position.lerpVectors(heroFrom, heroTarget, k);
      hero.pose.walk = 1;
    } else hero.pose.walk = Math.max(0, hero.pose.walk - dt * 6);
    hero.pose.brace = Math.max(0, hero.pose.brace - dt * 3);
    hero.update(time, dt, reduced);
    hero.lantern.light.getWorldPosition(lanternWorld);
    actors.update(time, dt, reduced, lanternWorld);
    floorView.update(time, dt, lanternWorld, hero.lantern.light.distance, hero.root.position);
    rig.target.copy(hero.root.position);
    keepTheHeroLit();
    faceTheSubject(dt, reduced);
    // With the bag open the image slides left, so the hero stands clear of the drawer.
    const slide = bag ? 9 : 0;
    // Looking into the bag, the hero turns towards the camera, so the face is there for the moment.
    if (bag && heroT >= 1) {
      const turn = Math.atan2(
        Math.sin(0.35 - hero.root.rotation.y),
        Math.cos(0.35 - hero.root.rotation.y),
      );
      hero.root.rotation.y += turn * (reduced ? 1 : Math.min(1, dt * 5));
    }
    if (Math.abs(stage.camera.filmOffset - slide) > 0.01) {
      stage.camera.filmOffset +=
        (slide - stage.camera.filmOffset) * (reduced ? 1 : Math.min(1, dt * 6));
      stage.camera.updateProjectionMatrix();
    }
    rig.update(time, dt, reduced);
    if (nudge > 0.001) {
      stage.camera.position.x += Math.sin(time * 61) * nudge;
      stage.camera.position.y += Math.cos(time * 47) * nudge * 0.6;
      nudge *= Math.exp(-dt * 14);
    }
    pops.update(dt, stage.camera, reduced);
    updateDrinking(dt, reduced);
    updateAmulet(dt, reduced);
  });

  refreshWorld();
  renderHud();
  options.sound?.setPlace(currentFloor().biome, currentFloor().layout === 'sanctum');

  return {
    perform: (action) => queue.push(action),
    walkTo,
    state: () => state,
    busy: () => queue.length > 0 || path.length > 0 || animating > 0,
    toggleBag: (open) => toggleBag(open),
    setLook(next) {
      look = next;
      applyLook();
      hero.lantern.setStrength(next.lantern.intensity, next.lantern.reach);
      hero.lantern.light.color.setHex(next.lantern.colour);
      renderHud();
    },
    setPace(seconds) {
      stepSeconds = seconds;
    },
    setGentle(value) {
      gentle = value;
    },
    setPaused(value) {
      paused = value;
      if (!paused) prepareFloorBelow();
    },
    dispose() {
      stopFrames();
      stage.camera.filmOffset = 0;
      stage.camera.updateProjectionMatrix();
      window.removeEventListener('keydown', onKey, true);
      stage.canvas.removeEventListener('pointerdown', onPointer);
      floorView.dispose();
      actors.clear();
      pops.clear();
      stage.scene.remove(hero.root);
      hud.root.remove();
      overlay.remove();
      host.querySelector('.dw-results')?.remove();
    },
  };
}

const ROLE_NAMES: Record<Role, string> = {
  tourist: 'Tourist',
  caver: 'Caver',
  brawler: 'Brawler',
  knight: 'Knight',
  hunter: 'Hunter',
  mage: 'Mage',
};

const EPITAPHS = [
  'The lantern was still lit. So was the stubbornness.',
  'Went down to look. Looked very hard.',
  'Kept the dog fed and the flame trimmed. Mostly.',
  'Brave, curious, and a little too close to the dark.',
];

/** Item commands that need more than a plain queued action: a direction, a field, a choice. */
const ITEM_USES = new Set([
  'zap',
  'putOn',
  'remove',
  'apply',
  'iceIn',
  'iceOut',
  'engrave',
  'throw',
]);

const BAG_KEYS: Record<string, string> = {
  z: 'zap',
  P: 'putOn',
  R: 'remove',
  a: 'apply',
  A: 'iceOut',
  t: 'throw',
  E: 'engrave',
  q: 'quaff',
  r: 'read',
  e: 'eat',
  w: 'wield',
  W: 'wear',
  T: 'takeOff',
  d: 'drop',
  f: 'refill',
  '#': 'label',
};

function noteFor(objectClass: string | undefined, known: boolean): string {
  if (!known) {
    if (objectClass === 'potion')
      return 'You do not know what this is yet. Drinking it is one way to find out.';
    if (objectClass === 'scroll') return 'The words mean nothing to you. Reading them aloud might.';
    return 'You do not know what this does yet.';
  }
  if (objectClass === 'food') return 'Food. It keeps the hunger away for a while.';
  if (objectClass === 'weapon') return 'Something to hold between you and the dark.';
  if (objectClass === 'armour') return 'It will take some of the bites meant for you.';
  return 'You know what this is.';
}

function badgesOf(state: GameState): string[] {
  const badges: string[] = [];
  if (state.depth >= 2) badges.push('First steps');
  if (Object.values(state.discoveries).some((d) => d.known)) badges.push('Bottle reader');
  return badges;
}
