import {
  createChampion,
  createGamekeeper,
  createStrategist,
  type Level,
  type Mind,
} from '../engine/ai/minds';
import { loadNet, type Net, type StoredNet } from '../engine/ai/net';
import stored from '../engine/ai/weights.json';

/** Who sits at the table: a person, or one of the three opponents. */
export interface SeatSpec {
  readonly kind: 'human' | 'ai';
  readonly name: string;
  readonly role: string;
  readonly level?: Level;
}

export const OPPONENTS: Readonly<Record<Level, { name: string; role: string; blurb: string }>> = {
  gamekeeper: {
    name: 'Gamekeeper',
    role: 'The 1980 program',
    blurb: 'The Berkeley program’s own brain, quirks and all. Friendly.',
  },
  strategist: {
    name: 'Strategist',
    role: 'Weighs every idea',
    blurb: 'Weighs blots, points, primes and the race. A fair fight.',
  },
  champion: {
    name: 'Champion',
    role: 'Reads the board ahead',
    blurb: 'A self-taught network that looks a roll ahead. Strong.',
  },
};

export function opponentSeat(level: Level): SeatSpec {
  return { kind: 'ai', level, name: OPPONENTS[level].name, role: OPPONENTS[level].role };
}

let net: Net | null = null;

/** The network is read once and shared: the Champion's cube and the demo use it on the page. */
export function sharedNet(): Net {
  net ??= loadNet(stored as StoredNet);
  return net;
}

export function mindFor(level: Level): Mind {
  if (level === 'gamekeeper') return createGamekeeper();
  if (level === 'strategist') return createStrategist();
  return createChampion(sharedNet());
}
