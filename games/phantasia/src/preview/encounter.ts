import type { FogExp2 } from 'three';
import { Vector3 } from 'three';
import type { Figure } from '../actors/figure';
import { Duel, PREVIEW_SEED, type MoveId, type TurnReport } from '../combat/duel';
import { BOAR_HIDING, BOAR_STAND, type EmberWood } from '../rings/ember-wood';
import type { CameraRig } from '../stage/camera-rig';
import type { ScreenEffects } from '../stage/painterly';
import type { Hud, HeroStatus } from '../ui/hud';
import { wind } from '../world/wind';
import { easeInOut, easeOut, there, type Timeline } from './timeline';

export type EncounterPhase =
  'waiting' | 'stirring' | 'emerging' | 'choosing' | 'acting' | 'won' | 'fled' | 'lost';

export const FOE_NAME = 'Thornback boar';

/** What the encounter needs from the preview around it. */
export interface EncounterStage {
  ring: EmberWood;
  hero: Figure;
  rig: CameraRig;
  effects: ScreenEffects;
  timeline: Timeline;
  hud: Hud;
  status: HeroStatus;
  reducedMotion(): boolean;
  /** Screen position of a world point, for rewards that rise from the creature. */
  toScreen(point: Vector3): { x: number; y: number };
  /** Called when the fight is over and the hero may walk again. */
  release(): void;
  updateStatus(): void;
  now(): number;
}

const scratch = new Vector3();

/**
 * The meeting with the thornback boar: the wood goes quiet, the mist thickens, two eyes glow
 * between the trunks, the creature steps out, and a short seeded duel plays out in the world
 * itself, with no separate battle screen.
 */
export class Encounter {
  phase: EncounterPhase = 'waiting';
  private released = false;
  private duel = new Duel(PREVIEW_SEED);
  private baseFog = 0;
  private fightFocus = new Vector3();
  private baseWind = 1;

  constructor(private readonly stage: EncounterStage) {
    this.hideBoar();
  }

  get fighting(): boolean {
    return this.phase === 'choosing' || this.phase === 'acting' || this.phase === 'emerging';
  }

  get turn(): number {
    return this.duel.snapshot().turn;
  }

  get outcome(): string {
    return this.duel.snapshot().outcome;
  }

  /** The point the camera should hold during the fight, or null to follow the hero. */
  cameraFocus(): Vector3 | null {
    // Held through the retreat too, so the camera does not swing round while the boar walks off.
    const framed: EncounterPhase[] = ['stirring', 'emerging', 'choosing', 'acting', 'won'];
    return framed.includes(this.phase) && !this.released ? this.fightFocus : null;
  }

  private get boar() {
    return this.stage.ring.boar;
  }

  private hideBoar(): void {
    const { ring } = this.stage;
    this.boar.place(BOAR_HIDING, ring.groundAt(BOAR_HIDING.x, BOAR_HIDING.z));
    this.boar.eyeGlow = 0;
    this.boar.speed = 0;
    this.boar.lunge = 0;
    this.boar.recoil = 0;
    this.boar.root.visible = false;
  }

  /** Back to the start, cancelling anything still playing. */
  reset(): void {
    this.stage.timeline.clear();
    this.prepare();
  }

  /** Creature hidden, weather calm, a fresh seeded duel; leaves other choreography running. */
  prepare(): void {
    this.restoreWeather(true);
    this.hideBoar();
    this.duel = new Duel(PREVIEW_SEED);
    this.phase = 'waiting';
    this.released = false;
    this.stage.hud.showFight(false);
    this.stage.hero.draw(false);
    this.stage.hero.wardStrength(0);
  }

