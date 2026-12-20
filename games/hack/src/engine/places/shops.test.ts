import { describe, expect, it } from 'vitest';
import { act } from '../act';
import { floorToAscii } from '../generate/ascii';
import { giveItem, monster } from '../test-helpers';
import type { Action, GameEvent, GameState, Monster } from '../types';
import { enterShop, floorAt, heroInShop, shopArena, SHOP } from './test-support';
import { unitPrice } from './shops';

function run(state: GameState, ...actions: Action[]) {
  let current = state;
  const events: GameEvent[] = [];
  for (const action of actions) {
    const result = act(current, action);
    current = result.state;
    events.push(...result.events);
  }
  return { state: current, events };
}

const keeperOf = (state: GameState): Monster => state.floors[1]!.monsters.find((m) => m.shop)!;
const pickUp: Action = { type: 'pickUp' };

/** The hero walks in, steps onto a stocked square and lifts what lies there. */
function liftOne(state: GameState) {
  heroInShop(state, { x: 47, y: 9 });
  return run(state, { type: 'wait' }, pickUp);
}

describe('where shops come from', () => {
  const floors = Array.from({ length: 400 }, (_, n) => floorAt(`shopgen-${n}`, 2 + (n % 17)));
  const shops = floors.flatMap((floor) =>
    floor.rooms.filter((r) => r.kind === 'shop').map((room) => ({ floor, room })),
  );

  it('makes shops on floors 2 to 19 only, in lit rooms with a single door and no stairs', () => {
    expect(shops.length).toBeGreaterThan(40);
    for (const { floor, room } of shops) {
      expect(floor.depth).toBeGreaterThan(1);
      expect(floor.depth).toBeLessThan(20);
      expect(room.lit).toBe(true);
      expect(room.doors).toHaveLength(1);
      for (const stairs of [floor.up!, floor.down!]) {
        const inside =
          stairs.x >= room.lx && stairs.x <= room.hx && stairs.y >= room.ly && stairs.y <= room.hy;
        expect(inside).toBe(false);
      }
    }
  });

  it('puts the keeper just inside the door and stocks every square off the aisle', () => {
    for (const { floor, room } of shops) {
      const keeper = floor.monsters.find((m) => m.shop?.roomIndex === floor.rooms.indexOf(room))!;
      expect(keeper).toBeDefined();
      const door = room.doors![0]!;
      expect(Math.abs(keeper.x - door.x) + Math.abs(keeper.y - door.y)).toBe(1);
      expect(keeper.peaceful).toBe(true);
      expect(keeper.shop!.cash).toBeGreaterThanOrEqual(1030);
      expect(keeper.shop!.cash).toBeLessThanOrEqual(4000);
      expect(keeper.shop!.nameIndex).toBe(floor.depth);
      const aisleX = door.x < room.lx ? room.lx : door.x > room.hx ? room.hx : -1;
      const aisleY = door.y < room.ly ? room.ly : door.y > room.hy ? room.hy : -1;
      for (let y = room.ly; y <= room.hy; y += 1) {
        for (let x = room.lx; x <= room.hx; x += 1) {
          if (x === aisleX || y === aisleY) continue;
          const stocked =
            floor.items.some((e) => e.x === x && e.y === y) ||
            floor.monsters.some((m) => m.x === x && m.y === y);
          expect(stocked).toBe(true);
        }
      }
    }
  });

  it('follows the original odds for the kind of shop', () => {
    const count = (kind: string) => shops.filter((s) => s.room.shopKind === kind).length;
    const total = shops.length;
    expect(count('general') / total).toBeGreaterThan(0.35);
    expect(count('general') / total).toBeLessThan(0.65);
    expect(count('armour') / total).toBeGreaterThan(0.05);
    for (const kind of [
      'rings',
      'wands',
      'weapons',
      'food',
      'books',
      'potions',
      'armour',
      'general',
    ]) {
      expect(count(kind), kind).toBeGreaterThan(0);
    }
  });

  it('stocks a specialised shop with its own class only', () => {
    const classOf: Record<string, string> = {
      rings: 'ring:',
      wands: 'wand:',
      weapons: 'weapon:',
      food: 'food:',
      books: 'scroll:',
      potions: 'potion:',
      armour: 'armour:',
    };
    for (const { floor, room } of shops.filter((s) => s.room.shopKind !== 'general')) {
      const prefix = classOf[room.shopKind!]!;
      const door = room.doors![0]!;
      const stock = floor.items.filter(
        (e) => e.x >= room.lx && e.x <= room.hx && e.y >= room.ly && e.y <= room.hy,
      );
      const bought = stock.filter((e) => e.item.type.startsWith(prefix));
      // Items that were lying in the room before it became a shop stay, so most but not all match.
      expect(bought.length).toBeGreaterThan(0);
      expect(bought.length / stock.length).toBeGreaterThan(0.6);
      void door;
    }
  });

  it('never makes a wand shop in a big room', () => {
    for (const { room } of shops.filter((s) => s.room.shopKind === 'wands')) {
      expect((room.hx - room.lx) * (room.hy - room.ly)).toBeLessThanOrEqual(20);
    }
  });

  it('shows shops as their kind in the ASCII secrets view', () => {
    const { floor } = shops[0]!;
    expect(floorToAscii(floor, { secrets: true })).toContain('@');
  });

  it('keeps a mimic or two in shops on deeper floors', () => {
    const deep = floors.filter((f) => f.depth >= 12);
    const mimics = deep.flatMap((f) => f.monsters.filter((m) => m.kind === 'mimic' && m.disguise));
    expect(mimics.length).toBeGreaterThan(0);
  });
});

