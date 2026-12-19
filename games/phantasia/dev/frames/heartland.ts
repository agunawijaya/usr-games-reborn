import { Vector3 } from 'three';
import { AdventurerFigure } from '../../src/actors/adventurer/figure';
import { Heartland } from '../../src/rings/heartland';
import { CameraRig } from '../../src/stage/camera-rig';
import { QUALITY } from '../../src/stage/stage';
import { wind } from '../../src/world/wind';
import type { ComposeFrame } from './composition';
import { framesHud } from './hud';
import { SHOWCASE_LOOKS } from './lineup';

/**
 * Hero frame 1: the Heartland at late morning. The hero stands at the carved waymarker; up on
 * the ridge a stranger in a red cloak has stopped to watch.
 */
export const heartland: ComposeFrame = ({ stage, overlay, appearance }) => {
  const ring = new Heartland({ quality: QUALITY.high, appearance });
  const hero = new AdventurerFigure(SHOWCASE_LOOKS.fighter);
  const at = { x: 1.5, z: 0.35 };
  hero.placeAt(at.x, ring.groundAt(at.x, at.z), at.z, Math.PI - 0.8);
  ring.scene.add(hero.root);
  const rig = new CameraRig(stage.camera);
  rig.sway = false;
  rig.setGoal({ yaw: 0.2, pitch: 0.13, distance: 7.2, lookHeight: 2.05 });
  rig.focus.copy(hero.position);
  rig.snap();
  const hud = framesHud(overlay);
  hud.clock(appearance === 'light' ? { day: 3, hour: 10.6 } : { day: 3, hour: 22.4 });
  hud.caption('Someone in a red cloak has stopped on the ridge to watch you.');
  const focus = new Vector3();
  return {
    ring,
    // The rival reaches the middle of the ridge and stops to look down at about this time.
    settle: 28.6,
    update(now, delta) {
      wind.uTime.value = now;
      wind.uHero.value.copy(hero.position);
      hero.lookAt(ring.rival ? ring.rival.position : null);
      hero.update(now, delta);
      ring.update(now, delta, hero.position);
      rig.focus.copy(focus.copy(hero.position).add(new Vector3(-0.55, 0, -0.6)));
      rig.update(now, delta);
      ring.aimFill(stage.camera.position, hero.position);
    },
  };
};
