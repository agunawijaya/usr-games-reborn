import { Color } from 'three';
import { AdventurerFigure } from '../../src/actors/adventurer/figure';
import { CLASS_IDS, type ClassId } from '../../src/actors/adventurer/classes';
import { Clearing } from '../../src/rings/clearing';
import { QUALITY } from '../../src/stage/stage';
import {
  buildThrone,
  THRONE_FOOTSTOOL_HEIGHT,
  THRONE_SEAT_FRONT,
  THRONE_SEAT_HEIGHT,
} from '../../src/world/throne';
import { wind } from '../../src/world/wind';
import type { ComposeFrame } from './composition';
import { SHOWCASE_LOOKS } from './lineup';

/**
 * Two classes seated on the real throne, seen from the side (`?classes=dwarf,elf&turn=`): the
 * check that a ruler sits on the seat, thighs level and feet on the dais, and never sinks into it.
 */
const STONE = {
  stone: new Color(0xb3ab9a),
  stoneDark: new Color(0x74705f),
  lichen: new Color(0xd2c88c),
  moss: new Color(0x6c8a3a),
};

export const throneSide: ComposeFrame = ({ stage, appearance, params }) => {
  const ring = new Clearing({ quality: QUALITY.high, appearance });
  const wanted = (params.get('classes') ?? 'dwarf,elf').split(',') as ClassId[];
  const classes = wanted.filter((id) => CLASS_IDS.includes(id));
  const turn = Number(params.get('turn') ?? '1.57');
  // Side by side along the line of sight's normal, so a side view shows every throne whole.
  const figures = classes.map((id, index) => {
    const x = 0;
    const z = (index - (classes.length - 1) / 2) * 2.4;
    const ground = ring.groundAt(x, z);
    const throne = buildThrone(STONE, new Color(0x7a2430));
    throne.position.set(x, ground, z);
    ring.scene.add(throne);
    const figure = new AdventurerFigure(SHOWCASE_LOOKS[id]);
    figure.setSeatHeight(THRONE_SEAT_HEIGHT + 0.1, THRONE_FOOTSTOOL_HEIGHT, THRONE_SEAT_FRONT);
    figure.placeAt(x, ground, z + 0.08, 0);
    figure.setStance('seated');
    figure.setRegalia(true);
    ring.scene.add(figure.root);
    return figure;
  });
  const span = Math.max(2.4, classes.length * 2.2);
  stage.camera.position.set(Math.sin(turn) * span * 1.5, 1.0, Math.cos(turn) * span * 1.5);
  return {
    ring,
    settle: 2.5,
    update(now, delta) {
      wind.uTime.value = now;
      for (const figure of figures) figure.update(now, delta);
      ring.update(now, delta, figures[0]!.position);
      stage.camera.lookAt(0, 0.9, 0);
      ring.aimFill(stage.camera.position, figures[0]!.position);
    },
  };
};
