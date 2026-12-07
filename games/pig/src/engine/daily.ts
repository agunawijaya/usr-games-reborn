import type { DiceGameSetup } from './dice/game';
import type { Character } from './dice/players';
import type { Target, Variant } from './dice/rules';

/** The Daily Dice: Standard Pig to 100, you against the cow, you first, the day's fixed dice. */
export interface DailyDiceSetup extends DiceGameSetup {
  variant: Variant;
  target: Target;
  playerCount: 2;
  opponents: readonly Character[];
  youFirst: true;
}

export function dailyDiceSetup(): DailyDiceSetup {
  return { variant: 'standard', target: 100, playerCount: 2, opponents: ['cow'], youFirst: true };
}

function clock(seconds: number): string {
  const whole = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(whole / 60);
  return `${minutes}:${String(whole % 60).padStart(2, '0')}`;
}

/** "Oinkway #42 · decoded 9/10 · 🐷 1:52"; plain text, never a link. */
export function gossipShareText(
  number: number,
  right: number,
  of: number,
  seconds: number,
): string {
  return `Oinkway #${number} · decoded ${right}/${of} · 🐷 ${clock(seconds)}`;
}

/** "Oinkway Dice #42 · won 100–87", your score first. */
export function diceShareText(number: number, won: boolean, you: number, cow: number): string {
  return `Oinkway Dice #${number} · ${won ? 'won' : 'lost'} ${you}–${cow}`;
}
