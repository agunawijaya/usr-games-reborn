import { Mesh, Raycaster, Vector2, Vector3, type Material, type Object3D } from 'three';
import { Figure } from '../actors/figure';
import type { MoveId } from '../combat/duel';
import {
  cyclePoint,
  distanceBetween,
  isNudgeKey,
  nudge,
  type GroundPoint,
} from '../input/ground-cursor';
import { EmberWood, ENCOUNTER_LINE_Z } from '../rings/ember-wood';
import { Heartland } from '../rings/heartland';
import { LastMile } from '../rings/last-mile';
import { hex, type Appearance, type Ring, type RingId } from '../rings/ring';
import { CameraRig } from '../stage/camera-rig';
import { QUALITY, Stage, type QualityLevel } from '../stage/stage';
import { playTravel } from '../stage/travel';
import { Hud, type HeroStatus } from '../ui/hud';
import { WorldMap } from '../ui/map';
import { PreviewPanel } from '../ui/panel';
import { wind } from '../world/wind';
import { Encounter } from './encounter';
import { PathMarker } from './marker';
import { easeInOut, Timeline } from './timeline';

const WALK_SPEED = 1.75;
const CURSOR_STEP = 0.9;
/** A second click this close to the proposed spot confirms the walk. */
const CONFIRM_REACH = 1.3;

export interface PreviewOptions {
  appearance: Appearance;
  reducedMotion: boolean;
  quality: QualityLevel;
}

interface Proposal {
  to: GroundPoint;
  name: string;
  viaKeyboard: boolean;
}

interface Walk {
  from: GroundPoint;
  to: GroundPoint;
  length: number;
  travelled: number;
  then?: () => void;
}

/** Placeholder story lines in our own words; the full game writes the real ones. */
const OPENING_LINES: Record<RingId, string> = {
  heartland: 'The waymarker at the centre of the world. Every road begins here.',
  'ember-wood': 'The Ember Wood. Its leaves fall all year round.',
  'last-mile': 'The Last Mile. Beyond the stones, the mist keeps what it takes.',
};

/**
 * The style preview: three rings of the painted world, the walk, one encounter and travel
 * between rings. It owns the hero and the camera, and builds each ring the first time it opens.
 */
export class Preview {
  readonly stage: Stage;
  readonly rig: CameraRig;
  readonly hero: Figure;
  readonly timeline = new Timeline();
  readonly hud: Hud;
  readonly status: HeroStatus = {
    level: 3,
    energy: 100,
    maxEnergy: 100,
    gold: 24,
    xp: 140,
    xpNext: 200,
  };
  ring!: Ring;
  encounter: Encounter | null = null;
  appearance: Appearance;
  reducedMotion: boolean;
  quality: QualityLevel;
  painterly = true;
  travelling = false;
  private readonly rings = new Map<RingId, Ring>();
  private readonly marker = new PathMarker();
  private readonly map: WorldMap;
  private readonly panel: PreviewPanel;
  private readonly raycaster = new Raycaster();
  private readonly velocity = new Vector3();
  private proposal: Proposal | null = null;
  private walk: Walk | null = null;
  private cursor: GroundPoint | null = null;
  private pointOfInterest: string | null = null;
  private captionUntil = 0;
  private rivalNoticed = false;
  private crossing = false;
  private rivalSeen = false;

  constructor(
    private readonly host: HTMLElement,
    overlay: HTMLElement,
    options: PreviewOptions,
  ) {
    this.appearance = options.appearance;
    this.reducedMotion = options.reducedMotion;
    this.quality = options.quality;
    this.stage = new Stage(host);
    this.stage.setQuality(this.quality);
    this.rig = new CameraRig(this.stage.camera);
    this.hero = new Figure({
      cloak: hex(0x1f6b6b),
      lining: hex(0x123c3c),
      tunic: hex(0x6b5a43),
      leather: hex(0x6e4a2c),
      skin: hex(0xe0b08a),
      hair: hex(0x4a3020),
      metal: hex(0xb9bec4),
      pointedHood: false,
      staff: false,
      seed: 'hero',
    });
    this.hud = new Hud(overlay, {
      map: () => this.toggleMap(),
      menu: () => this.toggleMenu(),
      card: (move) => this.play(move),
      choose: (choice) => this.choose(choice),
    });
    this.map = new WorldMap(this.hud.root, {
      travel: (ring) => this.travel(ring),
      close: () => this.toggleMap(false),
    });
    this.panel = new PreviewPanel(this.hud.root, {
      scene: (ring) => this.jump(ring),
      replayEncounter: () => this.replayEncounter(),
      appearance: (look) => this.setAppearance(look),
      reducedMotion: (on) => this.setReducedMotion(on),
      quality: (level) => this.setQuality(level),
      painterly: (on) => this.setPainterly(on),
      pathMarker: (on) => this.setPathMarker(on),
    });
    this.stage.onFrame((now, delta) => this.frame(now, delta));
    this.listen();
  }

