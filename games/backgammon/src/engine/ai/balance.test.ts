import { describe, expect, it } from 'vitest';
import stored from './weights.json';
import { headToHead } from '../autoplay';
import { createChampion, createGamekeeper, createStrategist } from './minds';
import { loadNet, type StoredNet } from './net';

/**
 * The opponents' order, locked. The 2,000-game runs in NOTES.md (`scripts/simulate.ts 2000
 * balance-2000`) put the Strategist at 60.6 % ± 2.1 over the Gamekeeper and the Champion at
 * 73.7 % ± 1.9 over the Strategist. These shorter seeded runs replay the same kind of games
 * and must land inside a band around those numbers wide enough for their own sample size; the
 * seeds make them exact, so a change of result means a change in a player.
 */

const net = loadNet(stored as StoredNet);

describe('the three opponents', () => {
  it('Strategist beats the Gamekeeper about three games in five (400 games)', () => {
    const { wins } = headToHead(() => [createStrategist(), createGamekeeper()], 400, 'lock:sg');
    const rate = wins[0] / 400;
    expect(rate).toBeGreaterThan(0.53);
    expect(rate).toBeLessThan(0.69);
  });

  it('Champion beats the Strategist about three games in four (100 games)', () => {
    const { wins } = headToHead(() => [createChampion(net), createStrategist()], 100, 'lock:cs');
    const rate = wins[0] / 100;
    expect(rate).toBeGreaterThan(0.6);
    expect(rate).toBeLessThan(0.88);
  });
});
