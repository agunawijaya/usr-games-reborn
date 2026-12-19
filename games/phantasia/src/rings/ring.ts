import { Color, DirectionalLight, FogExp2, HemisphereLight, Scene, Vector3 } from 'three';
import { figureLight } from '../actors/painted';
import { DETAIL_LAYER } from '../stage/layers';
import type { Framing } from '../stage/camera-rig';
import type { Grade } from '../stage/painterly';
import type { QualityBudget } from '../stage/stage';
import type { GroundPoint, PointOfInterest, WalkableArea } from '../input/ground-cursor';
import { Sky, type SkyPaint } from '../world/sky';
import type { Terrain } from '../world/terrain';

export type Appearance = 'light' | 'dark';
export type RingId =
  | 'heartland'
  | 'ember-wood'
  | 'stonefold'
  | 'saltreach'
  | 'frostwall'
  | 'cinder-barrens'
  | 'last-mile'
  | 'beyond';
/** Every painted scene: the rings plus landmark scenes such as the Throne Hill and the clearing. */
export type SceneId = RingId | 'clearing' | 'throne-hill' | 'map';
export type Danger = 'calm' | 'uneasy' | 'dangerous';

/** Everything that changes between day and night for one ring. Each is painted on its own. */
export interface LightPlan {
  sunColour: Color;
  sunIntensity: number;
  /** Direction towards the sun (or moon), not the way the light travels. */
  sunDirection: Vector3;
  skyLight: Color;
  groundLight: Color;
  ambientIntensity: number;
  fog: Color;
  fogDensity: number;
  exposure: number;
  /** Strength of the light that lifts actors from the background; a default suits most rings. */
  fill?: number;
  sky: SkyPaint;
  grade: Grade;
}

/** Where a scene opens: the hero's spot and facing, and the camera's framing round them. */
export interface Opening {
  at: GroundPoint;
  facing: number;
  framing: Framing;
}

export interface RingContext {
  quality: QualityBudget;
  appearance: Appearance;
  /** Reduced motion: no birds wheeling overhead, no drifting things that need not move. */
  reducedMotion?: boolean;
}

/**
 * One ring of the world as a scene: land, sky, light and weather. A ring builds both of its
 * appearances up front, so day and night switch instantly and live.
 */
export abstract class Ring {
  abstract readonly id: SceneId;
  /** Working name shown in the caption and on the map. */
  abstract readonly title: string;
  abstract readonly area: WalkableArea;
  abstract readonly points: PointOfInterest[];
  abstract readonly opening: Opening;
  abstract readonly terrain: Terrain;

  /** How hard the wind blows in this ring; the edge of the world is the windiest. */
  readonly windStrength: number = 1;
  readonly scene = new Scene();
  readonly sun = new DirectionalLight();
  readonly ambient = new HemisphereLight();
  /**
   * A soft light from the viewer's side that reaches only the detail layer: actors facing away
   * from the sun keep their colour and folds instead of going flat and dark, as a painter would
   * lift a figure from its background. The land never sees it.
   */
  readonly fill = new DirectionalLight();
  protected sky!: Sky;
  appearance: Appearance;
  private readonly shadowFocus = new Vector3();
  private readonly plans = new Map<Appearance, LightPlan>();

  constructor(protected readonly context: RingContext) {
    this.appearance = context.appearance;
    this.scene.fog = new FogExp2(0xffffff, 0.01);
    this.sun.castShadow = true;
    const size = context.quality.shadowSize;
    this.sun.shadow.mapSize.set(size, size);
    const camera = this.sun.shadow.camera;
    camera.left = -22;
    camera.right = 22;
    camera.top = 22;
    camera.bottom = -22;
    camera.near = 1;
    camera.far = 120;
    // Generous biases: low suns over faceted stone otherwise speckle with shadow acne.
    this.sun.shadow.bias = -0.0012;
    this.sun.shadow.normalBias = 0.09;
    this.sun.shadow.radius = 3;
    // Actors live on the detail layer; their shadows must still fall on the painted ground.
    this.sun.shadow.camera.layers.enableAll();
    // Lights are filtered by layer like everything else; these must reach both layers.
    this.sun.layers.enableAll();
    this.ambient.layers.enableAll();
    this.fill.layers.set(DETAIL_LAYER);
    this.scene.add(this.sun, this.sun.target, this.ambient, this.fill, this.fill.target);
  }

  /** The ring's own day or night; built once per appearance and kept. */
  protected abstract designLight(appearance: Appearance): LightPlan;
  /** Danger hint for walking to a point, shown before the walk starts. */
  abstract danger(point: GroundPoint): Danger;
  /** Ring-specific changes for an appearance: lanterns, fireflies, mist colour. */
  protected abstract paint(appearance: Appearance): void;
  /** Ring-specific motion each frame. */
  protected abstract animate(now: number, delta: number, focus: Vector3): void;

  lightPlan(appearance: Appearance): LightPlan {
    let plan = this.plans.get(appearance);
    if (!plan) {
      plan = this.designLight(appearance);
      this.plans.set(appearance, plan);
    }
    return plan;
  }

  protected installSky(): void {
    this.sky = new Sky(this.lightPlan(this.appearance).sky);
    this.scene.add(this.sky.mesh);
  }

  groundAt = (x: number, z: number): number => this.terrain.heightAt(x, z);