  start(ring: RingId): void {
    this.open(ring);
    this.applyMotion();
    this.renderPanel();
    this.hud.status(this.status);
    this.stage.start();
  }

  // ——— Rings ———

  private build(id: RingId): Ring {
    const context = { quality: QUALITY[this.quality], appearance: this.appearance };
    const ring =
      id === 'heartland'
        ? new Heartland(context)
        : id === 'ember-wood'
          ? new EmberWood(context)
          : new LastMile(context);
    ring.scene.add(this.marker.group);
    return ring;
  }

  private open(id: RingId): void {
    let ring = this.rings.get(id);
    if (!ring) {
      ring = this.build(id);
      this.rings.set(id, ring);
    }
    this.ring = ring;
    ring.scene.add(this.hero.root, this.marker.group);
    this.stage.scene = ring.scene;
    this.applyAppearance();
    wind.uWindStrength.value = ring.windStrength * (this.reducedMotion ? 0.4 : 1);
    this.encounter = ring instanceof EmberWood ? new Encounter(this.encounterStage(ring)) : null;
    this.encounter?.prepare();
    this.placeHero(ring.opening.at, ring.opening.facing);
    this.rig.setGoal(ring.opening.framing);
    this.rig.focus.copy(this.hero.position);
    this.rig.snap();
    this.cancelWalk();
    this.hud.showFight(false);
    this.hud.showChoice(false);
    this.cursor = null;
    this.pointOfInterest = null;
    this.rivalNoticed = false;
    this.crossing = false;
    this.say(OPENING_LINES[id], 6);
    this.renderPanel();
  }

  private placeHero(at: GroundPoint, facing: number): void {
    this.hero.position.set(at.x, this.ring.groundAt(at.x, at.z), at.z);
    this.hero.facing = facing;
    this.hero.speed = 0;
    this.hero.lookAt(null);
    this.hero.pose.lunge = 0;
    this.hero.pose.recoil = 0;
    this.hero.pose.guard = 0;
    this.hero.pose.swing = 0;
    this.hero.draw(false);
    this.hero.wardStrength(0);
  }

  private encounterStage(ring: EmberWood) {
    return {
      ring,
      hero: this.hero,
      rig: this.rig,
      effects: this.stage.pipeline.effects,
      timeline: this.timeline,
      hud: this.hud,
      status: this.status,
      reducedMotion: () => this.reducedMotion,
      toScreen: (point: Vector3) => this.toScreen(point),
      // Back to the ring's own view down the trail, where no trunk stands between camera and hero.
      release: () => this.rig.setGoal(ring.opening.framing),
      updateStatus: () => this.hud.status(this.status),
      now: () => this.stage.clock.now,
    };
  }

  // ——— Each frame ———

  private frame(now: number, delta: number): void {
    wind.uTime.value = now;
    this.timeline.update(now);
    this.stepWalk(delta);
    wind.uHero.value.copy(this.hero.position);
    this.hero.update(now, delta, this.velocity);
    const fightFocus = this.encounter?.cameraFocus();
    this.rig.focus.copy(fightFocus ?? this.hero.position);
    if (this.ring instanceof EmberWood) this.ring.eye.copy(this.stage.camera.position);
    this.ring.update(now, delta, this.hero.position);
    this.rig.update(now, delta);
    this.marker.update(now);
    this.updateLabels(now);
    this.panel.showFps(this.stage.fps);
  }