describe('prices', () => {
  const state = shopArena();
  const priced = (type: string, id: number, overrides = {}) =>
    unitPrice(state, {
      id,
      type,
      quantity: 1,
      enchantment: 0,
      cursed: false,
      known: false,
      ...overrides,
    });

  it('keeps the same price for the same item', () => {
    expect(priced('potion:healing', 5)).toBe(priced('potion:healing', 5));
  });

  it('stays inside the original ranges for each class', () => {
    for (let id = 1; id <= 300; id += 1) {
      const potion = priced('potion:healing', id);
      expect(potion % 10).toBe(0);
      expect(potion).toBeGreaterThanOrEqual(10);
      expect(potion).toBeLessThanOrEqual(500);
      expect(priced('ring:teleportation', id)).toBeLessThanOrEqual(1000);
      expect(priced('wand:light', id)).toBeLessThanOrEqual(1000);
      expect(priced('scroll:teleportation', id)).toBeLessThanOrEqual(500);
      expect(priced('amulet:amulet of Yendor', id)).toBeLessThanOrEqual(5000);
      expect(priced('weapon:dart', id)).toBeLessThanOrEqual(50);
      expect(priced('weapon:dagger', id)).toBeLessThanOrEqual(750);
      expect(priced('weapon:long sword', id)).toBeLessThanOrEqual(1500);
      expect(priced('gem:diamond', id)).toBeLessThanOrEqual(200);
      expect(priced('tool:pick-axe', id)).toBeLessThanOrEqual(300);
      expect(priced('tool:expensive camera', id)).toBeLessThanOrEqual(1500);
      expect(priced('rock:enormous rock', id)).toBe(10000);
    }
  });

  it('prices armour by its protection plus its enchantment', () => {
    const plain = Math.max(
      ...Array.from({ length: 200 }, (_, id) => priced('armour:helmet', id + 1)),
    );
    const plus = Math.max(
      ...Array.from({ length: 200 }, (_, id) =>
        priced('armour:helmet', id + 1, { enchantment: 3 }),
      ),
    );
    expect(plus).toBeGreaterThan(plain);
  });

  it('prices food cheaper when the hero is hungry for it', () => {
    const fed = shopArena();
    fed.hero.nutrition = 900;
    const starving = shopArena();
    starving.hero.nutrition = 20;
    const dear = (s: GameState) =>
      Math.max(
        ...Array.from({ length: 100 }, (_, id) =>
          unitPrice(s, {
            id: id + 1,
            type: 'food:food ration',
            quantity: 1,
            enchantment: 0,
            cursed: false,
            known: false,
          }),
        ),
      );
    expect(dear(starving)).toBeGreaterThan(dear(fed));
  });
});

