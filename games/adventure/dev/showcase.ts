import type { Vector3 } from 'three';
import { Color, Group, Raycaster, Vector2 } from 'three';
import { createRng } from '@usr-games/kit';
import { PaperStock } from '../src/paper/materials';
import { AIR, type Appearance, type PageKind } from '../src/paper/palette';
import type { RoomScene } from '../src/scenes/room';
import { CameraRig } from '../src/stage/camera';
import { Lighting } from '../src/stage/lighting';
import { Pages } from '../src/stage/pages';
import { Stage } from '../src/stage/stage';
import { TextPage } from '../src/ui/page';
import { Director } from '../src/book/act';
import {
  openingAct,
  restingFraming,
  travelAct,
  type PlacedRoom,
  type Scenery,
} from '../src/book/travel';
import type { Direction } from '../src/story/world';

/**
 * The atelier's book: a stage, its lights and pages, and the text page, showing one plate at a
 * time. It plays the same acts as the game (the opening, a move, a page turn) and can stop the
 * clock at any moment, so a hero frame is the live scene, not a mock-up.
 */

export interface PlateRoom {
  scene: RoomScene;
  origin: Vector3;
}

export interface ShowcaseOptions {
  appearance: Appearance;
  reducedMotion: boolean;
}

/** Where the screen's border is sampled for the coverage check, per side. */
const BORDER_SAMPLES = 24;

export class Showcase implements Scenery {
  readonly stage: Stage;
  readonly rig: CameraRig;
  readonly pages: Pages;
  readonly text: TextPage;
  readonly stock = new PaperStock();
  readonly lighting: Lighting;
  readonly director = new Director();
  private readonly worlds: Record<PageKind, Group> = { surface: new Group(), cave: new Group() };
  private readonly placed: PlacedRoom[] = [];
  private page: PageKind = 'surface';
  /** The room being opened or travelled to, whose air the page takes. */
  private here: PlacedRoom | undefined;
  private appearance: Appearance;
  private reducedMotion: boolean;
  readonly rng = createRng('underfold-atelier');

  constructor(stageHost: HTMLElement, pageHost: HTMLElement, options: ShowcaseOptions) {
    this.appearance = options.appearance;
    this.reducedMotion = options.reducedMotion;
    this.stage = new Stage(stageHost);
    this.rig = new CameraRig(this.stage.camera);
    this.lighting = new Lighting(this.stage.scene);
    this.pages = new Pages(this.stock);
    this.stage.scene.add(this.pages.group, this.worlds.surface, this.worlds.cave);
    this.text = new TextPage({ onCommand: () => undefined });
    pageHost.append(this.text.element);
    this.stage.onFrame((now) => this.frame(now));
  }

  /** Lays a room on its page at `origin`, hidden until an act opens it. */
  place(scene: RoomScene, origin: Vector3): PlacedRoom {
    scene.group.position.copy(origin);
    scene.group.visible = false;
    this.worlds[scene.page].add(scene.group);
    const room = { scene, origin };
    this.placed.push(room);
    return room;
  }

  /** Opens `room` from a blank page, as the book does when it first opens. */
  open(room: PlacedRoom): void {
    this.arrive(room);
    this.lighting.follow(room.origin, room.scene.sunTurn);
    this.showPage(room.scene.page);
    this.director.play(openingAct(this, room), this.stage.clock.now);
  }

  /** Moves from one room to another the way the game does, page turn included. */
  travel(from: PlacedRoom, to: PlacedRoom, direction: Direction): void {
    this.arrive(to);
    this.lighting.follow(to.origin);
    this.director.play(travelAct(this, from, to, direction), this.stage.clock.now);
  }

  /** As the game does on arriving: the room's own air, fill light and lamp. */
  private arrive(room: PlacedRoom): void {
    this.here = room;
    this.lighting.setRoomFill(room.scene.fill);
    this.lighting.setLowRoom(room.scene.lowRoom ?? false);
  }

  /** Every act to its last frame: the plate as the reader sees it once it stands. */
  finish(): void {
    this.director.skipAll(this.stage.clock.now);
  }

  setAppearance(appearance: Appearance): void {
    this.appearance = appearance;
    (document.querySelector<HTMLElement>('.uf-root') ?? document.documentElement).dataset.look =
      appearance;
    this.stock.setAppearance(appearance);
    for (const room of this.placed) room.scene.setAppearance?.(appearance);
    this.showPage(this.page);
  }

  setLowLamp(low: boolean): void {
    this.lighting.setLow(low);
  }

  start(): void {
    this.setAppearance(this.appearance);
    this.stage.renderer.compile(this.stage.scene, this.stage.camera);
    this.stage.start();
  }

  // --- Scenery, for the acts -------------------------------------------------------------------

  showPage(page: PageKind): void {
    this.page = page;
    this.pages.show(page);
    this.worlds.surface.visible = page === 'surface';
    this.worlds.cave.visible = page === 'cave';
    this.lighting.set(page, this.appearance);
    const air = AIR[page][this.appearance];
    this.stage.setAir(air.background, air.fog);
    // As in the game: the air of the room being opened, which may not be showing yet.
    const haze = this.here?.scene.page === page ? this.here.scene.haze : undefined;
    this.stage.setHaze(haze?.near ?? 34, haze?.far ?? 90);
    if (haze?.colour) this.stage.setAir(air.background, haze.colour[this.appearance]);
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

  extraLines(room: PlacedRoom): { text: string; at: number }[] {
    return room.scene.extraLines ?? [];
  }

  // --- Checks for the hero frames --------------------------------------------------------------

  /**
   * Which parts of the screen's border show nothing but air: for a cave room every border
   * sample should land on rock, so the room never reads as a cave mouth seen from outside.
   */
  borderCoverage(): { covered: number; samples: number; gaps: string[] } {
    const raycaster = new Raycaster();
    const visible = this.placed
      .filter((room) => room.scene.group.visible)
      .map((r) => r.scene.group);
    const gaps: string[] = [];
    let covered = 0;
    let samples = 0;
    const sides: [string, (t: number) => Vector2][] = [
      ['top', (t) => new Vector2(t * 2 - 1, 0.995)],
      ['bottom', (t) => new Vector2(t * 2 - 1, -0.995)],
      ['left', (t) => new Vector2(-0.995, t * 2 - 1)],
      ['right', (t) => new Vector2(0.995, t * 2 - 1)],
    ];
    for (const [side, at] of sides) {
      for (let i = 0; i <= BORDER_SAMPLES; i++) {
        samples++;
        raycaster.setFromCamera(at(i / BORDER_SAMPLES), this.stage.camera);
        const hits = raycaster.intersectObjects(visible, true).filter((hit) => {
          const material = (hit.object as { material?: { transparent?: boolean } }).material;
          return !(Array.isArray(material) ? material[0]?.transparent : material?.transparent);
        });
        if (hits.length > 0) covered++;
        else gaps.push(`${side}@${(i / BORDER_SAMPLES).toFixed(2)}`);
      }
    }
    return { covered, samples, gaps };
  }

  /** Puts the camera where the room comes to rest, for stills that skip the opening. */
  rest(room: PlacedRoom): void {
    this.rig.current = restingFraming(room);
  }

  private frame(now: number): void {
    this.director.frame(now);
    for (const room of this.placed) {
      if (room.scene.group.visible) room.scene.animate?.(now, this.reducedMotion);
    }
    this.rig.apply(now);
    this.lighting.update(now, this.rig.current, this.reducedMotion);
  }
}
