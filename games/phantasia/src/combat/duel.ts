import { createRng, type Rng } from '@usr-games/kit';

export type MoveId = 'strike' | 'feint' | 'ward' | 'slip';
/** charge = heavy rush, gore = tusk jab, snort = gathers itself (no attack, next attack stronger). */
export type FoeIntent = 'charge' | 'gore' | 'snort';
export type DuelOutcome = 'ongoing' | 'victory' | 'fled' | 'defeat';

export interface MoveCard {
  id: MoveId;
  label: string;
  key: string;
  /** The exact probability used if this move is rolled now, so the shown odds are honest. */
  chance: number;
  chanceText: string;
  effect: string;
}

export interface Combatant {
  current: number;
  max: number;
}

export interface DuelSnapshot {
  turn: number;
  hero: Combatant;
  foe: Combatant;
  warded: boolean;
  foeSlowed: boolean;
  intent: FoeIntent;
  outcome: DuelOutcome;
}

export interface TurnReport {
  move: MoveId;
  succeeded: boolean;
  damageToFoe: number;
  /** Null when the duel ended before the foe could act (victory or fled). */
  foeAction: FoeIntent | null;
  damageToHero: number;
  blockedByWard: boolean;
  outcome: DuelOutcome;
}

export const PREVIEW_SEED = 'phantasia-preview';

const HERO_ENERGY = 100;
const FOE_STRENGTH = 54;

const STRIKE_CHANCE = 0.7;
const STRIKE_CHANCE_VS_SLOWED = 0.85;
const FEINT_CHANCE = 0.85;
const WARD_CHANCE = 0.9;
const SLIP_CHANCE = 0.45;
const SLIP_CHANCE_VS_SLOWED = 0.65;

const STRIKE_DAMAGE = { min: 16, max: 22 };
const FEINT_DAMAGE = { min: 7, max: 10 };
const FOE_DAMAGE = { charge: { min: 10, max: 14 }, gore: { min: 6, max: 9 } };
const SNORT_BONUS = 4;
/** Fraction of damage a slowed foe still deals. */
const SLOWED_DAMAGE_SHARE = 0.6;

const INTENT_WEIGHTS: readonly { value: FoeIntent; weight: number }[] = [
  { value: 'charge', weight: 0.4 },
  { value: 'gore', weight: 0.4 },
  { value: 'snort', weight: 0.2 },
];

const percent = (chance: number): string => `${Math.round(chance * 100)}%`;

export class Duel {
  private readonly heroRng: Rng;
  private readonly foeRng: Rng;
  private turn = 0;
  private heroEnergy = HERO_ENERGY;
  private foeStrength = FOE_STRENGTH;
  private warded = false;
  private foeSlowed = false;
  private foeBraced = false;
  private intent: FoeIntent;
  private outcome: DuelOutcome = 'ongoing';

  constructor(seed: string = PREVIEW_SEED) {
    const root = createRng(seed);
    // Separate streams keep the foe's rolls stable no matter which moves the hero picks.
    this.heroRng = root.split('hero');
    this.foeRng = root.split('foe');
    this.intent = this.chooseIntent(null);
  }

  snapshot(): DuelSnapshot {
    return {
      turn: this.turn,
      hero: { current: this.heroEnergy, max: HERO_ENERGY },
      foe: { current: this.foeStrength, max: FOE_STRENGTH },
      warded: this.warded,
      foeSlowed: this.foeSlowed,
      intent: this.intent,
      outcome: this.outcome,
    };
  }

  cards(): MoveCard[] {
    const chances = this.currentChances();
    return [
      {
        id: 'strike',
        label: 'Strike',
        key: '1',
        chance: chances.strike,
        chanceText: `Hits ${percent(chances.strike)}`,
        effect: 'A heavy two-handed blow.',
      },
      {
        id: 'feint',
        label: 'Feint',
        key: '2',
        chance: chances.feint,
        chanceText: `Hits ${percent(chances.feint)}`,
        effect: 'A quick cut that slows it and opens a gap.',
      },
      {
        id: 'ward',
        label: 'Ward',
        key: '3',
        chance: chances.ward,
        chanceText: `Holds ${percent(chances.ward)}`,
        effect: 'Raise your guard against its next attack.',
      },
      {
        id: 'slip',
        label: 'Slip away',
        key: '4',
        chance: chances.slip,
        chanceText: `Escapes ${percent(chances.slip)}`,
        effect: 'Back into the trees, out of the fight.',
      },
    ];
  }

