import {
  AmbientLight,
  DirectionalLight,
  Group,
  HemisphereLight,
  Object3D,
  PointLight,
  SpotLight,
  Vector3,
  type Scene,
} from 'three';
import type { Appearance, PageKind } from '../paper/palette';
import type { Framing } from './camera';

/**
 * The light the book is read by. Above ground: the sun on a desk by day, a cool moon and a warm
 * reading lamp by night. In the cave the only real light is the reader's lamp, held a little to
 * the right of the eye so the folded paper throws its shadows where the reader can see them.
 */

const LAMP_WARM = 0xffc27e;
/** Where the lamp is held, relative to the eye: right, a little above, slightly ahead. */
const LAMP_HELD = new Vector3(2.6, 1.6, -1.2);

interface LampBeam {
  angle: number;
  intensity: number;
}

/**
 * The beam, full and on a low battery. At night it is narrower, so the reader sees the lamp's
 * circle on the rock with darkness round it; by day it is wide enough to light the whole room.
 */
const BEAM: Record<Appearance, Record<'full' | 'low', LampBeam>> = {
  light: { full: { angle: 0.62, intensity: 1 }, low: { angle: 0.3, intensity: 0.42 } },
  dark: { full: { angle: 0.44, intensity: 1 }, low: { angle: 0.24, intensity: 0.45 } },
};

/** How strong each light is, per page and appearance: designed for each, not scaled from one. */
const LEVELS = {
  surface: {
    light: { sun: 3.1, sky: 1.35, ambient: 0.25, moon: 0, reading: 0, lamp: 0 },
    dark: { sun: 0, sky: 0.9, ambient: 0.28, moon: 2.4, reading: 260, lamp: 0 },
  },
  cave: {
    light: { sun: 0, sky: 1.1, ambient: 0.7, moon: 0, reading: 0, lamp: 360 },
    dark: { sun: 0, sky: 0.03, ambient: 0.02, moon: 0, reading: 0, lamp: 380 },
  },
} as const;

function shadowed<T extends DirectionalLight | SpotLight>(light: T, size: number): T {
  light.castShadow = true;
  light.shadow.mapSize.set(size, size);
  light.shadow.bias = -0.0006;
  light.shadow.normalBias = 0.02;
  light.shadow.radius = 5;
  return light;
}

export class Lighting {
  private readonly sun = shadowed(new DirectionalLight(0xfff1dc, 1), 2048);
  private readonly moon = shadowed(new DirectionalLight(0xa9b8ff, 1), 2048);
  private readonly sky = new HemisphereLight(0xf4f0e6, 0xb8a88c, 1);
  private readonly ambient = new AmbientLight(0xffffff, 1);
  /** A desk lamp off to the right of the book at night, so dusk pages are not flat. */
  private readonly reading = new PointLight(0xffb469, 1, 0, 1.6);
  private readonly lamp = shadowed(new SpotLight(LAMP_WARM, 1, 0, 0.6, 0.85, 1.55), 2048);
  private readonly lampAim = new Object3D();
  private page: PageKind = 'surface';
  private appearance: Appearance = 'light';
  private beam: LampBeam = BEAM.light.full;
  private low = false;
  /** The room the outdoor lights follow, so their shadow box always covers it. */
  private readonly focus = new Vector3();

  constructor(scene: Scene) {
    const rig = new Group();
    rig.add(this.sun, this.sun.target, this.moon, this.moon.target, this.sky, this.ambient);
    rig.add(this.reading, this.lamp, this.lampAim);
    this.lamp.target = this.lampAim;
    for (const light of [this.sun, this.moon]) {
      const box = light.shadow.camera;
      box.left = box.bottom = -22;
      box.right = box.top = 22;
      box.near = 1;
      box.far = 90;
    }
    this.lamp.shadow.camera.near = 0.5;
    this.lamp.shadow.camera.far = 80;
    scene.add(rig);
    this.apply();
  }

  set(page: PageKind, appearance: Appearance): void {
    this.page = page;
    this.appearance = appearance;
    this.apply();
  }

  /** The low-battery lamp: a narrower, dimmer beam. It eases there rather than snapping. */
  setLow(low: boolean): void {
    this.low = low;
  }

  private get beamTarget(): LampBeam {
    return BEAM[this.appearance][this.low ? 'low' : 'full'];
  }

  follow(room: Vector3): void {
    this.focus.copy(room);
    this.sun.position.copy(room).add(new Vector3(-14, 26, 16));
    this.sun.target.position.copy(room);
    // High on the right and a little in front, so the faces the reader sees catch the moonlight.
    this.moon.position.copy(room).add(new Vector3(15, 24, 10));
    this.moon.target.position.copy(room);
    this.reading.position.copy(room).add(new Vector3(17, 9, 9));
  }

  update(now: number, view: Framing, reducedMotion: boolean): void {
    this.beam = {
      angle: this.beam.angle + (this.beamTarget.angle - this.beam.angle) * 0.12,
      intensity: this.beam.intensity + (this.beamTarget.intensity - this.beam.intensity) * 0.12,
    };
    const toLook = view.look.clone().sub(view.eye).normalize();
    const right = new Vector3().crossVectors(toLook, new Vector3(0, 1, 0)).normalize();
    this.lamp.position
      .copy(view.eye)
      .addScaledVector(right, LAMP_HELD.x)
      .add(new Vector3(0, LAMP_HELD.y, 0))
      .addScaledVector(toLook, -LAMP_HELD.z);
    this.lampAim.position.copy(view.look);
    this.lamp.angle = this.beam.angle;
    this.lamp.intensity =
      LEVELS[this.page][this.appearance].lamp * this.beam.intensity * flicker(now, reducedMotion);
  }

  private apply(): void {
    const level = LEVELS[this.page][this.appearance];
    this.sun.intensity = level.sun;
    this.sun.visible = level.sun > 0;
    this.moon.intensity = level.moon;
    this.moon.visible = level.moon > 0;
    this.reading.intensity = level.reading;
    this.reading.visible = level.reading > 0;
    this.lamp.visible = level.lamp > 0;
    this.sky.intensity = level.sky;
    this.ambient.intensity = level.ambient;
    if (this.page === 'cave') {
      // In light the cave keeps a cool slate fill so its far arches stay readable; in dark there
      // is almost nothing but the lamp.
      this.sky.color.setHex(this.appearance === 'light' ? 0xb0b4c0 : 0x2a3348);
      this.sky.groundColor.setHex(this.appearance === 'light' ? 0x7a6a5a : 0x1a1410);
      this.ambient.color.setHex(this.appearance === 'light' ? 0xa8aab4 : 0x8d96aa);
      this.lamp.color.setHex(this.appearance === 'light' ? 0xffd6a0 : LAMP_WARM);
    } else if (this.appearance === 'light') {
      this.sky.color.setHex(0xf6f1e4);
      this.sky.groundColor.setHex(0xbba98a);
      this.ambient.color.setHex(0xfff6e6);
    } else {
      this.sky.color.setHex(0x7d8ccc);
      this.sky.groundColor.setHex(0x2c2a3c);
      this.ambient.color.setHex(0x8090c8);
    }
  }
}

/** A slow, gentle flame: two unhurried sines and a faint quick shiver. Steady when motion is reduced. */
function flicker(now: number, reducedMotion: boolean): number {
  if (reducedMotion) return 1;
  return (
    1 +
    Math.sin(now * 2.1) * 0.035 +
    Math.sin(now * 3.7 + 1.2) * 0.025 +
    Math.sin(now * 13.3) * 0.012
  );
}
