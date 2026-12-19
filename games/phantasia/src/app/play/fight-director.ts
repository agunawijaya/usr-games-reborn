import { Vector3 } from 'three';
import type { AdventurerFigure } from '../../actors/adventurer/figure';
import type { Happening } from '../../engine/types';
import type { Ring } from '../../rings/ring';
import type { CameraRig } from '../../stage/camera-rig';
import { easeInOut, type Timeline } from '../../stage/timeline';
import { creatureActor, type Actor } from '../creatures';

/**
 * How a fight looks: the camera leans in over the hero's shoulder, the foe steps out if it was
 * not already standing in the scene, and every happening the engine reports is played in order:
 * blows, flinches, a creature's trick, a friend arriving, the foe backing off into the trees.
 * The engine has already decided all of it; this only shows it, and says when it is done.
 */
export interface FightStage {
  ring(): Ring;
  hero(): AdventurerFigure;
  rig: CameraRig;
  timeline: Timeline;
  now(): number;
  reducedMotion(): boolean;
  /** A short number or word floating up from a point: damage, "slipped away". */
  pop(text: string, at: Vector3, kind: 'hit' | 'hurt' | 'note'): void;
  say(text: string): void;
  /** What a win brought, in words for the moment ("+12 % toward level 2"), or null. */
  winWords(happening: Happening): string | null;
}

const FIGHT_DISTANCE = 3.4;

export class FightDirector {
  foe: Actor | null = null;
  /** Whether the foe was made for this fight (a wandering one), so it leaves with it. */
  private spawned = false;
  private readonly midpoint = new Vector3();

  constructor(private readonly stage: FightStage) {}

  /** The camera's focus during the fight: between the two, nearer the foe. */
  focus(): Vector3 | null {
    if (!this.foe) return null;
    return this.midpoint.copy(this.stage.hero().position).lerp(this.foe.position, 0.45);
  }

  /** Opens a fight with a creature already in the scene, or one that steps out to meet the hero. */
  begin(monster: number, standing: Actor | null): number {
    const hero = this.stage.hero();
    const rig = this.stage.rig;
    const ring = this.stage.ring();
    if (standing) {
      this.foe = standing;
      this.spawned = false;
    } else {
      this.foe = creatureActor(monster, hero.look);
      this.spawned = true;
      // It steps out a few paces ahead, from the side the hero is facing.
      const ahead = new Vector3(Math.sin(hero.facing), 0, Math.cos(hero.facing)).multiplyScalar(
        FIGHT_DISTANCE + 2,
      );
      const at = hero.position.clone().add(ahead);
      this.foe.position.set(at.x, ring.groundAt(at.x, at.z), at.z);
      ring.scene.add(this.foe.root);
    }
    const foe = this.foe;
    // Square up: each faces the other, the foe closes to striking distance.
    const toFoe = foe.position.clone().sub(hero.position).setY(0);
    const distance = toFoe.length();
    const facing = Math.atan2(toFoe.x, toFoe.z);
    hero.facing = facing;
    hero.setStance('ready');
    foe.facing = facing + Math.PI;
    const start = foe.position.clone();
    const end = hero.position
      .clone()
      .addScaledVector(toFoe.normalize(), Math.min(distance, FIGHT_DISTANCE));
    const seconds = this.stage.reducedMotion() ? 0.01 : 0.9;
    this.stage.timeline.add(0, seconds, (t) => {
      const p = start.clone().lerp(end, easeInOut(t));
      foe.position.set(p.x, ring.groundAt(p.x, p.z), p.z);
      foe.speed = t < 1 ? 1.6 : 0;
    });
    // Over the hero's shoulder, a little to the side, so both read and the foe is never hidden.
    rig.setGoal({ yaw: facing + Math.PI + 0.55, pitch: 0.2, distance: 7.2, lookHeight: 1.3 });
    return seconds;
  }

  /** Plays what the engine reported; returns how many seconds it takes. */
  play(happenings: readonly Happening[]): number {
    let at = 0;
    for (const happening of happenings) at = this.playOne(happening, at);
    return at;
  }