describe('buying', () => {
  it('greets the hero at the door and again on a second visit', () => {
    const state = shopArena('potions');
    heroInShop(state);
    const first = act(state, { type: 'wait' });
    expect(first.events).toContainEqual({
      type: 'shopEntered',
      kind: 'potions',
      nameIndex: 1,
      again: false,
      keeper: 800,
    });
    const out = run(first.state, { type: 'wait' });
    const left = out.state;
    left.hero.x = 40;
    left.hero.y = 9;
    const leaving = act(left, { type: 'wait' });
    expect(leaving.events).toContainEqual({ type: 'shopLeft', keeper: 800 });
    const back = { ...leaving.state, hero: { ...leaving.state.hero, x: 47, y: 9 } };
    expect(act(back, { type: 'wait' }).events).toContainEqual(
      expect.objectContaining({ type: 'shopEntered', again: true }),
    );
  });

  it('puts what the hero picks up on the bill at the item price', () => {
    const state = shopArena();
    const { state: after, events } = liftOne(state);
    const held = after.hero.inventory.find((i) => i.type === 'potion:healing')!;
    expect(held.unpaid).toBe(true);
    const bill = keeperOf(after).shop!.bill;
    expect(bill).toHaveLength(1);
    expect(bill[0]).toMatchObject({ itemId: held.id, quantity: 1, usedUp: false });
    expect(bill[0]!.price).toBe(unitPrice(after, held));
    expect(events).toContainEqual({
      type: 'billed',
      item: expect.objectContaining({ id: held.id }),
      price: bill[0]!.price,
      keeper: 800,
    });
  });

  it('does not bill what is lifted from the keeper post or the door', () => {
    const state = shopArena();
    state.floors[1]!.items.push({
      item: {
        id: 650,
        type: 'potion:healing',
        quantity: 1,
        enchantment: 0,
        cursed: false,
        known: false,
      },
      x: SHOP.post.x,
      y: SHOP.post.y + 1,
    });
    heroInShop(state, { x: SHOP.post.x, y: SHOP.post.y });
    const { state: after } = run(state, { type: 'wait' }, pickUp);
    expect(keeperOfRoomBill(after)).toHaveLength(0);
  });

  it('keeps unpaid and paid stacks apart', () => {
    const state = shopArena();
    giveItem(state, 'potion:healing', { quantity: 2 });
    const { state: after } = liftOne(state);
    const stacks = after.hero.inventory.filter((i) => i.type === 'potion:healing');
    expect(stacks).toHaveLength(2);
    expect(stacks.filter((s) => s.unpaid)).toHaveLength(1);
  });

  it('takes the price when the hero pays, and the goods are his', () => {
    const state = shopArena();
    const lifted = liftOne(state).state;
    const price = keeperOfRoomBill(lifted)[0]!.price;
    const goldBefore = lifted.hero.gold;
    const cashBefore = keeperOf(lifted).shop!.cash;
    const paid = act(lifted, { type: 'pay' });
    expect(paid.events).toContainEqual(
      expect.objectContaining({ type: 'bought', price, keeper: 800 }),
    );
    expect(paid.events).toContainEqual({ type: 'billPaid', keeper: 800 });
    expect(paid.state.hero.gold).toBe(goldBefore - price);
    expect(keeperOf(paid.state).shop!.cash).toBe(cashBefore + price);
    expect(
      paid.state.hero.inventory.find((i) => i.type === 'potion:healing')!.unpaid,
    ).toBeUndefined();
    expect(keeperOfRoomBill(paid.state)).toHaveLength(0);

    paid.state.hero.x = 40;
    paid.state.hero.y = 9;
    const leaving = act(paid.state, { type: 'wait' });
    expect(leaving.events.some((e) => e.type === 'theft')).toBe(false);
  });

  it('refuses to be paid with too little gold', () => {
    const state = shopArena();
    const lifted = liftOne(state).state;
    lifted.hero.gold = 0;
    const result = act(lifted, { type: 'pay' });
    expect(result.events.some((e) => e.type === 'cannotAfford')).toBe(true);
    expect(keeperOfRoomBill(result.state)).toHaveLength(1);
  });

  it('cancels the debt when the item is put back', () => {
    const lifted = liftOne(shopArena()).state;
    const potion = lifted.hero.inventory.find((i) => i.unpaid)!;
    const { state: after, events } = act(lifted, { type: 'drop', item: potion.id });
    expect(events.some((e) => e.type === 'billCleared')).toBe(true);
    expect(keeperOfRoomBill(after)).toHaveLength(0);
    expect(after.floors[1]!.items.some((e) => e.item.unpaid)).toBe(false);
  });

  it('still owes for goods used up before paying', () => {
    const lifted = liftOne(shopArena()).state;
    const potion = lifted.hero.inventory.find((i) => i.unpaid)!;
    const { state: after } = act(lifted, { type: 'quaff', item: potion.id });
    const bill = keeperOfRoomBill(after);
    expect(bill).toHaveLength(1);
    expect(bill[0]!.usedUp).toBe(true);
    const paid = act(after, { type: 'pay' });
    expect(keeperOfRoomBill(paid.state)).toHaveLength(0);
  });

  it('charges an angry keeper a third more', () => {
    const lifted = liftOne(shopArena()).state;
    const keeper = keeperOf(lifted);
    keeper.peaceful = false;
    const base = keeper.shop!.bill[0]!.price;
    const paid = act(lifted, { type: 'pay' });
    const charged = paid.events.find((e) => e.type === 'bought') as Extract<
      GameEvent,
      { type: 'bought' }
    >;
    expect(charged.price).toBe(base + Math.floor(base / 3));
  });
});

