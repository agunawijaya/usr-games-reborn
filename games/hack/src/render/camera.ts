import * as THREE from 'three';
import { cutaway } from './world/room';

/**
 * The play camera: tilted above and behind the hero, looking north. Two set distances (near and
 * far) instead of free zoom keep every view composed. A very slow drift keeps stills alive;
 * reduced motion removes it.
 *
 * The game steers three things, all eased so the camera never jerks:
 * - `frame`: an offset from the hero towards what is worth seeing (lit and remembered ground, a
 *   fight), so the screen shows the explored cellar rather than the void around it;
 * - `lean`: a small swing around the hero (radians) towards the lantern's side, so the camera
 *   looks at the lit side of the hero rather than at their back against the light;
 * - `zoomGoal`: where `zoom` drifts to (a little closer in narrow tunnels).
 */
export interface CameraRig {
  target: THREE.Vector3;
  /** 0 = near, 1 = far; a little below 0 leans in for a dramatic moment. */
  zoom: number;
  zoomGoal: number | null;
  frame: THREE.Vector3;
  lean: number;
  update(time: number, dt: number, reduced: boolean): void;
  snap(): void;
}

const NEAR = { height: 3.7, back: 4.9 };
const FAR = { height: 7.4, back: 6.6 };

export function cameraRig(camera: THREE.PerspectiveCamera, target: THREE.Vector3): CameraRig {
  const look = target.clone();
  const framed = new THREE.Vector3();
  let leaning = 0;
  const place = (time: number, reduced: boolean) => {
    const zoom = rig.zoom;
    const height = NEAR.height + (FAR.height - NEAR.height) * zoom;
    const back = NEAR.back + (FAR.back - NEAR.back) * zoom;
    const sway = reduced ? 0 : Math.sin(time * 0.17) * 0.12;
    const focusX = look.x + framed.x;
    const focusZ = look.z + framed.z;
    camera.position.set(
      focusX + Math.sin(leaning) * back + sway,
      height,
      focusZ + Math.cos(leaning) * back,
    );
    camera.lookAt(focusX, 0.35, focusZ - 0.2);
    cutaway.uCutEye.value.copy(camera.position);
    // The cut opens towards the hero, wherever the frame has drifted.
    cutaway.uCutFocus.value.set(look.x, 0.4, look.z);
  };
  const rig: CameraRig = {
    target,
    zoom: 0,
    zoomGoal: null,
    frame: new THREE.Vector3(),
    lean: 0,
    update(time, dt, reduced) {
      const k = reduced ? 1 : 1 - Math.exp(-dt * 4);
      // Framing and leaning ease more slowly than following: they are composition, not tracking.
      const slow = reduced ? 1 : 1 - Math.exp(-dt * 1.6);
      look.lerp(target, k);
      framed.lerp(rig.frame, slow);
      leaning += (rig.lean - leaning) * slow;
      if (rig.zoomGoal !== null) rig.zoom += (rig.zoomGoal - rig.zoom) * slow;
      place(time, reduced);
    },
    snap() {
      look.copy(target);
      framed.copy(rig.frame);
      leaning = rig.lean;
      if (rig.zoomGoal !== null) rig.zoom = rig.zoomGoal;
      place(0, true);
    },
  };
  return rig;
}