  /** Starts the meeting; the hero has just walked past the encounter line. */
  begin(): void {
    if (this.phase !== 'waiting') return;
    const { ring, hero, timeline, hud, rig } = this.stage;
    const fog = ring.scene.fog as FogExp2;
    this.baseFog = fog.density;
    this.baseWind = wind.uWindStrength.value;
    this.phase = 'stirring';
    hero.speed = 0;
    hero.lookAt(new Vector3(BOAR_HIDING.x, 0, BOAR_HIDING.z));
    this.boar.root.visible = true;
    this.boar.facing = Math.atan2(hero.position.x - BOAR_HIDING.x, hero.position.z - BOAR_HIDING.z);
    hud.say('The birds go quiet. Something is watching from the mist.');

    // The wood holds its breath: the wind drops and the mist comes in.
    timeline.add(0, 2.0, (t) => {
      const k = easeInOut(t);
      fog.density = this.baseFog * (1 + 1.4 * k);
      ring.mist.thickness = 1 + 1.3 * k;
      wind.uWindStrength.value = this.baseWind * (1 - 0.7 * k);
    });
    timeline.add(0.7, 1.3, (t) => (this.boar.eyeGlow = easeOut(t)));
    timeline.at(2.2, () => this.emerge());
    // Swing round so the hero stands aside and the dark between the trunks is in plain view.
    const toHiding = Math.atan2(BOAR_HIDING.x - hero.position.x, BOAR_HIDING.z - hero.position.z);
    this.fightFocus.set(
      (hero.position.x * 2 + BOAR_HIDING.x) / 3,
      hero.position.y,
      (hero.position.z * 2 + BOAR_HIDING.z) / 3,
    );
    rig.setGoal({ yaw: toHiding + Math.PI + 0.55, pitch: 0.16, distance: 8.5, lookHeight: 1.5 });
    rig.followRate = 1.4;
  }

  private emerge(): void {
    const { ring, hero, timeline, hud, rig } = this.stage;
    this.phase = 'emerging';
    const from = new Vector3(BOAR_HIDING.x, 0, BOAR_HIDING.z);
    const to = new Vector3(BOAR_STAND.x, 0, BOAR_STAND.z);
    const facing = Math.atan2(to.x - from.x, to.z - from.z);
    this.boar.facing = facing;
    const walk = from.distanceTo(to) / 1.4;
    timeline.add(0, walk, (t) => {
      const k = easeInOut(t);
      const x = from.x + (to.x - from.x) * k;
      const z = from.z + (to.z - from.z) * k;
      this.boar.place({ x, z }, ring.groundAt(x, z));
      this.boar.speed = t < 1 ? 1.4 : 0;
    });
    // Frame hero and creature together in a three-quarter view, the world still moving behind.
    const toBoar = Math.atan2(to.x - hero.position.x, to.z - hero.position.z);
    // Hold a point a little nearer the creature than the hero: it is the new thing in the frame.
    this.fightFocus.set(
      hero.position.x * 0.45 + to.x * 0.55,
      (hero.position.y + ring.groundAt(to.x, to.z)) / 2,
      hero.position.z * 0.45 + to.z * 0.55,
    );
    rig.setGoal({ yaw: toBoar + Math.PI + 0.9, pitch: 0.19, distance: 8.6, lookHeight: 1.15 });
    timeline.at(walk, () => {
      this.boar.facing = Math.atan2(hero.position.x - to.x, hero.position.z - to.z);
      hero.facing = Math.atan2(to.x - hero.position.x, to.z - hero.position.z);
      hero.lookAt(null);
      this.snort();
      hud.say('A thornback boar blocks the trail. It snorts, unimpressed.');
    });
    timeline.at(walk + 0.9, () => {
      hero.draw(true);
      this.phase = 'choosing';
      hud.showFight(true);
      this.refreshFightHud(true);
    });
  }

  private snort(): void {
    const { ring } = this.stage;
    const now = this.stage.now();
    this.boar.snort(now);
    this.boar.root.updateMatrixWorld(true);
    const snout = this.boar.snout(new Vector3());
    const direction = new Vector3(Math.sin(this.boar.facing), -0.1, Math.cos(this.boar.facing));
    ring.breath.exhale(snout, direction, 6);
  }

  private refreshFightHud(enabled: boolean): void {
    const snapshot = this.duel.snapshot();
    this.stage.hud.foeStatus(
      FOE_NAME,
      snapshot.foe.current,
      snapshot.foe.max,
      snapshot.intent,
      snapshot.foeSlowed,
    );
    this.stage.hud.showCards(this.duel.cards(), enabled);
    this.stage.status.energy = snapshot.hero.current;
    this.stage.status.maxEnergy = snapshot.hero.max;
    this.stage.updateStatus();
  }

