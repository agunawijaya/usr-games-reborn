import { Vector3 } from 'three';
import type { AppearanceState, DemoHandle } from '@usr-games/kit';
import { Heartland } from '../rings/heartland';
import { QUALITY, Stage } from '../stage/stage';
import { wind } from '../world/wind';

/**
 * The Hall's attract mode for now: the Heartland at the waymarker, a stranger walking the ridge,
 * the camera drifting slowly. Silent, drawn in the Hall's appearance, paused when off-screen.
 * Phase C replaces it with the hero walking the Ember Wood under a rival's eye.
 */
export function demo(_seed: string, appearance: AppearanceState): DemoHandle {
  const element = document.createElement('div');
  element.style.cssText = 'position:relative;width:100%;height:100%;overflow:hidden';
  const stage = new Stage(element);
  stage.setQuality('balanced');
  const look = () => (appearance.appearance === 'dark' ? 'dark' : 'light');
  const ring = new Heartland({ quality: QUALITY.balanced, appearance: look() });
  stage.scene = ring.scene;
  const eye = new Vector3();
  const target = new Vector3();
  stage.onFrame((now, delta) => {
    wind.uTime.value = now;
    const t = (Math.sin(now * 0.05) + 1) / 2;
    eye.set(4 - t * 6, 3.4, 14 - t * 6);
    target.set(0, 2.2, -36);
    stage.camera.position.copy(eye);
    stage.camera.lookAt(target);
    ring.update(now, delta, eye.clone().setY(0));
    ring.aimFill(eye, target);
  });
  stage.start();
  return {
    element,
    setAppearance(state) {
      appearance = state;
      ring.setAppearance(look());
    },
    setVisible(visible) {
      if (visible) stage.clock.release();
      else stage.clock.hold();
    },
    destroy() {
      stage.clock.hold();
      stage.scene = null;
      stage.renderer.dispose();
      element.remove();
    },
  };
}
