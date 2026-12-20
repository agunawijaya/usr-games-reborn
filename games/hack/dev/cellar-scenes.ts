import { dailyNumber } from '@usr-games/kit';
import * as THREE from 'three';
import { cameraRig } from '../src/render/camera';
import { buildHound } from '../src/render/creatures/cellar-monsters';
import type { Creature } from '../src/render/creatures/creature';
import { buildDog } from '../src/render/creatures/pets';
import { buildHero, type Hero } from '../src/render/hero/hero';
import { DEFAULT_LOOKS, ROLES } from '../src/render/hero/look';
import { DAY, NIGHT, type Look } from '../src/render/looks';
import { potionBottle } from '../src/render/props/items';
import { setQuality, type QualityLevel, type QualitySettings } from '../src/render/quality';
import { buildLantern } from '../src/render/props/lantern';
import { buildOldCellar, stand, type CellarSet } from '../src/render/scenes/old-cellar';
import { createStage, type Stage } from '../src/render/stage';
import { renderBagPanel } from '../src/ui/bag-panel';
import { diceFromSeed } from '../src/engine/dice';
import { makeFloor } from '../src/engine/generate/level';
import { buildFloorView } from '../src/render/world/floor-view';
import { biomeLook } from '../src/render/world/biomes';
import type { Biome } from '../src/engine/types';
import { createHud, type Hud, type HudItem, type HudState } from '../src/ui/hud';
import { bottleIcon, coinsIcon, oilIcon, rationIcon, scrollIcon } from '../src/ui/icons';
import { drawMinimap } from '../src/ui/minimap';
import { renderTombstone } from '../src/ui/tombstone';
import { run } from './run';

/**
 * The four hero frames, staged in the Old cellar with the real renderer and interface:
 * the cellar room, "Into the light", the unknown bottle, and the tombstone.
 */

/** What a Caver might carry a few floors in. All appearances are this run's shuffle. */
const CAVER_BAG: HudItem[] = [
  { icon: rationIcon(), name: 'Food ration', count: 3 },
  { icon: bottleIcon('#8a8f92'), name: 'Grey cloudy bottle', unknown: true },
  { icon: bottleIcon('#d98a2a'), name: 'Fizzing amber bottle', unknown: true },
  { icon: oilIcon(), name: 'Flask of lantern oil', count: 2 },
  { icon: coinsIcon(), name: '34 gold pieces', count: 34 },
  { icon: scrollIcon('#3a6a8a'), name: 'Scroll labelled VORN KEL', unknown: true },
];

interface Shot {
  stage: Stage;
  look: Look;
  set: CellarSet;
  hero: Hero | null;
  dog: Creature;
  hud: Hud;
  hudState: (overrides: Partial<HudState>) => HudState;
  /** Things to update every frame besides the hero, dog and set. */
  extras: Creature[];
}

/** Workbench-only knobs for measuring one cost at a time: `&fur=0&msaa=0&mirror=0&bloom=0`. */
function qualityOverrides(params: URLSearchParams): Partial<QualitySettings> {
  const number = (key: string) => (params.has(key) ? Number(params.get(key)) : undefined);
  const overrides: Partial<QualitySettings> = {};
  if (params.has('fur')) overrides.furLayers = number('fur')!;
  if (params.has('msaa')) overrides.msaa = number('msaa')!;
  if (params.has('mirror')) overrides.reflections = params.get('mirror') === '1';
  if (params.has('bloom')) overrides.bloom = params.get('bloom') === '1';
  return overrides;
}

function setUp(host: HTMLElement, params: URLSearchParams, withHero = true): Shot {
  setQuality((params.get('quality') as QualityLevel | null) ?? 'high', qualityOverrides(params));
  const look = params.get('look') === 'day' ? DAY : NIGHT;
  const stage = createStage(host);
  (window as unknown as { __stage?: Stage }).__stage = stage;
  stage.setLook(look);
  const set = buildOldCellar(stage);
  set.setLook(look);
  set.remember((x, z) => x <= 10 && z <= 6);
  const hero = withHero ? buildHero(DEFAULT_LOOKS.caver) : null;
  if (hero) {
    hero.lantern.setStrength(look.lantern.intensity, look.lantern.reach);
    hero.lantern.light.color.setHex(look.lantern.colour);
    stage.scene.add(hero.root);
  }
  const dog = buildDog();
  stage.scene.add(dog.root);
  const hud = createHud(host);
  const hudState = (overrides: Partial<HudState>): HudState => ({
    appearance: look.name,
    messages: [],
    floor: 1,
    floors: 12,
    mode: 'Expedition',
    hero: {
      name: 'Raka',
      role: 'Caver',
      level: 2,
      look: DEFAULT_LOOKS.caver,
      hp: 13,
      hpMax: 14,
      hunger: 0.82,
      oil: 0.86,
    },
    bag: CAVER_BAG,
    actions: [],
    ...overrides,
  });
  return { stage, look, set, hero, dog, hud, hudState, extras: [] };
}

