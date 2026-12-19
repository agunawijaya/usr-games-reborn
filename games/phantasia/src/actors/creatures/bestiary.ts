import type { Object3D, Vector3 } from 'three';
import { Beast } from './beast';
import { Ooze } from './blob';
import { Crawler } from './crawler';
import { Flier } from './flier';
import { Folk } from './folk';
import { HedgeAdder } from './hedge-adder';
import type { CreatureAction } from './kit';
import { Shieldback } from './shieldback';
import { BEAST_LOOKS, FOLK_LOOKS, OTHER_FORMS, type CreatureForm } from './species';
import { Thornback } from './thornback';
import { Wyrm } from './wyrm';

/**
 * Every creature of the bestiary by its index in the monster table: which builder makes it, and
 * one shape for all of them to be driven by (the fight director, the scenes, the review frames).
 */
export interface BestiaryCreature {
  readonly root: Object3D;
  readonly position: Vector3;
  facing: number;
  speed: number;
  readonly height: number;
  act(kind: CreatureAction, now: number): void;
  update(now: number, delta: number): void;
  setNight(night: boolean): void;
}

export function formOf(monster: number): CreatureForm | null {
  const folk = FOLK_LOOKS[monster];
  if (folk) return { plan: 'folk', look: folk };
  const beast = BEAST_LOOKS[monster];
  if (beast) return { plan: 'beast', look: beast };
  return OTHER_FORMS[monster] ?? null;
}

type KitBody = Beast | Wyrm | Crawler | Flier | Ooze | Thornback | Shieldback | HedgeAdder;

/** The kit creatures share the `Creature` base; this gives them the bestiary's one shape. */
class KitCreature implements BestiaryCreature {
  constructor(
    private readonly body: KitBody,
    readonly height: number,
  ) {}
  get root(): Object3D {
    return this.body.root;
  }
  get position(): Vector3 {
    return this.body.position;
  }
  get facing(): number {
    return this.body.facing;
  }
  set facing(value: number) {
    this.body.facing = value;
  }
  get speed(): number {
    return this.body.speed;
  }
  set speed(value: number) {
    this.body.speed = value;
  }
  act(kind: CreatureAction, now: number): void {
    this.body.act(kind, now);
  }
  update(now: number, delta: number): void {
    this.body.update(now, delta);
  }
  setNight(night: boolean): void {
    this.body.eyeGlow = night ? 0.85 : 0;
  }
}

/** Builds a creature from its form, or null for a form the bestiary builds elsewhere (the mirror). */
export function buildCreature(form: CreatureForm, seed = 0): BestiaryCreature | null {
  switch (form.plan) {
    case 'folk':
      return new Folk(form.look, seed);
    case 'beast': {
      const beast = new Beast(form.look, seed);
      return new KitCreature(beast, beast.height);
    }
    case 'wyrm': {
      const wyrm = new Wyrm(form.look, seed);
      return new KitCreature(wyrm, wyrm.height);
    }
    case 'crawler': {
      const crawler = new Crawler(form.look, seed);
      return new KitCreature(crawler, crawler.height);
    }
    case 'flier': {
      const flier = new Flier(form.look, seed);
      return new KitCreature(flier, flier.height);
    }
    case 'ooze': {
      const ooze = new Ooze(form.look, seed);
      return new KitCreature(ooze, ooze.height);
    }
    case 'thornback':
      return new KitCreature(new Thornback(), 1.4);
    case 'shieldback':
      return new KitCreature(new Shieldback(), 0.9);
    case 'hedge-adder':
      return new KitCreature(new HedgeAdder(), 0.9);
    case 'mirror':
      return null;
  }
}
