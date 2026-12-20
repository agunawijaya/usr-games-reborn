import * as THREE from 'three';
import { buildBat, buildHound, buildRat } from '../src/render/creatures/cellar-monsters';
import { buildCat, buildDog } from '../src/render/creatures/pets';
import { BESTIARY } from '../src/render/creatures/bestiary';
import { buildHero } from '../src/render/hero/hero';
import { DEFAULT_LOOKS, ROLES } from '../src/render/hero/look';
import { buildStudio } from '../src/render/scenes/studio';
import { createStage } from '../src/render/stage';
import { CELLAR_SCENES } from './cellar-scenes';
import { run } from './run';

/**
 * Staged moments for the hero frames. Each scene builds the real world with the real renderer
 * and interface, then either runs (to look at it live) or, with `&still`, advances a fixed
 * number of frames and stops so screenshots are repeatable.
 */
type SceneBuilder = (host: HTMLElement, params: URLSearchParams) => Promise<void> | void;

/**
 * A sheet of creatures side by side on the studio floor, labelled, for critique:
 * `scene=zoo&kinds=jaguar,unicorn,dragon`.
 */
function zooScene(host: HTMLElement, params: URLSearchParams): void {
  const stage = createStage(host);
  stage.ambient.intensity = 0.25;
  stage.renderer.shadowMap.autoUpdate = true;
  stage.renderer.toneMappingExposure = 1.15;
  const dark = params.get('look') !== 'day';
  const kinds = (params.get('kinds') ?? '').split(',').filter((k) => BESTIARY[k]);
  const columns = Math.min(kinds.length, Number(params.get('columns') ?? 4));
  const rows = Math.ceil(kinds.length / columns);
  const spacing = Number(params.get('spacing') ?? 1.6);
  buildStudio(stage.scene, dark, columns * spacing + 1, rows * spacing + 1);
  const subjects = kinds.map((kind, i) => {
    const creature = BESTIARY[kind]!.build();
    creature.pose.alert = Number(params.get('alert') ?? 0.4);
    creature.root.position.set(
      ((i % columns) - (columns - 1) / 2) * spacing,
      0,
      (Math.floor(i / columns) - (rows - 1) / 2) * spacing,
    );
    creature.root.rotation.y = Number(params.get('angle') ?? 0.6);
    stage.scene.add(creature.root);
    const label = document.createElement('div');
    label.textContent = kind;
    label.style.cssText =
      'position:absolute;font:600 14px system-ui;color:#ccc;pointer-events:none;text-shadow:0 1px 2px #000';
    host.append(label);
    return { creature, label };
  });
  const key = new THREE.DirectionalLight(0xffe0c0, dark ? 2.2 : 3);
  key.position.set(3, 6, 5);
  key.castShadow = true;
  stage.scene.add(key);
  const zoom = Number(params.get('zoom') ?? 1);
  stage.camera.position.set(
    0,
    (rows * spacing * 0.9 + 1.2) * zoom,
    (rows * spacing * 0.7 + columns * 0.55 + 1.2) * zoom,
  );
  stage.camera.lookAt(0, Number(params.get('lookY') ?? 0.3), 0);
  const at = new THREE.Vector3();
  stage.onFrame((time, dt) => {
    for (const { creature, label } of subjects) {
      creature.update(time, dt, true);
      creature.root.getWorldPosition(at);
      at.project(stage.camera);
      label.style.left = `${((at.x + 1) / 2) * host.clientWidth - 30}px`;
      label.style.top = `${((1 - at.y) / 2) * host.clientHeight + 14}px`;
    }
  });
  run(stage, params);
}

const SCENES: Record<string, SceneBuilder> = {
  ...CELLAR_SCENES,
  studio: studioScene,
  lineup: lineupScene,
  sheet: sheetScene,
  zoo: zooScene,
};

const SUBJECTS: Record<
  string,
  () => {
    root: THREE.Object3D;
    update(time: number, dt: number, reduced: boolean): void;
    height: number;
  }
