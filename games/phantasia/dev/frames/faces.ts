import { AdventurerFigure } from '../../src/actors/adventurer/figure';
import type { Mood } from '../../src/actors/adventurer/face';
import { CLASS_IDS, type ClassId } from '../../src/actors/adventurer/classes';
import { Clearing } from '../../src/rings/clearing';
import { QUALITY } from '../../src/stage/stage';
import { wind } from '../../src/world/wind';
import type { ComposeFrame } from './composition';
import { SHOWCASE_LOOKS } from './lineup';

/** Height every face is lifted to, so a dwarf and an elf share the same close-up. */
const FACE_HEIGHT = 1.7;

const MOODS: Mood[] = ['neutral', 'hurt', 'win', 'kneel'];

/**
 * One class's face close up, from the front (left) and in three-quarter view (right). The two
 * halves become two tiles of the face sheet. `?mood=` shows an expression and `?blink=` holds
 * the lids part-way shut, for the expression sheet.
 */
export const face: ComposeFrame = ({ stage, appearance, params }) => {
  const ring = new Clearing({ quality: QUALITY.high, appearance });
  const wanted = params.get('class') as ClassId | null;
  const id: ClassId = wanted && CLASS_IDS.includes(wanted) ? wanted : 'fighter';
  const mood = params.get('mood') as Mood | null;
  const blink = params.get('blink');
  const figures = [
    [-0.25, 0],
    [0.25, -0.62],
  ].map(([x, turn]) => {
    const figure = new AdventurerFigure(SHOWCASE_LOOKS[id]);
    const headCentre = figure.rig.rest.head.head.y + figure.design.proportions.headSize * 0.72;
    figure.placeAt(x!, FACE_HEIGHT - headCentre, 0, turn!);
    figure.lookAt(null);
    if (mood && MOODS.includes(mood)) figure.setMood(mood);
    if (blink) figure.holdBlink(Number(blink));
    ring.scene.add(figure.root);
    return figure;
  });
  stage.camera.fov = 10;
  stage.camera.updateProjectionMatrix();
  stage.camera.position.set(0, FACE_HEIGHT + 0.03, 2.7);
  return {
    ring,
    settle: 1.2,
    update(now, delta) {
      wind.uTime.value = now;
      for (const figure of figures) figure.update(now, delta);
      ring.update(now, delta, figures[0]!.position.clone().setY(0));
      stage.camera.lookAt(0, FACE_HEIGHT - 0.02, 0);
      ring.aimFill(stage.camera.position, figures[0]!.position);
    },
  };
};
