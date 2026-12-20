import { Raycaster, Vector2, Vector3 } from 'three';
import { AdventurerFigure } from '../../actors/adventurer/figure';
import type { AdventurerLook } from '../../actors/adventurer/look';
import { aCreature, capitalised, theCreature } from '../../engine/names';
import { creatureThreat, type ThreatBand } from '../../engine/threat';
import { creatureName } from '../../data/monster-names';
import { walkPlan } from '../../engine/travel';
import { courtOf, currentScene } from '../../engine/saga';
import type {
  Action,
  CardId,
  Fight,
  HandOption,
  Happening,
  LandmarkKind,
  MeetChoice,
  RingId,
  SagaState,
} from '../../engine/types';
import { cardInfo, type SpellOption } from '../../engine/combat';
import {
  cyclePoint,
  distanceBetween,
  isNudgeKey,
  nudge,
  type GroundPoint,
  type NudgeKey,
} from '../../input/ground-cursor';
import type { Appearance } from '../../rings/ring';
import { SCENE_SPAN, toCell, toScene } from '../../scenes/layouts';
import { CameraRig, type Framing } from '../../stage/camera-rig';
import { PathMarker } from '../../stage/path-marker';
import { QUALITY, type QualityLevel, type Stage } from '../../stage/stage';
import { Timeline } from '../../stage/timeline';
import { playTravel } from '../../stage/travel';
import { GLYPHS } from '../../ui/glyphs';
import { PlayHud } from '../../ui/play-hud';
import { wind } from '../../world/wind';
import { buildScene, standingSpot, type BuiltScene } from '../scene-builder';
import type { Session } from '../session';
import { CharacterPanel } from './character';
import { Dialogs } from './dialogs';
import { FightDirector } from './fight-director';
import { MapView } from './map-view';
import { HERO, ridgeFigure, rivalsHere } from '../../engine/rivals';
import { placeOf, RINGS } from '../../engine/world';
import { figureActor } from '../creatures';
import { RivalsInScene } from './rivals-view';
import { RivalPanel } from './rival-panel';
import { questDaysLeft, questProgress, questTitle } from '../../engine/quest';
import type { QuestView } from '../../ui/play-hud';
import { CircleWelcome } from './circle-welcome';
import { Coronation } from './coronation';
import { ThroneHill } from '../../rings/throne-hill';
import { Grail } from '../../world/grail';
import { onGrailCell } from '../../engine/titles';
import { CLASS_LABELS, fightView, progressWords, statusView, witsView } from './views';
import type { Tutorial } from './tutorial';

/** What lies over the edge of a scene, in each ring's own words. */
const NEXT_SCENE_WORDS: Record<RingId, string> = {
  heartland: 'meadow',
  'ember-wood': 'stand of trees',
  stonefold: 'stretch of moor',
  saltreach: 'reach of marsh',
  frostwall: 'turn of the pass',
  'cinder-barrens': 'field of cinders',
  'last-mile': 'mile',
  beyond: 'dream',
};

/** "the Ember Wood": a ring's title as it reads inside a sentence. */
function ringInSentence(id: RingId): string {
  return (RINGS.find((r) => r.id === id)?.title ?? 'the Heartland').replace(/^The /, 'the ');
}

/** How a creature measures up against the hero, in words; the engine's own honest estimate. */
const THREAT_WORDS: Record<ThreatBand, string> = {
  easy: 'no match for you',
  even: 'an even match',
  hard: 'strong for you',
  deadly: 'far too strong for you',
};

export interface PlaySettings {
  appearance: Appearance;
  reducedMotion: boolean;
  quality: QualityLevel;
  witsTimer: 'normal' | 'relaxed' | 'off';
  /** The day's number when this run is the Daily Quest. */
  dailyNumber?: number | null;
}

export interface PlayEvents {
  /** The hero has fallen; the saga is over. */
  ended(state: SagaState): void;
  /** A sound cue for a moment of play (the coronation's chime, a hit, gold). */
  cue?(name: string): void;
  /** A new scene opened, in this ring: the score follows it. */
  scene?(ring: RingId): void;
}

const WALK_SPEED = 3.4;
/** How long a new ring's first scene holds on the hero's face before the camera walks behind. */
const RING_GREETING_SECONDS = 3.2;
const EDGE = SCENE_SPAN / 2 - 0.6;
const WALKING: Framing = { yaw: 0.22, pitch: 0.3, distance: 11.5, lookHeight: 1.6 };
const COMPASS: Record<string, 'north' | 'south' | 'east' | 'west'> = {
  k: 'north',
  j: 'south',
  l: 'east',
  h: 'west',
  N: 'north',
  S: 'south',
  E: 'east',
  W: 'west',
  n: 'north',
  e: 'east',
};

interface Proposal {
  to: GroundPoint;
  /** Walking off this edge into the next scene, if the point lies past it. */
  exit: 'north' | 'south' | 'east' | 'west' | null;
  /** A landmark, creature or rival the walk is for. */
  goal: { landmark?: LandmarkKind; creature?: string; rival?: string; grail?: boolean } | null;
  viaKeyboard: boolean;
}

interface Walk {
  from: GroundPoint;
  to: GroundPoint;
  length: number;
  travelled: number;
  then: () => void;
}

/**
 * Play: the painted scene of the cell the hero stands in, walking, fights, the road's dialogs and
 * the map. The engine decides every outcome first; the scene then shows it, so what the person sees
 * is always what happened.
 */
export class PlayController {
  readonly hud: PlayHud;
  readonly rig: CameraRig;
  readonly timeline = new Timeline();
  hero!: AdventurerFigure;
  scene!: BuiltScene;
  tutorial: Tutorial | null = null;
  /** Each win's progress in words, worked out when the engine reports it and shown when it plays. */
  private readonly winWords = new WeakMap<Happening, string>();
  private readonly heroHead = new Vector3();
  /** The rivals standing in the scene, and the one on the skyline. */
  private rivals: RivalsInScene | null = null;
  private readonly spellHandEl = document.createElement('section');
  /** The Grail, when the hero stands on its cell. */
  private grail: Grail | null = null;
  /** The coronation while it plays (it owns the camera), and the crown worn after it. */
  private coronation: Coronation | null = null;
  private worn: Coronation | null = null;
  /** Whether the hero wears the ruler's mantle and sceptre now. */
  private robed = false;
  /** The Circle's welcome while it plays, and the day the hero joined, waiting for a quiet moment. */
  private sageWelcome: CircleWelcome | null = null;
  private joining: { name: string; day: number } | null = null;
  private welcomeToken = 0;
  private crowning: { title: string; day: number } | null = null;
  private readonly marker = new PathMarker();
  private readonly dialogs: Dialogs;
  private readonly director: FightDirector;
  private readonly map: MapView;
  private readonly character: CharacterPanel;
  private readonly rivalPanel: RivalPanel;
  private readonly overlay: HTMLElement;
  private readonly pathLabel = document.createElement('div');
  private readonly raycaster = new Raycaster();
  private proposal: Proposal | null = null;
  private walk: Walk | null = null;
  private cursor: GroundPoint | null = null;
  private pointOfInterest: string | null = null;
  /** Something is playing out (a walk's result, a fight's turn, travel); input waits. */
  private busy = false;
  /**
   * Which wait is current. Every wait (a turn playing out, a travel) takes a new one, and only the
   * latest may end the wait, so a late callback from an old turn never cuts a journey short.
   */
  private busyToken = 0;
  /** Up in the cloud between scenes: the fight's cards wait until the hero has landed. */
  private travelling = false;
  private paused = false;
  private destroyed = false;
  private witsLeft = 0;
  /** Where the camera looks while a dialog is open, if not at the hero. */
  private dialogFocus: Vector3 | null = null;
  private witsOpenFor: Fight['wits'] = null;
  /** The question last shown, so its cue rings once and not on every refresh. */
  private lastAsked: string | null = null;
  private readonly onKeyDown = (event: KeyboardEvent) => this.onKey(event);

