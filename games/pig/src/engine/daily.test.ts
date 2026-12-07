import { describe, expect, it } from 'vitest';
import { dailyDiceSetup, diceShareText, gossipShareText } from './daily';

describe('share text', () => {
  it('writes the gossip line', () => {
    expect(gossipShareText(42, 9, 10, 112)).toBe('Oinkway #42 · decoded 9/10 · 🐷 1:52');
    expect(gossipShareText(7, 10, 10, 65)).toBe('Oinkway #7 · decoded 10/10 · 🐷 1:05');
  });

  it('writes the dice line with your score first and an en dash', () => {
    expect(diceShareText(42, true, 100, 87)).toBe('Oinkway Dice #42 · won 100–87');
    expect(diceShareText(42, false, 87, 100)).toBe('Oinkway Dice #42 · lost 87–100');
  });

  it('sets the Daily Dice up as Standard to 100 against the cow, you first', () => {
    expect(dailyDiceSetup()).toMatchObject({
      variant: 'standard',
      target: 100,
      opponents: ['cow'],
      youFirst: true,
    });
  });
});