  private updateLabels(now: number): void {
    if (this.proposal && this.marker.visible) {
      this.hud.movePathLabel(this.toScreen(this.marker.labelAnchor(new Vector3())));
    }
    if (this.captionUntil > 0 && now > this.captionUntil && !this.encounter?.fighting) {
      this.captionUntil = 0;
      this.hud.say(null);
    }
    if (this.ring instanceof Heartland) {
      this.rivalSeen = true;
      // The first time the rival stops to watch, the caption says so.
      if (!this.rivalNoticed && this.ring.rival.speed === 0 && now > 4) {
        this.rivalNoticed = true;
        this.say('A traveller in a red cloak stops on the ridge to watch you.', 5);
      }
    }
  }

  private say(text: string, seconds: number): void {
    this.hud.say(text);
    this.captionUntil = this.stage.clock.now + seconds;
  }

  toScreen(point: Vector3): { x: number; y: number } {
    const projected = point.clone().project(this.stage.camera);
    const box = this.host.getBoundingClientRect();
    return { x: ((projected.x + 1) / 2) * box.width, y: ((1 - projected.y) / 2) * box.height };
  }

  // ——— Walking ———

  /** Shows the path, distance and danger to a spot, before any step is taken. */
  propose(point: GroundPoint, viaKeyboard: boolean, name?: string): void {
    if (!this.canMove()) return;
    const area = this.ring.area;
    const to = {
      x: Math.min(area.maxX, Math.max(area.minX, point.x)),
      z: Math.min(area.maxZ, Math.max(area.minZ, point.z)),
    };
    const from = { x: this.hero.position.x, z: this.hero.position.z };
    const danger = this.ring.danger(to);
    const label = name ?? this.ring.pointNear(to, 2.2)?.name ?? 'Walk here';
    this.proposal = { to, name: label, viaKeyboard };
    this.marker.show(from, to, danger, this.ring.groundAt);
    this.hud.showPath(
      this.toScreen(this.marker.labelAnchor(new Vector3())),
      label,
      distanceBetween(from, to),
      danger,
      viaKeyboard,
    );
    if (!this.marker.enabled)
      this.hud.showPath(
        this.toScreen(new Vector3(to.x, this.ring.groundAt(to.x, to.z) + 0.9, to.z)),
        label,
        distanceBetween(from, to),
        danger,
        viaKeyboard,
      );
  }

  /** Walks to the proposed spot. */
  confirm(): void {
    if (!this.proposal || !this.canMove()) return;
    const to = this.proposal.to;
    this.clearProposal();
    this.walkTo(to);
  }

  walkTo(to: GroundPoint, then?: () => void): void {
    const from = { x: this.hero.position.x, z: this.hero.position.z };
    const length = distanceBetween(from, to);
    if (length < 0.2) return;
    this.walk = { from, to, length, travelled: 0, then };
  }

  private stepWalk(delta: number): void {
    const walk = this.walk;
    if (!walk) {
      this.hero.speed = Math.max(0, this.hero.speed - delta * 4);
      this.velocity.multiplyScalar(0.8);
      return;
    }
    walk.travelled = Math.min(walk.length, walk.travelled + WALK_SPEED * delta);
    const t = walk.travelled / walk.length;
    const x = walk.from.x + (walk.to.x - walk.from.x) * t;
    const z = walk.from.z + (walk.to.z - walk.from.z) * t;
    const heading = Math.atan2(walk.to.x - walk.from.x, walk.to.z - walk.from.z);
    const turn = Math.atan2(
      Math.sin(heading - this.hero.facing),
      Math.cos(heading - this.hero.facing),
    );
    this.hero.facing += turn * (1 - Math.exp(-8 * delta));
    this.velocity
      .set(x - this.hero.position.x, 0, z - this.hero.position.z)
      .divideScalar(Math.max(delta, 1e-3));
    this.hero.position.set(x, this.ring.groundAt(x, z), z);
    this.hero.speed = WALK_SPEED;
    if (this.encounter?.phase === 'waiting' && z < ENCOUNTER_LINE_Z) {
      this.cancelWalk();
      this.encounter.begin();
      return;
    }
    if (walk.travelled >= walk.length) {
      this.walk = null;
      walk.then?.();
      this.arrived();
    }
  }