function animate(shot: Shot, target: THREE.Vector3, light: () => THREE.PointLight, zoom = 0): void {
  shot.stage.watchShadowLight(light());
  const rig = cameraRig(shot.stage.camera, target);
  rig.zoom = zoom;
  rig.snap();
  const lanternWorld = new THREE.Vector3();
  shot.stage.onFrame((time, dt) => {
    const reduced = shot.stage.reducedMotion;
    shot.hero?.update(time, dt, reduced);
    shot.dog.update(time, dt, reduced);
    for (const extra of shot.extras) extra.update(time, dt, reduced);
    light().getWorldPosition(lanternWorld);
    shot.set.update(time, dt, lanternWorld, light().distance);
    rig.update(time, dt, reduced);
  });
}

function minimap(shot: Shot, hero: { x: number; z: number }, pet: { x: number; z: number }): void {
  drawMinimap(shot.hud.minimap, {
    map: shot.set.map,
    remembered: (x, z) => x <= 10 && z <= 6,
    hero,
    pet,
    appearance: shot.look.name,
  });
}

/** A floating label over something in the world, placed after the camera settles. */
function worldTag(shot: Shot, object: THREE.Object3D, offsetY: number, html: string): void {
  const tag = document.createElement('div');
  tag.className = 'dw-tag';
  tag.innerHTML = html;
  shot.hud.root.append(tag);
  const point = new THREE.Vector3();
  shot.stage.onFrame(() => {
    object.getWorldPosition(point);
    point.y += offsetY;
    point.project(shot.stage.camera);
    tag.style.left = `${(point.x * 0.5 + 0.5) * shot.stage.canvas.clientWidth}px`;
    tag.style.top = `${(-point.y * 0.5 + 0.5) * shot.stage.canvas.clientHeight}px`;
  });
}

/** Hero frame 1: the Old cellar room, the hero, the dog, junk, cobwebs and a puddle. */
function cellarScene(host: HTMLElement, params: URLSearchParams): void {
  const shot = setUp(host, params);
  stand(shot.hero!, 4.35, 3.35, 0.3);
  stand(shot.dog, 5.7, 3.75, -1.6);
  shot.dog.pose.sniff = 0.8;
  const bottle = potionBottle('round', 0x9aaaa8, 0.55);
  bottle.root.position.set(3.55, 0, 3.95);
  shot.stage.scene.add(bottle.root);
  shot.hud.render(
    shot.hudState({
      messages: [
        'The cellar door creaks shut behind you.',
        'Water drips somewhere past the jars.',
        'A grey cloudy bottle lies by your boot. Kopi sniffs at the puddle and will not stop.',
      ],
      mode: 'Expedition · turn 48',
      actions: [
        { key: ',', label: 'Pick up', icon: 'hand', primary: true },
        { key: 's', label: 'Search', icon: 'search' },
        { key: 'i', label: 'Bag', icon: 'bag' },
      ],
    }),
  );
  minimap(shot, { x: 4, z: 3 }, { x: 6, z: 4 });
  // After the HUD renders: rendering the HUD replaces its contents.
  worldTag(shot, bottle.root, 0.3, '<b>Grey cloudy bottle</b> <span>· unknown</span>');
  animate(shot, new THREE.Vector3(4.55, 0, 3.4), () => shot.hero!.lantern.light);
  run(shot.stage, params);
}