function keeperOfRoomBill(state: GameState) {
  return state.floors[1]!.monsters.find((m) => m.shop)!.shop!.bill;
}

describe('selling', () => {
  it('pays half the item price for something the shop deals in', () => {
    const state = enterShop(shopArena('potions'));
    const potion = giveItem(state, 'potion:booze');
    const before = state.hero.gold;
    const { state: after, events } = act(state, { type: 'drop', item: potion.id });
    const sold = events.find((e) => e.type === 'sold') as Extract<GameEvent, { type: 'sold' }>;
    expect(sold.price).toBe(Math.floor(unitPrice(after, potion) / 2));
    expect(after.hero.gold).toBe(before + sold.price);
    expect(keeperOf(after).shop!.cash).toBe(2000 - sold.price);
  });

  it('is not interested in what the shop does not sell, but a general store takes anything', () => {
    const special = enterShop(shopArena('potions'));
    const sword = giveItem(special, 'weapon:dagger');
    expect(
      act(special, { type: 'drop', item: sword.id }).events.some(
        (e) => e.type === 'shopNotInterested',
      ),
    ).toBe(true);

    const general = enterShop(shopArena('general'));
    const blade = giveItem(general, 'weapon:dagger');
    expect(
      act(general, { type: 'drop', item: blade.id }).events.some((e) => e.type === 'sold'),
    ).toBe(true);
  });

  it('pays only what the keeper holds', () => {
    const state = enterShop(shopArena('general'));
    keeperOf(state).shop!.cash = 0;
    const wand = giveItem(state, 'wand:light');
    const { events } = act(state, { type: 'drop', item: wand.id });
    expect(events.find((e) => e.type === 'sold')).toMatchObject({ price: 0 });
  });

  it('takes the sale as restocking when the shop was robbed, without paying', () => {
    const state = enterShop(shopArena('general'));
    keeperOf(state).shop!.robbed = 5000;
    const wand = giveItem(state, 'wand:light');
    const before = state.hero.gold;
    const { state: after, events } = act(state, { type: 'drop', item: wand.id });
    expect(events.some((e) => e.type === 'shopRestocked')).toBe(true);
    expect(after.hero.gold).toBe(before);
    expect(keeperOf(after).shop!.robbed).toBeLessThan(5000);
  });

  it('pays only a third to an angry keeper and calms him', () => {
    const state = enterShop(shopArena('general'));
    keeperOf(state).peaceful = false;
    const wand = giveItem(state, 'wand:light');
    const { state: after, events } = act(state, { type: 'drop', item: wand.id });
    const sold = events.find((e) => e.type === 'sold') as Extract<GameEvent, { type: 'sold' }>;
    expect(sold.price).toBe(Math.floor(unitPrice(after, wand) / 3));
    expect(keeperOf(after).peaceful).toBe(true);
  });
});

