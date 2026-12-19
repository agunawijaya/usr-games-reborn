import { Color, Group, Vector3 } from 'three';
import { createRng } from '@usr-games/kit';
import { PaperStock } from '../paper/materials';
import { AIR, type Appearance, type PageKind } from '../paper/palette';
import { buildCave } from '../scenes/cave';
import { buildGrate } from '../scenes/grate';
import { buildHall } from '../scenes/hall';
import { buildRoad } from '../scenes/road';
import type { RoomScene } from '../scenes/room';
import { CameraRig } from '../stage/camera';
import { Lighting } from '../stage/lighting';
import { Pages } from '../stage/pages';
import { Stage } from '../stage/stage';
import { parseCommand, WORKING_COMMANDS, type Command } from '../story/commands';
import { createWorld, EXITS, type Direction, type RoomId } from '../story/world';
import { Bag, PreviewPanel, Washes, type PreviewToggles } from '../ui/overlays';
import { lookRoot } from '../ui/look-root';
import { TextPage } from '../ui/page';
import { clamp01, springUp } from '../paper/hinge';
import { Director, type Cue } from './act';
import { ambushAct, DwarfStand } from './ambush';
import { AxeView, dropAct, screenPointInWorld, takeAct, type CarryContext } from './carry';
import { crossfadeAct, openingAct, travelAct, type PlacedRoom, type Scenery } from './travel';

/**
 * The pop-up book: the stage, the four rooms laid out on their pages, the story's state, and the
 * page of text beside it. Commands arrive from the text page; each becomes an act on the director.
 */

/** Where each room lies in the book. The grate and the cave share a spot on different pages. */
const ROOM_ORIGINS: Record<RoomId, Vector3> = {
  road: new Vector3(0, 0, 0),
  grate: new Vector3(0, 0, 30),
  cave: new Vector3(0, 0, 30),
  hall: new Vector3(-38, 0, 30),
};

const NOT_HERE = 'Not in this preview.';
const AXE_HERE = 'A small axe lies here.';
/** Seconds after a room starts rising when an object in it stands up: after the walls, before creatures. */
const OBJECT_RISE_AT = 0.5;
/** Distance in front of the lens where the bag's mouth is, for things flying into it. */
const BAG_DEPTH = 3.2;

export interface BookOptions {
  appearance: Appearance;
  reducedMotion: boolean;
}

export class Book implements Scenery {
  readonly stage: Stage;
  readonly rig: CameraRig;
  readonly pages: Pages;
  readonly text: TextPage;
  private readonly stock = new PaperStock();
  private readonly lighting: Lighting;
  private readonly director = new Director();
  private readonly world = createWorld();
  private readonly rooms: Record<RoomId, PlacedRoom>;
  private readonly worlds: Record<PageKind, Group> = { surface: new Group(), cave: new Group() };
  private readonly axe: AxeView;
  private readonly dwarf: DwarfStand;
  private readonly bag = new Bag();
  private readonly washes = new Washes();
  readonly panel: PreviewPanel;
  private toggles: PreviewToggles;
  private page: PageKind = 'surface';

  constructor(stageHost: HTMLElement, pageHost: HTMLElement, options: BookOptions) {
    this.toggles = {
      hit: false,
      lowLamp: false,
      dark: options.appearance === 'dark',
      reducedMotion: options.reducedMotion,
    };
    this.stage = new Stage(stageHost);
    this.rig = new CameraRig(this.stage.camera);
    this.lighting = new Lighting(this.stage.scene);
    this.pages = new Pages(this.stock);
    this.stage.scene.add(this.pages.group, this.worlds.surface, this.worlds.cave);

    const rng = createRng('colossal-cave-preview');
    const scenes: Record<RoomId, RoomScene> = {
      road: buildRoad(this.stock, rng),
      grate: buildGrate(this.stock, rng),
      cave: buildCave(this.stock, rng),
      hall: buildHall(this.stock, rng),
    };
    this.rooms = Object.fromEntries(
      (Object.keys(scenes) as RoomId[]).map((id) => {
        const scene = scenes[id];
        scene.group.position.copy(ROOM_ORIGINS[id]);
        scene.group.visible = false;
        this.worlds[scene.page].add(scene.group);
        return [id, { scene, origin: ROOM_ORIGINS[id] }];
      }),
    ) as Record<RoomId, PlacedRoom>;
    this.axe = new AxeView(this.stock, rng);
    this.dwarf = new DwarfStand(this.stock, rng, this.rooms.cave);

    this.text = new TextPage({ onCommand: (text) => this.command(text) });
    pageHost.append(this.text.element);
    this.panel = new PreviewPanel(this.toggles, {
      onReplay: () => this.replay(),
      onToggle: (name, on) => this.toggle(name, on),
    });
    stageHost.append(
      this.bag.element,
      this.washes.hurt,
      this.washes.fade,
      this.washes.skipHint,
      this.panel.element,
    );
    this.listenForSkips(stageHost);

    this.applyAppearance();
    this.showPage('surface');
    this.stage.onFrame((now) => this.frame(now));
  }

