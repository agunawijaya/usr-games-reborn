import { MathUtils } from 'three';
import { easeInOut, easeOut, type Timeline } from '../stage/timeline';
import type { CameraRig } from './camera-rig';
import type { ScreenEffects } from './painterly';

/** How high the camera climbs into the clouds between rings, in metres. */
const CLOUD_HEIGHT = 26;
const RISE_SECONDS = 0.62;
const DESCEND_SECONDS = 0.88;
const CROSSFADE_SECONDS = 0.1;

/**
 * Travel between rings: the camera rises into cloud, the clouds drift, and it comes down into
 * the new ring, about a second and a half in all. With reduced motion it is a short crossfade.
 */
export function playTravel(
  timeline: Timeline,
  rig: CameraRig,
  effects: ScreenEffects,
  reducedMotion: boolean,
  arrive: () => void,
): void {
  if (reducedMotion) {
    timeline.add(
      0,
      CROSSFADE_SECONDS,
      (t) => (effects.fade = t),
      () => {
        arrive();
        timeline.add(
          0,
          CROSSFADE_SECONDS,
          (t) => (effects.fade = 1 - t),
          () => (effects.fade = 0),
        );
      },
    );
    return;
  }
  const driftStart = effects.cloudDrift.x;
  timeline.add(
    0,
    RISE_SECONDS,
    (t) => {
      rig.rise = easeInOut(t) * CLOUD_HEIGHT;
      effects.cloud = MathUtils.smoothstep(t, 0.15, 0.9);
      effects.cloudDrift.set(driftStart + t * 0.35, t * 0.05);
    },
    () => {
      arrive();
      rig.rise = CLOUD_HEIGHT;
      timeline.add(
        0,
        DESCEND_SECONDS,
        (t) => {
          rig.rise = (1 - easeOut(t)) * CLOUD_HEIGHT;
          effects.cloud = 1 - MathUtils.smoothstep(t, 0.15, 0.75);
          effects.cloudDrift.set(driftStart + 0.35 + t * 0.4, 0.05 + t * 0.05);
        },
        () => {
          rig.rise = 0;
          effects.cloud = 0;
        },
      );
    },
  );
}

/**
 * Crossing the mist into the Beyond: the camera pushes into a glowing white, the scene changes
 * inside the light, and the world beyond fades in slowly under a lilac veil. With reduced motion,
 * a plain fade through white.
 */
export function playMistCrossing(
  timeline: Timeline,
  rig: CameraRig,
  effects: ScreenEffects,
  reducedMotion: boolean,
  midway: () => void,
): number {
  const into = reducedMotion ? 0.6 : 2.2;
  const out = reducedMotion ? 0.8 : 3.2;
  effects.fadeColor.setRGB(0.93, 0.95, 1.0);
  if (!reducedMotion) rig.setGoal({ yaw: 0, pitch: 0.12, distance: 3.2, lookHeight: 1.7 });
  timeline.add(0, into, (t) => (effects.fade = t * t * (3 - 2 * t)), () => {
    midway();
    effects.fadeColor.setRGB(0.92, 0.86, 1.0);
    timeline.add(0, out, (t) => (effects.fade = 1 - t * t * (3 - 2 * t)), () => (effects.fade = 0));
  });
  return into + out;
}
