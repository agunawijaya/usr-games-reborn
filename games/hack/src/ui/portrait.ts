import type { HeroLook } from '../render/hero/look';

/**
 * The hero's portrait for the HUD and the tombstone: a round medallion drawn in SVG from the same
 * look as the 3D model, so the face in the corner always matches the one in the lantern light.
 */
const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

const HATS: Record<HeroLook['role'], (coat: string) => string> = {
  caver: () =>
    '<path d="M13 25c0-8 5-13 11-13s11 5 11 13Z" fill="#c99a2c"/><rect x="9" y="24" width="30" height="3.4" rx="1.7" fill="#b3871f"/><circle cx="24" cy="18.5" r="3" fill="#3a3a38"/><circle cx="24" cy="18.5" r="1.8" fill="#7a8490"/>',
  tourist: () =>
    '<ellipse cx="24" cy="23" rx="19" ry="4" fill="#d8bf82"/><path d="M15 23c0-6 4-9 9-9s9 3 9 9Z" fill="#e2cb92"/><rect x="15" y="20" width="18" height="3" fill="#2b6a6e"/>',
  knight: () =>
    '<path d="M12 27c0-9 5-14 12-14s12 5 12 14Z" fill="#a7adb3"/><rect x="11" y="25" width="26" height="2.6" rx="1.3" fill="#b08a3e"/><path d="M24 13c2-4 6-6 9-5-3 1-5 3-6 6Z" fill="#b0302a"/>',
  mage: (coat) =>
    `<ellipse cx="24" cy="23.5" rx="17" ry="3.6" fill="${coat}"/><path d="M15 23.5 22 4c3 2 5 2 8 1l-2 4 5 14.5Z" fill="${coat}"/><rect x="15.5" y="21" width="17" height="2.2" fill="#c6a24a"/><path d="m24 16 1 2 2 .3-1.5 1.4.4 2-1.9-1-1.9 1 .4-2L21 18.3l2-.3Z" fill="#f0d27a"/>`,
  hunter: () =>
    '<path d="M36 10l3-5 1 6Z" fill="#e8e0cc"/><path d="M35 11l-2 8" stroke="#6a4a2a" stroke-width="1.6"/><path d="M9 37c-2-15 4-26 15-26s17 11 15 26l-4 1c1-10-3-18-11-18S12 28 13 38Z" fill="#6a4428"/><path d="M13 30c1-7 5-11 11-11s10 4 11 11" fill="none" stroke="#4a2e1a" stroke-width="1.4"/>',
  brawler: () => '',
};

const HAIR: Record<HeroLook['hair'], (colour: string) => string> = {
  short: (c) =>
    `<path d="M14 26c-1-8 4-12 10-12s11 4 10 12c-2-4-6-6-10-6s-8 2-10 6Z" fill="${c}"/>`,
  bob: (c) =>
    `<path d="M13 33c-2-11 3-19 11-19s13 8 11 19c-1-6-3-10-5-11-4 1-9 1-13 0-2 1-4 5-4 11Z" fill="${c}"/>`,
  ponytail: (c) =>
    `<path d="M14 27c-1-8 4-13 10-13s11 5 10 13c-2-4-6-6-10-6s-8 2-10 6Z" fill="${c}"/><path d="M34 20c4 2 5 8 3 13-1-4-2-7-4-9Z" fill="${c}"/>`,
  curly: (c) =>
    `<g fill="${c}">${[14, 18, 22, 26, 30, 34].map((x, i) => `<circle cx="${x}" cy="${17 + (i % 2) * 2}" r="4.2"/>`).join('')}<circle cx="13" cy="23" r="3.6"/><circle cx="35" cy="23" r="3.6"/></g>`,
  braids: (c) =>
    `<path d="M14 26c-1-8 4-12 10-12s11 4 10 12c-2-4-6-6-10-6s-8 2-10 6Z" fill="${c}"/><g fill="${c}"><circle cx="13" cy="30" r="2.6"/><circle cx="13" cy="35" r="2.4"/><circle cx="35" cy="30" r="2.6"/><circle cx="35" cy="35" r="2.4"/></g>`,
};

export function portraitSvg(look: HeroLook, mood: 'calm' | 'worried' | 'resting' = 'calm'): string {
  const skin = hex(look.skin);
  const coat = hex(look.coat);
  const hair = hex(look.hairColour);
  const eyes =
    mood === 'resting'
      ? '<path d="M18.5 29.5q2 1.4 4 0M25.5 29.5q2 1.4 4 0" stroke="#2a1a12" stroke-width="1.5" fill="none" stroke-linecap="round"/>'
      : `<ellipse cx="20.5" cy="29" rx="2" ry="2.4" fill="#2a1a12"/><ellipse cx="27.5" cy="29" rx="2" ry="2.4" fill="#2a1a12"/><circle cx="21.2" cy="28.2" r=".7" fill="#fff"/><circle cx="28.2" cy="28.2" r=".7" fill="#fff"/>`;
  const mouth =
    mood === 'worried'
      ? '<path d="M21.5 36.2q2.5-1.6 5 0" stroke="#6a2c22" stroke-width="1.5" fill="none" stroke-linecap="round"/>'
      : '<path d="M21.5 35q2.5 1.8 5 0" stroke="#6a2c22" stroke-width="1.5" fill="none" stroke-linecap="round"/>';
  return `<svg viewBox="0 0 48 48" class="dw-portrait" role="img" aria-label="Your hero">
    <defs><radialGradient id="dw-portrait-bg" cx=".5" cy=".75" r=".75"><stop offset="0" stop-color="#ffcf8a" stop-opacity=".5"/><stop offset="1" stop-color="${coat}" stop-opacity=".95"/></radialGradient></defs>
    <circle cx="24" cy="24" r="24" fill="url(#dw-portrait-bg)"/>
    <path d="M8 48c0-9 7-13 16-13s16 4 16 13Z" fill="${coat}"/>
    <ellipse cx="24" cy="29" rx="10.5" ry="10.8" fill="${skin}"/>
    <ellipse cx="13.6" cy="30" rx="1.8" ry="2.8" fill="${skin}"/><ellipse cx="34.4" cy="30" rx="1.8" ry="2.8" fill="${skin}"/>
    ${HAIR[look.hair](hair)}
    ${eyes}
    <ellipse cx="18" cy="33" rx="2" ry="1.1" fill="#e0806a" opacity=".45"/><ellipse cx="30" cy="33" rx="2" ry="1.1" fill="#e0806a" opacity=".45"/>
    ${mouth}
    ${HATS[look.role](coat)}
  </svg>`;
}
