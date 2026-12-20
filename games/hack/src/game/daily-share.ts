import type { ShareCell, ShareInput } from '@usr-games/kit';

/** What the Daily's share card needs to know about how the run went. */
export interface DailyShareFacts {
  dateKey: string;
  /** Floors in the mode: one cell each. */
  floors: number;
  deepest: number;
  died: boolean;
  /** The floor where the Amulet was lifted, when it was. */
  amuletFloor?: number;
  escaped: boolean;
  score: number;
  colourBlind: boolean;
}

/** One cell per floor: walked past, the one the hero fell on, the Amulet's, or never reached. */
export function floorCells(facts: DailyShareFacts): ShareCell[] {
  return Array.from({ length: facts.floors }, (_, index) => {
    const floor = index + 1;
    if (floor > facts.deepest) return 'empty';
    if (floor === facts.amuletFloor) return 'special';
    if (facts.died && floor === facts.deepest) return 'miss';
    return 'hit';
  });
}

export function shareHeadline(facts: DailyShareFacts): string {
  const points = `${facts.score.toLocaleString('en')} points`;
  if (facts.escaped) {
    return `${facts.amuletFloor ? 'Out alive' : 'Back in daylight'} · ${points}`;
  }
  return `Floor ${facts.deepest} · ${points}`;
}

export function dailyShareInput(facts: DailyShareFacts): ShareInput {
  return {
    title: 'Deepwick',
    daily: facts.dateKey,
    headline: shareHeadline(facts),
    grid: [floorCells(facts)],
    colorBlind: facts.colourBlind,
  };
}
