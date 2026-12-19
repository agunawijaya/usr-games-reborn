/**
 * Ringward's interface glyphs as inline SVG, drawn on a 24-unit grid with `currentColor`. Every
 * glyph is paired with a word wherever it carries meaning, so nothing depends on colour alone.
 */
const svg = (body: string, stroke = 1.7): string =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const GLYPHS = {
  map: svg(
    '<path d="M3 6.5l6-2.5 6 2.5 6-2.5v13.5l-6 2.5-6-2.5-6 2.5z"/><path d="M9 4v13.5M15 6.5V20"/>',
  ),
  pause: svg('<path d="M8.5 5v14M15.5 5v14"/>', 2.4),
  gold: svg(
    '<circle cx="12" cy="12" r="7.5"/><path d="M12 7.5v9M9.5 9.5c0-1 1-1.6 2.5-1.6s2.5.7 2.5 1.6-1 1.4-2.5 1.6-2.5.8-2.5 1.8 1 1.7 2.5 1.7 2.5-.7 2.5-1.7"/>',
  ),
  strike: svg(
    '<path d="M5 19L16 8"/><path d="M14 6l4-2-2 4"/><path d="M7.5 13.5l3 3"/><path d="M4 20l1.5-1.5"/>',
  ),
  feint: svg('<path d="M4 9h11l-3-3"/><path d="M20 15H9l3 3"/>'),
  slip: svg(
    '<path d="M5 18c3-1 4-4 6-7s5-5 8-5"/><path d="M15 4l4 2-2 4"/><path d="M4 21c1-.5 2-1 3-1"/>',
  ),
  spell: svg(
    '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M18.5 16.5l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z"/>',
  ),
  graze: svg(
    '<path d="M4 16c4-1 8-5 10-9"/><path d="M14 7l3-1-1 3"/><path d="M8 19l2-2M12 19l1.5-1.5M16 18l1-1"/>',
  ),
  wits: svg(
    '<circle cx="12" cy="12" r="8"/><path d="M12 4v16M4 12h16"/><circle cx="12" cy="12" r="3"/>',
  ),
  charge: svg('<path d="M3 12h12"/><path d="M11 6l6 6-6 6"/><path d="M20 6v12"/>'),
  gore: svg('<path d="M5 18c6 0 11-4 12-12"/><path d="M17 6c-3 1-5 4-5 7"/>'),
  snort: svg(
    '<circle cx="7" cy="14" r="3"/><circle cx="14" cy="10" r="4"/><circle cx="19" cy="15" r="2"/>',
  ),
  sun: svg(
    '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/>',
  ),
  moon: svg('<path d="M19 14.5A7.5 7.5 0 1 1 9.5 5a6 6 0 0 0 9.5 9.5z"/>'),
  timer: svg('<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4.5l3 2M9.5 3h5"/>'),
  crown: svg('<path d="M4 17l-1-9 5 4 4-7 4 7 5-4-1 9z"/><path d="M4 20h16"/>'),
  grail: svg('<path d="M7 4h10c0 5-2 8-5 8s-5-3-5-8z"/><path d="M12 12v5"/><path d="M8 20h8"/><path d="M9.5 17h5"/>'),
  /** The Circle of Sages: seven lights in a ring round one. */
  sage: svg('<circle cx="12.0" cy="5.0" r="1.3"/><circle cx="17.5" cy="7.6" r="1.3"/><circle cx="18.8" cy="13.6" r="1.3"/><circle cx="15.0" cy="18.3" r="1.3"/><circle cx="9.0" cy="18.3" r="1.3"/><circle cx="5.2" cy="13.6" r="1.3"/><circle cx="6.5" cy="7.6" r="1.3"/><circle cx="12" cy="12" r="2"/>'),
  energy: svg('<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>'),
  mana: svg('<path d="M12 3c3 4.5 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 3-6.5 6-11z"/>'),
  // Our own rune shapes, chosen so that none reads as a letter of any alphabet a player may know.
  rune0: svg(
    '<path d="M12 21V9"/><path d="M12 13l-5-4M12 13l5-4"/><circle cx="12" cy="5.5" r="2.5"/>',
    2,
  ),
  rune1: svg('<circle cx="12" cy="12" r="7.5"/><path d="M12 7.5v9M7.5 12h9"/>', 2),
  rune2: svg(
    '<path d="M4 18c2-9 14-9 16 0"/><path d="M3 18h18"/><circle cx="12" cy="5" r="1.6" fill="currentColor"/>',
    2,
  ),
  rune3: svg(
    '<path d="M3 12c4-6 14-6 18 0-4 6-14 6-18 0z"/><circle cx="12" cy="12" r="2.6" fill="currentColor"/>',
    2,
  ),
  rune4: svg('<path d="M3 9c3-3 6 3 9 0s6 3 9 0"/><path d="M3 15c3-3 6 3 9 0s6 3 9 0"/>', 2),
  rune5: svg('<path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"/><path d="M12 10v8"/>', 2),
} as const;

/** Class emblems for the status badge and the rival panel. */
export const EMBLEMS = {
  fighter: svg(
    '<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/><path d="M12 7v10M8.5 10.5h7"/>',
  ),
  mage: svg(
    '<path d="M12 3v18"/><path d="M8 6.5c2-2 6-2 8 0"/><circle cx="12" cy="5" r="2"/><path d="M8 21h8"/>',
  ),
  elf: svg('<path d="M6 3c7 3 7 15 0 18"/><path d="M6 3v18"/><path d="M6 12h13l-3-3M19 12l-3 3"/>'),
  dwarf: svg(
    '<path d="M12 3v18"/><path d="M12 5c5 0 7 3 7 6-2-1-4-1-7 0"/><path d="M12 5c-5 0-7 3-7 6 2-1 4-1 7 0"/>',
  ),
  halfling: svg(
    '<path d="M7 9h10l1 11H6z"/><path d="M9 9V7a3 3 0 0 1 6 0v2"/><path d="M6 4.5c2-1 4-1 6 0"/>',
  ),
  wildcard: svg(
    '<path d="M4 12c3-6 13-6 16 0"/><path d="M3 12h18"/><path d="M16 6c1-2 3-3 4-3"/><path d="M12 12v8"/>',
  ),
} as const;

export type GlyphName = keyof typeof GLYPHS;