/** Hero frame 2: a tunnel hound's eyes at the edge of the light, its body half lit. */
function intoLightScene(host: HTMLElement, params: URLSearchParams): void {
  const shot = setUp(host, params);
  const hero = shot.hero!;
  // The hero is a lantern-lit figure in the foreground, half turned away from us towards the
  // dark; the hound faces us from beyond the edge of a low-oil circle of light. The first thing
  // the eye finds is its two eyes; then the teeth; then the shape around them.
  stand(hero, 5.45, 4.75, Math.PI - 0.6);
  hero.pose.brace = 1;
  hero.lantern.setStrength(shot.look.lantern.intensity * 0.85, 2.35);
  stand(shot.dog, 6.25, 4.95, Math.PI - 0.25);
  shot.dog.pose.alert = 1;
  const hound = buildHound();
  stand(hound, 6.75, 2.55, -0.42);
  hound.pose.alert = 1;
  hound.eyeshine.emissiveIntensity = shot.look.name === 'night' ? 22 : 12;
  // A faint cold edge, so the body reads a beat after the eyes: as if a little of the far dark's
  // light caught the fur. It is a rim only; the hound's face stays unlit.
  hound.rim!.uRim.value = shot.look.name === 'night' ? 0.32 : 0.2;
  hound.rim!.uRimColour.value.setHex(shot.look.name === 'night' ? 0x7f98c4 : 0x9aaccc);
  shot.stage.scene.add(hound.root);
  shot.extras.push(hound);
  shot.hud.render(
    shot.hudState({
      messages: [
        'The lantern gutters. The light shrinks to an arm’s length.',
        'Kopi stops panting. Her ears go flat.',
        'Two eyes in the dark, low to the ground. They do not blink.',
      ],
      floor: 2,
      mode: 'Expedition · turn 131',
      hero: {
        name: 'Raka',
        role: 'Caver',
        level: 2,
        look: DEFAULT_LOOKS.caver,
        hp: 13,
        hpMax: 14,
        hunger: 0.7,
        oil: 0.42,
      },
      actions: [
        { key: 'F', label: 'Fight', icon: 'hand', primary: true },
        { key: 'q', label: 'Drink', icon: 'drink' },
        { key: 'i', label: 'Bag', icon: 'bag' },
      ],
    }),
  );
  minimap(shot, { x: 6, z: 4 }, { x: 7, z: 5 });
  // A dramatic moment: the camera leans in, closer and lower than the near zoom.
  animate(shot, new THREE.Vector3(6.3, 0, 3.25), () => hero.lantern.light, -0.3);
  run(shot.stage, params);
}

/** Hero frame 3: drinking an unknown bottle; the room washes with its colour; the name reveals. */
function bottleScene(host: HTMLElement, params: URLSearchParams): void {
  const shot = setUp(host, params);
  const hero = shot.hero!;
  stand(hero, 4.1, 3.35, 0.35);
  hero.pose.drink = 1;
  hero.pose.look = 0;
  stand(shot.dog, 5.1, 3.95, -1.2);
  shot.dog.pose.alert = 0.4;
  const wash = 0x5fd0b8;
  const bottle = potionBottle('round', wash, 2.2, true);
  bottle.light.intensity = shot.look.name === 'night' ? 5 : 3.5;
  bottle.light.distance = 4;
  bottle.root.position.set(0, -0.05, 0.03);
  bottle.root.rotation.set(1.9, 0, -0.3);
  bottle.root.scale.setScalar(0.85);
  hero.rightHand.add(bottle.root);
  shot.stage.post.setWash(new THREE.Color(wash), shot.look.name === 'night' ? 0.22 : 0.14);
  const known: HudItem = { icon: bottleIcon('#5fd0b8', true), name: 'Potion of Far Sensing' };
  const bag = [...CAVER_BAG];
  bag[1] = known;
  shot.hud.render(
    shot.hudState({
      messages: [
        'You pull the cork. It smells of rain on a hot road.',
        'You drink the grey cloudy bottle.',
        'You feel every heartbeat on this floor: three of them. One is very close.',
      ],
      floor: 3,
      mode: 'Expedition · turn 260',
      bag,
      actions: [
        { key: 'i', label: 'Close bag', icon: 'bag', primary: true },
        { key: 's', label: 'Search', icon: 'search' },
      ],
    }),
  );
  renderBagPanel(shot.hud.root, {
    items: [
      ...bag,
      { icon: scrollIcon('#8a3a2a'), name: 'Scroll labelled OSK ULLA', unknown: true },
      { icon: bottleIcon('#7a3a8a'), name: 'Murky violet bottle', unknown: true },
      null,
      null,
    ],
    selected: 1,
    capacity: 14,
    page: {
      icon: bottleIcon('#5fd0b8', true),
      appearance: 'Grey cloudy bottle',
      name: 'Potion of Far Sensing',
      firstTime: true,
      note: 'For a while you can feel where every creature on the floor is, even through stone.',
      label: 'maybe healing?',
      wash: '#5fd0b8',
    },
  });
  animate(shot, new THREE.Vector3(4.6, 0, 3.4), () => hero.lantern.light);
  run(shot.stage, params);
}