  constructor(
    private readonly host: HTMLElement,
    private readonly stage: Stage,
    private readonly session: Session,
    private settings: PlaySettings,
    private readonly events: PlayEvents,
  ) {
    this.overlay = document.createElement('div');
    this.overlay.className = 'rw-hud rw-play';
    host.append(this.overlay);
    this.hud = new PlayHud(this.overlay);
    this.hud.onMap(() => this.toggleMap());
    this.pathLabel.className = 'rw-pathlabel rw-panel';
    this.pathLabel.hidden = true;
    this.overlay.append(this.pathLabel);
    this.rig = new CameraRig(stage.camera);
    this.dialogs = new Dialogs(this.overlay, {
      choose: (option, amount) => this.send({ kind: 'choose', option, amount }),
      leave: () => this.send({ kind: 'leave' }),
    });
    this.director = new FightDirector({
      ring: () => this.scene.ring,
      hero: () => this.hero,
      rig: this.rig,
      timeline: this.timeline,
      now: () => this.stage.clock.now,
      reducedMotion: () => this.settings.reducedMotion,
      pop: (text, at, kind) => this.pop(text, at, kind),
      say: (text) => this.say(text),
      winWords: (happening) => this.winWords.get(happening) ?? null,
    });
    this.map = new MapView(this.overlay, stage, {
      journey: (cell) => this.journey(cell),
      close: () => this.toggleMap(false),
    });
    this.spellHandEl.className = 'rw-spellhand rw-panel';
    this.spellHandEl.hidden = true;
    this.spellHandEl.setAttribute('aria-label', 'Spell hand');
    this.overlay.append(this.spellHandEl);
    this.character = new CharacterPanel(this.overlay, {
      act: (action) => {
        if (this.canAct()) this.perform(action);
      },
      teleport: (reach) =>
        this.map.openForTeleport(this.state, this.settings.appearance, reach, (cell) =>
          this.teleportTo(cell),
        ),
    });
    this.rivalPanel = new RivalPanel(this.overlay);
    this.hud.onRivals(() => this.rivalPanel.toggle(this.state));
    this.wireCards();
    stage.onFrame((now, delta) => {
      if (!this.destroyed) this.frame(now, delta);
    });
    // Capture: the game's own panels take Escape before the Hall's pause sees it.
    window.addEventListener('keydown', this.onKeyDown, true);
    const canvas = stage.renderer.domElement;
    canvas.tabIndex = 0;
    canvas.setAttribute(
      'aria-label',
      'The painted world. Click the ground, or use the arrow keys and Enter, to walk.',
    );
    canvas.addEventListener('pointerdown', (event) => this.onPointer(event));
  }

  get state(): SagaState {
    return this.session.state!;
  }

  start(): void {
    this.hero = new AdventurerFigure(this.state.hero.look as AdventurerLook);
    this.openScene();
    this.refresh();
    if (this.state.fight) this.resumeFight();
    this.say(this.welcome());
  }

  destroy(): void {
    this.destroyed = true;
    this.sageWelcome?.destroy();
    window.removeEventListener('keydown', this.onKeyDown, true);
    this.scene?.dispose();
    this.overlay.remove();
    this.stage.scene = null;
  }

  // ——— Settings from the Hall ———

  setAppearance(appearance: Appearance): void {
    this.settings = { ...this.settings, appearance };
    document.body.dataset.look = appearance;
    this.scene.ring.setAppearance(appearance);
    const night = appearance === 'dark';
    this.scene.setNight(night);
    this.rivals?.setNight(night);
    this.grail?.setNight(night);
    this.applyLight();
  }

  setWitsTimer(timer: PlaySettings['witsTimer']): void {
    this.settings = { ...this.settings, witsTimer: timer };
  }

  setReducedMotion(on: boolean): void {
    this.settings = { ...this.settings, reducedMotion: on };
    this.rig.sway = !on;
  }

