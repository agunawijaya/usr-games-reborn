import type { Ctx } from './context';
import { emit, heroIsAlive } from './context';
import { tuningFor } from './tuning';
import type { GameState, MonsterId } from './types';

export type DeathCause = MonsterId | 'hunger' | 'poison' | 'other';

/** The run ends here; later calls to `act` do nothing. */
export function killHero(ctx: Ctx, by: DeathCause): void {
  if (!heroIsAlive(ctx)) return;
  ctx.state.hero.hp = Math.min(ctx.state.hero.hp, 0);
  ctx.state.status = 'dead';
  ctx.state.death = { by, depth: ctx.state.depth };
  emit(ctx, { type: 'heroDied', by });
}

/** `losehp` (hack.c:894): damage that may kill. A negative amount heals and may raise the maximum. */
export function damageHero(ctx: Ctx, amount: number, by: DeathCause): void {
  const { hero } = ctx.state;
  hero.hp -= amount;
  if (hero.hp > hero.hpMax) hero.hpMax = hero.hp;
  if (hero.hp < 1) killHero(ctx, by);
}

/** `losestr` (hack.c:876): strength below 3 is paid for in hit points instead. */
export function loseStrength(ctx: Ctx, amount: number, by: DeathCause): void {
  const { hero } = ctx.state;
  hero.strength -= amount;
  while (hero.strength < 3) {
    hero.strength += 1;
    hero.hp -= 6;
    hero.hpMax -= 6;
  }
  if (hero.hp < 1) killHero(ctx, by);
}

/** Experience needed to leave the current level (`newuexp`, hack.c:972). */
export function experienceForNextLevel(level: number): number {
  return 10 * 2 ** (level - 1);
}

const LEVEL_CAP = 14;

/** The level-up loop of `killed` (hack.mon.c:801): keeps going while experience allows. */
export function applyLevelUps(ctx: Ctx): void {
  const { hero } = ctx.state;
  const minGain = tuningFor(ctx.state.mode).levelUpMinHpGain;
  while (hero.level < LEVEL_CAP && hero.experience >= experienceForNextLevel(hero.level)) {
    hero.level += 1;
    let gain = ctx.dice.rnd(10);
    if (gain < 3) gain = ctx.dice.rnd(10);
    if (minGain > 0 && gain < minGain) gain = minGain;
    hero.hpMax += gain;
    hero.hp += gain;
    emit(ctx, { type: 'levelUp', level: hero.level });
  }
}

/** `pluslvl` (hack.potion.c:266): one level up at once, from potions and the wraith's remains. */
export function gainLevel(ctx: Ctx): void {
  const { hero } = ctx.state;
  const gain = ctx.dice.rnd(10);
  hero.hpMax += gain;
  hero.hp += gain;
  if (hero.level < LEVEL_CAP) {
    hero.experience = experienceForNextLevel(hero.level) + 1;
    hero.level += 1;
    emit(ctx, { type: 'levelUp', level: hero.level });
  }
}

/** `losexp` (hack.c:920): the vampire's and the wraith's drain. */
export function drainLevel(ctx: Ctx, by: DeathCause): void {
  const { hero } = ctx.state;
  if (hero.level > 1) hero.level -= 1;
  else hero.hp = -1;
  const loss = ctx.dice.rnd(10);
  hero.hp -= loss;
  hero.hpMax -= loss;
  hero.experience = experienceForNextLevel(hero.level);
  if (hero.hp < 1) killHero(ctx, by);
}

export function healHero(ctx: Ctx, amount: number): void {
  const { hero } = ctx.state;
  hero.hp = Math.min(hero.hpMax, hero.hp + amount);
}

export function heroTile(state: GameState): number {
  return state.hero.y * 80 + state.hero.x;
}
