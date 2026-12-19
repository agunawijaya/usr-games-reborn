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
/** How far ahead the lamp's pool falls at most. */
const LAMP_REACH = 12;
/** How the lamp's light falls off with distance, as a real flame's nearly does. */
const LAMP_DECAY = 1.55;
/**
 * In a low room everything is near the flame, and that steep falloff burns the closest rock white.
 * There the light falls off more gently, scaled so the pool a reader's distance ahead is as
 * bright as anywhere else.
 */
const LOW_ROOM_DECAY = 0.7;
const POOL_DISTANCE = 8;
const LOW_ROOM_BRIGHTNESS = POOL_DISTANCE ** (LOW_ROOM_DECAY - LAMP_DECAY);
/** The beam's angle at the instant the lamp first lights: a point of light on the rock. */
const PINPOINT = 0.03;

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
  dark: { full: { angle: 0.42, intensity: 1 }, low: { angle: 0.24, intensity: 0.45 } },
};

/** How strong each light is, per page and appearance: designed for each, not scaled from one. */
const LEVELS = {
  surface: {
    light: { sun: 3.1, sky: 1.35, ambient: 0.25, moon: 0, reading: 0, lamp: 0, bounce: 0 },
    dark: { sun: 0, sky: 0.9, ambient: 0.28, moon: 2.4, reading: 260, lamp: 0, bounce: 0 },
  },
  cave: {
    // By day the cave keeps a generous cool fill: mid-tone paper under a warm lamp, never black.
    light: { sun: 0, sky: 2.1, ambient: 1.3, moon: 0, reading: 0, lamp: 340, bounce: 9 },
    // The night cave: the lamp, the warm light it throws back off the lit rock, and a faint
    // cool fill so unlit paper keeps its colour instead of going black.
    dark: { sun: 0, sky: 1.25, ambient: 0.3, moon: 0, reading: 0, lamp: 380, bounce: 12 },
  },
} as const;