  /** Opens the book on the first room. */
  open(): void {
    this.warmUp();
    const room = this.here();
    this.lighting.follow(room.origin);
    this.play(this.toggles.reducedMotion ? crossfadeAct(this, null, room) : openingAct(this, room));
    this.refreshChips();
    this.stage.start();
  }

  /**
   * Compiles every material under each lighting the book uses (day, night and the lamp), so no
   * room stutters the first time it opens. Everything is stood up for the compile, then folded
   * away again.
   */
  private warmUp(): void {
    const rooms = Object.values(this.rooms);
    for (const room of rooms) {
      room.scene.group.visible = true;
      room.scene.popup.rise(Infinity);
    }
    this.axe.rest(this.rooms.cave, this.rooms.cave.scene.spots['axe-landing']!, 'lying', 1);
    this.dwarf.base.visible = true;
    this.dwarf.hinge.rotation.x = 0;
    this.worlds.surface.visible = this.worlds.cave.visible = true;
    for (const [page, appearance] of [
      ['surface', 'light'],
      ['surface', 'dark'],
      ['cave', 'light'],
    ] as const) {
      this.lighting.set(page, appearance);
      this.stage.renderer.compile(this.stage.scene, this.stage.camera);
    }
    for (const room of rooms) {
      room.scene.popup.rise(-1);
      room.scene.group.visible = false;
    }
    this.axe.hide();
    this.dwarf.reset();
    this.showPage(this.page);
  }

  // --- Commands --------------------------------------------------------------------------------

  command(input: string): void {
    const command = parseCommand(input);
    if (command.verb === 'empty') return;
    // A new command finishes whatever is still moving, so the book never lags behind the reader.
    this.director.skipAll(this.stage.clock.now);
    this.text.say(input.trim(), 'echo');
    this.perform(command);
    this.refreshChips();
  }

  private perform(command: Command): void {
    switch (command.verb) {
      case 'go':
        return this.go(command.direction);
      case 'take':
        return this.take();
      case 'drop':
        return this.drop();
      case 'look':
        return this.look();
      default:
        this.text.say(NOT_HERE);
    }
  }

  private go(direction: Direction): void {
    const from = this.here();
    const destination = this.world.move(direction);
    if (!destination) {
      this.text.say(NOT_HERE);
      return;
    }
    const to = this.rooms[destination];
    this.lighting.follow(to.origin);
    this.play(
      this.toggles.reducedMotion
        ? crossfadeAct(this, from, to)
        : travelAct(this, from, to, direction),
    );
    if (destination === 'cave' && !this.world.state().dwarfHasThrown)
      this.play(() => this.ambush());
  }

  private take(): void {
    const result = this.world.take('axe');
    if (!result.ok) {
      this.text.say(
        result.reason === 'already-carried' ? 'You already have it.' : 'There is no axe here.',
      );
      return;
    }
    this.text.say('Taken.');
    this.play(takeAct(this.carry(), this.axe));
  }

  private drop(): void {
    const result = this.world.drop('axe');
    if (!result.ok) {
      this.text.say('You are not carrying it.');
      return;
    }
    this.text.say('Dropped.');
    const room = this.rooms[result.to.room];
    this.play(dropAct(this.carry(), this.axe, room, room.scene.spots[result.to.spot]!));
  }

  private look(): void {
    const room = this.here();
    this.text.openRoom(room.scene.title, [
      ...room.scene.lines,
      ...this.extraLines(room).map((line) => line.text),
    ]);
    this.text.revealAll();
  }

  /** Replays the current room from a blank page, and the dwarf's ambush in the cave. */
  private replay(): void {
    this.director.skipAll(this.stage.clock.now);
    const room = this.here();
    room.scene.popup.rise(0);
    this.axe.raise(0);
    this.play(this.toggles.reducedMotion ? crossfadeAct(this, null, room) : openingAct(this, room));
    if (room.scene.id === 'cave' && this.world.carried().length === 0)
      this.play(() => this.ambush());
    this.refreshChips();
  }

  private ambush() {
    return ambushAct(
      {
        scene: this.stage.scene,
        camera: this.stage.camera,
        rig: this.rig,
        text: this.text,
        now: () => this.stage.clock.now,
        hit: () => this.toggles.hit,
        reducedMotion: () => this.toggles.reducedMotion,
        flashHurt: () => this.washes.flashHurt(),
        axeLanded: () => {
          this.world.markDwarfThrow();
          this.refreshChips();
        },
      },
      this.stock,
      this.rooms.cave,
      this.dwarf,
      this.axe,
    );
  }

  private refreshChips(): void {
    const state = this.world.state();
    const exits = Object.keys(EXITS[state.room]).map((direction) => `go ${direction}`);
    const axeHere = this.world.objectsIn(state.room).length > 0;
    const carrying = this.world.carried().length > 0;
    const offered = WORKING_COMMANDS.filter(
      (command) =>
        exits.includes(command) ||
        (command === 'take axe' && axeHere) ||
        (command === 'drop axe' && carrying) ||
        command === 'look',
    );
    this.text.setChips(offered);
  }

  // --- Scenery, for the acts -------------------------------------------------------------------

