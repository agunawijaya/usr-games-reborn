import { Color, InstancedMesh, Mesh, Vector3, type BufferAttribute, type Object3D } from 'three';
import { Heartland, type HeartlandLayout } from './heartland';
import { hex, type Appearance, type LightPlan, type RingContext, type SceneId } from './ring';

/**
 * Beyond the Mist: the Heartland as a dream remembers it, every colour turned to its opposite,
 * under a dawn that never quite comes. The meadow, the oaks, the water and the stones are all
 * there; nothing is the colour it should be. There is no way back.
 */
const scratch = new Color();
const hsl = { h: 0, s: 0, l: 0 };

/** Turns a colour to its opposite hue and lifts it a little, as a dream lightens what it shows. */
function dreamOf(colour: Color): Color {
  colour.getHSL(hsl);
  return colour.setHSL((hsl.h + 0.5) % 1, Math.min(1, hsl.s * 1.1), Math.min(0.92, hsl.l * 0.9 + 0.12));
}

function dreamify(root: Object3D): void {
  root.traverse((child) => {
    if (!(child instanceof Mesh)) return;
    const colours = child.geometry.attributes.color as BufferAttribute | undefined;
    if (colours) {
      for (let i = 0; i < colours.count; i++) {
        dreamOf(scratch.fromBufferAttribute(colours, i));
        colours.setXYZ(i, scratch.r, scratch.g, scratch.b);
      }
      colours.needsUpdate = true;
    }
    if (child instanceof InstancedMesh && child.instanceColor) {
      for (let i = 0; i < child.count; i++) {
        child.getColorAt(i, scratch);
        child.setColorAt(i, dreamOf(scratch));
      }
      child.instanceColor.needsUpdate = true;
    }
  });
}

export class Beyond extends Heartland {
  override readonly id: SceneId = 'beyond';
  override readonly title: string = 'Beyond the Mist';

  constructor(context: RingContext, layout: HeartlandLayout) {
    super(context, layout);
    // The sky is drawn by its own shader from the light plan below; everything else is turned.
    const sky = this.sky.mesh;
    sky.removeFromParent();
    dreamify(this.scene);
    this.scene.add(sky);
  }

  protected override waterPaint(appearance: Appearance) {
    return appearance === 'light'
      ? { deep: hex(0x6e3a5a), shallow: hex(0xb08ab8), sky: hex(0xf4d8c8), glint: hex(0xfff4e0) }
      : { deep: hex(0x2a0e2e), shallow: hex(0x4a2a5a), sky: hex(0x8a5a8a), glint: hex(0xffd8f0) };
  }

  protected override designLight(appearance: Appearance): LightPlan {
    const plan = super.designLight(appearance);
    if (appearance === 'light') {
      // An uncanny dawn: a low gold sun in a lilac sky, light that comes from the wrong side.
      const sun = new Vector3(0.7, 0.32, -0.6);
      return {
        ...plan,
        sunColour: hex(0xffe0b0),
        sunDirection: sun,
        skyLight: hex(0xe0c8f0),
        groundLight: hex(0x8a6a9a),
        fog: hex(0xe8d4ec),
        fogDensity: 0.006,
        sky: { ...plan.sky, zenith: hex(0x9a7ac8), horizon: hex(0xffe4c8), lightDirection: sun, glow: hex(0xffd090), cloudShade: hex(0xc0a8d8) },
        grade: { ...plan.grade, tint: new Color(1.02, 0.98, 1.06), saturation: 1.08 },
      };
    }
    const glow = new Vector3(0.6, 0.4, -0.7);
    return {
      ...plan,
      sunColour: hex(0xffc8f0),
      sunDirection: glow,
      skyLight: hex(0x5a3a7a),
      fog: hex(0x2e1a3e),
      sky: { ...plan.sky, zenith: hex(0x1a0a2e), horizon: hex(0x6a3a6a), lightDirection: glow, aurora: 0.6, auroraColour: hex(0xffb0e0) },
      grade: { ...plan.grade, tint: new Color(1.04, 0.96, 1.08) },
    };
  }
}
