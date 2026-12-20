import * as THREE from 'three';
import type { Floor, GameState, Monster } from '../engine/types';
import { WIDTH } from '../engine/types';
import { hasProperty } from '../engine';
import { buildMonster } from '../render/creatures/bestiary';
import { buildGhost } from '../render/creatures/oddities';
import type { HeroLook } from '../render/hero/look';
import { surface } from '../render/creatures/kit';
import { RESTING_EYESHINE } from '../render/creatures/cellar-monsters';
import type { Creature } from '../render/creatures/creature';
import { createFill, lightFromCamera } from '../render/creatures/rim';
import { buildCat, buildDog } from '../render/creatures/pets';
import { itemModel } from '../render/props/item-models';
import type { Stage } from '../render/stage';

/**
 * The living and the lying-about: every monster on the floor gets a body, every item a model.
 * Monsters show when the hero can see their tile, or as eyes when they stand just beyond the
 * light; items show on tiles the hero remembers. Moves are tweened tile to tile; attacks lunge,
 * hits flinch, the defeated fold into shadow and dust.
 */
interface MonsterActor {
  monster: Monster;
  creature: Creature;
  from: THREE.Vector3;
  to: THREE.Vector3;
  t: number;
  duration: number;
  /** 0 alive; rising to 1 while folding away. */
  fading: number;
  lunge: number;
  flinch: number;
  /** What a disguised mimic shows instead of itself. */
  disguise: THREE.Object3D | null;
  disguiseKind: string | null;
  /** The long worm's tail, one segment per tile it occupies. */
  tail: THREE.Mesh[];
}

/** The pet is lit like the hero: readable from any side, never a cut-out against the lantern. */
const petFill = createFill();
petFill.uFill.value = 0.12;

/** A fallen hero's look, by name, so their ghost wears the coat they died in. */
export type GhostLooks = (heroName: string) => HeroLook | null;

function bodyFor(monster: Monster, ghostLooks: GhostLooks): Creature {
  if (monster.pet) {
    const pet = monster.pet.species === 'cat' ? buildCat() : buildDog();
    lightFromCamera(pet.root, petFill);
    return pet;
  }
  if (monster.kind === 'ghost')
    return buildGhost((monster.ghostOf && ghostLooks(monster.ghostOf)) || undefined);
  // The Wizard's doubles pass for someone else until they are struck.
  return buildMonster(monster.appearsAs ?? monster.kind);
}

export interface Actors {
  /** Bring the views in line with the floor: new monsters and items appear, gone ones go. */
  sync(floor: Floor, visible: ReadonlySet<number>, glimpsed: ReadonlySet<number>): void;
  move(
    id: number,
    from: { x: number; y: number },
    to: { x: number; y: number },
    duration: number,
  ): void;
  lunge(id: number, towards: { x: number; y: number }): void;
  flinch(id: number): void;
  defeat(id: number): void;
  /** Where a monster's body is now (for camera and labels), or null. */
  positionOf(id: number): THREE.Vector3 | null;
  update(time: number, dt: number, reduced: boolean, lantern: THREE.Vector3): void;
  clear(): void;
}