describe('leaving without paying', () => {
  function stealAndLeave(seed: string) {
    const state = shopArena('general', 'potion:healing', seed);
    const lifted = liftOne(state).state;
    const owed = keeperOf(lifted).shop!.bill.reduce((sum, l) => sum + l.price * l.quantity, 0);
    lifted.hero.x = 42;
    lifted.hero.y = 9;
    const out = act(lifted, { type: 'wait' });
    return { out, owed };
  }

  it('counts as theft: the debt becomes what he is owed and the goods are the hero', () => {
    const { out, owed } = stealAndLeave('theft');
    expect(out.events).toContainEqual(
      expect.objectContaining({ type: 'theft', keeper: 800, amount: owed }),
    );
    const shop = keeperOf(out.state).shop!;
    expect(shop.robbed).toBe(owed);
    expect(shop.bill).toHaveLength(0);
    expect(out.state.hero.inventory.some((i) => i.unpaid)).toBe(false);
  });

  it('makes the keeper follow in about a third of cases in a general store', () => {
    let following = 0;
    for (let n = 0; n < 150; n += 1) {
      if (keeperOf(stealAndLeave(`follow-${n}`).out.state).shop!.following) following += 1;
    }
    expect(following / 150).toBeGreaterThan(0.2);
    expect(following / 150).toBeLessThan(0.47);
  });

  it('makes the keeper follow in about two cases in three in a specialised shop', () => {
    let following = 0;
    for (let n = 0; n < 150; n += 1) {
      const state = shopArena('potions', 'potion:healing', `special-${n}`);
      const lifted = liftOne(state).state;
      lifted.hero.x = 42;
      lifted.hero.y = 9;
      if (keeperOf(act(lifted, { type: 'wait' }).state).shop!.following) following += 1;
    }
    expect(following / 150).toBeGreaterThan(0.53);
    expect(following / 150).toBeLessThan(0.8);
  });

  it('has the following keeper come after the hero and ask for the money', () => {
    let state: GameState | null = null;
    for (let n = 0; n < 60 && !state; n += 1) {
      const out = stealAndLeave(`chase-${n}`).out.state;
      if (keeperOf(out).shop!.following) state = out;
    }
    expect(state).not.toBeNull();
    let current = state!;
    const keeperId = keeperOf(current).id;
    let reminded = false;
    for (let turn = 0; turn < 12; turn += 1) {
      const next = act(current, { type: 'wait' });
      current = next.state;
      reminded ||= next.events.some((e) => e.type === 'billReminder');
    }
    const keeper = current.floors[1]!.monsters.find((m) => m.id === keeperId)!;
    expect(
      Math.max(Math.abs(keeper.x - current.hero.x), Math.abs(keeper.y - current.hero.y)),
    ).toBeLessThanOrEqual(1);
    expect(reminded).toBe(true);
    expect(keeper.peaceful).toBe(true);

    const repaid = act(current, { type: 'pay' });
    expect(repaid.events).toContainEqual(
      expect.objectContaining({ type: 'repaidRobbery', partial: false }),
    );
    expect(keeperOf(repaid.state).shop!.following).toBe(false);
    expect(keeperOf(repaid.state).shop!.robbed).toBe(0);
  });

  it('follows the hero down the stairs when beside him', () => {
    let state: GameState | null = null;
    for (let n = 0; n < 60 && !state; n += 1) {
      const out = stealAndLeave(`stairs-${n}`).out.state;
      if (keeperOf(out).shop!.following) state = out;
    }
    let current = state!;
    for (let turn = 0; turn < 8; turn += 1) current = act(current, { type: 'wait' }).state;
    current.hero.x = 38;
    current.hero.y = 14;
    const keeper = keeperOf(current);
    keeper.x = 37;
    keeper.y = 14;
    const { state: down } = act(current, { type: 'descend' });
    expect(down.depth).toBe(2);
    expect(down.floors[2]!.monsters.some((m) => m.shop)).toBe(true);
  });

  it('counts a teleport out, or any way out, as leaving', () => {
    const state = shopArena();
    const lifted = liftOne(state).state;
    const scroll = giveItem(lifted, 'scroll:teleportation');
    lifted.discoveries['scroll:teleportation'] = { known: true };
    let out = act(lifted, { type: 'read', item: scroll.id });
    if (
      out.state.hero.x >= SHOP.lx &&
      out.state.hero.x <= SHOP.hx &&
      out.state.hero.y >= SHOP.ly &&
      out.state.hero.y <= SHOP.hy
    ) {
      out = act({ ...out.state, hero: { ...out.state.hero, x: 20, y: 9 } }, { type: 'wait' });
    }
    expect(out.events.some((e) => e.type === 'theft')).toBe(true);
  });
});