> = {
  hero: () => withHeight(buildHero(DEFAULT_LOOKS.caver), 1.15),
  tourist: () => withHeight(buildHero(DEFAULT_LOOKS.tourist), 1.25),
  brawler: () => withHeight(buildHero(DEFAULT_LOOKS.brawler), 1.15),
  knight: () => withHeight(buildHero(DEFAULT_LOOKS.knight), 1.25),
  hunter: () => withHeight(buildHero(DEFAULT_LOOKS.hunter), 1.15),
  mage: () => withHeight(buildHero(DEFAULT_LOOKS.mage), 1.45),
  dog: () => withHeight(buildDog(), 0.72),
  cat: () => withHeight(buildCat(), 0.45),
  rat: () => {
    const rat = buildRat();
    rat.pose.alert = 1;
    return withHeight(rat, 0.4);
  },
  bat: () => {
    // The bat flies at head height in play; on the plinth it hovers just above the stone.
    const bat = buildBat();
    bat.root.position.y = -0.62;
    return withHeight(bat, 0.55);
  },
  hound: () => {
    const hound = buildHound();
    hound.pose.alert = 1;
    return withHeight(hound, 0.78);
  },
};

function withHeight<
  T extends { root: THREE.Object3D; update(time: number, dt: number, reduced: boolean): void },
>(subject: T, height: number) {
  return { root: subject.root, update: subject.update, height };
}

/** One model on the studio plinth, large: `subject=dog&angle=0.6`. */
function studioScene(host: HTMLElement, params: URLSearchParams): void {
  const stage = createStage(host);
  stage.ambient.intensity = 0;
  stage.renderer.toneMappingExposure = 1.2;
  buildStudio(stage.scene, params.get('look') !== 'day');
  const key = params.get('subject') ?? 'hero';
  const entry = key.startsWith('m:') ? BESTIARY[key.slice(2)] : undefined;
  const make = entry ? () => withHeight(entry.build(), entry.height) : SUBJECTS[key];
  if (!make) throw new Error('Unknown subject');
  const subject = make();
  subject.root.rotation.y = Number(params.get('angle') ?? 0.5);
  stage.scene.add(subject.root);
  const h = subject.height;
  stage.camera.position.set(0, h * 0.8, h * 2.4);
  stage.camera.lookAt(0, h * 0.5, 0);
  stage.onFrame((time, dt) => subject.update(time, dt, true));
  run(stage, params);
}

export async function stageScene(host: HTMLElement, params: URLSearchParams): Promise<void> {
  const name = params.get('scene') ?? 'cellar';
  const build = SCENES[name];
  if (!build) throw new Error(`No scene called ${name}`);
  await build(host, params);
}

/** All six roles side by side on the studio plinth, each with its name card. */
function lineupScene(host: HTMLElement, params: URLSearchParams): void {
  const stage = createStage(host);
  const dark = params.get('look') !== 'day';
  stage.ambient.intensity = 0;
  stage.renderer.toneMappingExposure = dark ? 1.25 : 1.1;
  buildStudio(stage.scene, dark, 9, 3);
  const heroes = ROLES.map((role, i) => {
    const hero = buildHero(DEFAULT_LOOKS[role.id]);
    hero.root.position.set((i - 2.5) * 0.9, 0, 0);
    hero.lantern.setStrength(1.6, 2.5);
    hero.root.rotation.y = 0.25 - (i - 2.5) * 0.05;
    stage.scene.add(hero.root);
    return hero;
  });
  stage.camera.fov = 30;
  stage.camera.position.set(0, 1.5, 6.1);
  stage.camera.lookAt(0, 0.66, 0);
  stage.camera.updateProjectionMatrix();
  stage.onFrame((time, dt) => heroes.forEach((h) => h.update(time, dt, true)));
  run(stage, params);
}

const SHEET: { key: string; name: string; note: string; zoom?: number }[] = [
  { key: 'hero', name: 'Raka the Caver', note: 'the hero, lantern in hand' },
  { key: 'dog', name: 'Kopi', note: 'the dog: one ear up, one ear down' },
  { key: 'cat', name: 'The cat', note: 'the other pet: silver tabby' },
  { key: 'rat', name: 'Giant rat', note: 'floors 1–3 · from the original’s giant rat', zoom: 1.7 },
  { key: 'bat', name: 'Cellar bat', note: 'floors 1–3 · from the original’s bat', zoom: 1.6 },
  { key: 'hound', name: 'Tunnel hound', note: 'floors 1–3 · from the original’s jackal' },
];

/**
 * The turntable sheet: each model in its own studio cell, a large three-quarter view and two
 * small ones (side, back), drawn with the renderer's scissor so every cell keeps its own light.
 */
