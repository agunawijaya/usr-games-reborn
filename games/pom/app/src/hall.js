// Selene inside /usr/games Reborn. The Hall runs this page in a frame and listens over the
// bridge, loaded by index.html from ../../bridge/bridge.js. Opened on its own the bridge
// script is missing or reports `hosted: false`, and every call below does nothing.
//
// Selene is a toy, so the Hall grants a small amount of XP once a day for a visit in which the
// player really travelled through time, and six small packages for moments pom can recognise.

import { upcomingEvents, eventsBetween } from './engine/events.js';

const HOUR = 3600;
const DAY = 86400;
const NEAR_AN_EVENT = 12 * HOUR;
const CENTURY = 100 * 365.25 * DAY;

// Selene makes no sound, so of the Hall's settings reduced motion and pause reach it. app.js
// hands over its motion switch (followHallMotion) and the Hall's choice flips it, live. While
// the Hall pauses the game or the tab is hidden, the scene stands still and its clock
// (runningNow) stops, so a timelapse or a glide picks up where it was instead of jumping.
let applyReducedMotion = null;
let hallReducedMotion = null;
// The Hall's light or dark appearance becomes Selene's day or night; app.js hands over its switch.
let applyAppearance = null;
let hallAppearance = null;
let heldSince = null; // performance.now() when the current hold began, or null while running
let heldTotal = 0; // milliseconds spent held in earlier holds

const bridge = globalThis.UsrGamesBridge;
const hall = bridge?.connectToHall({
  id: 'pom',
  pauseWhenHidden: true,
  onReducedMotion(reduced) {
    hallReducedMotion = reduced;
    // styles.css lets a Hall at full motion win over the system's prefers-reduced-motion
    document.documentElement.dataset.motion = reduced ? 'reduce' : 'full';
    applyReducedMotion?.(reduced);
  },
  onPause: holdStill,
  onResume: carryOn,
  onHello(hello) {
    noteAppearance(hello.appearance);
  },
  onAppearanceChange(change) {
    noteAppearance(change.appearance);
  },
}) ?? null;
// The bridge starts out paused, without telling, when the page opens in a hidden tab.
if (bridge && document.hidden) holdStill();
const openedAt = performance.now();
const installed = new Set();
let visitReported = false;

function noteAppearance(appearance) {
  hallAppearance = appearance;
  applyAppearance?.(appearance);
}

function holdStill() {
  heldSince ??= performance.now();
}

function carryOn() {
  if (heldSince === null) return;
  heldTotal += performance.now() - heldSince;
  heldSince = null;
}

/** The frame loop skips its work while this is true. */
export function isHeldStill() {
  return heldSince !== null;
}

/** performance.now() minus every moment spent held: the one clock the scene's animations use. */
export function runningNow() {
  return (heldSince ?? performance.now()) - heldTotal;
}

/** app.js calls this once with its motion switch; the Hall's latest choice applies at once. */
export function followHallMotion(apply) {
  applyReducedMotion = apply;
  if (hallReducedMotion !== null) apply(hallReducedMotion);
}

/** app.js calls this once with its look switch; the Hall's latest appearance applies at once. */
export function followHallAppearance(apply) {
  applyAppearance = apply;
  if (hallAppearance !== null) apply(hallAppearance);
}

function install(id) {
  if (!hall || installed.has(id)) return;
  installed.add(id);
  hall.achievement(id);
}

function reportVisit() {
  if (!hall || visitReported) return;
  visitReported = true;
  hall.result({
    outcome: 'complete',
    durationSeconds: Math.round((performance.now() - openedAt) / 1000),
  });
}

function localMonthAround(t) {
  const start = new Date(t * 1000);
  start.setDate(1);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setMonth(end.getMonth() + 1);
  return [start.getTime() / 1000, end.getTime() / 1000];
}

function holdsTwoFullMoons(t) {
  const [from, to] = localMonthAround(t);
  return eventsBetween(from, to).filter((event) => event.key === 'full').length >= 2;
}

function isNextEvent(key, t, upcoming) {
  const next = upcoming.find((event) => event.key === key);
  return !!next && Math.abs(t - next.t) <= NEAR_AN_EVENT;
}

/** The view has come to rest on a moment the player chose (not the live "now"). */
export function noteMomentVisited(t) {
  if (!hall) return;
  reportVisit();
  const now = Date.now() / 1000;
  // The next four principal phases always hold one full and one new Moon.
  const upcoming = upcomingEvents(now, 4);
  if (isNextEvent('full', t, upcoming)) install('next-full-moon');
  if (isNextEvent('new', t, upcoming)) install('next-new-moon');
  if (Math.abs(t - now) >= CENTURY) install('century-hop');
  if (holdsTwoFullMoons(t)) install('two-full-moons');
}

// The timelapse runs on runningNow, which stands still while the tab is hidden or the Hall
// has paused, so reaching its end means it really played through in view.
export function noteTimelapseStarted() {
  reportVisit();
}

export function noteTimelapseFinished() {
  install('full-lunation');
}

export function notePomAnswered() {
  reportVisit();
  install('ask-pom');
}

// Key art for the Hall: a full Moon over Selene's sky, offered once per visit after the first
// frames have settled (stars and lake at their full brightness).
const POSTER_AFTER_MS = 1500;
let posterSent = false;

export function posterWanted() {
  return !!hall?.hosted && !posterSent && performance.now() - openedAt > POSTER_AFTER_MS;
}

/** Call right after drawing the canvas, in the same task (see the bridge's posterFromCanvas). */
export function offerPoster(canvas) {
  posterSent = true;
  hall.posterFromCanvas(canvas);
}