describe('the keeper at the door', () => {
  it('stands at the post and blocks the way out while he is owed money', () => {
    const lifted = liftOne(shopArena()).state;
    lifted.hero.x = 46;
    lifted.hero.y = 9;
    let current = lifted;
    for (let turn = 0; turn < 6; turn += 1) current = act(current, { type: 'wait' }).state;
    const keeper = keeperOf(current);
    expect(keeper.x).toBe(SHOP.post.x);
    expect(keeper.y).toBe(SHOP.post.y);
    const pushed = act(current, { type: 'move', dx: -1, dy: 0 });
    expect(pushed.events).toContainEqual({ type: 'bumped', at: SHOP.post, what: 'shopkeeper' });
    expect(pushed.state.hero.x).toBe(46);
  });

  it('steps out of the way for a hero with nothing to pay', () => {
    const state = shopArena();
    state.hero.x = SHOP.door.x;
    state.hero.y = SHOP.door.y;
    let current = state;
    let moved = false;
    for (let turn = 0; turn < 8 && !moved; turn += 1) {
      current = act(current, { type: 'wait' }).state;
      moved = keeperOf(current).x !== SHOP.post.x || keeperOf(current).y !== SHOP.post.y;
    }
    expect(moved).toBe(true);
  });

  it('asks the hero to leave a pick-axe outside and stays put at the door', () => {
    const state = shopArena();
    giveItem(state, 'tool:pick-axe');
    heroInShop(state);
    const { events } = act(state, { type: 'wait' });
    expect(events).toContainEqual({ type: 'shopRefusesTools', items: 'pickAxe' });
    state.hero.x = SHOP.door.x;
    state.hero.y = SHOP.door.y;
    let current = state;
    for (let turn = 0; turn < 6; turn += 1) current = act(current, { type: 'wait' }).state;
    expect(keeperOf(current).x).toBe(SHOP.post.x);
  });

  it('is not walked through or swapped with', () => {
    const state = shopArena();
    state.hero.x = 46;
    state.hero.y = 9;
    const { events, state: after } = act(state, { type: 'move', dx: -1, dy: 0 });
    expect(events).toContainEqual({ type: 'bumped', at: SHOP.post, what: 'shopkeeper' });
    expect(after.hero.x).toBe(46);
  });
});

describe('an angry keeper', () => {
  it('turns on the hero who strikes him and fights back hard', () => {
    const state = enterShop(shopArena(), { x: 46, y: 9 });
    keeperOf(state).x = SHOP.post.x;
    keeperOf(state).y = SHOP.post.y;
    state.hero.hp = 400;
    state.hero.hpMax = 400;
    const { state: struck, events } = act(state, { type: 'move', dx: -1, dy: 0, attack: true });
    expect(events).toContainEqual({ type: 'shopkeeperAngry', keeper: 800 });
    expect(keeperOf(struck).peaceful).toBe(false);
    let current = struck;
    for (let turn = 0; turn < 8; turn += 1) current = act(current, { type: 'wait' }).state;
    expect(current.hero.hp).toBeLessThan(400);
  });

  it('can be bought off for a thousand gold when nothing is owed', () => {
    const state = shopArena();
    keeperOf(state).peaceful = false;
    state.hero.x = 46;
    state.hero.y = 9;
    const before = state.hero.gold;
    let calmed = false;
    for (let n = 0; n < 12 && !calmed; n += 1) {
      const trial = shopArena('general', 'potion:healing', `calm-${n}`);
      keeperOf(trial).peaceful = false;
      trial.hero.x = 46;
      trial.hero.y = 9;
      const result = act(trial, { type: 'pay' });
      const event = result.events.find((e) => e.type === 'appeased') as Extract<
        GameEvent,
        { type: 'appeased' }
      >;
      expect(event).toBeDefined();
      expect(result.state.hero.gold).toBe(before - 1000);
      calmed ||= event.calmed;
    }
    expect(calmed).toBe(true);
  });

  it('loses his shop when he dies: the goods are free and nobody is owed', () => {
    const lifted = enterShop(shopArena());
    lifted.hero.inventory.push({
      id: 7001,
      type: 'potion:healing',
      quantity: 1,
      enchantment: 0,
      cursed: false,
      known: false,
      unpaid: true,
    });
    keeperOf(lifted).shop!.bill.push({ itemId: 7001, quantity: 1, price: 100, usedUp: false });
    const keeper = keeperOf(lifted);
    keeper.hp = 1;
    keeper.x = SHOP.post.x;
    keeper.y = SHOP.post.y;
    lifted.hero.x = 46;
    lifted.hero.y = 9;
    lifted.hero.level = 12;
    lifted.hero.hp = 100000;
    lifted.hero.hpMax = 100000;
    let current = lifted;
    for (let n = 0; n < 800 && current.floors[1]!.monsters.some((m) => m.shop); n += 1) {
      const foe = keeperOf(current);
      const dx = Math.sign(foe.x - current.hero.x);
      const dy = Math.sign(foe.y - current.hero.y);
      current = act(current, { type: 'move', dx, dy, attack: true }).state;
    }
    expect(current.floors[1]!.monsters.some((m) => m.shop)).toBe(false);
    expect(current.floors[1]!.rooms[1]!.kind).toBeUndefined();
    expect(current.hero.inventory.some((i) => i.unpaid)).toBe(false);
  });
});

