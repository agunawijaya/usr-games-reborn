/**
 * Deepwick's icons, drawn as SVG in code. Each is a 32×32 drawing that inherits `currentColor`
 * for outlines, so the same icon works on the Night and Day panels; item icons carry their own
 * colours (a bottle's contents, a scroll's seal) because those colours are information.
 */
const svg = (body: string, label?: string) =>
  `<svg viewBox="0 0 32 32" width="32" height="32" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'} fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

export const ICONS = {
  heart: svg(
    '<path d="M16 26s-9-5.6-9-12.2A5 5 0 0 1 16 10a5 5 0 0 1 9 3.8C25 20.4 16 26 16 26Z" fill="currentColor" fill-opacity=".25"/>',
  ),
  bread: svg(
    '<path d="M6 17c0-5 4.5-8 10-8s10 3 10 8v6a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2Z" fill="currentColor" fill-opacity=".2"/><path d="M11 14l2 3M16 13l1 3M21 14l-1.5 3"/>',
  ),
  flame: svg(
    '<path d="M16 5c3 5 8 8 8 14a8 8 0 0 1-16 0c0-3 1.5-5 3-6.5 0 3 1.5 4.5 3 4.5-1-4 0-8 2-12Z" fill="currentColor" fill-opacity=".25"/>',
  ),
  depth: svg('<path d="M8 6v20M8 10h6M8 16h9M8 22h12"/><path d="M22 18l3 4 3-4" />'),
  search: svg('<circle cx="14" cy="14" r="7"/><path d="M19.5 19.5 26 26"/>'),
  hand: svg(
    '<path d="M11 15V8a2 2 0 0 1 4 0v6M15 13V6a2 2 0 0 1 4 0v8M19 12V8a2 2 0 0 1 4 0v9c0 5-3 9-8 9-3 0-5-1.5-7-4l-3-4.5a2 2 0 0 1 3.2-2.4L11 18"/>',
  ),
  stairs: svg('<path d="M5 25h6v-5h6v-5h6v-5h4"/><path d="M8 9l4 4m0-4v4H8"/>'),
  drink: svg(
    '<path d="M13 5h6M14 5v6l-5 7a5 5 0 0 0 4 8h6a5 5 0 0 0 4-8l-5-7V5"/><path d="M10.5 19h11" />',
  ),
  bag: svg(
    '<path d="M9 11h14l2 15H7Z" fill="currentColor" fill-opacity=".15"/><path d="M12 11V9a4 4 0 0 1 8 0v2"/>',
  ),
  pause: svg('<path d="M12 9v14M20 9v14"/>'),
  pen: svg('<path d="M20 6l6 6-13 13H7v-6Z"/><path d="M17 9l6 6"/>'),
} as const;

/** A potion in the bag: the bottle shape stays, the liquid takes the appearance's colour. */
export function bottleIcon(liquid: string, glow = false): string {
  return `<svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">
    ${glow ? `<circle cx="16" cy="20" r="11" fill="${liquid}" opacity=".25"/>` : ''}
    <path d="M13 4h6v6l5 7a6.5 6.5 0 0 1-5 10.5h-6A6.5 6.5 0 0 1 8 17l5-7Z" fill="#d8e2e6" fill-opacity=".22" stroke="#e8eef0" stroke-opacity=".7" stroke-width="1.4"/>
    <path d="M9.6 18.5h12.8l.6 1a5.2 5.2 0 0 1-4.3 7h-5.4A5.2 5.2 0 0 1 9 19.5Z" fill="${liquid}"/>
    <rect x="12.5" y="2.5" width="7" height="3" rx="1" fill="#8a6a46"/>
    <path d="M11.5 19.5c1 2.5 2 3.5 3.5 4" stroke="#fff" stroke-opacity=".5" stroke-width="1.2" fill="none" stroke-linecap="round"/>
  </svg>`;
}

export function scrollIcon(seal: string): string {
  return `<svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">
    <path d="M7 9h16a3 3 0 0 1 0 6v8a3 3 0 0 1-3 3H8" fill="#e6d6b0" stroke="#8a7350" stroke-width="1.4"/>
    <path d="M7 9a3 3 0 0 0 0 6h3V12" fill="#cdb98e" stroke="#8a7350" stroke-width="1.4"/>
    <path d="M13 17h7M13 20h5" stroke="#8a7350" stroke-width="1.2" stroke-linecap="round"/>
    <circle cx="20" cy="23" r="3" fill="${seal}"/>
  </svg>`;
}

export function rationIcon(): string {
  return `<svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">
    <rect x="6" y="11" width="20" height="13" rx="3" fill="#b88a52" stroke="#6a4a2a" stroke-width="1.4"/>
    <path d="M6 15h20" stroke="#6a4a2a" stroke-width="1.2"/>
    <path d="M14 11v13M18 11v13" stroke="#e8d4a8" stroke-width="1.6"/>
  </svg>`;
}

export function oilIcon(): string {
  return `<svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">
    <path d="M10 10h12l2 4v10a3 3 0 0 1-3 3H11a3 3 0 0 1-3-3V14Z" fill="#3f5a4a" stroke="#1f2e26" stroke-width="1.4"/>
    <rect x="13" y="6" width="6" height="4" rx="1" fill="#a8863e"/>
    <path d="M12 17h8v6h-8Z" fill="#e0b24a" opacity=".85"/>
  </svg>`;
}

export function coinsIcon(): string {
  return `<svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">
    <ellipse cx="16" cy="22" rx="9" ry="4" fill="#9a7420"/>
    <ellipse cx="16" cy="19" rx="9" ry="4" fill="#d8a832" stroke="#8a6418" stroke-width="1.2"/>
    <ellipse cx="13" cy="14" rx="7" ry="3.2" fill="#e8bc46" stroke="#8a6418" stroke-width="1.2"/>
  </svg>`;
}

export function wandIcon(tip: string): string {
  return `<svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">
    <path d="M7 25 23 9" stroke="#e8e0cc" stroke-width="3" stroke-linecap="round"/>
    <path d="M7 25 23 9" stroke="#8a7a66" stroke-width="1" stroke-linecap="round"/>
    <circle cx="24" cy="8" r="2.8" fill="${tip}"/>
  </svg>`;
}

export function ringIcon(tint: string): string {
  return `<svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">
    <ellipse cx="16" cy="19" rx="9" ry="7" fill="none" stroke="${tint}" stroke-width="3.2"/>
    <path d="M12 9l4-4 4 4-4 4Z" fill="#d8e8ff" stroke="#7a8aa0" stroke-width="1"/>
  </svg>`;
}

export function bladeIcon(): string {
  return `<svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">
    <path d="M24 5 9 20l3 3L27 8Z" fill="#c8ccd2" stroke="#6a6e74" stroke-width="1.2"/>
    <path d="M8 19l5 5" stroke="#b08a3e" stroke-width="3" stroke-linecap="round"/>
    <path d="M9 23l-3 3" stroke="#4a2e1c" stroke-width="3" stroke-linecap="round"/>
  </svg>`;
}

export function armourIcon(metal: boolean): string {
  const fill = metal ? '#9aa0a6' : '#8a5a34';
  return `<svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">
    <path d="M10 6h12l4 5-3 3v12H9V14l-3-3Z" fill="${fill}" stroke="#3a2e24" stroke-width="1.3"/>
    <path d="M13 6c1 2 5 2 6 0" stroke="#3a2e24" stroke-width="1.2" fill="none"/>
  </svg>`;
}

export function remainsIcon(): string {
  return `<svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">
    <ellipse cx="16" cy="22" rx="11" ry="5" fill="#6a6258"/>
    <path d="M10 20c2-4 9-5 13-1" stroke="#8a7a62" stroke-width="3" fill="none" stroke-linecap="round"/>
  </svg>`;
}

export function stoneIcon(colour: string): string {
  return `<svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">
    <path d="M16 6l9 7-3 12H10L7 13Z" fill="${colour}" stroke="#2a3038" stroke-width="1.2"/>
  </svg>`;
}

export function pickIcon(): string {
  return `<svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">
    <path d="M9 27 21 11" stroke="#8a5a34" stroke-width="3" stroke-linecap="round"/>
    <path d="M10 8c6-3 12-2 17 3-5-2-10-2-14 1Z" fill="#9aa0a6" stroke="#4a4e54" stroke-width="1.2"/>
  </svg>`;
}

export function chestIcon(): string {
  return `<svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">
    <rect x="6" y="11" width="20" height="14" rx="2" fill="#d8dde0" stroke="#4a5a66" stroke-width="1.2"/>
    <rect x="5" y="9" width="22" height="4" rx="1.5" fill="#5a7a96"/>
    <path d="M11 11v14M21 11v14" stroke="#7a7e84" stroke-width="1.6"/>
  </svg>`;
}

export function cameraIcon(): string {
  return `<svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">
    <rect x="5" y="10" width="22" height="15" rx="3" fill="#3a3a3e" stroke="#1a1a1c" stroke-width="1.2"/>
    <rect x="9" y="7" width="7" height="4" rx="1" fill="#3a3a3e"/>
    <circle cx="16" cy="17.5" r="5" fill="#6a8aa8" stroke="#c8ccd2" stroke-width="1.6"/>
    <rect x="21" y="12" width="3" height="2" fill="#f2e8d8"/>
  </svg>`;
}