  play(move: MoveId): TurnReport {
    if (this.outcome !== 'ongoing') {
      throw new Error(`The duel is already over (${this.outcome}).`);
    }
    const slowedAtStart = this.foeSlowed;
    const succeeded = this.heroRng.chance(this.currentChances()[move]);
    this.warded = false;

    const damageToFoe = this.applyHeroMove(move, succeeded);
    this.foeStrength = Math.max(0, this.foeStrength - damageToFoe);

    if (this.foeStrength === 0) return this.finishTurn(move, succeeded, damageToFoe, 'victory');
    if (move === 'slip' && succeeded) return this.finishTurn(move, succeeded, damageToFoe, 'fled');

    const foeTurn = this.resolveFoeAction();
    // A slow lasts through the turn after the feint so the follow-up is easier, then wears off.
    if (slowedAtStart && move !== 'feint') this.foeSlowed = false;

    return this.finishTurn(
      move,
      succeeded,
      damageToFoe,
      this.heroEnergy === 0 ? 'defeat' : 'ongoing',
      foeTurn,
    );
  }

  private currentChances(): Record<MoveId, number> {
    return {
      strike: this.foeSlowed ? STRIKE_CHANCE_VS_SLOWED : STRIKE_CHANCE,
      feint: FEINT_CHANCE,
      ward: WARD_CHANCE,
      slip: this.foeSlowed ? SLIP_CHANCE_VS_SLOWED : SLIP_CHANCE,
    };
  }

  private applyHeroMove(move: MoveId, succeeded: boolean): number {
    if (move === 'ward') this.warded = succeeded;
    if (!succeeded) return 0;
    if (move === 'strike') return this.heroRng.int(STRIKE_DAMAGE.min, STRIKE_DAMAGE.max);
    if (move === 'feint') {
      this.foeSlowed = true;
      return this.heroRng.int(FEINT_DAMAGE.min, FEINT_DAMAGE.max);
    }
    return 0;
  }

  private resolveFoeAction(): { action: FoeIntent; damage: number; blocked: boolean } {
    const action = this.intent;
    let damage = 0;
    let blocked = false;

    if (action === 'snort') {
      this.foeBraced = true;
    } else {
      const raw = this.rollFoeDamage(action);
      blocked = this.warded;
      damage = blocked ? 0 : raw;
      this.heroEnergy = Math.max(0, this.heroEnergy - damage);
    }
    this.intent = this.chooseIntent(action);
    return { action, damage, blocked };
  }

  private rollFoeDamage(action: 'charge' | 'gore'): number {
    const range = FOE_DAMAGE[action];
    let damage = this.foeRng.int(range.min, range.max);
    if (this.foeBraced) damage += SNORT_BONUS;
    this.foeBraced = false;
    return this.foeSlowed ? Math.round(damage * SLOWED_DAMAGE_SHARE) : damage;
  }

  private chooseIntent(previous: FoeIntent | null): FoeIntent {
    const options =
      previous === 'snort'
        ? INTENT_WEIGHTS.filter((entry) => entry.value !== 'snort')
        : INTENT_WEIGHTS;
    return this.foeRng.weighted(options);
  }

  private finishTurn(
    move: MoveId,
    succeeded: boolean,
    damageToFoe: number,
    outcome: DuelOutcome,
    foeTurn?: { action: FoeIntent; damage: number; blocked: boolean },
  ): TurnReport {
    this.turn += 1;
    this.outcome = outcome;
    return {
      move,
      succeeded,
      damageToFoe,
      foeAction: foeTurn?.action ?? null,
      damageToHero: foeTurn?.damage ?? 0,
      blockedByWard: foeTurn?.blocked ?? false,
      outcome,
    };
  }
}
