/** The original's league: 25 000 units of the plane. */
export const LEAGUE_UNITS = 25_000;

/** A furlong, for the last league: a fortieth of it. */
export const FURLONG_UNITS = LEAGUE_UNITS / 25;
/** A hundred strides, for the last furlong. */
const STRIDES_UNITS = 100;
/** Inside this the Grail stands in the scene or the next one. */
export const STONES_THROW_UNITS = 75;

/**
 * A distance as the Farglass words it, and so as a player can know it: whole leagues far off,
 * then furlongs, then hundreds of strides, then "a stone's throw". The glass sharpens as it
 * nears, so the hunt can be finished from what the screen says.
 */
export function leagueWords(leagues: number): string {
  const units = leagues * LEAGUE_UNITS;
  if (units < STONES_THROW_UNITS) return "a stone's throw";
  if (units < FURLONG_UNITS) {
    const hundreds = Math.max(1, Math.round(units / STRIDES_UNITS));
    return hundreds === 1 ? 'about a hundred strides' : `about ${hundreds} hundred strides`;
  }
  if (leagues < 1) {
    const furlongs = Math.round(units / FURLONG_UNITS);
    return furlongs === 1 ? 'about a furlong' : `about ${furlongs} furlongs`;
  }
  const whole = Math.round(leagues);
  return whole === 1 ? 'about a league' : `about ${whole} leagues`;
}

/** The distance a player can take from the words: `leagueWords`, read back into units. */
export function shownUnits(leagues: number): number {
  const units = leagues * LEAGUE_UNITS;
  if (units < STONES_THROW_UNITS) return STONES_THROW_UNITS / 2;
  if (units < FURLONG_UNITS) return Math.max(1, Math.round(units / STRIDES_UNITS)) * STRIDES_UNITS;
  if (leagues < 1) return Math.round(units / FURLONG_UNITS) * FURLONG_UNITS;
  return Math.round(leagues) * LEAGUE_UNITS;
}
