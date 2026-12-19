import { AdventurerFigure } from '../../src/actors/adventurer/figure';
import { HedgeAdder } from '../../src/actors/creatures/hedge-adder';
import type { Creature } from '../../src/actors/creatures/kit';
import { Shieldback } from '../../src/actors/creatures/shieldback';
import { Thornback } from '../../src/actors/creatures/thornback';
import { Clearing } from '../../src/rings/clearing';
import { QUALITY } from '../../src/stage/stage';
import { wind } from '../../src/world/wind';
import type { ComposeFrame } from './composition';
import { SHOWCASE_LOOKS } from './lineup';

interface Subject {
  title: string;
  make: () => AdventurerFigure | Creature;
  spacing: number;
  eye: [number, number, number];
  look: number;
}

const SUBJECTS: Record<string, Subject> = {
  hero: {
    title: 'The hero · Fighter',
    make: () => new AdventurerFigure(SHOWCASE_LOOKS.fighter),
    spacing: 1.35,
    eye: [0, 1.15, 6.4],
    look: 0.92,
  },
  thornback: {
    title: 'Thornback boar · the Ember Wood',
    make: () => new Thornback(),
    spacing: 2.7,
    eye: [0, 1.6, 10.5],
    look: 0.8,
  },
  shieldback: {
    title: 'Shieldback beetle · the Heartland',
    make: () => new Shieldback(),
    spacing: 1.35,
    eye: [0, 1.1, 5.0],
    look: 0.34,
  },
  adder: {
    title: 'Hedge adder · the Heartland and the Ember Wood',
    make: () => new HedgeAdder(),
    spacing: 1.9,
    eye: [0, 1.2, 6.6],
    look: 0.32,
  },
};

const VIEWS: [string, number][] = [
  ['Front', 0],
  ['Three-quarter', -Math.PI / 4],
  ['Side', -Math.PI / 2],
  ['Back', Math.PI],
];

/** One subject from four sides on the clearing floor, labelled, for the turntable sheet. */
export const turntable: ComposeFrame = ({ stage, overlay, appearance, params }) => {
  const ring = new Clearing({ quality: QUALITY.high, appearance });
  const subject = SUBJECTS[params.get('subject') ?? 'hero'] ?? SUBJECTS.hero!;
  const actors = VIEWS.map(([, facing], index) => {
    const actor = subject.make();
    const x = (index - 1.5) * subject.spacing;
    actor.placeAt(x, ring.groundAt(x, 0), 0, facing);
    ring.scene.add(actor.root);
    return actor;
  });
  const layer = document.createElement('div');
  layer.className = 'frame-labels';
  const title = document.createElement('div');
  title.className = 'frame-title panel';
  title.textContent = subject.title;
  layer.append(title);
  const labels = VIEWS.map(([name]) => {
    const label = document.createElement('div');
    label.className = 'frame-label panel small';
    label.textContent = name;
    layer.append(label);
    return label;
  });
  overlay.append(layer);
  stage.camera.position.set(...subject.eye);
  return {
    ring,
    settle: 2.2,
    update(now, delta) {
      wind.uTime.value = now;
      for (const actor of actors) actor.update(now, delta);
      ring.update(now, delta, actors[1]!.position);
      stage.camera.lookAt(0, subject.look, 0);
      ring.aimFill(stage.camera.position, actors[1]!.position);
      stage.camera.updateMatrixWorld();
      actors.forEach((actor, index) => {
        const screen = actor.position
          .clone()
          .setY(actor.position.y - 0.05)
          .project(stage.camera);
        labels[index]!.style.left = `${(screen.x * 0.5 + 0.5) * 100}%`;
        labels[index]!.style.top = `${(-screen.y * 0.5 + 0.5) * 100 + 3}%`;
      });
    },
  };
};