/** The lamp's light thrown back off the rock it lights: warm, soft, close to the floor. */
const BOUNCE_LIFT = new Vector3(0, 1.4, 2.2);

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
  private readonly lamp = shadowed(new SpotLight(LAMP_WARM, 1, 0, 0.6, 0.85, LAMP_DECAY), 2048);
  private readonly bounce = new PointLight(0xffb878, 1, 20, 1.5);
  private readonly lampAim = new Object3D();
  /** A low room, where the lamp's light falls off more gently (see LOW_ROOM_DECAY). */
  private lowRoom = false;
  private page: PageKind = 'surface';
  private appearance: Appearance = 'light';
  private beam: LampBeam = BEAM.light.full;
  private low = false;
  /** How far the first light of the lamp has grown, 0 a pinpoint to 1 full; null once it has. */
  private firstLight: number | null = null;
  /** Everything dimmed at once, for a shadow passing over the page. */
  private dimmed = 1;
  /** Scales the lamp and its bounce; the atelier's diagnostics turn it off to see the fill. */
  lampScale = 1;
  /**
   * No light at all in the cave: the lamp is out or not here. The fill drops to almost nothing in
   * either appearance, so the room the reader cannot see stays unseen.
   */
  private pitchDark = false;

  setPitchDark(dark: boolean): void {
    this.pitchDark = dark;
    this.apply();
  }

  private roomFill: RoomFill | undefined;

  /** A cave room's own fill (a giant hall lifts it), or the cave's usual fill with undefined. */
  /** Softens the lamp's falloff, for a room so low its rock would glare beside the flame. */
  setLowRoom(on: boolean): void {
    this.lowRoom = on;
    this.lamp.decay = on ? LOW_ROOM_DECAY : LAMP_DECAY;
  }

  setRoomFill(fill: RoomFill | undefined): void {
    this.roomFill = fill;
    this.apply();
  }
  /** The room the outdoor lights follow, so their shadow box always covers it. */
  private readonly focus = new Vector3();

  constructor(scene: Scene) {
    const rig = new Group();
    rig.add(this.sun, this.sun.target, this.moon, this.moon.target, this.sky, this.ambient);
    rig.add(this.reading, this.lamp, this.lampAim, this.bounce);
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

  /** The lamp's very first lighting in the cave: the beam grows from a pinpoint to its full circle. */
  setFirstLight(grown: number | null): void {
    this.firstLight = grown;
  }

  /** How dim the light is now: 1 is the usual light. */
  get dim(): number {
    return this.dimmed;
  }

  /** A passing shadow, or the cave closing: 1 is the usual light, less is dimmer. */
  setDim(level: number): void {
    this.dimmed = level;
    this.apply();
  }

  private get beamTarget(): LampBeam {
    return BEAM[this.appearance][this.low ? 'low' : 'full'];
  }

  /** `sunTurn` swings the sun round the room (radians), for pages drawn at another hour. */
  follow(room: Vector3, sunTurn = 0): void {
    this.focus.copy(room);
    this.sun.position
      .copy(room)
      .add(new Vector3(-14, 26, 16).applyAxisAngle(new Vector3(0, 1, 0), sunTurn));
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
    // The lamp lights a pool at a reader's distance, not the far wall of a giant hall.
    const reach = Math.min(view.eye.distanceTo(view.look), LAMP_REACH);
    this.lampAim.position.copy(view.eye).addScaledVector(toLook, reach);
    const grown = this.firstLight;
    this.lamp.angle =
      grown === null ? this.beam.angle : PINPOINT + (this.beam.angle - PINPOINT) * grown;
    const flame = flicker(now, reducedMotion);
    const kindled = grown === null ? 1 : 0.15 + 0.85 * grown;
    const strength = this.beam.intensity * kindled * this.dimmed;
    this.lamp.intensity =
      LEVELS[this.page][this.appearance].lamp *
      strength *
      flame *
      this.lampScale *
      (this.lowRoom ? LOW_ROOM_BRIGHTNESS : 1);
    this.bounce.position.copy(this.lampAim.position).add(BOUNCE_LIFT);
    this.bounce.intensity =
      LEVELS[this.page][this.appearance].bounce * strength ** 1.5 * flame * this.lampScale;
  }

  private apply(): void {
    const level = LEVELS[this.page][this.appearance];
    this.sun.intensity = level.sun * this.dimmed;
    this.sun.visible = level.sun > 0;
    this.moon.intensity = level.moon * this.dimmed;
    this.moon.visible = level.moon > 0;
    this.reading.intensity = level.reading * this.dimmed;
    this.reading.visible = level.reading > 0;
    this.lamp.visible = level.lamp > 0;
    this.bounce.visible = level.bounce > 0;
    const blind = this.pitchDark && this.page === 'cave';
    const lift = this.page === 'cave' ? (this.roomFill?.scale ?? 1) : 1;
    this.sky.intensity = blind ? 0.05 : level.sky * lift * this.dimmed;
    this.ambient.intensity = blind ? 0.02 : level.ambient * lift * this.dimmed;
    if (blind) this.lamp.visible = this.bounce.visible = false;
    if (this.page === 'cave') {
      // In light the cave keeps a cool slate fill so its far arches stay readable; in dark there
      // is almost nothing but the lamp.
      this.sky.color.setHex(this.appearance === 'light' ? 0xbcc3d4 : 0x6878b8);
      this.sky.groundColor.setHex(this.appearance === 'light' ? 0x8a7866 : 0x403028);
      this.ambient.color.setHex(
        this.roomFill?.colour[this.appearance] ??
          (this.appearance === 'light' ? 0xb4b6c0 : 0x6c76a0),
      );
      if (this.roomFill) this.sky.color.setHex(this.roomFill.colour[this.appearance]);
      this.lamp.color.setHex(this.appearance === 'light' ? 0xffd6a0 : 0xffd09c);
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

/**
 * A room's own cave fill: how much to lift the usual fill and what colour to make it. A hall too
 * big for the lamp would otherwise sink into blue darkness beyond the lamp's pool.
 */
export interface RoomFill {
  scale: number;
  colour: Record<Appearance, number>;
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
