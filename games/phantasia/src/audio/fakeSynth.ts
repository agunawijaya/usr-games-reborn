import type { Drone, Patch, Synth } from '@usr-games/kit';

export interface DroneRecord {
  patch: Patch;
  stoppedWithFade: number | null;
}

export interface FakeSynth extends Synth {
  played: Patch[];
  drones: DroneRecord[];
  liveDrones(): DroneRecord[];
}

/** Records every call so tests can read what the score did without a real AudioContext. */
export function createFakeSynth(): FakeSynth {
  const played: Patch[] = [];
  const drones: DroneRecord[] = [];
  return {
    played,
    drones,
    liveDrones: () => drones.filter((drone) => drone.stoppedWithFade === null),
    play: (patch) => {
      played.push(patch);
    },
    drone(patch): Drone {
      const record: DroneRecord = { patch, stoppedWithFade: null };
      drones.push(record);
      return {
        stop: (fade = 0.6) => {
          record.stoppedWithFade = fade;
        },
      };
    },
    refresh: () => {},
    resume: async () => {},
    close: async () => {},
  };
}