  showPage(page: PageKind): void {
    this.page = page;
    this.pages.show(page);
    this.worlds.surface.visible = page === 'surface';
    this.worlds.cave.visible = page === 'cave';
    this.lighting.set(page, this.appearance());
    const air = AIR[page][this.appearance()];
    this.stage.setAir(air.background, air.fog);
  }

  blendAir(from: PageKind, to: PageKind, u: number): void {
    // Both pages are drawn during a turn: the leaf on the surface, the room rising on the cave page.
    this.worlds[from].visible = u < 0.5;
    this.worlds[to].visible = true;
    const a = AIR[from][this.appearance()];
    const b = AIR[to][this.appearance()];
    const background = new Color(a.background).lerp(new Color(b.background), u);
    const fog = new Color(a.fog).lerp(new Color(b.fog), u);
    this.stage.setAir(background.getHex(), fog.getHex());
  }

  roomRising(room: PlacedRoom, t: number): void {
    if (this.axe.room === room) this.axe.raise(springUp(clamp01((t - OBJECT_RISE_AT) / 0.4)));
  }

  extraLines(room: PlacedRoom): { text: string; at: number }[] {
    this.restAxeIfHere(room);
    return this.axe.room === room ? [{ text: AXE_HERE, at: OBJECT_RISE_AT }] : [];
  }

  // --- Toggles and appearance ------------------------------------------------------------------

  setAppearance(appearance: Appearance): void {
    this.toggles = { ...this.toggles, dark: appearance === 'dark' };
    this.panel.set('dark', appearance === 'dark');
    this.applyAppearance();
  }

  private toggle(name: keyof PreviewToggles, on: boolean): void {
    this.toggles = { ...this.toggles, [name]: on };
    if (name === 'dark') this.applyAppearance();
    if (name === 'lowLamp') this.lighting.setLow(on);
  }

  setToggle(name: keyof PreviewToggles, on: boolean): void {
    this.panel.set(name, on);
    this.toggle(name, on);
  }

  private appearance(): Appearance {
    return this.toggles.dark ? 'dark' : 'light';
  }

  private applyAppearance(): void {
    const appearance = this.appearance();
    lookRoot().dataset.look = appearance;
    this.stock.setAppearance(appearance);
    for (const room of Object.values(this.rooms)) room.scene.setAppearance?.(appearance);
    this.showPage(this.page);
  }

  // --- Frame loop and skipping -----------------------------------------------------------------

  private frame(now: number): void {
    this.director.frame(now);
    for (const room of Object.values(this.rooms)) {
      if (room.scene.group.visible) room.scene.animate?.(now, this.toggles.reducedMotion);
    }
    this.rig.apply(now);
    this.lighting.update(now, this.rig.current, this.toggles.reducedMotion);
    this.washes.showSkip(this.director.busy);
    this.panel.showFps(this.stage.fps);
  }

  private listenForSkips(stageHost: HTMLElement): void {
    const skip = () => {
      if (this.director.busy) this.director.skipAll(this.stage.clock.now);
    };
    stageHost.addEventListener('pointerdown', (event) => {
      if (!(event.target as HTMLElement).closest('button')) skip();
    });
    window.addEventListener('keydown', (event) => {
      // Enter belongs to the command line: it sends a command, which skips by itself.
      if (event.key !== 'Enter') skip();
    });
  }

  private play(cue: Cue): void {
    this.director.play(cue, this.stage.clock.now);
  }

  private here(): PlacedRoom {
    return this.rooms[this.world.state().room];
  }

  /** Makes sure the axe is laid on its spot in `room` if the story says it lies there. */
  private restAxeIfHere(room: PlacedRoom): void {
    const place = this.world.state().places.axe;
    if (typeof place !== 'object' || place.room !== room.scene.id) return;
    if (this.axe.room !== room)
      this.axe.rest(room, room.scene.spots[place.spot]!, this.axe.pose, 0);
  }

  private carry(): CarryContext {
    return {
      scene: this.stage.scene,
      camera: this.stage.camera,
      bag: this.bag,
      bagPoint: () => {
        const { x, y } = this.bag.centre();
        return screenPointInWorld(
          this.stage.camera,
          this.stage.renderer.domElement,
          x,
          y,
          BAG_DEPTH,
        );
      },
      carriedCount: () => this.world.carried().length,
    };
  }

  fade(amount: number): void {
    this.washes.setFade(amount);
  }

  // --- For the capture script ------------------------------------------------------------------

  get busy(): boolean {
    return this.director.busy;
  }

  skip(): void {
    this.director.skipAll(this.stage.clock.now);
  }

  state() {
    const axeOnScreen = this.axe.room
      ? this.axe.spinner.getWorldPosition(new Vector3()).project(this.stage.camera)
      : null;
    return {
      ...this.world.state(),
      carried: this.world.carried(),
      axeVisibleInRoom: this.axe.room?.scene.id ?? null,
      /** Where the resting axe is on the stage, in normalised device coordinates (-1 to 1). */
      axeOnScreen: axeOnScreen && { x: +axeOnScreen.x.toFixed(2), y: +axeOnScreen.y.toFixed(2) },
    };
  }
}
