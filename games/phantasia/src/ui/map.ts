import type { Appearance, RingId } from '../rings/ring';

export interface MapHandlers {
  travel(ring: RingId): void;
  close(): void;
}

interface RingEntry {
  id: RingId;
  name: string;
  note: string;
  /** Distance of the ring's middle from the centre, in map units. */
  radius: number;
  swatch: Record<Appearance, string>;
}

const RINGS: RingEntry[] = [
  {
    id: 'heartland',
    name: 'The Heartland',
    note: 'The centre of the world',
    radius: 0,
    swatch: { light: '#7fa64a', dark: '#3f6a4a' },
  },
  {
    id: 'ember-wood',
    name: 'The Ember Wood',
    note: 'Second ring',
    radius: 92,
    swatch: { light: '#d0802c', dark: '#8a4a2a' },
  },
  {
    id: 'last-mile',
    name: 'The Last Mile',
    note: 'The edge of no return',
    radius: 212,
    swatch: { light: '#8a909a', dark: '#3c4a5c' },
  },
];

/** Map colours for each appearance: painted by day, moonlit and cooler by night. */
const PALETTE = {
  light: {
    beyond: '#e9eef0',
    beyondGlow: '#c6f0ff',
    unknown: '#b9b2a2',
    fog: '#f4f1ea',
    meadow: '#8fb556',
    meadowDark: '#5f8a3a',
    wood: '#cf7f2b',
    woodDark: '#9c4b22',
    mile: '#9aa0a8',
    mileDark: '#6a707a',
    ink: '#2b2219',
    hero: '#1f6b6b',
    rival: '#9e2b25',
    line: '#3a4a5a',
  },
  dark: {
    beyond: '#25384a',
    beyondGlow: '#5fe0d0',
    unknown: '#2c2a36',
    fog: '#3a3d52',
    meadow: '#3d6a48',
    meadowDark: '#26452f',
    wood: '#8e4a26',
    woodDark: '#5a2c1c',
    mile: '#465466',
    mileDark: '#2c3644',
    ink: '#f1eadb',
    hero: '#5fc4c0',
    rival: '#ff7a6a',
    line: '#9ad8ff',
  },
} as const;

/** Little painted marks that say what grows in each ring: tufts, trees, stones. */
function glyphs(
  kind: 'tuft' | 'tree' | 'stone',
  from: number,
  to: number,
  count: number,
  colour: string,
  seed: number,
): string {
  let marks = '';
  let state = seed;
  const next = () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
  for (let k = 0; k < count; k++) {
    const angle = next() * Math.PI * 2;
    const r = from + next() * (to - from);
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (kind === 'tuft')
      marks += `<path d="M${x - 3} ${y + 3}q3-8 3-8q0 8 3 8" stroke="${colour}" stroke-width="1.6" fill="none"/>`;
    if (kind === 'tree')
      marks += `<path d="M${x} ${y + 6}v-6" stroke="${colour}" stroke-width="1.8"/><circle cx="${x}" cy="${y - 3}" r="4.5" fill="${colour}"/>`;
    if (kind === 'stone')
      marks += `<rect x="${x - 2}" y="${y - 6}" width="4" height="9" rx="1.5" fill="${colour}"/>`;
  }
  return marks;
}

