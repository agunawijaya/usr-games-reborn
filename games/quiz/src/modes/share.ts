import type { ShareCell, ShareInput } from '@usr-games/kit';
import type { DailyDay } from '../app/saves';

const CELL_FOR: Record<DailyDay['cells'][number], ShareCell> = {
  typed: 'hit',
  choice: 'near',
  wrong: 'miss',
};

/** m:ss with unpadded minutes; an hour or more keeps counting minutes (61:05). */
export function clock(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(whole / 60);
  return `${minutes}:${String(whole % 60).padStart(2, '0')}`;
}

export function dailyShare(dateKey: string, day: DailyDay): ShareInput {
  return {
    title: 'Either Way',
    daily: dateKey,
    headline: `${day.rights}/10 · ↔️ ${day.reversedRights} reversed · ⏱ ${clock(day.seconds)}`,
    grid: [day.cells.map((cell) => CELL_FOR[cell])],
  };
}
