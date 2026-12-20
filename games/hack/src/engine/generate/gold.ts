import type { Point } from '../types';
import type { Generation } from './grid';

/** Gold put on a square joins a pile already there (`mkgold`, hack.mkobj.c). */
export function addGold(g: Generation, amount: number, at: Point): void {
  const pile = g.items.find(
    (entry) => entry.x === at.x && entry.y === at.y && entry.item.type === 'gold piece',
  );
  if (pile) {
    pile.item.quantity += amount;
    return;
  }
  g.items.push({
    item: {
      id: g.newId(),
      type: 'gold piece',
      quantity: amount,
      enchantment: 0,
      cursed: false,
      known: false,
    },
    x: at.x,
    y: at.y,
  });
}

/** `mkgold(0, x, y)`: 1 + rnd(depth + 2) × rnd(30) pieces, the level's own amount rule. */
export function addRandomGold(g: Generation, at: Point): void {
  addGold(g, 1 + g.dice.rnd(g.depth + 2) * g.dice.rnd(30), at);
}