  /** The player picked a card. */
  play(move: MoveId): TurnReport | null {
    if (this.phase !== 'choosing') return null;
    this.phase = 'acting';
    const report = this.duel.play(move);
    this.stage.hud.showCards(this.duel.cards(), false);
    const heroDone = this.animateHero(report);
    const foeDone = report.foeAction ? this.animateFoe(report, heroDone + 0.25) : heroDone;
    this.stage.timeline.at(foeDone + 0.2, () => this.afterTurn(report));
    return report;
  }

  /** The hero's move; returns when it has finished, in seconds from now. */
  private animateHero(report: TurnReport): number {
    const { hero, timeline, hud } = this.stage;
    const calm = this.stage.reducedMotion();
    switch (report.move) {
      case 'strike':
      case 'feint': {
        const heavy = report.move === 'strike';
        const reach = heavy ? 1.0 : 0.6;
        const duration = heavy ? 0.75 : 0.5;
        hud.say(
          report.succeeded
            ? heavy
              ? 'A heavy blow lands.'
              : 'A quick feint catches it off guard.'
            : 'The boar shoulders the blow aside.',
        );
        timeline.add(
          0,
          duration,
          (t) => {
            hero.pose.lunge = there(t) * reach;
            hero.pose.swing = Math.min(1, Math.max(0, (t - 0.25) / 0.3));
          },
          () => {
            hero.pose.swing = 0;
            hero.pose.lunge = 0;
          },
        );
        if (report.succeeded)
          timeline.at(duration * 0.5, () => this.impactOnBoar(heavy ? 1 : 0.55, calm));
        else timeline.add(duration * 0.4, 0.4, (t) => (this.boar.recoil = there(t) * 0.25));
        return duration;
      }
      case 'ward': {
        hud.say(
          report.succeeded
            ? 'A pale ward shimmers up between you.'
            : 'The ward flickers and fails.',
        );
        timeline.add(0, 0.5, (t) => {
          hero.pose.guard = easeOut(t);
          hero.wardStrength(report.succeeded ? easeOut(t) : there(t) * 0.5);
        });
        return 0.55;
      }
      case 'slip': {
        if (report.succeeded) {
          hud.say('You back away. The mist closes behind you.');
          this.slipAway();
          return 2.6;
        }
        hud.say('You try to slip away, but the boar cuts you off.');
        timeline.add(0, 0.5, (t) => (hero.pose.lunge = -there(t) * 0.7));
        return 0.5;
      }
    }
  }

  private impactOnBoar(strength: number, calm: boolean): void {
    const { ring, rig, effects, timeline } = this.stage;
    this.boar.root.updateMatrixWorld(true);
    ring.leaves.burst(this.boar.flank(scratch), calm ? 6 : Math.round(16 * strength));
    if (!calm) rig.shake(0.28 * strength);
    timeline.add(0, 0.28, (t) => (effects.flash = (1 - t) * 0.45 * strength));
    timeline.add(0, 0.6, (t) => (this.boar.recoil = there(t) * strength));
  }

  /** The creature's answer; returns when it has finished. */
  private animateFoe(report: TurnReport, after: number): number {
    const { hero, timeline, rig, effects, hud, ring } = this.stage;
    const calm = this.stage.reducedMotion();
    const action = report.foeAction!;
    if (action === 'snort') {
      timeline.at(after, () => {
        this.snort();
        hud.say('It snorts and paws the leaves, gathering itself.');
      });
      return after + 0.9;
    }
    const heavy = action === 'charge';
    const duration = heavy ? 0.8 : 0.6;
    timeline.add(after, duration, (t) => (this.boar.lunge = there(t) * (heavy ? 1.6 : 1)));
    timeline.at(after + duration * 0.45, () => {
      if (report.blockedByWard) {
        hud.say('Its tusks glance off the ward.');
        timeline.add(0, 0.3, (t) => (effects.flash = (1 - t) * 0.3));
        timeline.add(0, 0.6, (t) => hero.wardStrength(1 - t * 0.6));
        return;
      }
      hud.say(
        heavy ? 'The boar charges and knocks you back.' : 'A jab of the tusks catches your arm.',
      );
      hero.chest(scratch);
      ring.leaves.burst(scratch, calm ? 4 : 10);
      if (!calm) rig.shake(heavy ? 0.35 : 0.2);
      timeline.add(0, 0.5, (t) => (hero.pose.recoil = there(t) * (heavy ? 1 : 0.6)));
    });
    return after + duration;
  }