function mapPicture(look: Appearance, current: RingId, rivalSeen: boolean): string {
  const p = PALETTE[look];
  const here = RINGS.find((ring) => ring.id === current)!;
  const heroY = -here.radius;
  return `
  <svg viewBox="-300 -300 600 600" role="img" aria-label="Map of the rings of the world. You are in ${here.name}.">
    <defs>
      <filter id="brush" x="-10%" y="-10%" width="120%" height="120%">
        <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="3" seed="4"/>
        <feDisplacementMap in="SourceGraphic" scale="12"/>
      </filter>
      <filter id="fog" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.016" numOctaves="4" seed="9" result="noise"/>
        <feColorMatrix in="noise" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 2.2 -0.55" result="cloud"/>
        <feComposite in="SourceGraphic" in2="cloud" operator="in"/>
      </filter>
      <mask id="unexplored-band">
        <circle r="206" fill="white"/>
        <circle r="116" fill="black"/>
      </mask>
      <radialGradient id="beyond">
        <stop offset="0.75" stop-color="${p.beyondGlow}" stop-opacity="0.8"/>
        <stop offset="1" stop-color="${p.beyond}"/>
      </radialGradient>
    </defs>
    <rect x="-300" y="-300" width="600" height="600" fill="url(#beyond)"/>
    <g filter="url(#brush)">
      <circle r="242" fill="${p.mile}"/>
      <circle r="200" fill="${p.unknown}"/>
      <circle r="120" fill="${p.wood}"/>
      <circle r="66" fill="${p.meadow}"/>
    </g>
    ${glyphs('tuft', 8, 60, 40, p.meadowDark, 7)}
    ${glyphs('tree', 72, 114, 70, p.woodDark, 11)}
    ${glyphs('stone', 228, 236, 46, p.mileDark, 5)}
    <g mask="url(#unexplored-band)">
      <rect x="-300" y="-300" width="600" height="600" fill="${p.fog}" opacity="0.55"/>
      <rect x="-300" y="-300" width="600" height="600" fill="${p.fog}" filter="url(#fog)"/>
    </g>
    <text x="0" y="-150" text-anchor="middle" font-size="13" fill="${p.ink}" opacity="0.75" font-style="italic">unexplored</text>
    <circle r="244" fill="none" stroke="${p.line}" stroke-width="2" stroke-dasharray="6 7"/>
    <text x="0" y="-252" text-anchor="middle" font-size="12" fill="${p.ink}" font-weight="700">point of no return</text>
    <g transform="translate(0 0)" stroke="${p.ink}" fill="none" stroke-width="1.4" opacity="0.85">
      <circle r="13"/>
      <path d="M0 -20L4 -4L20 0L4 4L0 20L-4 4L-20 0L-4 -4Z" fill="${p.ink}" fill-opacity="0.25"/>
    </g>
    ${rivalSeen ? `<g transform="translate(-34 26)"><circle r="7" fill="${p.rival}" stroke="${p.ink}" stroke-width="1.5"/><text x="12" y="4" font-size="12" fill="${p.ink}">rival, last seen</text></g>` : ''}
    <g transform="translate(${here.id === 'heartland' ? 22 : 0} ${heroY + (here.id === 'heartland' ? -22 : 0)})">
      <path d="M0 0l-9-18a10 10 0 1 1 18 0z" fill="${p.hero}" stroke="${p.ink}" stroke-width="1.5"/>
      <text x="13" y="-12" font-size="13" font-weight="700" fill="${p.ink}">you</text>
    </g>
  </svg>`;
}

/** The world map: a painted disc of rings with a list to travel by, mouse or keyboard. */
export class WorldMap {
  private layer: HTMLElement | null = null;

  constructor(
    private readonly host: HTMLElement,
    private readonly handlers: MapHandlers,
  ) {}

  get isOpen(): boolean {
    return this.layer !== null;
  }

  open(current: RingId, look: Appearance, rivalSeen: boolean): void {
    this.close();
    const layer = document.createElement('div');
    layer.className = 'map';
    layer.setAttribute('role', 'dialog');
    layer.setAttribute('aria-modal', 'true');
    layer.setAttribute('aria-label', 'World map');
    const legend = RINGS.map((ring) => {
      const isHere = ring.id === current;
      return `<button data-ring="${ring.id}" aria-current="${isHere}" ${isHere ? 'disabled' : ''}>
        <span class="swatch" style="background:${ring.swatch[look]}"></span>
        <span>${ring.name}<br><span class="note">${ring.note}</span></span>
        <span class="note">${isHere ? 'You are here' : 'Travel'}</span></button>`;
    }).join('');
    layer.innerHTML = `
      <div class="sheet">${mapPicture(look, current, rivalSeen)}</div>
      <div class="legend panel">
        <h2>The rings of the world</h2>
        <p><span class="key">Preview text</span> The farther out you go, the stronger the creatures and the stranger the land.</p>
        ${legend}
        <button data-close><span></span><span>Close map</span><span class="key">Esc</span></button>
      </div>`;
    for (const button of layer.querySelectorAll<HTMLButtonElement>('[data-ring]')) {
      button.addEventListener('click', () => this.handlers.travel(button.dataset.ring as RingId));
    }
    layer
      .querySelector<HTMLButtonElement>('[data-close]')!
      .addEventListener('click', () => this.handlers.close());
    this.host.append(layer);
    this.layer = layer;
    layer.querySelector<HTMLButtonElement>('[data-ring]:not(:disabled)')?.focus();
  }

  close(): void {
    this.layer?.remove();
    this.layer = null;
  }
}
