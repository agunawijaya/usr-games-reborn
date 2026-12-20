import type { HeroLook } from '../render/hero/look';
import './hud.css';
import { ICONS } from './icons';
import { portraitSvg } from './portrait';

/**
 * The play HUD as plain DOM over the 3D world: message line, floor and remembered map, the hero's
 * portrait and meters, the bag, and the actions possible right here. It only shows state; the
 * game decides what that state is.
 */
export interface HudItem {
  icon: string;
  name: string;
  count?: number;
  /** Unidentified items show a question mark in the corner. */
  unknown?: boolean;
}

export interface HudAction {
  /** Names the command for `data-command`; the game maps it to what the key does. */
  command?: string;
  key: string;
  label: string;
  icon: keyof typeof ICONS;
  primary?: boolean;
}

export interface HudState {
  appearance: 'night' | 'day';
  messages: readonly string[];
  floor: number;
  floors: number;
  mode: string;
  hero: {
    name: string;
    role: string;
    level: number;
    look: HeroLook;
    hp: number;
    hpMax: number;
    hunger: number;
    oil: number;
  };
  bag: readonly (HudItem | null)[];
  actions: readonly HudAction[];
}

const escape = (text: string) =>
  text.replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c,
  );

function meter(
  kind: 'hp' | 'hunger' | 'oil',
  icon: string,
  label: string,
  value: string,
  fraction: number,
): string {
  return `<div class="dw-meter dw-${kind}" role="meter" aria-label="${label}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(fraction * 100)}">
    <header>${icon}<span>${label}</span><b>${value}</b></header>
    <div class="dw-track"><i style="width:${Math.round(fraction * 100)}%"></i></div>
  </div>`;
}

function hungerWord(fullness: number): string {
  if (fullness > 0.7) return 'Fed';
  if (fullness > 0.4) return 'Peckish';
  if (fullness > 0.15) return 'Hungry';
  return 'Weak';
}

export interface Hud {
  root: HTMLElement;
  minimap: HTMLCanvasElement;
  render(state: HudState): void;
}

export function createHud(host: HTMLElement): Hud {
  const root = document.createElement('div');
  root.className = 'dw-hud';
  host.append(root);
  const minimap = document.createElement('canvas');
  minimap.className = 'dw-minimap';
  minimap.width = 416;
  minimap.height = 272;
  minimap.setAttribute('aria-label', 'Map of the places you remember');
  return {
    root,
    minimap,
    render(state) {
      root.className = `dw-hud dw-${state.appearance}`;
      const [newest, ...older] = [...state.messages].reverse();
      const hero = state.hero;
      root.innerHTML = `
        <section class="dw-panel dw-messages" aria-live="polite">
          ${ICONS.flame}
          <div>
            ${older
              .slice(0, 2)
              .reverse()
              .map((m) => `<div class="dw-older">${escape(m)}</div>`)
              .join('')}
            <div class="dw-newest">${escape(newest ?? '')}</div>
          </div>
        </section>
        <section class="dw-panel dw-where">
          <div class="dw-floor"><b>Floor ${state.floor}</b><span>of ${state.floors}</span></div>
          <div class="dw-mode">${escape(state.mode)}</div>
          <div data-minimap></div>
        </section>
        <section class="dw-panel dw-bar">
          <div class="dw-who">
            ${portraitSvg(hero.look)}
            <div><div class="dw-name">${escape(hero.name)}</div><div class="dw-role">${escape(hero.role)} · level ${hero.level}</div></div>
          </div>
          <div class="dw-meters">
            ${meter('hp', ICONS.heart, 'Health', `${hero.hp}/${hero.hpMax}`, hero.hp / hero.hpMax)}
            ${meter('hunger', ICONS.bread, 'Hunger', hungerWord(hero.hunger), hero.hunger)}
            ${meter('oil', ICONS.flame, 'Lantern oil', `${Math.round(hero.oil * 100)}%`, hero.oil)}
          </div>
          <div class="dw-bag" aria-label="Bag">
            ${state.bag
              .map((item, i) =>
                item
                  ? `<button type="button" class="dw-slot${item.unknown ? ' dw-unknown' : ''}" data-slot="${i}" title="${escape(item.name)}" aria-label="${escape(item.name)}, open the bag"><kbd>${i + 1}</kbd>${item.icon}${item.count && item.count > 1 ? `<em>${item.count}</em>` : ''}</button>`
                  : `<div class="dw-slot"><kbd>${i + 1}</kbd></div>`,
              )
              .join('')}
          </div>
          <div class="dw-actions">
            ${state.actions
              .map(
                (a) =>
                  `<button class="dw-action${a.primary ? ' dw-primary' : ''}" type="button" ${a.command ? `data-command="${escape(a.command)}"` : ''}><kbd>${escape(a.key)}</kbd>${ICONS[a.icon]}${escape(a.label)}</button>`,
              )
              .join('')}
          </div>
        </section>`;
      root.querySelector('[data-minimap]')!.replaceWith(minimap);
    },
  };
}