  private afterTurn(report: TurnReport): void {
    const { hero } = this.stage;
    // The ward lasts only through the creature's answer.
    hero.pose.guard = 0;
    hero.wardStrength(0);
    this.refreshFightHud(false);
    if (report.outcome === 'victory') return this.victory();
    if (report.outcome === 'fled') return;
    if (report.outcome === 'defeat') return this.defeat();
    this.phase = 'choosing';
    this.refreshFightHud(true);
  }

  private victory(): void {
    const { hero, timeline, hud, ring, status } = this.stage;
    this.phase = 'won';
    hud.showFight(false);
    hud.say('The boar huffs, turns, and melts back into the mist.');
    hero.draw(false);
    this.boar.root.updateMatrixWorld(true);
    const at = this.stage.toScreen(this.boar.flank(new Vector3()));
    const calm = this.stage.reducedMotion();
    hud.reward('+40 XP', 'xp', at, 0, calm);
    hud.reward('+12 gold', 'gold', { x: at.x + 30, y: at.y + 40 }, 250, calm);
    timeline.at(1.6, () => {
      status.xp += 40;
      status.gold += 12;
      this.stage.updateStatus();
    });
    // It is not shown dying: it turns and walks away into the mist.
    const from = this.boar.position.clone();
    const away = new Vector3(BOAR_HIDING.x - 1.5, 0, BOAR_HIDING.z - 6);
    this.boar.facing = Math.atan2(away.x - from.x, away.z - from.z);
    timeline.add(
      0.4,
      3.2,
      (t) => {
        const k = easeInOut(t);
        const x = from.x + (away.x - from.x) * k;
        const z = from.z + (away.z - from.z) * k;
        this.boar.place({ x, z }, ring.groundAt(x, z));
        this.boar.speed = t < 1 ? 1.0 : 0;
        this.boar.eyeGlow = 1 - k;
        ring.mist.thickness = 2.3 + k * 0.8;
      },
      () => {
        this.boar.root.visible = false;
        this.restoreWeather(false);
        this.released = true;
        this.stage.release();
      },
    );
  }

  private slipAway(): void {
    const { hero, timeline, ring, hud } = this.stage;
    hud.showFight(false);
    hero.draw(false);
    const from = hero.position.clone();
    const back = new Vector3(
      Math.sin(hero.facing + Math.PI),
      0,
      Math.cos(hero.facing + Math.PI),
    ).multiplyScalar(2.6);
    timeline.add(
      0,
      2.2,
      (t) => {
        const k = easeInOut(t);
        hero.position.set(from.x + back.x * k, 0, from.z + back.z * k);
        hero.position.y = ring.groundAt(hero.position.x, hero.position.z);
        hero.speed = t < 1 ? 0.9 : 0;
        ring.mist.thickness = 2.3 + k * 1.5;
        this.boar.eyeGlow = 1 - k;
      },
      () => {
        this.phase = 'fled';
        this.boar.root.visible = false;
        this.restoreWeather(false);
        this.released = true;
        this.stage.release();
      },
    );
  }

  private defeat(): void {
    const { hud } = this.stage;
    this.phase = 'lost';
    hud.showFight(false);
    hud.say('You stagger back towards the edge of the wood.');
    this.restoreWeather(false);
    this.released = true;
    this.stage.release();
  }

  private restoreWeather(immediately: boolean): void {
    const { ring, timeline, rig } = this.stage;
    const fog = ring.scene.fog as FogExp2;
    const plan = ring.lightPlan(ring.appearance);
    rig.followRate = 2.4;
    if (immediately || this.baseFog === 0) {
      fog.density = plan.fogDensity;
      ring.mist.thickness = 1;
      wind.uWindStrength.value = ring.windStrength;
      return;
    }
    const startFog = fog.density;
    timeline.add(0, 2.5, (t) => {
      const k = easeInOut(t);
      fog.density = startFog + (plan.fogDensity - startFog) * k;
      ring.mist.thickness = 1 + 2 * (1 - k);
      wind.uWindStrength.value = ring.windStrength * (0.3 + 0.7 * k);
    });
  }
}
