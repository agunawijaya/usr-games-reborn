/**
 * Small hand-drawn icons as inline SVG, coloured by `currentColor`. Danger and intent always
 * pair an icon with a word, so neither depends on colour alone.
 */
const svg = (body: string): string =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const ICONS = {
  calm: svg('<path d="M5 19c8 0 14-5 14-14-9 0-14 6-14 14z"/><path d="M5 19c3-4 6-7 10-10"/>'),
  uneasy: svg(
    '<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="2.6"/>',
  ),
  dangerous: svg(
    '<path d="M6 3c1 6 0 11-3 16"/><path d="M12 3c1 7 0 12-3 17"/><path d="M18 3c1 7 0 12-3 17"/>',
  ),
  map: svg('<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>'),
  menu: svg('<path d="M4 7h16M4 12h16M4 17h16"/>'),
  strike: svg(
    '<path d="M4 20l9-9"/><path d="M13 11l6-7 1 1-7 6"/><path d="M6 14l4 4"/><path d="M3 21l2-2"/>',
  ),
  feint: svg('<path d="M4 8h11l-3-3M20 16H9l3 3"/>'),
  ward: svg(
    '<path d="M12 2l8 4.5v9L12 22l-8-6.5v-9z"/><path d="M12 7l4 2.3v4.6L12 17l-4-3.1V9.3z"/>',
  ),
  slip: svg(
    '<path d="M8 18c-2 0-3-1-3-3s2-4 3-4 2 2 2 4-1 3-2 3z"/><path d="M16 12c-2 0-3-1-3-3s2-4 3-4 2 2 2 4-1 3-2 3z"/>',
  ),
  charge: svg('<path d="M3 12h13"/><path d="M12 6l6 6-6 6"/><path d="M19 7v10"/>'),
  gore: svg('<path d="M5 18c6 0 11-4 12-12"/><path d="M17 6c-3 1-5 4-5 7"/>'),
  snort: svg(
    '<circle cx="7" cy="14" r="3"/><circle cx="14" cy="10" r="4"/><circle cx="19" cy="15" r="2"/>',
  ),
  slowed: svg('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2"/>'),
} as const;

export type IconName = keyof typeof ICONS;