  private arrived(): void {
    if (
      this.ring instanceof LastMile &&
      !this.crossing &&
      this.ring.atTheStones({ x: this.hero.position.x, z: this.hero.position.z })
    ) {
      this.hero.facing = Math.PI;
      // Step back and up, so the whole line of stones and the mist beyond share the frame.
      this.rig.setGoal({ distance: 9.5, pitch: 0.15, lookHeight: 2.6, yaw: -0.42 });
      this.hud.showChoice(true);
    }
  }

  private cancelWalk(): void {
    this.walk = null;
    this.clearProposal();
  }

  private clearProposal(): void {
    this.proposal = null;
    this.marker.hide();
    this.hud.showPath(null, '', 0, 'calm', false);
  }

  private canMove(): boolean {
    return (
      !this.travelling &&
      !this.crossing &&
      !this.hud.choosing &&
      !this.hud.paused &&
      !this.map.isOpen &&
      !(
        this.encounter &&
        this.encounter.phase !== 'waiting' &&
        this.encounter.phase !== 'won' &&
        this.encounter.phase !== 'fled' &&
        this.encounter.phase !== 'lost'
      )
    );
  }

  // ——— Fight, choice, map, travel ———

  play(move: MoveId): void {
    this.encounter?.play(move);
  }

  choose(choice: 'cross' | 'turn'): void {
    if (!(this.ring instanceof LastMile) || !this.hud.choosing) return;
    this.hud.showChoice(false);
    if (choice === 'turn') {
      this.rig.setGoal(this.ring.opening.framing);
      this.say('You turn your back on the mist and walk away.', 4);
      this.walkTo({ x: this.hero.position.x, z: 2 });
      return;
    }
    this.cross(this.ring);
  }

  /** Crossing: the camera pushes into the mist until it is all there is. */
  private cross(ring: LastMile): void {
    this.crossing = true;
    const effects = this.stage.pipeline.effects;
    const glow = ring.appearance === 'light' ? hex(0xe6f6fa) : hex(0x7fe8dc).multiplyScalar(0.55);
    effects.fadeColor.copy(glow);
    this.walkTo({ x: 0, z: -15 });
    this.rig.setGoal({ distance: 3.2, pitch: 0.08, lookHeight: 1.8 });
    this.timeline.add(
      0.8,
      2.8,
      (t) => (effects.fade = easeInOut(t)),
      () => {
        this.say('Not in this preview.', 3.2);
        this.cancelWalk();
      },
    );
    this.timeline.at(6.4, () => {
      this.open('last-mile');
      this.timeline.add(
        0,
        0.8,
        (t) => (effects.fade = 1 - t),
        () => (effects.fade = 0),
      );
    });
  }

  toggleMap(open = !this.map.isOpen): void {
    if (this.travelling || this.encounter?.fighting || this.hud.choosing) return;
    if (open) {
      this.clearProposal();
      this.map.open(this.ring.id, this.appearance, this.rivalSeen);
    } else {
      this.map.close();
      this.host.querySelector('canvas')?.focus();
    }
  }

  travel(id: RingId): void {
    if (this.travelling || id === this.ring.id) return;
    this.map.close();
    this.travelling = true;
    this.hud.say(null);
    playTravel(this.timeline, this.rig, this.stage.pipeline.effects, this.reducedMotion, () =>
      this.open(id),
    );
    this.timeline.at(this.reducedMotion ? 0.25 : 1.55, () => {
      this.travelling = false;
      this.host.querySelector('canvas')?.focus();
    });
  }

  /** Any key or click skips whatever is playing (travel, a creature stepping out). */
  skip(): void {
    this.timeline.skip();
  }

  private toggleMenu(open = !this.hud.paused): void {
    this.hud.showMenu(open, () => this.toggleMenu(false));
    if (open) this.stage.clock.hold();
    else {
      this.stage.clock.release();
      this.host.querySelector('canvas')?.focus();
    }
  }

  // ——— Preview panel ———

  jump(id: RingId): void {
    this.timeline.clear();
    this.stage.pipeline.effects.cloud = 0;
    this.stage.pipeline.effects.fade = 0;
    this.rig.rise = 0;
    this.travelling = false;
    this.hud.showChoice(false);
    this.map.close();
    this.open(id);
  }

