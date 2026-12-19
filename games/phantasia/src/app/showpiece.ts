import { Color, Group, Mesh, MeshLambertMaterial, SphereGeometry, Vector3 } from 'three';
import { createRng } from '@usr-games/kit';
import type { AppearanceState, DemoHandle, PosterHandle, PosterOptions } from '@usr-games/kit';
import { AdventurerFigure } from '../actors/adventurer/figure';
import { defaultLook } from '../actors/adventurer/look';
import { SHOWCASE_LOOKS } from '../actors/adventurer/showcase';
import type { Appearance, Ring } from '../rings/ring';
import { ringFor } from '../scenes/ring-for';
import type { SceneSpec } from '../scenes/layouts';
import { QUALITY, Stage } from '../stage/stage';
import { ShapeBuilder } from '../world/builder';
import { addBoulder, stoneMesh, type StonePaint } from '../world/props';
import { buildThrone } from '../world/throne';
import { wind } from '../world/wind';

/**
 * Ringward's showpiece for the Hall: the edge of the Ember Wood, where the trees open on the
 * long view to the Throne Hill. The attract mode lets the hero walk the wood's path while a
 * rival crosses between the far trunks, stops to watch, and walks on; the poster is one still
 * of the hero at the wood's edge, looking out toward the hill.
 */

const SPEC: SceneSpec = {
  seed: 'ringward-showpiece:scene:ember-wood',
  ring: 'ember-wood',
  landmarks: [],
  creatures: [],
  arrival: { x: 0, z: 14 },
  exits: { north: true, south: true, east: true, west: true },
};

const HILL_STONE: StonePaint = {
  stone: new Color(0xb3ab9a),
  stoneDark: new Color(0x74705f),
  lichen: new Color(0xd2c88c),
  moss: new Color(0x6c8a3a),
};

/** Where the Throne Hill rises, far out beyond the wood's northern edge. */
const HILL_AT = new Vector3(-14, 0, -150);

interface Showpiece {
  ring: Ring;
  hero: AdventurerFigure;
  rival: AdventurerFigure;
}

function buildShowpiece(appearance: Appearance): Showpiece {
  const ring = ringFor(SPEC, { quality: QUALITY.balanced, appearance, reducedMotion: false });
  ring.scene.add(throneHill(appearance));
  const hero = new AdventurerFigure(SHOWCASE_LOOKS.fighter);
  hero.setNight(appearance === 'dark');
  hero.setLantern(appearance === 'dark');
  ring.scene.add(hero.root);
  const rival = new AdventurerFigure(
    defaultLook('elf', {
      seed: 'showpiece-rival',
      cloak: 0x7a2a4a,
      lining: 0x3a1424,
      trim: 0xd8b060,
      mark: 'feather',
    }),
  );
  rival.setNight(appearance === 'dark');
  ring.scene.add(rival.root);
  return { ring, hero, rival };
}

/** The Throne Hill seen from afar: a green mound, a ring of standing stones, the pale throne. */
function throneHill(appearance: Appearance): Group {
  const group = new Group();
  const night = appearance === 'dark';
  const mound = new Mesh(
    new SphereGeometry(40, 48, 16, 0, Math.PI * 2, 0, Math.PI * 0.32),
    new MeshLambertMaterial({ color: night ? 0x2a4434 : 0x7a9a52 }),
  );
  mound.scale.set(1, 0.55, 1);
  mound.position.set(HILL_AT.x, -21, HILL_AT.z);
  group.add(mound);
  const top = HILL_AT.y + 1.6;
  const rng = createRng('showpiece-stones');
  const stones = new ShapeBuilder();
  for (let k = 0; k < 9; k++) {
    const angle = (k / 9) * Math.PI * 2;
    addBoulder(
      stones,
      new Vector3(HILL_AT.x + Math.cos(angle) * 6, top, HILL_AT.z + Math.sin(angle) * 6),
      1.3,
      rng,
      HILL_STONE,
      0.2,
    );
  }
  group.add(stoneMesh(stones));
  const throne = buildThrone(HILL_STONE, new Color(0x9a2a2a));
  throne.scale.setScalar(2.2);
  throne.position.set(HILL_AT.x, top, HILL_AT.z);
  group.add(throne);
  return group;
}

/** The hero's walk along the path: out toward the wood's edge and back, slowly. */
function walkHero(hero: AdventurerFigure, ring: Ring, now: number): void {
  const cycle = 34;
  const t = (now % cycle) / cycle;
  const out = t < 0.5;
  const share = out ? t * 2 : (1 - t) * 2;
  const z = 14 - share * 18;
  const x = Math.sin(z * 0.12) * 1.4;
  // A pause at each end: the hero stops to look out at the hill.
  const edge = Math.min(share, 1 - share) < 0.06;
  hero.speed = edge ? 0 : 1.1;
  hero.placeAt(x, ring.groundAt(x, z), z, out ? Math.PI : 0);
}