export function createActors(
  stage: Stage,
  state: () => GameState,
  ghostLooks: GhostLooks = () => null,
): Actors {
  const monsters = new Map<number, MonsterActor>();
  const items = new Map<number, THREE.Object3D>();
  const scratch = new THREE.Vector3();

  const face = (actor: MonsterActor, dx: number, dz: number) => {
    if (dx !== 0 || dz !== 0) actor.creature.root.rotation.y = Math.atan2(dx, dz);
  };

  const seesInvisible = () => hasProperty(state(), 'seeInvisible');

  /** A disguised mimic: an item where it hides, or its own closed chest for a door or stairs. */
  function showDisguise(actor: MonsterActor, monster: Monster, inSight: boolean): void {
    const kind = monster.disguise ?? null;
    if (kind !== actor.disguiseKind) {
      if (actor.disguise) stage.scene.remove(actor.disguise);
      actor.disguise = null;
      actor.disguiseKind = kind;
      const asItem: Record<string, string> = {
        gold: 'gold piece',
        potion: 'potion:healing',
        scroll: 'scroll:identify',
        wand: 'wand:light',
        ring: 'ring:adornment',
        weapon: 'weapon:dagger',
        armour: 'armour:leather armor',
        food: 'food:food ration',
        amulet: 'amulet:amulet of Yendor',
      };
      if (kind && asItem[kind]) {
        actor.disguise = itemModel(asItem[kind]!);
        actor.disguise.position.set(monster.x, 0, monster.y);
        stage.scene.add(actor.disguise);
      }
      // Otherwise (a door, the stairs, a strange object) the mimic's own chest stands in, shut.
    }
    if (actor.disguise) actor.disguise.visible = inSight;
    if (kind) actor.creature.pose.alert = 0;
  }

  /** The long worm's tail: one rounded segment on each tile it still occupies. */
  function syncTail(actor: MonsterActor, monster: Monster, inSight: boolean): void {
    const tail = monster.tail ?? [];
    while (actor.tail.length < tail.length) {
      const seg = new THREE.Mesh(
        new THREE.SphereGeometry(0.12, 14, 10),
        surface({ colour: 0x8a6a5a, roughness: 0.5 }),
      );
      seg.scale.set(1, 0.8, 1.1);
      seg.castShadow = true;
      stage.scene.add(seg);
      actor.tail.push(seg);
    }
    while (actor.tail.length > tail.length) stage.scene.remove(actor.tail.pop()!);
    tail.forEach((p, i) => {
      actor.tail[i]!.position.set(p.x, 0.11, p.y);
      actor.tail[i]!.visible = inSight;
    });
  }

  return {
    sync(floor, visible, glimpsed) {
      const alive = new Set<number>();
      for (const monster of floor.monsters) {
        alive.add(monster.id);
        let actor = monsters.get(monster.id);
        if (!actor) {
          const creature = bodyFor(monster, ghostLooks);
          const at = new THREE.Vector3(monster.x, 0, monster.y);
          creature.root.position.copy(at);
          stage.scene.add(creature.root);
          actor = {
            monster,
            creature,
            from: at.clone(),
            to: at.clone(),
            t: 1,
            duration: 0,
            fading: 0,
            lunge: 0,
            flinch: 0,
            disguise: null,
            disguiseKind: null,
            tail: [],
          };
          monsters.set(monster.id, actor);
        }
        actor.monster = monster;
        const index = monster.y * WIDTH + monster.x;
        actor.creature.pose.alert = monster.pet ? 0 : monster.asleep ? 0 : 1;
        // What the hero can see of it: hidden things stay hidden (the spike dropper shows as a
        // stalactite, which its own model handles), the invisible are unseen without the sight
        // for them, and a mimic shows whatever it pretends to be.
        const inSight = visible.has(index) || glimpsed.has(index);
        const unseen =
          (monster.hidden && monster.kind !== 'piercer') || (monster.invisible && !seesInvisible());
        showDisguise(actor, monster, inSight && !unseen);
        actor.creature.root.visible = inSight && !unseen && !actor.disguise;
        syncTail(actor, monster, inSight);
      }
      for (const [id, actor] of monsters) {
        if (!alive.has(id) && actor.fading === 0) {
          stage.scene.remove(actor.creature.root);
          if (actor.disguise) stage.scene.remove(actor.disguise);
          actor.tail.forEach((t) => stage.scene.remove(t));
          monsters.delete(id);
        }
      }
      const present = new Set<number>();
      const remembered = new Set(floor.remembered);
      for (const { item, x, y } of floor.items) {
        present.add(item.id);
        let model = items.get(item.id);
        if (!model) {
          model = itemModel(item.type, state().appearances[item.type]);
          model.position.set(
            x + ((item.id * 37) % 7) * 0.03 - 0.09,
            0,
            y + ((item.id * 53) % 7) * 0.03 - 0.09,
          );
          model.rotation.y += (item.id % 13) * 0.48;
          stage.scene.add(model);
          items.set(item.id, model);
        }
        const index = y * WIDTH + x;
        model.visible = remembered.has(index) || visible.has(index);
      }
      for (const [id, model] of items) {
        if (!present.has(id)) {
          stage.scene.remove(model);
          items.delete(id);
        }
      }
    },
    move(id, from, to, duration) {
      const actor = monsters.get(id);
      if (!actor) return;
      // From the tile the move began on, never from a body still on its way: no corner cutting.
      actor.from.set(from.x, 0, from.y);
      actor.to.set(to.x, 0, to.y);
      actor.t = duration > 0 ? 0 : 1;
      actor.duration = duration;
      face(actor, actor.to.x - actor.from.x, actor.to.z - actor.from.z);
      if (duration <= 0) actor.creature.root.position.copy(actor.to);
    },
    lunge(id, towards) {
      const actor = monsters.get(id);
      if (!actor) return;
      actor.lunge = 1;
      face(actor, towards.x - actor.to.x, towards.y - actor.to.z);
    },
    flinch(id) {
      const actor = monsters.get(id);
      if (actor) actor.flinch = 1;
    },
    defeat(id) {
      const actor = monsters.get(id);
      if (actor) actor.fading = 0.001;
    },
    positionOf(id) {
      return monsters.get(id)?.creature.root.position ?? null;
    },
    update(time, dt, reduced, lantern) {
      for (const [id, actor] of monsters) {
        const { creature } = actor;
        if (actor.t < 1) {
          actor.t = Math.min(1, actor.t + dt / Math.max(actor.duration, 0.001));
          const k = actor.t * actor.t * (3 - 2 * actor.t);
          creature.root.position.lerpVectors(actor.from, actor.to, k);
          creature.pose.walk = 1;
        } else {
          creature.pose.walk = Math.max(0, creature.pose.walk - dt * 6);
        }
        // A lunge: a quick reach forward and back, half a tile at most.
        if (actor.lunge > 0) {
          actor.lunge = Math.max(0, actor.lunge - dt * (reduced ? 10 : 4));
          creature.pose.attack = Math.sin(actor.lunge * Math.PI);
          const reach = Math.sin(actor.lunge * Math.PI) * 0.25;
          scratch
            .set(Math.sin(creature.root.rotation.y), 0, Math.cos(creature.root.rotation.y))
            .multiplyScalar(reach);
          creature.root.position.copy(actor.to).add(scratch);
        } else creature.pose.attack = 0;
        actor.flinch = Math.max(0, actor.flinch - dt * 4);
        creature.pose.hurt = actor.flinch;
        // Folding into shadow and dust: the body sinks and shrinks away.
        if (actor.fading > 0) {
          actor.fading = Math.min(1, actor.fading + dt * (reduced ? 6 : 1.6));
          const s = 1 - actor.fading;
          creature.root.scale.set(
            1 + actor.fading * 0.2,
            Math.max(0.01, s),
            1 + actor.fading * 0.2,
          );
          if (actor.fading >= 1) {
            stage.scene.remove(creature.root);
            monsters.delete(id);
            continue;
          }
        }
        // Eyes blaze when the lantern catches them from the edge of the dark.
        if (!actor.monster.pet) {
          const distance = creature.root.position.distanceTo(lantern);
          creature.eyeshine.emissiveIntensity =
            RESTING_EYESHINE + THREE.MathUtils.smoothstep(distance, 1.5, 4.5) * 10;
          if (creature.rim)
            creature.rim.uRim.value = THREE.MathUtils.smoothstep(distance, 2.5, 4.5) * 0.35;
        }
        creature.update(time, dt, reduced);
      }
    },
    clear() {
      for (const actor of monsters.values()) {
        stage.scene.remove(actor.creature.root);
        if (actor.disguise) stage.scene.remove(actor.disguise);
        actor.tail.forEach((t) => stage.scene.remove(t));
      }
      for (const model of items.values()) stage.scene.remove(model);
      monsters.clear();
      items.clear();
    },
  };
}
