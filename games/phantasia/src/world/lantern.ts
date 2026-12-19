import {
  Color,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PointLight,
  Sprite,
  SpriteMaterial,
  Vector3,
} from 'three';
import { MeshBuilder } from '../actors/rig/mesh-builder';
import { blob, line, sweep } from '../actors/rig/sculpt';
import { asGlow, softDiscTexture } from '../stage/layers';
import type { StonePaint } from './props';

export interface LanternPost {
  group: Group;
  light: PointLight;
  /** The lit glass and its halo, shown only at night. */
  glow: Group;
}

/**
 * A wayside lantern: a stone footing, a weathered post, an iron arm and a hanging lantern with
 * four panes. At night the glass glows and a warm light pools on the ground below.
 */
export function buildLanternPost(stone: StonePaint, wood: Color): LanternPost {
  const group = new Group();
  const matte = new MeshBuilder();
  const iron = new Color(0x2e2b28);
  matte.add(
    blob(new Vector3(0, 0.08, 0), new Vector3(0.24, 0.16, 0.24), [10, 6], (d, out) => {
      if (d.y > 0.2) out.y *= 0.6;
    }),
    (info, out) =>
      out.copy(stone.stone).lerp(stone.stoneDark, 0.3 + Math.max(0, -info.normal.y) * 0.4),
  );
  matte.add(
    sweep(line(new Vector3(0, 0.1, 0), new Vector3(0.02, 2.35, 0), 10), {
      sides: 6,
      radius: (t) => 0.065 - t * 0.015,
      capEnd: true,
    }),
    (info, out) =>
      out.copy(wood).multiplyScalar(0.8 + Math.abs(Math.sin(info.around * Math.PI * 6)) * 0.25),
  );
  matte.add(
    sweep([new Vector3(0.02, 2.25, 0), new Vector3(0.3, 2.32, 0), new Vector3(0.48, 2.28, 0)], {
      sides: 5,
      radius: () => 0.014,
      capEnd: true,
    }),
    iron,
  );
  matte.add(
    sweep(line(new Vector3(0.46, 2.28, 0), new Vector3(0.46, 2.14, 0), 2), {
      sides: 4,
      radius: () => 0.006,
    }),
    iron,
  );
  const lanternTop = 2.12;
  matte.add(
    blob(new Vector3(0.46, lanternTop, 0), new Vector3(0.11, 0.05, 0.11), [4, 4], (d, out) => {
      if (d.y < 0) out.y = 0;
    }),
    iron,
  );
  for (let k = 0; k < 4; k++) {
    const angle = (k / 4) * Math.PI * 2 + Math.PI / 4;
    matte.add(
      sweep(
        line(
          new Vector3(0.46 + Math.cos(angle) * 0.075, lanternTop - 0.02, Math.sin(angle) * 0.075),
          new Vector3(0.46 + Math.cos(angle) * 0.075, lanternTop - 0.22, Math.sin(angle) * 0.075),
          2,
        ),
        { sides: 4, radius: () => 0.008 },
      ),
      iron,
    );
  }
  matte.add(
    blob(new Vector3(0.46, lanternTop - 0.235, 0), new Vector3(0.09, 0.025, 0.09), [4, 3]),
    iron,
  );
  const body = new Mesh(matte.build(), new MeshLambertMaterial({ vertexColors: true }));
  body.castShadow = true;
  group.add(body);

  const glow = new Group();
  const glass = new Mesh(
    new MeshBuilder()
      .add(
        blob(new Vector3(0.46, lanternTop - 0.12, 0), new Vector3(0.065, 0.1, 0.065), [4, 4]),
        new Color(0xffd48a),
      )
      .build(),
    new MeshBasicMaterial({ vertexColors: true }),
  );
  const halo = new Sprite(
    asGlow(new SpriteMaterial({ map: softDiscTexture(), color: 0xffb86a, opacity: 0.8 })),
  );
  halo.position.set(0.46, lanternTop - 0.12, 0);
  halo.scale.setScalar(1.1);
  glow.add(glass, halo);
  glow.visible = false;
  group.add(glow);

  const light = new PointLight(0xffb469, 0, 9, 1.6);
  light.position.set(0.46, lanternTop - 0.15, 0);
  light.layers.enableAll();
  group.add(light);
  return { group, light, glow };
}
