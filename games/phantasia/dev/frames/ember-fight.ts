import { Vector3 } from 'three';
import { AdventurerFigure } from '../../src/actors/adventurer/figure';
import { Thornback } from '../../src/actors/creatures/thornback';
import { EmberWood } from '../../src/rings/ember-wood';
import { QUALITY } from '../../src/stage/stage';
import { wind } from '../../src/world/wind';
import type { CardView } from '../../src/ui/play-hud';
import type { ComposeFrame } from './composition';
import { framesHud } from './hud';
import { SHOWCASE_LOOKS } from './lineup';

/** The six cards as they stand at this moment of the fight; chances are the ones the roll uses. */
const CARDS: CardView[] = [
  {
    id: 'strike',
    key: '1',
    label: 'Strike',
    effect: 'A heavy blow at its strength.',
    chance: 'Hits 72%',
    unavailable: null,
  },
  {
    id: 'feint',
    key: '2',
    label: 'Feint',
    effect: 'A lighter cut that slows it down.',
    chance: 'Hits 88%',
    unavailable: null,
  },
  {
    id: 'slip',
    key: '3',
    label: 'Slip away',
    effect: 'Back off into the trees and go.',
    chance: 'Works 46%',
    unavailable: null,
  },
  {
    id: 'spell',
    key: '4',
    label: 'Spell hand',
    effect: 'Ward, bolt and two more, paid in mana.',
    chance: '4 spells · 22 mana',
    unavailable: null,
  },
  {
    id: 'graze',
    key: '5',
    label: 'Graze',
    effect: 'A nick that takes a little of its wisdom, but quickens it.',
    chance: 'Hits 95%',
    unavailable: null,
  },
  {
    id: 'wits',
    key: '6',
    label: 'Battle of wits',
    effect: 'Once a fight: solve it and it yields.',
    chance: 'In play now',
    unavailable: null,
  },
];

/**
 * Hero frame 2: the Ember Wood mid-fight. The thornback lowers its head to charge; the hero has
 * played the battle of wits, and the puzzle is open while the leaves keep falling.
 */
export const emberFight: ComposeFrame = ({ stage, overlay, appearance }) => {
  const ring = new EmberWood({ quality: QUALITY.high, appearance });
  const heroAt = { x: 0.9, z: -7.6 };
  // Close enough to strike: about three metres apart.
  const foeAt = { x: -0.15, z: -10.5 };
  const towardsFoe = Math.atan2(foeAt.x - heroAt.x, foeAt.z - heroAt.z);
  const hero = new AdventurerFigure(SHOWCASE_LOOKS.fighter);
  hero.placeAt(heroAt.x, ring.groundAt(heroAt.x, heroAt.z), heroAt.z, towardsFoe);
  hero.setArmed(true);
  hero.setStance('ready');
  hero.setLantern(appearance === 'dark');
  ring.scene.add(hero.root);
  const foe = new Thornback();
  foe.placeAt(foeAt.x, ring.groundAt(foeAt.x, foeAt.z), foeAt.z, towardsFoe + Math.PI);
  foe.freezeAction('attack', 0.06);
  foe.eyeGlow = appearance === 'dark' ? 1 : 0;
  ring.scene.add(foe.root);

  const hud = framesHud(overlay);
  hud.clock(appearance === 'light' ? { day: 3, hour: 15.2 } : { day: 3, hour: 21.6 });
  hud.fight({
    foe: {
      name: 'Thornback boar',
      strength: 31,
      max: 54,
      intent: 'charge',
      intentWords: 'it lowers its head to charge',
    },
    turns: {
      foe: 'Thornback boar',
      foeInSentence: 'the thornback boar',
      movesBefore: 2,
      atLeast: 2,
      onlyWhenStruck: false,
    },
    cards: CARDS,
  });
  hud.wits({
    prompt: 'Which rune comes next on the stone?',
    row: ['rune2', 'rune4', 'rune2', 'rune4', 'rune2', null],
    options: [
      { glyph: 'rune3', name: 'Eye' },
      { glyph: 'rune4', name: 'Wave' },
      { glyph: 'rune1', name: 'Wheel' },
      { glyph: 'rune5', name: 'Seed' },
    ],
    secondsLeft: 6.2,
    seconds: 10,
    timerSetting: 'normal',
  });
  document.querySelector<HTMLElement>('.rw-card--wits')?.classList.add('rw-card--played');

  // Over the hero's right shoulder, low: the foe faces the lens in three-quarter view, its eyes
  // and tusks to the camera, while the hero's shoulder and blade frame the left of the shot.
  const forward = new Vector3(foeAt.x - heroAt.x, 0, foeAt.z - heroAt.z).normalize();
  const right = new Vector3(-forward.z, 0, forward.x);
  const heroGround = ring.groundAt(heroAt.x, heroAt.z);
  const eye = new Vector3(heroAt.x, heroGround + 1.45, heroAt.z)
    .addScaledVector(forward, -2.9)
    .addScaledVector(right, 1.7);
  const target = new Vector3(
    foeAt.x,
    ring.groundAt(foeAt.x, foeAt.z) + 0.8,
    foeAt.z,
  ).addScaledVector(right, 1.1);
  // The foe turns halfway between the hero and the viewer: a three-quarter face, eye and tusk.
  const toHero = new Vector3(heroAt.x - foeAt.x, 0, heroAt.z - foeAt.z).normalize();
  const toViewer = new Vector3(eye.x - foeAt.x, 0, eye.z - foeAt.z).normalize();
  const between = toHero.add(toViewer);
  foe.facing = Math.atan2(between.x, between.z);
  stage.camera.fov = 33;
  stage.camera.updateProjectionMatrix();
  stage.camera.position.copy(eye);
  return {
    ring,
    settle: 3.2,
    update(now, delta) {
      wind.uTime.value = now;
      wind.uHero.value.copy(hero.position);
      hero.lookAt(foe.position);
      hero.update(now, delta);
      foe.update(now, delta);
      ring.eye.copy(stage.camera.position);
      ring.update(now, delta, hero.position);
      stage.camera.position.copy(eye);
      stage.camera.lookAt(target);
      ring.aimFill(stage.camera.position, hero.position);
    },
  };
};