  setAppearance(appearance: Appearance): LightPlan {
    this.appearance = appearance;
    const plan = this.applyLight();
    this.paint(appearance);
    return plan;
  }

  /**
   * The hour of the in-game day: the sun (or the moon) moves across the sky within the chosen
   * appearance. Frames that never set it keep the ring's designed light.
   */
  setHour(hour: number): void {
    if (this.hour !== null && Math.abs(this.hour - hour) < 0.05) return;
    this.hour = hour;
    this.applyLight();
  }

  private hour: number | null = null;
  private applied: LightPlan | null = null;

  /** The designed plan, moved to the hour: where the light comes from and how warm it is. */
  private planAtHour(plan: LightPlan, hour: number, day: boolean): LightPlan {
    const share = day
      ? Math.min(1, Math.max(0, (hour - 5.5) / 15))
      : Math.min(1, Math.max(0, ((hour + 24 - 20.5) % 24) / 9));
    const elevation = day ? 0.12 + Math.sin(share * Math.PI) * 0.72 : 0.22 + Math.sin(share * Math.PI) * 0.45;
    const flat = new Vector3(plan.sunDirection.x, 0, plan.sunDirection.z).normalize();
    // East in the morning, south at noon, west by evening, around the ring's own design.
    flat.applyAxisAngle(new Vector3(0, 1, 0), (share - 0.5) * 2.0);
    const direction = flat.multiplyScalar(Math.sqrt(1 - elevation * elevation)).setY(elevation);
    const warmth = day ? 1 - Math.min(1, Math.max(0, (elevation - 0.14) / 0.32)) : 0;
    return {
      ...plan,
      sunDirection: direction,
      sunColour: plan.sunColour.clone().lerp(new Color(0xffa45c), warmth * 0.55),
      sunIntensity: plan.sunIntensity * (0.72 + 0.28 * Math.min(1, elevation / 0.5)),
      sky: {
        ...plan.sky,
        lightDirection: direction,
        horizon: plan.sky.horizon.clone().lerp(new Color(0xf2b88e), warmth * 0.35),
        glow: plan.sky.glow.clone().lerp(new Color(0xffa060), warmth * 0.5),
      },
    };
  }

  private applyLight(): LightPlan {
    const appearance = this.appearance;
    const designed = this.lightPlan(appearance);
    const plan = this.hour === null ? designed : this.planAtHour(designed, this.hour, appearance === 'light');
    this.applied = plan;
    this.sun.color.copy(plan.sunColour);
    this.sun.intensity = plan.sunIntensity;
    this.ambient.color.copy(plan.skyLight);
    this.ambient.groundColor.copy(plan.groundLight);
    this.ambient.intensity = plan.ambientIntensity;
    this.fill.color.copy(plan.skyLight).lerp(plan.sunColour, 0.4);
    this.fill.intensity = plan.fill ?? (appearance === 'light' ? 0.7 : 0.45);
    this.lightFigures(plan, appearance);
    const fog = this.scene.fog as FogExp2;
    fog.color.copy(plan.fog);
    fog.density = plan.fogDensity;
    this.sky.repaint(plan.sky);
    return plan;
  }

  update(now: number, delta: number, focus: Vector3): void {
    // The shadow box travels with the hero, so shadows stay sharp wherever they walk.
    const plan = this.applied ?? this.lightPlan(this.appearance);
    this.shadowFocus.copy(focus);
    this.sun.target.position.copy(this.shadowFocus);
    this.sun.position
      .copy(this.shadowFocus)
      .addScaledVector(plan.sunDirection, 50 / plan.sunDirection.length());
    this.sky.mesh.position.copy(focus);
    this.animate(now, delta, focus);
  }

  /**
   * Figures take their rim and their shade from the ring: a warm sky rim and cool shade by day,
   * a moonlit rim by night. Colour is kept, only its brightness is set, so no ring tints figures
   * into a monochrome.
   */
  private lightFigures(plan: LightPlan, appearance: Appearance): void {
    const sky = plan.skyLight.clone();
    const peak = Math.max(sky.r, sky.g, sky.b, 1e-3);
    const shade = new Color(1, 1, 1).lerp(
      sky.multiplyScalar(1 / peak),
      appearance === 'light' ? 0.28 : 0.4,
    );
    figureLight.uShadeTint.value.copy(shade);
    figureLight.uRimColour.value.copy(plan.sunColour).lerp(plan.skyLight, 0.4);
    figureLight.uRimStrength.value = appearance === 'light' ? 0.5 : 0.62;
  }

  /** Aims the actors' fill light from over the viewer's shoulder at what they look at. */
  aimFill(eye: Vector3, target: Vector3): void {
    this.fill.target.position.copy(target);
    this.fill.position
      .copy(eye)
      .add(new Vector3(0, 3, 0))
      .sub(target)
      .normalize()
      .multiplyScalar(20)
      .add(target);
  }

  /** The nearest named point within reach, for captions and the encounter trigger. */
  pointNear(at: GroundPoint, reach: number): PointOfInterest | undefined {
    return this.points.find((point) => Math.hypot(point.at.x - at.x, point.at.z - at.z) <= reach);
  }
}

/** Small helper so palettes read as hex, the way they were mixed. */
export const hex = (value: number): Color => new Color(value);
