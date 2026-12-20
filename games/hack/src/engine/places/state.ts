/**
 * The hero's place-related state that no shared type has a field for. It lives in `EngineExtras`
 * (`extras.places`), so it serialises and replays with the rest of the run.
 */
import type { Monster } from '../types';

export interface PlacesExtras {
  /** What holds the hero (`u.utrap`, `u.utraptype`); null when free. */
  trapped: { kind: 'pit' | 'bearTrap'; turns: number } | null;
  /** Turns spent in the vault, counting to the guard's visit (`u.uinvault`). */
  vaultTurns: number;
  /** The shop the hero is standing in, as a room index (`u.uinshop - 1`); -1 outside shops. */
  shopRoom: number;
  /** Turn of the last "forgot to pay" reminder from a following keeper (`followmsg`). */
  lastFollowReminder: number;
  /** The Amulet's floor has been made (`flags.made_amulet`). */
  amuletMade: boolean;
  /** Monsters that fell through a trap door; they turn up on the hero's next floor (`fallen_down`). */
  fallen: Monster[];
  /** The vault guard's question is waiting for the hero's answer. */
  guardQuestionOpen: boolean;
}

export function freshPlaces(): PlacesExtras {
  return {
    trapped: null,
    vaultTurns: 0,
    shopRoom: -1,
    lastFollowReminder: -100,
    amuletMade: false,
    fallen: [],
    guardQuestionOpen: false,
  };
}