function sheetScene(host: HTMLElement, params: URLSearchParams): void {
  const dark = params.get('look') !== 'day';
  const stage = createStage(host);
  const renderer = stage.renderer;
  renderer.toneMappingExposure = dark ? 1.25 : 1.1;
  // Six studios share one renderer: each needs its own shadows, so the play cache is off here.
  renderer.shadowMap.autoUpdate = true;
  const cells = SHEET.map((entry) => {
    const scene = new THREE.Scene();
    buildStudio(scene, dark, 3, 3);
    const subject = SUBJECTS[entry.key]!();
    scene.add(subject.root);
    return { entry, scene, subject };
  });
  const camera = new THREE.PerspectiveCamera(28, 1, 0.05, 40);
  const labels = document.createElement('div');
  labels.className = 'dw-sheet-labels';
  host.append(labels);
  const style = document.createElement('style');
  style.textContent = `.dw-sheet-labels{position:absolute;inset:0;pointer-events:none;font-family:'Atkinson Hyperlegible Next',system-ui,sans-serif;color:${dark ? '#efe6d6' : '#f4efe6'}}
  .dw-sheet-labels div{position:absolute;padding:18px 22px}
  .dw-sheet-labels b{display:block;font:700 26px 'Fraunces Variable',Georgia,serif;letter-spacing:.01em}
  .dw-sheet-labels span{font-size:15px;opacity:.8}`;
  document.head.append(style);
  const columns = 3;
  const rows = 2;
  cells.forEach(({ entry }, i) => {
    const label = document.createElement('div');
    label.style.left = `${((i % columns) / columns) * 100}%`;
    label.style.top = `${(Math.floor(i / columns) / rows) * 100}%`;
    label.innerHTML = `<b>${entry.name}</b><span>${entry.note}</span>`;
    labels.append(label);
  });

  const draw = () => {
    const width = host.clientWidth;
    const height = host.clientHeight;
    const cellW = width / columns;
    const cellH = height / rows;
    renderer.setScissorTest(true);
    cells.forEach(({ entry, scene, subject }, i) => {
      const x0 = (i % columns) * cellW;
      const y0 = height - (Math.floor(i / columns) + 1) * cellH;
      const views: { x: number; y: number; w: number; h: number; angle: number }[] = [
        { x: x0, y: y0, w: cellW * 0.68, h: cellH, angle: 0.55 },
        {
          x: x0 + cellW * 0.68,
          y: y0 + cellH * 0.5,
          w: cellW * 0.32,
          h: cellH * 0.5,
          angle: Math.PI / 2,
        },
        { x: x0 + cellW * 0.68, y: y0, w: cellW * 0.32, h: cellH * 0.5, angle: Math.PI },
      ];
      for (const view of views) {
        subject.root.rotation.y = view.angle;
        camera.aspect = view.w / view.h;
        frameBox(camera, boundsOf(subject.root), 1.18 / (entry.zoom ?? 1));
        renderer.setViewport(view.x, view.y, view.w, view.h);
        renderer.setScissor(view.x + 1, view.y + 1, view.w - 2, view.h - 2);
        renderer.render(scene, camera);
      }
    });
    renderer.setScissorTest(false);
  };
  for (const { subject } of cells) subject.update(1, 1 / 60, true);
  draw();
}

/** The model's bounds, leaving out contact-shadow decals on the floor. */
function boundsOf(root: THREE.Object3D): THREE.Box3 {
  const box = new THREE.Box3();
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh && !mesh.userData.contactShadow && !mesh.userData.furShell)
      box.expandByObject(mesh, true);
  });
  return box;
}

/** Places the camera slightly above a box, far enough back that the whole box fits. */
function frameBox(camera: THREE.PerspectiveCamera, box: THREE.Box3, margin: number): void {
  const size = box.getSize(new THREE.Vector3());
  const centre = box.getCenter(new THREE.Vector3());
  const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const across = Math.max(size.x, size.z) * 0.85;
  const distance =
    Math.max(size.y / (2 * tan), across / (2 * tan * camera.aspect)) * margin +
    Math.max(size.x, size.z) * 0.5;
  camera.position.set(centre.x, centre.y + distance * 0.28, centre.z + distance);
  camera.lookAt(centre);
  camera.updateProjectionMatrix();
}