  replayEncounter(): void {
    if (!(this.ring instanceof EmberWood)) this.jump('ember-wood');
    this.encounter?.reset();
    this.timeline.clear();
    this.status.energy = this.status.maxEnergy;
    this.hud.status(this.status);
    this.placeHero({ x: 1.2, z: -4.2 }, Math.PI);
    this.rig.setGoal(this.ring.opening.framing);
    this.walkTo({ x: 1.0, z: -9 });
  }

  setAppearance(look: Appearance): void {
    this.appearance = look;
    this.applyAppearance();
    this.renderPanel();
  }

  private applyAppearance(): void {
    document.body.dataset.look = this.appearance;
    const plan = this.ring.setAppearance(this.appearance);
    this.stage.pipeline.setGrade(plan.grade);
    this.stage.renderer.toneMappingExposure = plan.exposure;
    // The hero lights a lantern in the night wood.
    this.hero.setLantern(this.appearance === 'dark' && this.ring instanceof EmberWood);
  }

  setReducedMotion(on: boolean): void {
    this.reducedMotion = on;
    this.applyMotion();
    this.renderPanel();
  }

  private applyMotion(): void {
    document.body.classList.toggle('reduced-motion', this.reducedMotion);
    this.rig.sway = !this.reducedMotion;
    wind.uWindStrength.value = this.ring.windStrength * (this.reducedMotion ? 0.4 : 1);
    for (const ring of this.rings.values()) {
      if (ring instanceof EmberWood) ring.leaves.calm = this.reducedMotion;
    }
  }

  setQuality(level: QualityLevel): void {
    if (level === this.quality) return;
    this.quality = level;
    this.stage.setQuality(level);
    const current = this.ring.id;
    const at = { x: this.hero.position.x, z: this.hero.position.z };
    const facing = this.hero.facing;
    for (const ring of this.rings.values())
      disposeScene(ring.scene, this.hero.root, this.marker.group);
    this.rings.clear();
    this.open(current);
    this.placeHero(at, facing);
    this.applyMotion();
  }

  setPainterly(on: boolean): void {
    this.painterly = on;
    this.stage.pipeline.setPainterly(on);
    this.renderPanel();
  }

  setPathMarker(on: boolean): void {
    this.marker.enabled = on;
    if (!on) this.marker.hide();
    this.renderPanel();
  }

  private renderPanel(): void {
    this.panel.render({
      ring: this.ring.id,
      appearance: this.appearance,
      reducedMotion: this.reducedMotion,
      quality: this.quality,
      painterly: this.painterly,
      pathMarker: this.marker.enabled,
    });
  }

  // ——— Input ———

  private listen(): void {
    const canvas = this.stage.renderer.domElement;
    canvas.tabIndex = 0;
    canvas.setAttribute(
      'aria-label',
      'The painted world. Click the ground, or use the arrow keys and Enter, to walk.',
    );
    canvas.addEventListener('pointerdown', (event) => this.onPointer(event));
    window.addEventListener('keydown', (event) => this.onKey(event));
    canvas.focus();
  }

  private onPointer(event: PointerEvent): void {
    if (
      this.timeline.busy &&
      (this.travelling ||
        this.encounter?.phase === 'stirring' ||
        this.encounter?.phase === 'emerging')
    ) {
      this.skip();
      return;
    }
    const point = this.groundUnder(event.clientX, event.clientY);
    if (!point) return;
    this.cursor = null;
    this.marker.showCursor(null, this.ring.groundAt);
    if (
      this.proposal &&
      !this.proposal.viaKeyboard &&
      distanceBetween(point, this.proposal.to) < CONFIRM_REACH
    )
      this.confirm();
    else this.propose(point, false);
  }

