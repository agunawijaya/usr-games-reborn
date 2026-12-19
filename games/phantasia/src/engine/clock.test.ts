import { describe, expect, it } from 'vitest';
import { advanceClock, hoursPerCell, partOfDay, START_HOUR } from './clock';

describe('clock', () => {
  it('starts at dawn and rolls over at 24', () => {
    expect(START_HOUR).toBe(6);
    expect(advanceClock({ day: 1, hour: 6 }, 4)).toEqual({ day: 1, hour: 10 });
    expect(advanceClock({ day: 1, hour: 22 }, 5)).toEqual({ day: 2, hour: 3 });
    expect(advanceClock({ day: 1, hour: 6 }, 50)).toEqual({ day: 3, hour: 8 });
  });
  it('walks faster at higher levels', () => {
    expect(hoursPerCell(0)).toBe(4);
    expect(hoursPerCell(8)).toBe(2);
  });
  it('names the parts of the day', () => {
    expect(partOfDay(6)).toBe('dawn');
    expect(partOfDay(9)).toBe('morning');
    expect(partOfDay(14)).toBe('afternoon');
    expect(partOfDay(19)).toBe('evening');
    expect(partOfDay(2)).toBe('night');
    expect(partOfDay(23.5)).toBe('night');
  });
});
