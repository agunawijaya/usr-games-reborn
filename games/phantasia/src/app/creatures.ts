import type { Object3D, Vector3 } from 'three';
import { AdventurerFigure } from '../actors/adventurer/figure';
import { defaultLook, type AdventurerLook } from '../actors/adventurer/look';
import { buildCreature, formOf } from '../actors/creatures/bestiary';
import type { CreatureAction } from '../actors/creatures/kit';

/**
 * The creatures as the scenes and the fight director drive them: every monster is built by the
 * creature kit from its form (`actors/creatures/bestiary.ts`); the Mirrorwarden alone borrows a
 * shape, the hero's own.
 */
export interface Actor {
  readonly root: Object3D;
  readonly position: Vector3;
  facing: number;
  speed: number;
  /** How tall it stands, for framing the fight. */
  readonly height: number;
  act(kind: CreatureAction, now: number): void;
  update(now: number, delta: number): void;
  setNight(night: boolean): void;
}

/** An adventurer's figure driven as a creature: the Mirrorwarden, and a rival met in a duel. */
class FigureActor implements Actor {
  constructor(
    private readonly figure: AdventurerFigure,
    readonly height: number,
  ) {
    this.figure.setStance('ready');
  }

  get root(): Object3D {
    return this.figure.root;
  }

  get position(): Vector3 {
    return this.figure.position;
  }

  get facing(): number {
    return this.figure.facing;
  }

  set facing(value: number) {
    this.figure.facing = value;
  }

  get speed(): number {
    return this.figure.speed;
  }

  set speed(value: number) {
    this.figure.speed = value;
  }

  act(kind: CreatureAction, now: number): void {
    if (kind === 'attack') this.figure.act('strike', now, 0.8);
    else if (kind === 'hurt') this.figure.act('hurt', now, 0.55);
  }

  update(now: number, delta: number): void {
    this.figure.update(now, delta);
  }

  setNight(night: boolean): void {
    this.figure.setNight(night);
  }
}

/**
 * The Mirrorwarden is the one creature with no body of its own: it takes the shape of whoever it
 * faces, silvered, as if the hero's reflection had stepped out of a pool.
 */
function mirrorOf(look: AdventurerLook): Actor {
  const silver = {
    ...look,
    cloak: 0xb6c2d0,
    lining: 0x6a7686,
    trim: 0xe8eef6,
    garment: 0x8a94a2,
    skin: 0xc4ccd8,
    hair: 0xdce2ea,
    seed: `${look.seed}-mirror`,
  };
  const figure = new AdventurerFigure(silver);
  return new FigureActor(figure, figure.design.proportions.height);
}

/** The creature for an entry of the monster table, built by the creature kit from its form. */
export function creatureActor(monster: number, hero?: AdventurerLook): Actor {
  const form = formOf(monster);
  if (!form) throw new Error(`Monster ${monster} has no creature form.`);
  if (form.plan === 'mirror') return mirrorOf(hero ?? defaultLook('fighter'));
  return buildCreature(form, monster)!;
}

/** A figure already standing in the scene (a rival) fought as the foe. */
export function figureActor(figure: AdventurerFigure): Actor {
  return new FigureActor(figure, figure.design.proportions.height);
}