  get isPaused(): boolean {
    return this.paused;
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) this.clearProposal();
  }

  // ——— Scenes ———

  private openScene(): void {
    const state = this.state;
    const previous = this.scene;
    if (previous) {
      this.hero.root.removeFromParent();
      this.marker.group.removeFromParent();
      previous.dispose();
    }
    this.scene = buildScene(
      currentScene(state),
      { u: state.place.u, v: state.place.v },
      state.cleared,
      {
        quality: QUALITY[this.settings.quality],
        appearance: this.settings.appearance,
        reducedMotion: this.settings.reducedMotion,
      },
    );
    const ring = this.scene.ring;
    this.events.scene?.(this.scene.contents.ring);
    ring.scene.add(this.hero.root, this.marker.group);
    this.stage.scene = ring.scene;
    wind.uWindStrength.value = ring.windStrength * (this.settings.reducedMotion ? 0.4 : 1);
    this.applyLight();
    const at = toScene(state.place.u, state.place.v);
    this.hero.placeAt(at.x, ring.groundAt(at.x, at.z), at.z, Math.atan2(-at.x, -at.z));
    this.hero.setStance('relaxed');
    this.rig.sway = !this.settings.reducedMotion;
    this.rig.setGoal(WALKING);
    this.rig.focus.copy(this.hero.position);
    this.rivals?.dispose();
    this.rivals = new RivalsInScene(ring);
    this.rivals.sync(rivalsHere(state), false);
    this.rivals.setNight(this.settings.appearance === 'dark');
    this.watchRidge();
    this.worn = null;
    this.crownTheHero();
    this.placeGrail();
    this.greetRing(previous?.contents.ring ?? null);
    this.rig.snap();
    this.clearProposal();
  }

  /**
   * The first scene of a ring opens on the hero's face, three-quarter on, and then the camera
   * swings round to walk behind: a new land is met by a person, not by the back of a cloak.
   */
  private greetRing(from: RingId | null): void {
    const ring = this.scene.contents.ring;
    if (from === ring || this.settings.reducedMotion) return;
    // Well round to the side: the face and, past it, the land the hero has come to.
    this.rig.setGoal({
      ...WALKING,
      yaw: this.hero.facing + 1.15,
      pitch: 0.2,
      distance: 8.5,
      lookHeight: 1.5,
    });
    this.rig.snap();
    const greeted = this.scene;
    this.timeline.at(RING_GREETING_SECONDS, () => {
      if (this.scene === greeted && !this.dialogFocus && !this.state.fight && !this.sageWelcome)
        this.rig.setGoal(WALKING);
    });
  }

  private applyLight(): void {
    const night = this.settings.appearance === 'dark';
    this.hero.setNight(night);
    // The hero walks the night with a lantern at the belt: the preview's night look, and the one
    // light that keeps the hero readable in the darkest rings.
    this.hero.setLantern(night);
    for (const actor of this.scene.creatures.values()) actor.setNight(night);
    for (const person of this.scene.people) person.setNight(night);
  }

  private welcome(): string {
    const ring = ringInSentence(this.scene.contents.ring);
    if (this.scene.contents.landmarks.some((l) => l.kind === 'throne-hill'))
      return this.throneWords();
    return `Day ${this.state.clock.day} in ${ring}.`;
  }

  // ——— Every frame ———

  private frame(now: number, delta: number): void {
    wind.uTime.value = now;
    this.timeline.update(now);
    if (!this.map.isOpen) {
      this.stepWalk(delta);
      wind.uHero.value.copy(this.hero.position);
      this.hero.update(now, delta);
      for (const actor of this.scene.creatures.values()) actor.update(now, delta);
      this.director.foe?.update(now, delta);
      this.rivals?.update(now, delta, this.hero.position);
      for (const person of this.scene.people) {
        // Folk at a stall or a cart look up at a traveller who comes close.
        const near = person.position.distanceTo(this.hero.position) < 7;
        person.lookAt(
          near ? this.heroHead.copy(this.hero.position).setY(this.hero.position.y + 1.6) : null,
        );
        person.update(now, delta);
      }
      this.rig.focus.copy(this.director.focus() ?? this.dialogFocus ?? this.hero.position);
      const ring = this.scene.ring as { eye?: Vector3 };
      ring.eye?.copy(this.stage.camera.position);
      this.scene.ring.update(now, delta, this.hero.position);
      if (this.coronation) {
        if (!this.coronation.update(now, delta)) {
          this.worn = this.coronation;
          this.coronation = null;
          this.overlay.classList.remove('rw-cinematic');
          this.hero.setStance('relaxed');
          this.rig.setGoal(WALKING);
        }
      } else {
        if (this.sageWelcome && !this.sageWelcome.update(now, delta)) this.endWelcome();
        this.rig.update(now, delta);
      }
      // The mantle and sceptre go everywhere with a ruler, and come off with the throne.
      const robed = this.state.realm.throne.ruler === HERO || this.coronation !== null;
      if (robed !== this.robed) {
        this.robed = robed;
        this.hero.setRegalia(robed);
      }
      if (this.worn) {
        if (this.state.hero.title === 'ruler') this.worn.wear();
        else {
          this.worn.crown.removeFromParent();
          this.worn = null;
        }
      }
      this.scene.ring.aimFill(this.stage.camera.position, this.hero.position);
      this.marker.update(now);
      this.placePathLabel();
      this.tutorial?.tick(delta);
    } else {
      this.map.frame(now, delta);
    }
    this.tickWits(delta);
  }

  // ——— Walking ———

  private propose(point: GroundPoint, viaKeyboard: boolean, name?: string): void {
    if (!this.canAct()) return;
    const exit = this.exitPast(point);
    const to = { x: clamp(point.x, -EDGE, EDGE), z: clamp(point.z, -EDGE, EDGE) };
    const goal = this.goalNear(to);
    const target = goal?.landmark
      ? standingSpot(goal.landmark, this.landmarkAt(goal.landmark)!)
      : goal?.grail && this.grail
        ? this.besideTheGrail(this.grail)
        : to;
    const plan = walkPlan(
      this.state.place,
      toCell(target),
      this.state.hero.level,
      this.scene.contents.creatures,
      this.state.cleared,
    );
    const noticed = plan.noticedBy
      ? this.scene.contents.creatures.find((c) => c.id === plan.noticedBy!.creature)
      : null;
    const threat = noticed ? creatureThreat(this.state, noticed.id) : null;
    const danger =
      threat?.band === 'hard' || threat?.band === 'deadly'
        ? 'dangerous'
        : noticed || plan.wanderingChance > 0.06
          ? 'uneasy'
          : 'calm';
    this.proposal = { to: target, exit, goal, viaKeyboard };
    const from = { x: this.hero.position.x, z: this.hero.position.z };
    this.marker.show(from, target, danger, this.scene.ring.groundAt);
    const where =
      exit !== null
        ? this.scene.contents.exits[exit]
          ? `On ${exit} to the next ${NEXT_SCENE_WORDS[this.scene.contents.ring]}`
          : 'The way on is closed for now'
        : (name ?? goal?.name ?? 'Walk here');
    const dangerWords = noticed
      ? `${capitalised(aCreature(creatureName(noticed.monster)))} will notice you${threat ? ` · ${THREAT_WORDS[threat.band]}` : ''}`
      : danger === 'uneasy'
        ? `Something may stir · ${Math.round(plan.wanderingChance * 100)}%`
        : 'Calm';
    this.pathLabel.innerHTML = `<b>${where}</b><span>${Math.round(distanceBetween(from, target))} m · ${dangerWords}</span><small>${viaKeyboard ? 'Enter to go' : 'Click again to go'}</small>`;
    this.pathLabel.dataset.danger = danger;
    this.pathLabel.hidden = false;
  }

  private confirm(): void {
    const proposal = this.proposal;
    if (!proposal || !this.canAct()) return;
    this.clearProposal();
    if (proposal.exit && !this.scene.contents.exits[proposal.exit]) {
      this.say('The trees grow too close to pass that way, for now.');
      return;
    }
    this.walkThenAct(proposal.to, () => {
      if (proposal.exit) this.cross(proposal.exit);
      else if (proposal.goal?.landmark)
        this.perform({ kind: 'visit', landmark: proposal.goal.landmark });
      else if (proposal.goal?.creature)
        this.perform({ kind: 'engage', creature: proposal.goal.creature });
      else if (proposal.goal?.rival) this.meet(proposal.goal.rival);
      else if (proposal.goal?.grail) {
        if (this.grail)
          this.hero.facing = Math.atan2(
            this.grail.cupAt.x - this.hero.position.x,
            this.grail.cupAt.z - this.hero.position.z,
          );
        this.perform({ kind: 'touch-grail' });
      }
    });
  }

  /** Opens the meeting with a rival standing in the scene (for the keyboard and the tests). */
  openMeeting(id: string): void {
    this.meet(id);
  }

  /** Staging only: the scene's rival figures brought in line with the realm at once. */
  syncRivals(): void {
    this.rivals?.sync(rivalsHere(this.state), false);
  }

  rivalFigures(): { id: string; x: number; y: number; z: number; visible: boolean }[] {
    return [...(this.rivals?.walkers ?? new Map()).entries()].map(([id, walker]) => ({
      id,
      x: walker.figure.position.x,
      y: walker.figure.position.y,
      z: walker.figure.position.z,
      visible: walker.figure.root.visible && walker.figure.root.parent !== null,
    }));
  }

  toggleRivalPanel(): void {
    this.rivalPanel.toggle(this.state);
  }

  /** Meeting a rival: what the person may do, each answered by the engine. */
  private meet(id: string): void {
    const rival = rivalsHere(this.state).find((r) => r.id === id);
    if (!rival) return;
    const figure = this.rivals?.figureOf(id);
    if (figure) this.frameMeeting(id, figure.position);
    const choices: { id: MeetChoice; label: string; note?: string }[] = [
      { id: 'greet', label: 'Greet them' },
      { id: 'trade', label: 'Ask to trade' },
      { id: 'news', label: 'Ask for news', note: 'True or not, as they choose' },
      {
        id: 'challenge',
        label: 'Challenge them to a duel',
        note: 'The card fight; nobody falls for good',
      },
      { id: 'walk-on', label: 'Walk on' },
    ];
    this.events.cue?.('choice');
    this.dialogs.showLocal({
      kicker: `${GLYPHS.crown} ${rival.name}, ${CLASS_LABELS[rival.classId].toLowerCase()} · looks ${rival.mood}`,
      pending: {
        kind: 'choice',
        id: `meet:${id}`,
        prompt: `${rival.name} stops on the path and waits to see what you want.`,
        options: choices.map((choice) => ({ ...choice, available: true })),
      },
      choose: (choice) => this.send({ kind: 'meet', rival: id, choice: choice as MeetChoice }),
      leave: () => this.send({ kind: 'meet', rival: id, choice: 'walk-on' }),
    });
  }

  /**
   * A meeting is framed as two people on a path: the rival comes over to stand an arm's length
   * from the hero, the hero turns to them, and the camera takes them side-on, left of the dialog.
   */
  private frameMeeting(id: string, rivalAt: Vector3): void {
    const hero = this.hero.position;
    const toward = new Vector3(rivalAt.x - hero.x, 0, rivalAt.z - hero.z);
    if (toward.lengthSq() < 0.01) toward.set(0, 0, -1);
    toward.normalize();
    const stand = hero.clone().addScaledVector(toward, 2.4);
    stand.y = this.scene.ring.groundAt(stand.x, stand.z);
    this.rivals?.approach(id, stand);
    this.hero.facing = Math.atan2(toward.x, toward.z);
    const across = Math.atan2(toward.x, toward.z) + Math.PI / 2;
    // The dialog covers the right of the screen, so the pair is set left of the centre.
    const right = new Vector3(Math.cos(across), 0, -Math.sin(across));
    const focus = hero.clone().addScaledVector(toward, 1.2).addScaledVector(right, 1.1);
    focus.y = this.scene.ring.groundAt(focus.x, focus.z);
    this.dialogFocus = focus;
    this.rig.setGoal({ yaw: across, pitch: 0.12, distance: 7.5, lookHeight: 1.45 });
  }

  /** A crown won on the Throne Hill: the moment plays once the hill is the scene. */
  private crownTheHero(): void {
    const ring = this.scene.ring;
    if (!this.crowning || !(ring instanceof ThroneHill) || this.coronation) return;
    const words = this.crowning;
    this.crowning = null;
    const rivals = rivalsHere(this.state).flatMap((rival) => {
      const figure = this.rivals?.figureOf(rival.id);
      return figure ? [{ rival, figure }] : [];
    });
    this.clearProposal();
    // The moment has the screen to itself: only its card stays over the painting.
    this.overlay.classList.add('rw-cinematic');
    this.coronation = new Coronation(
      {
        ring,
        hero: this.hero,
        camera: this.stage.camera,
        overlay: this.overlay,
        rivals,
        reducedMotion: this.settings.reducedMotion,
        chime: () => this.events.cue?.('coronation'),
      },
      this.stage.clock.now,
      words,
    );
  }

  /**
   * The Circle's welcome plays where the hero stands, once the fight or the dialog that brought the
   * level is over: the lights need the hero standing still and the screen to themselves.
   */
  private welcomeTheSage(): void {
    if (!this.joining || this.sageWelcome || this.coronation || this.busy || this.travelling)
      return;
    if (this.state.fight || this.state.pending || this.map.isOpen) return;
    const words = this.joining;
    this.joining = null;
    this.welcomeToken = this.beginWait();
    this.clearProposal();
    this.overlay.classList.add('rw-cinematic');
    const ring = this.scene.ring;
    this.sageWelcome = new CircleWelcome(
      {
        hero: this.hero,
        scene: ring.scene,
        groundAt: (x, z) => ring.groundAt(x, z),
        overlay: this.overlay,
        night: this.settings.appearance === 'dark',
        reducedMotion: this.settings.reducedMotion,
        chime: () => this.events.cue?.('circle'),
      },
      this.stage.clock.now,
      words,
    );
    // Round to the front, closer and lower, so the ring of lights and the face share the frame.
    // The rig's yaw is a world angle; the hero's own facing puts the camera in front, a little to one side.
    this.rig.setGoal({
      ...WALKING,
      yaw: this.hero.facing + 0.4,
      pitch: 0.14,
      distance: 6.8,
      lookHeight: 1.45,
    });
  }

  /** Staging only: plays the Circle's welcome here, as if the level had just come. */
  stageWelcome(): void {
    this.joining = { name: this.state.hero.name, day: this.state.clock.day };
    this.welcomeTheSage();
  }

  private endWelcome(): void {
    this.sageWelcome = null;
    this.endWait(this.welcomeToken);
    this.overlay.classList.remove('rw-cinematic');
    this.rig.setGoal(WALKING);
    this.refresh();
  }

  /** The sounds for what just happened: one cue each, at most, so a busy turn does not clatter. */
  private cueFor(happenings: readonly Happening[]): void {
    const cue = (name: string) => this.events.cue?.(name);
    const kinds = new Set(happenings.map((h) => h.kind));
    if (kinds.has('fight-started')) cue('creature-stirs');
    const struck = happenings.some(
      (h) => h.kind === 'hero-acted' && h.card !== 'wits' && h.damage > 0,
    );
    if (struck) cue('hit');
    const wits = happenings.find((h) => h.kind === 'hero-acted' && h.card === 'wits');
    if (wits?.kind === 'hero-acted') cue(wits.damage > 0 ? 'wits-solved' : 'wits-missed');
    if (happenings.some((h) => h.kind === 'foe-acted' && h.damage > 0)) cue('hurt');
    if (kinds.has('fled') || kinds.has('foe-fled')) cue('slip');
    if (kinds.has('level-up')) cue('level-up');
    else if (kinds.has('fight-won') || kinds.has('duel-won')) cue('gold');
    if (kinds.has('treasure')) cue('treasure');
    if (kinds.has('traded') || kinds.has('taxes-collected')) cue('trade');
    if (kinds.has('fell')) cue('fall');
    if (this.state.fight?.wits && !happenings.some((h) => h.kind === 'refused')) cue('wits-open');
  }

  /** On the Grail's own cell the cup stands in the scene, somewhere clear of the landmarks. */
  private placeGrail(): void {
    this.grail = null;
    if (!onGrailCell(courtOf(this.state), this.state.hero)) return;
    const ring = this.scene.ring;
    // Where the Farglass points, inside this scene, moved only as far as it takes to stand clear
    // of the landmarks and the ring's own scenery.
    const place = placeOf(this.state.realm.grail.x, this.state.realm.grail.y);
    const exact = toScene(place.u, place.v);
    const taken = [...this.scene.landmarks.map((l) => l.at), ...ring.points.map((p) => p.at)];
    // Inside the ring's walkable ground (the Last Mile's ends at its stones) and clear of what stands there.
    const area = ring.area;
    const clear = (x: number, z: number) =>
      x > Math.max(area.minX, -EDGE) + 3 &&
      x < Math.min(area.maxX, EDGE) - 3 &&
      z > Math.max(area.minZ, -EDGE) + 3 &&
      z < Math.min(area.maxZ, EDGE) - 3 &&
      taken.every((t) => Math.hypot(t.x - x, t.z - z) > 4.5);
    const base = {
      x: clamp(exact.x, Math.max(area.minX, -EDGE) + 3.5, Math.min(area.maxX, EDGE) - 3.5),
      z: clamp(exact.z, Math.max(area.minZ, -EDGE) + 3.5, Math.min(area.maxZ, EDGE) - 3.5),
    };
    let [x, z] = [base.x, base.z];
    for (let step = 1; step < 60 && !clear(x, z); step++) {
      const angle = step * 2.4;
      x = base.x + Math.cos(angle) * step * 0.4;
      z = base.z + Math.sin(angle) * step * 0.4;
    }
    this.grail = new Grail(
      new Vector3(x, ring.groundAt(x, z), z),
      (gx, gz) => ring.groundAt(gx, gz),
      String(this.state.realm.grailTouches),
    );
    this.grail.setNight(this.settings.appearance === 'dark');
    ring.scene.add(this.grail.group);
  }

  /** Where a hero stands to reach the cup: an arm's length from the plinth, on their own side. */
  private besideTheGrail(grail: Grail): GroundPoint {
    const dx = this.hero.position.x - grail.cupAt.x;
    const dz = this.hero.position.z - grail.cupAt.z;
    const length = Math.hypot(dx, dz) || 1;
    return { x: grail.cupAt.x + (dx / length) * 1.05, z: grail.cupAt.z + (dz / length) * 1.05 };
  }

  /**
   * The Grail moment, the second signature moment: the cup flares until the scene is gold-white,
   * and inside the light the map opens on the whole realm while a line of dawn runs out from the
   * Grail across every ring. Then the light fades back to the hero beside the cup.
   */
  private playGrailMoment(name: string): void {
    const token = this.beginWait();
    const reduced = this.settings.reducedMotion;
    const effects = this.stage.pipeline.effects;
    const rise = reduced ? 0.4 : 1.8;
    const spread = reduced ? 1.5 : 6.5;
    effects.fadeColor.setRGB(1, 0.94, 0.78);
    this.timeline.add(
      0,
      rise,
      (t) => {
        this.grail?.flare(t);
        effects.fade = t * t;
      },
      () => {
        const card = document.createElement('section');
        card.className = 'rw-crowned rw-panel rw-dawn-card';
        card.setAttribute('aria-live', 'polite');
        card.innerHTML = `
        <span class="rw-kicker">${GLYPHS.grail} Day ${this.state.clock.day} · The Grail</span>
        <h1>${name} the Lightbearer</h1>
        <p>Light runs out from the Grail across every ring of the realm, and the night will never quite close over it again.</p>`;
        const dawn = this.map.openForDawn(
          this.state,
          this.settings.appearance,
          this.state.realm.grail,
        );
        this.overlay.append(card);
        this.timeline.add(
          0,
          0.8,
          (t) => (effects.fade = 1 - t),
          () => (effects.fade = 0),
        );
        this.timeline.add(
          0,
          spread,
          (t) => dawn(reduced ? 1 : 1 - Math.pow(1 - t, 2)),
          () => {
            this.timeline.at(reduced ? 1.5 : 3, () => {
              card.remove();
              this.map.close();
              this.grail?.flare(0.25);
              this.endWait(token);
              this.refresh();
            });
          },
        );
      },
    );
  }

  /** Who holds the throne, as the hill is entered. */
  private throneWords(): string {
    const throne = this.state.realm.throne;
    if (!throne?.ruler) return 'The Throne Hill. The throne at the top stands empty.';
    if (throne.ruler === 'hero') return 'The Throne Hill. The throne is yours.';
    const ruler =
      this.state.realm.rivals.find((r) => r.adventurer.id === throne.ruler)?.adventurer.name ??
      'A rival';
    return `The Throne Hill. ${ruler} holds the throne, as ${throne.word.toLowerCase()}.`;
  }

  /** A rival a cell or two away shows on the skyline. */
  private watchRidge(): void {
    const near = ridgeFigure(this.state);
    const look = near
      ? (this.state.realm.rivals.find((r) => r.adventurer.id === near.id)?.adventurer.look ?? null)
      : null;
    this.rivals?.setRidge(near, look, this.stage.clock.now);
  }

  /**
   * Asks the engine for the walk first, then shows it: the hero walks as far as the engine said
   * (all the way, or until something noticed them) and what happened plays out on arrival.
   */
  private walkThenAct(to: GroundPoint, after: () => void): void {
    const target = toCell(to);
    const happenings = this.session.act({ kind: 'walk', u: target.u, v: target.v });
    const place = this.state.place;
    const reached = toScene(place.u, place.v);
    const token = this.beginWait();
    this.startWalk(reached, () => {
      this.endWait(token);
      const interrupted = happenings.some((h) => h.kind === 'fight-started');
      this.show(happenings);
      if (!interrupted && !this.state.pending && !this.state.fight) after();
    });
  }

  private startWalk(to: GroundPoint, then: () => void): void {
    const from = { x: this.hero.position.x, z: this.hero.position.z };
    const length = distanceBetween(from, to);
    if (length < 0.15) {
      then();
      return;
    }
    this.walk = { from, to, length, travelled: 0, then };
  }

  private stepWalk(delta: number): void {
    const walk = this.walk;
    if (!walk) {
      this.hero.speed = Math.max(0, this.hero.speed - delta * 4);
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
    this.hero.position.set(x, this.scene.ring.groundAt(x, z), z);
    this.hero.speed = WALK_SPEED;
    if (walk.travelled >= walk.length) {
      this.walk = null;
      walk.then();
    }
  }

  private cross(edge: 'north' | 'south' | 'east' | 'west'): void {
    const happenings = this.session.act({ kind: 'cross', edge });
    if (happenings.some((h) => h.kind === 'refused')) {
      this.show(happenings);
      return;
    }
    this.travel(() =>
      this.show(happenings.filter((h) => h.kind !== 'entered' && h.kind !== 'moved')),
    );
  }

  /** The cloud-rise between scenes; the new scene is built while the camera is up in the cloud. */
  private travel(arrived: () => void): void {
    const token = this.beginWait();
    this.travelling = true;
    playTravel(
      this.timeline,
      this.rig,
      this.stage.pipeline.effects,
      this.settings.reducedMotion,
      () => {
        this.openScene();
        this.refresh();
        this.say(this.welcome());
      },
    );
    this.timeline.at(this.settings.reducedMotion ? 0.3 : 1.6, () => {
      this.endWait(token);
      this.travelling = false;
      arrived();
      this.refresh();
    });
  }

  /** A journey as the map's Set out starts it (for tests and recordings). */
  journeyTo(cell: { cx: number; cy: number }): void {
    if (this.canAct()) this.journey(cell);
  }

  private journey(cell: { cx: number; cy: number }): void {
    this.map.close();
    const happenings = this.session.act({ kind: 'journey', to: cell });
    if (happenings.some((h) => h.kind === 'refused')) {
      this.show(happenings);
      return;
    }
    this.travel(() =>
      this.show(happenings.filter((h) => h.kind !== 'entered' && h.kind !== 'moved')),
    );
  }

  /** The teleport: the map's chosen cell, reached at once through the travel's cloud. */
  private teleportTo(cell: { cx: number; cy: number }): void {
    this.toggleMap(false);
    const happenings = this.session.act({ kind: 'teleport', x: cell.cx * 50, y: cell.cy * 50 });
    if (happenings.some((h) => h.kind === 'refused')) {
      this.show(happenings);
      return;
    }
    this.travel(() =>
      this.show(happenings.filter((h) => h.kind !== 'entered' && h.kind !== 'moved')),
    );
  }

  private exitPast(point: GroundPoint): Proposal['exit'] {
    const half = SCENE_SPAN / 2;
    if (point.z < -half - 0.5) return 'north';
    if (point.z > half + 0.5) return 'south';
    if (point.x > half + 0.5) return 'east';
    if (point.x < -half - 0.5) return 'west';
    return null;
  }

  private landmarkAt(kind: LandmarkKind) {
    return this.scene.landmarks.find((l) => l.kind === kind)?.at;
  }

  /** A landmark or a creature near a picked point: walking there means using it or facing it. */
  private goalNear(at: GroundPoint): (Proposal['goal'] & { name: string }) | null {
    for (const landmark of this.scene.landmarks) {
      const spot = standingSpot(landmark.kind, landmark.at);
      if (
        Math.hypot(at.x - landmark.at.x, at.z - landmark.at.z) < 3.4 ||
        Math.hypot(at.x - spot.x, at.z - spot.z) < 1.6
      ) {
        return { landmark: landmark.kind, name: landmark.name };
      }
    }
    if (this.grail && Math.hypot(at.x - this.grail.cupAt.x, at.z - this.grail.cupAt.z) < 2.6)
      return { grail: true, name: 'The Grail' };
    const rival = this.rivals?.nearest(at.x, at.z, 2.2);
    if (rival) {
      const name = rivalsHere(this.state).find((r) => r.id === rival)?.name ?? 'Someone';
      return { rival, name: `Meet ${name}` };
    }
    for (const [id, actor] of this.scene.creatures) {
      if (!actor.root.visible) continue;
      if (Math.hypot(at.x - actor.position.x, at.z - actor.position.z) < 1.8) {
        const creature = this.scene.contents.creatures.find((c) => c.id === id);
        return { creature: id, name: creature ? 'Face it' : 'Walk here' };
      }
    }
    return null;
  }

  private clearProposal(): void {
    this.proposal = null;
    this.cursor = null;
    this.marker.hide();
    this.marker.showCursor(null, this.scene?.ring.groundAt ?? (() => 0));
    this.pathLabel.hidden = true;
  }

  private placePathLabel(): void {
    if (this.pathLabel.hidden || !this.proposal) return;
    const anchor = this.marker.labelAnchor(new Vector3());
    const screen = this.toScreen(anchor);
    this.pathLabel.style.left = `${screen.x}px`;
    this.pathLabel.style.top = `${screen.y}px`;
  }

  private toScreen(point: Vector3): { x: number; y: number } {
    const projected = point.clone().project(this.stage.camera);
    const box = this.host.getBoundingClientRect();
    return { x: ((projected.x + 1) / 2) * box.width, y: ((1 - projected.y) / 2) * box.height };
  }

  // ——— Acting through the engine ———

  /** Sends the person's action and shows what came of it; nothing is taken while a turn plays out. */
  send(action: Action): void {
    if (this.busy && action.kind !== 'choose' && action.kind !== 'leave') return;
    this.perform(action);
  }

  /** The game's own follow-up (using a landmark on arrival): not the person's input, never held back. */
  private perform(action: Action): void {
    this.show(this.session.act(action));
  }

  /** Shows what the engine reported, in order: a fight, a dialog, a caption, a fall. */
  private show(happenings: readonly Happening[]): void {
    this.tutorial?.observe(happenings, this.state);
    this.wordWins(happenings);
    const started = happenings.find((h) => h.kind === 'fight-started');
    let seconds = 0;
    if (started && started.kind === 'fight-started') {
      const rivalFigure = this.state.fight?.rival
        ? this.rivals?.figureOf(this.state.fight.rival.id)
        : null;
      const standing = rivalFigure
        ? figureActor(rivalFigure)
        : started.creature
          ? (this.scene.creatures.get(started.creature) ?? null)
          : null;
      seconds = this.director.begin(started.foe.monster, standing);
      this.say(
        started.creature
          ? `${capitalised(theCreature(started.foe.name))} turns to face you.`
          : `${capitalised(aCreature(started.foe.name))} steps out to meet you.`,
      );
    }
    const inFight = happenings.filter(
      (h) => !['fight-started', 'moved', 'entered'].includes(h.kind),
    );
    seconds += this.director.play(inFight);
    this.cueFor(happenings);
    for (const h of happenings) {
      if (h.kind === 'level-up') this.toast(`Level ${h.level}! You feel stronger.`);
      if (h.kind === 'rested' || h.kind === 'traded' || (h.kind === 'event' && !this.state.fight))
        this.say(h.text);
      if (h.kind === 'refused' && !this.state.fight) this.refuse(h.reason);
      if (h.kind === 'rival-said') this.say(`${h.name}: “${h.line}”`);
      if (
        h.kind === 'rival-news' ||
        h.kind === 'ambush' ||
        h.kind === 'duel-won' ||
        h.kind === 'duel-lost'
      )
        this.say(h.text);
      if (h.kind === 'realm-news') this.toast(h.news);
      if (h.kind === 'crowned' && h.who === 'hero')
        this.crowning = { title: `${h.word} ${this.state.hero.name}`, day: this.state.clock.day };
      if (h.kind === 'crowned' && h.who !== 'hero') this.say(h.text);
      if (h.kind === 'grail-touched' && h.who === 'hero') {
        this.say(h.text);
        if (h.outcome !== 'turned-away') this.grail?.flare(h.outcome === 'stirred' ? 0.5 : 0.25);
      }
      if (h.kind === 'grail-near') this.say(h.text);
      if (h.kind === 'joined-circle' && h.who === 'hero')
        this.joining = { name: this.state.hero.name, day: this.state.clock.day };
      else if (h.kind === 'joined-circle') this.toast(h.text);
      if (h.kind === 'lightbearer' && h.who === 'hero') this.playGrailMoment(this.state.hero.name);
      else if (h.kind === 'lightbearer') this.toast(h.text);
    }
    this.rivals?.sync(rivalsHere(this.state), true);
    this.watchRidge();
    this.crownTheHero();
    if (seconds > 0.05) {
      const token = this.beginWait();
      this.timeline.at(seconds, () => {
        this.endWait(token);
        this.afterShow(happenings);
      });
    } else {
      this.afterShow(happenings);
    }
    this.refresh();
  }

  /** Walks the batch's wins forward from the experience the hero had before them. */
  private wordWins(happenings: readonly Happening[]): void {
    const wins = happenings.filter((h) => h.kind === 'fight-won');
    let experience =
      this.state.hero.experience -
      wins.reduce((sum, h) => sum + (h.kind === 'fight-won' ? h.experience : 0), 0);
    for (const win of wins) {
      if (win.kind !== 'fight-won') continue;
      const words = progressWords(experience, experience + win.experience);
      if (words) this.winWords.set(win, words);
      experience += win.experience;
    }
  }

  private beginWait(): number {
    this.busy = true;
    return ++this.busyToken;
  }

  private endWait(token: number): void {
    if (token === this.busyToken) this.busy = false;
  }

  private afterShow(happenings: readonly Happening[]): void {
    const state = this.state;
    if (state.ended) {
      this.tutorial?.dismiss();
      this.events.ended(state);
      return;
    }
    if (
      !state.fight &&
      this.director.foe === null &&
      happenings.some((h) => ['fight-won', 'fled', 'foe-fled', 'flocked'].includes(h.kind))
    ) {
      // The fight is over; the place may have changed (slipping away, being sent far).
      const key = `${state.place.cell.cx},${state.place.cell.cy}`;
      if (key !== `${this.scene.contents.cell.cx},${this.scene.contents.cell.cy}`) {
        this.travel(() => {});
      } else {
        const at = toScene(state.place.u, state.place.v);
        this.startWalk(at, () => {});
      }
    }
    if (!state.fight) this.director.end(WALKING);
    this.refresh();
  }

  private resumeFight(): void {
    const fight = this.state.fight!;
    this.director.begin(
      fight.foe.monster,
      this.state.fightCreature
        ? (this.scene.creatures.get(this.state.fightCreature) ?? null)
        : null,
    );
  }

  /** Brings every panel up to date with the engine's state. */
  refresh(): void {
    const state = this.state;
    this.character.refresh(state);
    if (!state.fight) this.closeSpellHand();
    this.hud.status(statusView(state));
    this.hud.clock({ day: state.clock.day, hour: state.clock.hour });
    this.hud.quest(questView(state, this.settings.dailyNumber ?? null));
    this.scene.ring.setHour(state.clock.hour);
    const fight = state.fight;
    const offering = !!state.pending;
    this.hud.fight(fight && !offering && !this.travelling ? fightView(fight, state.hero) : null);
    if (fight?.wits && fight.wits !== this.witsOpenFor) {
      this.witsOpenFor = fight.wits;
      this.witsLeft =
        this.settings.witsTimer === 'relaxed' ? fight.wits.seconds * 2 : fight.wits.seconds;
    }
    if (!fight?.wits) this.witsOpenFor = null;
    this.hud.wits(
      fight?.wits ? witsView(fight.wits, this.witsLeft, this.settings.witsTimer) : null,
    );
    this.wireWits();
    // A question from the road (a trading post, a choice, a find) rings once as it opens.
    const asking = state.pending ? `${state.pending.kind}:${state.pending.id}` : null;
    if (asking && asking !== this.lastAsked) this.events.cue?.('choice');
    this.lastAsked = asking;
    this.dialogs.show(state.pending, state.hero);
    this.frameDialog(state);
    this.tutorial?.refresh(state);
    this.welcomeTheSage();
  }

  /**
   * While a dialog is open at a landmark, the camera stands back to show it and the person who
   * keeps it on the left of the picture, the dialog on the right.
   */
  private frameDialog(state: SagaState): void {
    const kind: LandmarkKind | null =
      state.pending?.kind === 'trading-post'
        ? 'trading-post'
        : state.pending?.id === 'cart'
          ? 'cart'
          : null;
    const at = kind ? this.landmarkAt(kind) : null;
    if (kind && at) {
      const yaw = 0.32;
      const right = new Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
      const focus = new Vector3(at.x, 0, at.z)
        .addScaledVector(right, 3.4)
        .add(new Vector3(0, 0, 1));
      focus.y = this.scene.ring.groundAt(focus.x, focus.z);
      this.dialogFocus = focus;
      // Low, near eye height, so the keeper's face shows under the awning's edge.
      this.rig.setGoal({ yaw, pitch: 0.11, distance: 10.5, lookHeight: 1.5 });
    } else if (this.dialogFocus && !this.dialogs.hasLocal) {
      this.dialogFocus = null;
      this.rig.setGoal(WALKING);
    }
  }

  private wireCards(): void {
    this.overlay.addEventListener('click', (event) => {
      const card = (event.target as HTMLElement).closest<HTMLElement>('.rw-card');
      if (card?.dataset.card) this.playCard(card.dataset.card as CardId);
    });
  }

  private wireWits(): void {
    for (const option of this.overlay.querySelectorAll<HTMLElement>('.rw-wits .rw-option')) {
      option.onclick = () => this.answerWits(Number(option.dataset.option));
    }
  }

  playCard(card: CardId, spell?: HandOption): void {
    const fight = this.state.fight;
    if (!fight || this.busy || this.paused || fight.wits) return;
    if (card === 'spell') {
      if (spell) this.cast(spell);
      else this.openSpellHand();
      return;
    }
    this.closeSpellHand();
    this.send({ kind: 'card', card });
  }

  /** What the spell hand holds this turn: the engine's own list, the ring among the spells. */
  private handOptions(): SpellOption[] {
    const fight = this.state.fight;
    if (!fight) return [];
    return cardInfo(fight, this.state.hero).find((c) => c.card === 'spell')?.spells ?? [];
  }

  /**
   * The spell hand opens over the cards: each spell with its cost and odds, the ring if one is
   * carried, and the reason beside any that cannot be used. A number key or a click casts it.
   */
  private openSpellHand(): void {
    const options = this.handOptions();
    if (!options.some((o) => o.available)) {
      this.refuse('No spell is ready: you need more magic or more mana.');
      return;
    }
    const hero = this.state.hero;
    const boltMana = Math.max(1, Math.floor(hero.mana / 3));
    const detail = (o: SpellOption): string => {
      if (!o.available) return o.reason ?? 'Not now';
      if (o.id === 'ring') return 'Its power for this fight; every ring has its price.';
      if (o.id === 'bolt' && o.damagePerMana)
        return `Spends ${boltMana} mana · ${o.damagePerMana.min * boltMana}–${o.damagePerMana.max * boltMana} harm`;
      if (o.chance !== undefined)
        return `Works ${Math.round(o.chance * 100)} % · costs all your mana`;
      return `${o.mana} mana`;
    };
    this.spellHandEl.innerHTML = `
      <header><span class="rw-kicker">${GLYPHS.spell} Spell hand</span><small>${Math.floor(hero.mana)} mana</small></header>
      <ol>${options
        .map(
          (
            o,
            k,
          ) => `<li><button class="rw-power" data-cast="${o.id}" ${o.available ? '' : 'disabled'}>
            <kbd>${k + 1}</kbd><b>${o.label}</b></button><small>${detail(o)}</small></li>`,
        )
        .join('')}</ol>
      <p class="rw-spellhand__close"><kbd>Esc</kbd> to choose another card</p>`;
    for (const button of this.spellHandEl.querySelectorAll<HTMLButtonElement>('[data-cast]'))
      button.onclick = () => this.cast(button.dataset.cast as HandOption);
    this.spellHandEl.hidden = false;
    this.spellHandEl.querySelector<HTMLButtonElement>('[data-cast]:not(:disabled)')?.focus();
  }

  private closeSpellHand(): void {
    this.spellHandEl.hidden = true;
  }

  private cast(spell: HandOption): void {
    const option = this.handOptions().find((o) => o.id === spell);
    if (!option?.available) {
      this.refuse(option?.reason ?? 'That is not in your hand now.');
      return;
    }
    this.closeSpellHand();
    const mana = spell === 'bolt' ? Math.max(1, Math.floor(this.state.hero.mana / 3)) : undefined;
    this.send({ kind: 'card', card: 'spell', spell, ...(mana ? { mana } : {}) });
  }

  private answerWits(option: number): void {
    if (!this.state.fight?.wits || this.busy) return;
    this.send({ kind: 'wits-answer', option });
  }

  private tickWits(delta: number): void {
    const wits = this.state?.fight?.wits;
    if (!wits || this.settings.witsTimer === 'off' || this.paused || this.busy) return;
    this.witsLeft = Math.max(0, this.witsLeft - delta);
    this.hud.wits(witsView(wits, this.witsLeft, this.settings.witsTimer));
    this.wireWits();
    if (this.witsLeft <= 0) this.answerWits(-1);
  }

  // ——— Rest, map, captions ———

  rest(): void {
    if (!this.canAct()) return;
    this.clearProposal();
    this.hero.setStance('seated');
    this.send({ kind: 'rest' });
    this.timeline.at(1.2, () => {
      if (!this.state.fight) this.hero.setStance('relaxed');
    });
  }

  /** The results card stands alone over the painting: no status, captions or coaching behind it. */
  conceal(): void {
    this.overlay.hidden = true;
    this.clearProposal();
  }

  /**
   * The hero's portrait for the results card, painted by the same brush as play: the camera steps
   * in front of the hero for one frame, the painting is copied out, and the view is put back.
   */
  paintPortrait(size = 320): HTMLCanvasElement {
    const camera = this.stage.camera;
    const saved = {
      position: camera.position.clone(),
      quaternion: camera.quaternion.clone(),
      fov: camera.fov,
      near: camera.near,
    };
    const others = [
      ...this.scene.creatures.values(),
      ...(this.director.foe ? [this.director.foe] : []),
    ];
    const shown = others.map((actor) => actor.root.visible);
    others.forEach((actor) => (actor.root.visible = false));
    this.marker.hide();

    const hero = this.hero;
    hero.setArmed(false);
    hero.setStance('relaxed');
    // A second of settling, so cloth and limbs come to rest in the new pose.
    for (let k = 1; k <= 30; k++) hero.update(this.stage.clock.now + k / 30, 1 / 30);
    const height = hero.design.proportions.height;
    const head = hero.position.clone().setY(hero.position.y + height * 0.86);
    // A three-quarter view, a little above the eyes, as painters sit: head and shoulders.
    const turn = hero.facing + 0.45;
    const distance = height * 0.95;
    camera.fov = 26;
    // Anything between the painter and the sitter (a stall's wall, a branch) is left out.
    camera.near = Math.max(0.05, distance - 0.6);
    camera.position.set(
      head.x + Math.sin(turn) * distance,
      head.y + height * 0.04,
      head.z + Math.cos(turn) * distance,
    );
    camera.updateProjectionMatrix();
    camera.lookAt(head.x, head.y - height * 0.08, head.z);
    this.scene.ring.aimFill(camera.position, hero.position);
    // Drawn directly: a stage frame would let the camera rig pull the view straight back.
    this.stage.pipeline.render(this.stage.renderer, this.scene.ring.scene, camera);

    const source = this.stage.renderer.domElement;
    const side = Math.min(source.width, source.height) * 0.92;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    canvas
      .getContext('2d')!
      .drawImage(
        source,
        (source.width - side) / 2,
        (source.height - side) / 2,
        side,
        side,
        0,
        0,
        size,
        size,
      );

    camera.position.copy(saved.position);
    camera.quaternion.copy(saved.quaternion);
    camera.fov = saved.fov;
    camera.near = saved.near;
    camera.updateProjectionMatrix();
    others.forEach((actor, k) => (actor.root.visible = shown[k]!));
    return canvas;
  }

  toggleMap(open = !this.map.isOpen): void {
    if (open && (!this.canAct() || this.state.fight)) return;
    if (open) {
      this.clearProposal();
      if (!this.map.isOpen) this.events.cue?.('map-open');
      this.map.open(this.state, this.settings.appearance);
    } else {
      this.map.close();
      this.stage.scene = this.scene.ring.scene;
      this.stage.renderer.domElement.focus();
    }
    this.tutorial?.mapOpened(open);
  }

  say(text: string): void {
    this.hud.caption(text);
  }

  private refuse(reason: string): void {
    this.say(reason);
    this.overlay.classList.remove('rw-shake');
    void this.overlay.offsetWidth;
    this.overlay.classList.add('rw-shake');
  }

  private toast(text: string): void {
    const node = document.createElement('div');
    node.className = 'rw-toast rw-panel';
    node.innerHTML = `${GLYPHS.crown}<span>${text}</span>`;
    this.overlay.append(node);
    this.timeline.at(3.2, () => node.remove());
  }

  private pop(text: string, at: Vector3, kind: 'hit' | 'hurt' | 'note'): void {
    const node = document.createElement('div');
    node.className = `rw-pop rw-pop--${kind}`;
    node.textContent = text;
    this.overlay.append(node);
    const start = at.clone();
    this.timeline.add(
      0,
      1.1,
      (t) => {
        const screen = this.toScreen(start.clone().setY(start.y + t * 0.8));
        node.style.left = `${screen.x}px`;
        node.style.top = `${screen.y}px`;
        node.style.opacity = String(1 - Math.max(0, t - 0.6) * 2.5);
      },
      () => node.remove(),
    );
  }

  // ——— Input ———

  private canAct(): boolean {
    return (
      !this.busy &&
      !this.paused &&
      !this.map.isOpen &&
      !this.walk &&
      !this.state.fight &&
      !this.state.pending &&
      !this.state.ended
    );
  }

  private onPointer(event: PointerEvent): void {
    if (this.busy && this.timeline.busy) {
      this.timeline.skip();
      return;
    }
    if (this.map.isOpen) return;
    const point = this.groundUnder(event.clientX, event.clientY);
    if (!point) return;
    if (
      this.proposal &&
      !this.proposal.viaKeyboard &&
      distanceBetween(point, this.proposal.to) < 1.4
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
    const hit = this.raycaster.intersectObject(this.scene.ring.terrain.mesh, false)[0];
    return hit ? { x: hit.point.x, z: hit.point.z } : null;
  }

  private onKey(event: KeyboardEvent): void {
    if (this.destroyed || this.paused || event.defaultPrevented) return;
    if (this.dialogs.isOpen) {
      // Typing a quantity in the trading post keeps its digits; everything else answers the dialog.
      if ((event.target as HTMLElement).tagName === 'INPUT' && event.key !== 'Escape') return;
      this.dialogs.key(event);
      return;
    }
    if (this.rivalPanel.isOpen && ['Escape', 'p', 'P'].includes(event.key)) {
      event.preventDefault();
      event.stopPropagation();
      this.rivalPanel.toggle(this.state);
      return;
    }
    if (this.character.isOpen && ['Escape', 'c', 'C', 'i', 'I'].includes(event.key)) {
      event.preventDefault();
      event.stopPropagation();
      this.character.toggle(this.state);
      return;
    }
    if (this.map.isOpen) {
      if (event.key === 'Escape' || event.key === 'm' || event.key === 'M') {
        event.preventDefault();
        event.stopPropagation();
        this.toggleMap(false);
      } else this.map.onKey(event);
      return;
    }
    if (this.state.fight) return this.onFightKey(event);
    if (event.key === 'Escape' && this.proposal) {
      event.preventDefault();
      event.stopPropagation();
      this.clearProposal();
      return;
    }
    if (!this.focusIsOnTheWorld() || this.busy) return;
    if (event.key === 'm' || event.key === 'M') return this.toggleMap(true);
    if (event.key === 'r' || event.key === 'R') return this.rest();
    if (event.key === 'c' || event.key === 'C' || event.key === 'i' || event.key === 'I') {
      this.character.toggle(this.state);
      return;
    }
    if (event.key === 'p' || event.key === 'P') {
      this.rivalPanel.toggle(this.state);
      return;
    }
    const compass = this.compassFor(event);
    if (compass) {
      event.preventDefault();
      return this.compassMove(compass);
    }
    if (isNudgeKey(event.key)) return this.moveCursor(event);
    if (event.key === 'Tab') return this.nextPointOfInterest(event);
    if (event.key === 'Enter') return this.onEnter(event);
  }

  /** The original's compass moves: H J K L, n and e, and N E S W with Shift (unshifted w and s are WASD and walk the cursor). */
  private compassFor(event: KeyboardEvent): 'north' | 'south' | 'east' | 'west' | null {
    if (event.ctrlKey || event.metaKey || event.altKey) return null;
    if (event.shiftKey && 'NESW'.includes(event.key)) return COMPASS[event.key]!;
    if (!event.shiftKey && 'hjkl'.includes(event.key)) return COMPASS[event.key]!;
    if (!event.shiftKey && (event.key === 'n' || event.key === 'e')) return COMPASS[event.key]!;
    return null;
  }

  compassMove(edge: 'north' | 'south' | 'east' | 'west'): void {
    if (!this.canAct()) return;
    if (!this.scene.contents.exits[edge]) {
      this.refuse('The way on is closed for now.');
      return;
    }
    const here = { x: this.hero.position.x, z: this.hero.position.z };
    const to =
      edge === 'north'
        ? { x: here.x, z: -EDGE }
        : edge === 'south'
          ? { x: here.x, z: EDGE }
          : edge === 'east'
            ? { x: EDGE, z: here.z }
            : { x: -EDGE, z: here.z };
    this.walkThenAct(to, () => this.cross(edge));
  }

  private onFightKey(event: KeyboardEvent): void {
    if (this.busy) {
      if (event.key === ' ' || event.key === 'Enter') this.timeline.skip();
      return;
    }
    const wits = this.state.fight?.wits;
    if (wits && /^[1-9]$/.test(event.key)) {
      event.preventDefault();
      this.answerWits(Number(event.key) - 1);
      return;
    }
    if (!this.spellHandEl.hidden) {
      event.preventDefault();
      if (event.key === 'Escape') this.closeSpellHand();
      const option = /^[1-9]$/.test(event.key)
        ? this.handOptions()[Number(event.key) - 1]
        : undefined;
      if (option) this.cast(option.id);
      return;
    }
    const cards: Record<string, CardId> = {
      '1': 'strike',
      '2': 'feint',
      '3': 'slip',
      '4': 'spell',
      '5': 'graze',
      '6': 'wits',
    };
    const card = cards[event.key];
    if (card) {
      event.preventDefault();
      this.playCard(card);
    }
  }

  private focusIsOnTheWorld(): boolean {
    const active = document.activeElement;
    return (
      active === document.body ||
      active === this.stage.renderer.domElement ||
      active === null ||
      active === this.host
    );
  }

  private moveCursor(event: KeyboardEvent): void {
    event.preventDefault();
    if (!isNudgeKey(event.key)) return;
    const start = this.cursor ??
      this.proposal?.to ?? {
        x: this.hero.position.x + Math.sin(this.hero.facing) * 2,
        z: this.hero.position.z + Math.cos(this.hero.facing) * 2,
      };
    const area = {
      minX: -SCENE_SPAN / 2 - 1.5,
      maxX: SCENE_SPAN / 2 + 1.5,
      minZ: -SCENE_SPAN / 2 - 1.5,
      maxZ: SCENE_SPAN / 2 + 1.5,
    };
    this.cursor = nudge(start, event.key as NudgeKey, this.rig.framing.yaw, 1.6, area);
    this.marker.showCursor(this.cursor, this.scene.ring.groundAt);
    this.propose(this.cursor, true);
  }

  private nextPointOfInterest(event: KeyboardEvent): void {
    event.preventDefault();
    const from = { x: this.hero.position.x, z: this.hero.position.z };
    const creatures = [...this.scene.creatures.entries()]
      .filter(([, actor]) => actor.root.visible)
      .map(([id, actor]) => ({
        id,
        name: 'A creature',
        at: { x: actor.position.x, z: actor.position.z },
      }));
    const next = cyclePoint(
      [...this.scene.ring.points, ...creatures],
      this.pointOfInterest,
      event.shiftKey,
      from,
    );
    if (!next) return;
    this.pointOfInterest = next.id;
    this.cursor = { ...next.at };
    this.marker.showCursor(this.cursor, this.scene.ring.groundAt);
    this.propose(next.at, true, next.name);
  }

  private onEnter(event: KeyboardEvent): void {
    event.preventDefault();
    if (this.proposal) {
      this.confirm();
      return;
    }
    this.propose(
      {
        x: this.hero.position.x + Math.sin(this.hero.facing) * 3,
        z: this.hero.position.z + Math.cos(this.hero.facing) * 3,
      },
      true,
    );
  }

  /** For tests and recordings: where things are, in plain data. */
  snapshot() {
    const state = this.state;
    return {
      cell: state.place.cell,
      hero: { x: this.hero.position.x, z: this.hero.position.z },
      fight: state.fight
        ? { foe: state.fight.foe.name, energy: state.fight.foe.energy, wits: !!state.fight.wits }
        : null,
      foeAt: this.director.foe
        ? {
            x: this.director.foe.position.x,
            y: this.director.foe.position.y,
            z: this.director.foe.position.z,
            visible: this.director.foe.root.visible,
            inScene: this.director.foe.root.parent !== null,
            scale: this.director.foe.root.scale.x,
          }
        : null,
      camera: {
        x: this.stage.camera.position.x,
        y: this.stage.camera.position.y,
        z: this.stage.camera.position.z,
      },
      facing: this.hero.facing,
      pending: state.pending?.id ?? null,
      busy: this.busy,
      walking: this.walk !== null,
      mapOpen: this.map.isOpen,
      landmarks: this.scene.landmarks.map((l) => ({ kind: l.kind, ...standingSpot(l.kind, l.at) })),
      creatures: [...this.scene.creatures.entries()].map(([id, a]) => ({
        id,
        x: a.position.x,
        z: a.position.z,
        visible: a.root.visible,
      })),
      ended: state.ended,
      day: state.clock.day,
      level: state.hero.level,
      gold: Math.floor(state.hero.gold),
    };
  }

  /** For tests and recordings: show the path to a scene point, as one click there would. */
  proposeAt(x: number, z: number): void {
    this.propose({ x, z }, false);
  }

  /** For tests and recordings: where the Grail stands in this scene, if it is here. */
  grailSpot(): { x: number; z: number } | null {
    return this.grail ? { x: this.grail.cupAt.x, z: this.grail.cupAt.z } : null;
  }

  /** For tests and recordings: walk to a scene point as a click there and a confirm would. */
  walkToward(x: number, z: number): void {
    this.propose({ x, z }, false);
    this.confirm();
  }
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

/** The quest line's words for the HUD, or none outside a Quest. */
function questView(state: SagaState, daily: number | null): QuestView | null {
  if (state.mode !== 'quest' || !state.quest) return null;
  const progress = questProgress(state);
  return {
    goal: questTitle(state),
    progress: progress.progressWords,
    share: progress.progressShare,
    daysLeft: questDaysLeft(state),
    daily,
  };
}