  private playOne(happening: Happening, at: number): number {
    const hero = this.stage.hero();
    const timeline = this.stage.timeline;
    const foe = this.foe;
    const quick = this.stage.reducedMotion();
    const beat = quick ? 0.25 : 0.75;
    switch (happening.kind) {
      case 'hero-acted':
        timeline.at(at, () => {
          hero.act(happening.card === 'spell' ? 'cast' : 'strike', this.stage.now());
          this.stage.say(happening.text);
        });
        if (foe && happening.damage > 0) {
          timeline.at(at + 0.3, () => {
            foe.act('hurt', this.stage.now());
            this.stage.pop(
              String(Math.round(happening.damage)),
              foe.position.clone().setY(foe.position.y + foe.height),
              'hit',
            );
            if (!quick) this.stage.rig.shake(0.18);
          });
        }
        return at + beat;
      case 'foe-acted':
        timeline.at(at, () => {
          foe?.act('attack', this.stage.now());
          this.stage.say(happening.text);
        });
        if (happening.damage > 0) {
          timeline.at(at + 0.35, () => {
            hero.act('hurt', this.stage.now());
            this.stage.pop(
              String(Math.round(happening.damage)),
              hero.position.clone().setY(hero.position.y + 2),
              'hurt',
            );
            if (!quick) this.stage.rig.shake(0.3);
          });
        }
        return at + beat;
      case 'flocked':
        timeline.at(at, () => {
          this.stage.say(happening.text);
          this.retreat(this.foe, true);
          this.foe = null;
          this.begin(happening.foe.monster, null);
        });
        return at + beat * 1.4;
      case 'fight-won':
      case 'foe-fled':
        timeline.at(at, () => {
          this.stage.say(happening.text);
          const words = happening.kind === 'fight-won' ? this.stage.winWords(happening) : null;
          if (words) {
            const hero = this.stage.hero();
            this.stage.pop(words, hero.position.clone().setY(hero.position.y + 2.3), 'note');
          }
          this.retreat(foe, this.spawned);
        });
        return at + beat;
      case 'fled':
        timeline.at(at, () => this.stage.say(happening.text));
        return at + beat;
      case 'treasure':
      case 'event':
        timeline.at(at, () => this.stage.say(happening.text));
        return at + beat * 0.6;
      case 'refused':
        timeline.at(at, () => this.stage.say(happening.reason));
        return at;
      default:
        return at;
    }
  }

  /** A beaten or departing foe backs off and fades into the land; it is never shown falling. */
  private retreat(foe: Actor | null, remove: boolean): void {
    if (!foe) return;
    const ring = this.stage.ring();
    foe.act('retreat', this.stage.now());
    const start = foe.position.clone();
    const away = new Vector3(
      Math.sin(foe.facing + Math.PI),
      0,
      Math.cos(foe.facing + Math.PI),
    ).multiplyScalar(7);
    this.stage.timeline.add(
      0.2,
      this.stage.reducedMotion() ? 0.05 : 1.6,
      (t) => {
        const p = start.clone().addScaledVector(away, easeInOut(t));
        foe.position.set(p.x, ring.groundAt(p.x, p.z), p.z);
        foe.facing = Math.atan2(away.x, away.z);
        foe.speed = t < 1 ? 2.4 : 0;
        foe.root.scale.setScalar(
          Math.max(0.001, 1 - Math.max(0, t - 0.6) * 2.5) * (foe.root.userData.scale ?? 1),
        );
      },
      () => {
        if (remove) foe.root.removeFromParent();
        else foe.root.visible = false;
      },
    );
  }

  /** The fight is over: the camera steps back to walking distance. */
  end(walkingFraming: { yaw: number; pitch: number; distance: number; lookHeight: number }): void {
    this.foe = null;
    this.spawned = false;
    this.stage.hero().setStance('relaxed');
    this.stage.rig.setGoal(walkingFraming);
  }
}