  private groundUnder(clientX: number, clientY: number): GroundPoint | null {
    const box = this.host.getBoundingClientRect();
    const pointer = new Vector2(
      ((clientX - box.left) / box.width) * 2 - 1,
      -((clientY - box.top) / box.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(pointer, this.stage.camera);
    const hit = this.raycaster.intersectObject(this.ring.terrain.mesh, false)[0];
    return hit ? { x: hit.point.x, z: hit.point.z } : null;
  }

  private onKey(event: KeyboardEvent): void {
    if (this.travelling) {
      this.skip();
      event.preventDefault();
      return;
    }
    if (event.key === 'Escape') return this.onEscape(event);
    if (this.hud.paused || this.map.isOpen) return;
    if (this.hud.choosing) {
      if (event.key === 'c' || event.key === 'C') this.choose('cross');
      if (event.key === 't' || event.key === 'T') this.choose('turn');
      return;
    }
    if (event.key === 'p' || event.key === 'P') return this.panel.toggle();
    if (event.key === 'm' || event.key === 'M') return this.toggleMap();
    if (this.encounter?.fighting) return this.onFightKey(event);
    if (!this.focusIsOnTheWorld()) return;
    if (isNudgeKey(event.key)) return this.moveCursor(event);
    if (event.key === 'Tab') return this.nextPointOfInterest(event);
    if (event.key === 'Enter') return this.onEnter(event);
  }

  private onEscape(event: KeyboardEvent): void {
    event.preventDefault();
    if (this.map.isOpen) return this.toggleMap(false);
    if (this.hud.choosing) return this.choose('turn');
    if (this.proposal) return this.clearProposal();
    this.toggleMenu();
  }

  private onFightKey(event: KeyboardEvent): void {
    const moves: Record<string, MoveId> = { '1': 'strike', '2': 'feint', '3': 'ward', '4': 'slip' };
    const move = moves[event.key];
    if (move) this.play(move);
    else if (
      this.encounter &&
      (this.encounter.phase === 'stirring' || this.encounter.phase === 'emerging')
    )
      this.skip();
  }

  private focusIsOnTheWorld(): boolean {
    const active = document.activeElement;
    return active === document.body || active === this.stage.renderer.domElement || active === null;
  }

  private moveCursor(event: KeyboardEvent): void {
    event.preventDefault();
    if (!isNudgeKey(event.key)) return;
    const start = this.cursor ??
      this.proposal?.to ?? {
        x: this.hero.position.x + Math.sin(this.hero.facing) * 2,
        z: this.hero.position.z + Math.cos(this.hero.facing) * 2,
      };
    this.cursor = nudge(start, event.key, this.rig.framing.yaw, CURSOR_STEP, this.ring.area);
    this.marker.showCursor(this.cursor, this.ring.groundAt);
    this.propose(this.cursor, true);
  }

  private nextPointOfInterest(event: KeyboardEvent): void {
    event.preventDefault();
    const from = { x: this.hero.position.x, z: this.hero.position.z };
    const next = cyclePoint(this.ring.points, this.pointOfInterest, event.shiftKey, from);
    if (!next) return;
    this.pointOfInterest = next.id;
    this.cursor = { ...next.at };
    this.marker.showCursor(this.cursor, this.ring.groundAt);
    this.propose(next.at, true, next.name);
  }

  private onEnter(event: KeyboardEvent): void {
    event.preventDefault();
    if (this.proposal) {
      this.marker.showCursor(null, this.ring.groundAt);
      this.cursor = null;
      this.confirm();
    } else {
      this.propose(
        {
          x: this.hero.position.x + Math.sin(this.hero.facing) * 3,
          z: this.hero.position.z + Math.cos(this.hero.facing) * 3,
        },
        true,
      );
    }
  }

  /** A snapshot for the capture script and the smoke test. */
  snapshot() {
    return {
      ring: this.ring.id,
      hero: { x: this.hero.position.x, z: this.hero.position.z },
      walking: this.walk !== null,
      proposal: this.proposal ? { ...this.proposal.to, name: this.proposal.name } : null,
      encounter: this.encounter
        ? {
            phase: this.encounter.phase,
            turn: this.encounter.turn,
            outcome: this.encounter.outcome,
          }
        : null,
      choosing: this.hud.choosing,
      travelling: this.travelling,
      status: { ...this.status },
      appearance: this.appearance,
    };
  }
}

/** Frees a ring's GPU memory, leaving the shared hero and marker alone. */
function disposeScene(scene: Object3D, ...keep: Object3D[]): void {
  for (const shared of keep) shared.removeFromParent();
  scene.traverse((child) => {
    if (child instanceof Mesh) {
      child.geometry.dispose();
      const materials: Material[] = Array.isArray(child.material)
        ? child.material
        : [child.material];
      for (const material of materials) material.dispose();
    }
  });
}
