import { AdventurerFigure } from '../../src/actors/adventurer/figure';
import { CLASS_DESIGNS, CLASS_IDS } from '../../src/actors/adventurer/classes';
import { Clearing } from '../../src/rings/clearing';
import { QUALITY } from '../../src/stage/stage';
import { wind } from '../../src/world/wind';
import type { ComposeFrame } from './composition';

import { SHOWCASE_LOOKS } from '../../src/actors/adventurer/showcase';

export { SHOWCASE_LOOKS };

/**
 * All six classes on the clearing's stone floor, each shown from the front and from behind, with
 * its name beneath, as the class picker presents them.
 */
export const lineup: ComposeFrame = ({ stage, overlay, appearance, params }) => {
  const ring = new Clearing({ quality: QUALITY.high, appearance });
  const fromBehind = params.get('side') === 'back';
  const spacing = 1.42;
  const figures: AdventurerFigure[] = [];
  const labels = document.createElement('div');
  labels.className = 'frame-labels';
  CLASS_IDS.forEach((id, index) => {
    const x = (index - (CLASS_IDS.length - 1) / 2) * spacing;
    const z = 0.6 - Math.abs(index - 2.5) * 0.12;
    const figure = new AdventurerFigure(SHOWCASE_LOOKS[id]);
    figure.placeAt(x, ring.groundAt(x, z), z, fromBehind ? Math.PI + x * 0.05 : -x * 0.05 + 0.1);
    ring.scene.add(figure.root);
    figures.push(figure);
    const label = document.createElement('div');
    label.className = 'frame-label panel';
    label.textContent = CLASS_DESIGNS[id].name;
    labels.append(label);
  });
  overlay.append(labels);
  const eye = { x: 0, y: 1.05, z: 8.1 };
  stage.camera.position.set(eye.x, eye.y, eye.z);
  const place = () => {
    figures.forEach((figure, index) => {
      const at = figure.position.clone();
      at.y -= 0.12;
      const screen = at.project(stage.camera);
      const label = labels.children[index] as HTMLElement;
      label.style.left = `${(screen.x * 0.5 + 0.5) * 100}%`;
      label.style.top = `${(-screen.y * 0.5 + 0.5) * 100}%`;
    });
  };
  return {
    ring,
    settle: 3,
    update(now, delta) {
      wind.uTime.value = now;
      for (const figure of figures) figure.update(now, delta);
      ring.update(now, delta, figures[2]!.position);
      stage.camera.lookAt(0, 0.86, 0);
      ring.aimFill(stage.camera.position, figures[2]!.position);
      stage.camera.updateMatrixWorld();
      place();
    },
  };
};
