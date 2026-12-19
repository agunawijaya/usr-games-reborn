// The Gunnery aid: the School's hit-chance gauge, offered in ordinary battles too (owner decision
// 2026-12-19). It is on by default until the player graduates from the School, then off by
// default; the player can always switch it. In the Daily Engagement it is always off, so the
// shared daily battle is the same for everyone. Stars and records do not change with it; the
// service record only notes how many battles were fought with it on.

import { loadSchool } from './progress.js';

const KEY = 'broadside.aid';

function stored() {
  try {
    return globalThis.localStorage?.getItem(KEY) ?? null;
  } catch {
    return null;
  }
}

/** The player's own choice, or the default for where they are in the School. */
export function aidWanted() {
  const s = stored();
  if (s === 'on') return true;
  if (s === 'off') return false;
  return !loadSchool().graduated;
}

export function setAidWanted(on) {
  try {
    globalThis.localStorage?.setItem(KEY, on ? 'on' : 'off');
  } catch {
    // a blocked storage keeps the choice for this visit only
  }
}

/** Whether the gauge shows in a battle of this plan. Lessons decide for themselves. */
export function aidFor(plan, lessonShowsGauge = false) {
  if (!plan) return false;
  if (plan.mode === 'school') return lessonShowsGauge;
  if (plan.mode === 'daily') return false;
  return aidWanted();
}

export const aidLocked = (plan) => plan?.mode === 'daily';