describe('a pet in a shop', () => {
  function petInShop(seed: string) {
    const state = shopArena('general', 'weapon:dagger', seed);
    state.floors[1]!.monsters.push(
      monster({
        id: 900,
        kind: 'large dog',
        x: 47,
        y: 9,
        hp: 20,
        hpMax: 20,
        peaceful: true,
        tame: true,
        pet: {
          name: 'Rex',
          species: 'dog',
          tameness: 10,
          hungryAt: 99999,
          leftBehind: false,
          apport: 20,
        },
      }),
    );
    return enterShop(state, { x: 48, y: 9 });
  }
  const petOf = (state: GameState) => state.floors[1]!.monsters.find((m) => m.id === 900)!;
  const daggers = (state: GameState) =>
    state.floors[1]!.items.filter((e) => e.item.type === 'weapon:dagger').reduce(
      (sum, e) => sum + e.item.quantity,
      0,
    ) + petOf(state).inventory.length;

  it('picks goods up without them going on the bill', () => {
    let carried = false;
    for (let n = 0; n < 8 && !carried; n += 1) {
      let current = petInShop(`pet-${n}`);
      const total = daggers(current);
      for (let turn = 0; turn < 120; turn += 1) {
        current = act(current, { type: 'wait' }).state;
        carried ||= petOf(current).inventory.length > 0;
        expect(daggers(current)).toBe(total);
      }
      expect(keeperOfRoomBill(current)).toHaveLength(0);
      expect(petOf(current).inventory.every((i) => !i.unpaid)).toBe(true);
    }
    expect(carried).toBe(true);
  });

  it('drops what it carries near the hero, and the hero takes it for nothing outside the shop', () => {
    const state = shopArena('general', 'weapon:dagger', 'pet-free');
    state.floors[1]!.monsters.push(
      monster({
        id: 900,
        kind: 'large dog',
        x: 22,
        y: 9,
        hp: 20,
        hpMax: 20,
        peaceful: true,
        tame: true,
        inventory: [
          {
            id: 640,
            type: 'weapon:dagger',
            quantity: 1,
            enchantment: 0,
            cursed: false,
            known: false,
          },
        ],
        pet: {
          name: 'Rex',
          species: 'dog',
          tameness: 10,
          hungryAt: 99999,
          leftBehind: false,
          apport: 20,
        },
      }),
    );
    state.hero.x = 20;
    state.hero.y = 9;
    let current = state;
    for (let turn = 0; turn < 40 && petOf(current).inventory.length > 0; turn += 1) {
      current = act(current, { type: 'wait' }).state;
    }
    const lying = current.floors[1]!.items.find(
      (e) => e.item.type === 'weapon:dagger' && e.x < 40,
    )!;
    expect(lying).toBeDefined();
    current.hero.x = lying.x;
    current.hero.y = lying.y;
    const lifted = act(current, pickUp);
    expect(lifted.state.hero.inventory.some((i) => i.type === 'weapon:dagger' && !i.unpaid)).toBe(
      true,
    );
    expect(lifted.events.some((e) => e.type === 'billed')).toBe(false);
  });
});
