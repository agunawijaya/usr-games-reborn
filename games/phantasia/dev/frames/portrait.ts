import { AdventurerFigure } from '../../src/actors/adventurer/figure';
import { CLASS_IDS, type ClassId } from '../../src/actors/adventurer/classes';
import { Clearing } from '../../src/rings/clearing';
import { QUALITY } from '../../src/stage/stage';
import { wind } from '../../src/world/wind';
import type { ComposeFrame } from './composition';
import { SHOWCASE_LOOKS } from './lineup';

/** One class close up, front and back, filling the frame: the hero's art at its most exposed. */
export const portrait: ComposeFrame = ({ stage, appearance, params }) => {
  const ring = new Clearing({ quality: QUALITY.high, appearance });
  const wanted = params.get('class') as ClassId | null;
  const id: ClassId = wanted && CLASS_IDS.includes(wanted) ? wanted : 'fighter';
  const pose = params.get('pose') ?? 'relaxed';
  // `turn` swings both figures together, for a side view of a pose (1.57 shows them in profile).
  const turn = Number(params.get('turn') ?? '0');
  const figures = [
    [-0.62, 0.35 + turn],
    [0.62, Math.PI - 0.3 + turn],
  ].map(([x, facing]) => {
    const figure = new AdventurerFigure(SHOWCASE_LOOKS[id]);
    figure.placeAt(x!, ring.groundAt(x!, 0), 0, facing!);
    if (pose === 'ready' || pose === 'strike') {
      figure.setArmed(true);
      figure.setStance('ready');
    }
    if (pose === 'strike') figure.freezeAction('strike', 0.42);
    if (pose === 'kneel') figure.setStance('kneel');
    if (pose === 'seated') figure.setStance('seated');
    ring.scene.add(figure.root);
    return figure;
  });
  const height = figures[0]!.design.proportions.height;
  const distance = 1.9 * height + 0.4;
  stage.camera.position.set(0, height * 0.56, distance);
  const target = { x: 0, y: height * 0.5, z: 0 };
  return {
    ring,
    settle: 2.5,
    update(now, delta) {
      wind.uTime.value = now;
      for (const figure of figures) figure.update(now, delta);
      ring.update(now, delta, figures[0]!.position);
      stage.camera.lookAt(target.x, target.y, target.z);
      ring.aimFill(stage.camera.position, figures[0]!.position);
    },
  };
};