/** The rival among the far trunks: across, a long stop to watch the hero, then on. */
function walkRival(rival: AdventurerFigure, ring: Ring, hero: Vector3, now: number): void {
  const cycle = 40;
  const t = now % cycle;
  const across = t < 12 ? -18 + t * 1.5 : t < 22 ? 0 : t < 34 ? (t - 22) * 1.5 : 18;
  const z = -26;
  const watching = t >= 12 && t < 22;
  rival.speed = watching || t >= 34 ? 0 : 1.1;
  const facing = watching ? Math.atan2(hero.x - across, hero.z - z) : Math.PI / 2;
  rival.placeAt(across, ring.groundAt(across, z), z, facing);
  rival.root.visible = t < 36;
}

function lookOf(state: AppearanceState): Appearance {
  return state.appearance === 'dark' ? 'dark' : 'light';
}

export function demo(_seed: string, appearance: AppearanceState): DemoHandle {
  const element = document.createElement('div');
  element.style.cssText = 'position:relative;width:100%;height:100%;overflow:hidden';
  const stage = new Stage(element);
  stage.setQuality('balanced');
  let show = buildShowpiece(lookOf(appearance));
  stage.scene = show.ring.scene;
  const eye = new Vector3();
  const look = new Vector3();
  stage.onFrame((now, delta) => {
    wind.uTime.value = now;
    walkHero(show.hero, show.ring, now);
    walkRival(show.rival, show.ring, show.hero.position, now);
    show.hero.update(now, delta);
    show.rival.update(now, delta);
    // A slow drift round the hero, three-quarter on, the wood's far edge behind.
    const swing = Math.sin(now * 0.07) * 0.35 + 0.3;
    // Height from the ground under the eye, so a rise in the path never lifts the hero out of frame.
    const ex = show.hero.position.x + Math.sin(swing) * 6.5;
    const ez = show.hero.position.z + Math.cos(swing) * 6.5;
    eye.set(ex, show.ring.groundAt(ex, ez) + 2.4, ez);
    look.set(show.hero.position.x * 0.5, show.hero.position.y + 1.6, show.hero.position.z - 10);
    stage.camera.position.copy(eye);
    stage.camera.lookAt(look);
    show.ring.update(now, delta, show.hero.position);
    show.ring.aimFill(eye, show.hero.position);
  });
  stage.start();
  return {
    element,
    setAppearance(state) {
      show = buildShowpiece(lookOf(state));
      stage.scene = show.ring.scene;
    },
    setVisible(visible) {
      if (visible) stage.clock.release();
      else stage.clock.hold();
    },
    destroy() {
      stage.dispose();
      element.remove();
    },
  };
}

/**
 * The poster: the hero at the edge of the Ember Wood, back half turned, looking out over the
 * clearing toward the Throne Hill on the skyline. Drawn once at the poster's own size.
 */
export function poster(canvas: HTMLCanvasElement, options: PosterOptions): PosterHandle {
  const ctx = canvas.getContext('2d');
  if (!ctx || canvas.width < 1 || canvas.height < 1) return { stop() {} };
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const cssWidth = Math.max(1, options.width);
  const cssHeight = (cssWidth * canvas.height) / canvas.width;
  const host = document.createElement('div');
  host.style.cssText = `position:fixed;left:-20000px;top:0;width:${cssWidth}px;height:${cssHeight}px;pointer-events:none`;
  document.body.append(host);
  try {
    const stage = new Stage(host);
    stage.setQuality('high');
    stage.clock.hold();
    const show = buildShowpiece(options.appearance === 'dark' ? 'dark' : 'light');
    stage.scene = show.ring.scene;
    show.rival.root.visible = false;
    // The hero in near profile on the path, looking out toward the hill; the lantern (by night)
    // lights the face and a pool of leaves.
    const at = new Vector3(0.3, 0, 4);
    show.hero.placeAt(at.x, show.ring.groundAt(at.x, at.z), at.z, Math.PI - 0.6);
    show.hero.setLantern(options.appearance === 'dark');
    const eye = new Vector3(
      at.x + Math.sin(0.35) * 6.5,
      show.ring.groundAt(at.x, at.z) + 2.6,
      at.z + Math.cos(0.35) * 6.5,
    );
    const settle = 1.5;
    for (let k = 0; k < 6; k++) {
      wind.uTime.value = 12 + (k * settle) / 6;
      show.hero.update(wind.uTime.value, settle / 6);
      show.ring.update(wind.uTime.value, settle / 6, show.hero.position);
    }
    stage.camera.position.copy(eye);
    stage.camera.lookAt(new Vector3(at.x * 0.5, 2.3, at.z - 10));
    show.ring.aimFill(eye, show.hero.position);
    // By night the poster is lifted so the wood, the path and the hill read at a glance; the night
    // palette stays its own, only brighter.
    if (options.appearance === 'dark') stage.renderer.toneMappingExposure = 1.9;
    stage.draw(0);
    ctx.drawImage(stage.renderer.domElement, 0, 0, canvas.width, canvas.height);
    stage.dispose();
  } finally {
    host.remove();
  }
  return { stop() {} };
}