/** Hero frame 4: the results card, carved as a headstone, over the cellar where the run ended. */
function tombstoneScene(host: HTMLElement, params: URLSearchParams): void {
  const shot = setUp(host, params, false);
  // No body is ever shown: only the lantern on its side, still burning low, and the dog by it.
  const lantern = buildLantern();
  lantern.setStrength(shot.look.lantern.intensity * 0.8, shot.look.lantern.reach);
  lantern.light.color.setHex(shot.look.lantern.colour);
  lantern.setOil(0.18);
  lantern.root.position.set(3.05, 0.07, 3.75);
  lantern.root.rotation.set(0.15, 0.6, Math.PI / 2 - 0.12);
  shot.stage.scene.add(lantern.root);
  shot.stage.onFrame((time, dt) => lantern.update(time, dt, 0, shot.stage.reducedMotion));
  stand(shot.dog, 2.45, 3.35, 2.2);
  shot.dog.pose.sniff = 0.55;
  shot.hud.root.remove();
  renderTombstone(host, {
    appearance: shot.look.name,
    look: DEFAULT_LOOKS.caver,
    name: 'Raka',
    role: 'Caver',
    level: 4,
    pet: 'Kopi',
    deathLine: 'Raka fell on floor 7 to a tunnel hound.',
    epitaph: 'The lantern was still lit. So was the stubbornness.',
    floor: 7,
    floors: 12,
    turns: 1284,
    score: 2140,
    badges: ['First steps', 'Deep five', 'Bottle reader'],
    share: `Deepwick #${dailyNumber('2026-12-08')} · floor 7/12 · 🕯️🕯️🕯️🌑 · 1 ghost met · fell to a tunnel hound`,
  });
  animate(shot, new THREE.Vector3(4.4, 0, 3.4), () => lantern.light);
  run(shot.stage, params);
}

/** Workbench check: all six roles in the cellar at gameplay distance, for silhouettes. */
function partyScene(host: HTMLElement, params: URLSearchParams): void {
  const shot = setUp(host, params);
  shot.hero!.root.visible = false;
  shot.dog.root.visible = false;
  const heroes = ROLES.map((role, i) => {
    const hero = buildHero(DEFAULT_LOOKS[role.id]);
    stand(hero, 1.9 + i * 1.15, 3.2 + (i % 2) * 0.5, 0.35);
    hero.lantern.setStrength(i === 2 || i === 4 ? shot.look.lantern.intensity * 0.6 : 0, 4);
    hero.lantern.light.castShadow = false;
    shot.stage.scene.add(hero.root);
    return hero;
  });
  shot.hud.root.remove();
  shot.stage.onFrame((time, dt) => heroes.forEach((h) => h.update(time, dt, true)));
  animate(shot, new THREE.Vector3(4.8, 0, 3.4), () => shot.hero!.lantern.light, 0.15);
  run(shot.stage, params);
}

/** Workbench check: a generated floor (`&seed=&depth=`), the hero at the up stairs, all of it known. */
function floorScene(host: HTMLElement, params: URLSearchParams): void {
  setQuality((params.get('quality') as QualityLevel | null) ?? 'high', qualityOverrides(params));
  const look = biomeLook(
    params.get('look') === 'day' ? DAY : NIGHT,
    (params.get('biome') as Biome | null) ?? 'oldCellar',
    Number(params.get('variant') ?? 0),
  );
  const stage = createStage(host);
  (window as unknown as { __stage?: Stage; __THREE?: typeof THREE }).__stage = stage;
  (window as unknown as { __THREE?: typeof THREE }).__THREE = THREE;
  stage.setLook(look);
  const depth = Number(params.get('depth') ?? 1);
  const floor = makeFloor(diceFromSeed(params.get('seed') ?? 'floor-1'), {
    depth,
    biome: (params.get('biome') as Biome | null) ?? 'oldCellar',
    hasUpStairs: true,
    hasDownStairs: true,
    nextId: { value: 1 },
  });
  const view = buildFloorView(stage, floor);
  view.setLook(look);
  const all = floor.tiles.map((_, i) => i);
  view.setKnowledge(all, new Set(params.has('lit') ? all : []));
  const at = floor.up ?? { x: 10, y: 10 };
  const hero = buildHero(DEFAULT_LOOKS.caver);
  stand(hero, at.x, at.y, 0.4);
  hero.lantern.setStrength(look.lantern.intensity, look.lantern.reach);
  stage.scene.add(hero.root);
  const rig = cameraRig(stage.camera, new THREE.Vector3(at.x, 0, at.y));
  rig.zoom = Number(params.get('zoom') ?? 0);
  rig.snap();
  stage.watchShadowLight(hero.lantern.light);
  const lanternWorld = new THREE.Vector3();
  stage.onFrame((time, dt) => {
    hero.update(time, dt, stage.reducedMotion);
    hero.lantern.light.getWorldPosition(lanternWorld);
    view.update(time, dt, lanternWorld, hero.lantern.light.distance, hero.root.position);
    rig.update(time, dt, stage.reducedMotion);
  });
  run(stage, params);
}

export const CELLAR_SCENES = {
  floor: floorScene,
  party: partyScene,
  cellar: cellarScene,
  intolight: intoLightScene,
  bottle: bottleScene,
  tombstone: tombstoneScene,
};
