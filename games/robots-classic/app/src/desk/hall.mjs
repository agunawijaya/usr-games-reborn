// Pied Type inside /usr/games Reborn. The Hall runs this page in a frame and listens over the
// bridge, which index.html loads from ../../bridge/bridge.js. Opened on its own the bridge script
// is missing (or reports `hosted: false`) and every call below does nothing.

const handlers = {
  pause: () => {},
  resume: () => {},
  sound: () => {},
  motion: () => {},
  appearance: () => {},
};
let hallSound = null;
let hallMotion = null;
let hallAppearance = null;

const bridge = globalThis.UsrGamesBridge;
const hall =
  bridge?.connectToHall({
    id: 'robots-classic',
    pauseWhenHidden: true,
    onPause: () => handlers.pause(),
    onResume: () => handlers.resume(),
    onSound: (sound) => {
      hallSound = sound;
      handlers.sound(bridge.soundLevel(sound));
    },
    onReducedMotion: (reduced) => {
      hallMotion = reduced;
      handlers.motion(reduced);
    },
    onHello: (hello) => {
      hallAppearance = hello.appearance;
      handlers.appearance(hello.appearance);
    },
    onAppearanceChange: (change) => {
      hallAppearance = change.appearance;
      handlers.appearance(change.appearance);
    },
  }) ?? null;

const offered = new Set();

/** True inside the Hall's frame; on its own the game has no Hall to go back to. */
export const hostedInHall = Boolean(hall?.hosted);

/** The Hall's pause (its tab hidden, or it asking the player something) and the matching resume. */
export function onHallPause(pause, resume) {
  handlers.pause = pause;
  handlers.resume = resume;
}

/**
 * The Hall's volume and mute as one master level (0 while muted), once when it greets the game
 * and then on every change. On its own the game never hears it and plays as designed.
 */
export function onHallSound(follow) {
  handlers.sound = follow;
  if (hallSound) follow(bridge.soundLevel(hallSound));
}

/** The Hall's reduced-motion setting, live. */
export function onHallMotion(follow) {
  handlers.motion = follow;
  if (hallMotion !== null) follow(hallMotion);
}

/** The Hall's light or dark appearance, live: dawn or night in the shop. */
export function onHallAppearance(follow) {
  handlers.appearance = follow;
  if (hallAppearance) follow(hallAppearance);
}

export function leaveForHall() {
  hall?.navigate('hall');
}

/** The game menu is the title screen: there Escape leads back to the Hall. */
export function setOnGameMenu(active) {
  hall?.setTitleScreen(active);
}

/** One of the packages in manifest.json, offered to the Hall once per visit. */
export function offerPackage(id) {
  if (!hall || offered.has(id)) return;
  offered.add(id);
  hall.achievement(id);
}

/**
 * @param {{ outcome: 'win'|'loss'|'complete'|'quit', score: number, stats: Record<string, number>,
 *   xpEvents: {id: string, xp: number}[], daily: boolean, durationSeconds: number }} result
 */
export function reportResult(result) {
  hall?.result(result);
}

/** Key art for the Hall: a still of the forme, sent in the same task as the render call. */
export function offerPoster(canvas) {
  if (!hall?.hosted || !canvas) return;
  hall.posterFromCanvas(canvas);
}
