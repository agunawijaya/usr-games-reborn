import { GLYPHS } from '../../src/ui/glyphs';
import { PlayHud, type StatusView } from '../../src/ui/play-hud';

/** The hero of every frame: the same name, class and numbers throughout. */
export const HERO_STATUS: StatusView = {
  name: 'Wren',
  classId: 'fighter',
  classLabel: 'Fighter',
  title: 'Wayfarer',
  level: 7,
  levelWord: 'Level 7',
  progress: 0.42,
  nextLevel: 8,
  energy: 84,
  maxEnergy: 110,
  mana: 22,
  maxMana: 40,
  gold: 146,
};

/**
 * The play interface as the Hall would show it, including a stand-in for the Hall's own Pause
 * pill in the top right, so the owner sees the real screen.
 */
export function framesHud(overlay: HTMLElement): PlayHud {
  const hud = new PlayHud(overlay);
  const pill = document.createElement('div');
  pill.className = 'rw-hall-pill rw-panel';
  pill.innerHTML = `${GLYPHS.pause}<span>Pause</span><kbd>Esc</kbd>`;
  hud.root.append(pill);
  hud.status(HERO_STATUS);
  return hud;
}
