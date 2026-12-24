import { Vector3 } from 'three';
import { createRng } from '@usr-games/kit';
import { AdventurerFigure } from '../../actors/adventurer/figure';
import { CLASS_IDS } from '../../actors/adventurer/classes';
import {
  CLOAK_COLOURS,
  FACE_SHAPES,
  HAIR_COLOURS,
  HAIR_STYLES,
  SKIN_TONES,
  type AdventurerLook,
} from '../../actors/adventurer/look';
import { SHOWCASE_LOOKS } from '../../actors/adventurer/showcase';
import { MAX_REROLLS } from '../../engine/adventurer';
import { rollHero } from '../../engine/saga';
import type { RulerWord } from '../../engine/rivals/types';
import type { Adventurer, ClassId } from '../../engine/types';
import { Clearing } from '../../rings/clearing';
import type { Appearance } from '../../rings/ring';
import { QUALITY, type QualityLevel, type Stage } from '../../stage/stage';
import { EMBLEMS } from '../../ui/glyphs';
import { wind } from '../../world/wind';
import { CLASS_LABELS } from '../play/views';

/**
 * A new hero: the six classes stand in a clearing and the chosen one steps forward, turning
 * slowly. Beside them: the class, the look, a name, and the stats as the dice gave them, with
 * three chances to roll again. The Wildcard is offered as "Surprise me".
 */
export interface NewHeroHandlers {
  begin(hero: Adventurer, seed: string, tutorial: boolean, rulerWord: RulerWord): void;
  back(): void;
}

/** Offered side by side, in no order of preference. */
const RULER_WORDS: RulerWord[] = ['King', 'Queen', 'Ruler'];

const CLASS_LINES: Record<ClassId, string> = {
  fighter: 'Sword and round shield. Strong and steady; little magic.',
  mage: 'Staff and book. Frail in a brawl, but the spells grow with you.',
  elf: 'Bow and a light cloak. Quick, clever and a fair hand at magic.',
  dwarf: 'Axe, helm and a braided beard. Tough as an old root.',
  halfling: 'A sling and a big backpack. Quick, lucky with gold, hard to catch.',
  wildcard: 'Middling at everything, and may begin anywhere at all.',
};

const NAMES = [
  'Wren',
  'Tamsin',
  'Ash',
  'Bryn',
  'Corin',
  'Ida',
  'Fen',
  'Odo',
  'Mira',
  'Halden',
  'Sela',
  'Tobin',
];

export class NewHeroScreen {
  private readonly root = document.createElement('section');
  private readonly ring: Clearing;
  private readonly figures = new Map<ClassId, AdventurerFigure>();
  private classId: ClassId = 'fighter';
  private looks: Record<ClassId, AdventurerLook> = { ...SHOWCASE_LOOKS };
  /** Chosen by the player, never assumed from the look: nothing is picked until they pick. */
  private rulerWord: RulerWord | null = null;
  private reroll = 0;
  private hero: Adventurer;
  private destroyed = false;
  /** A page: the Hall leaves Escape to the screen, which steps back to the title. */
  private readonly onKey = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || event.repeat) return;
    event.preventDefault();
    event.stopPropagation();
    this.handlers.back();
  };
  private readonly cameraAt = new Vector3();
  private readonly lookAt = new Vector3();
  private readonly cameraGoal = new Vector3();
  private readonly lookGoal = new Vector3();
  private cameraReady = false;

  constructor(
    host: HTMLElement,
    private readonly stage: Stage,
    appearance: Appearance,
    quality: QualityLevel,
    private readonly seed: string,
    private readonly firstRun: boolean,
    private readonly handlers: NewHeroHandlers,
    /** What is being set out on: "A new saga", or a quest's own words. */
    private readonly kicker = 'A new saga',
  ) {
    this.ring = new Clearing({ quality: QUALITY[quality], appearance });
    stage.scene = this.ring.scene;
    for (const id of CLASS_IDS) this.placeFigure(id);
    this.hero = this.roll();
    this.root.className = 'rw-hud rw-newhero';
    host.append(this.root);
    this.draw();
    window.addEventListener('keydown', this.onKey, true);
    stage.onFrame((now, delta) => {
      if (!this.destroyed) this.frame(now, delta);
    });
  }

  private placeFigure(id: ClassId): void {
    this.figures.get(id)?.root.removeFromParent();
    const figure = new AdventurerFigure(this.looks[id]);
    this.figures.set(id, figure);
    this.ring.scene.add(figure.root);
  }

  private roll(): Adventurer {
    const name =
      this.root.querySelector<HTMLInputElement>('[data-name]')?.value.trim() ||
      NAMES[createRng(this.seed).int(0, NAMES.length - 1)]!;
    return rollHero(
      this.seed,
      { id: 'hero', name, classId: this.classId, look: this.looks[this.classId] },
      this.reroll,
    );
  }

  private draw(): void {
    const look = this.looks[this.classId];
    const swatches = <T extends { name: string }>(
      items: T[],
      current: (item: T) => boolean,
      colour: (item: T) => number,
      data: string,
    ) =>
      items
        .map(
          (item, index) =>
            `<button class="rw-swatchbutton${current(item) ? ' is-on' : ''}" data-${data}="${index}" aria-pressed="${current(item)}" aria-label="${item.name}" title="${item.name}"><span style="background:#${colour(item).toString(16).padStart(6, '0')}"></span></button>`,
        )
        .join('');
    const stat = (label: string, value: number) =>
      `<div><dt>${label}</dt><dd>${Math.round(value)}</dd></div>`;
    const hero = this.hero;
    this.root.innerHTML = `
      <div class="rw-newhero__panel rw-panel">
        <header><span class="rw-kicker">${this.kicker}</span><h2>Who sets out?</h2></header>
        <div class="rw-classes" role="radiogroup" aria-label="Class">
          ${CLASS_IDS.map(
            (id) =>
              `<button class="rw-classbutton${id === this.classId ? ' is-on' : ''}" role="radio" aria-checked="${id === this.classId}" data-class="${id}">${EMBLEMS[id]}<span>${id === 'wildcard' ? 'Surprise me' : CLASS_LABELS[id]}</span></button>`,
          ).join('')}
        </div>
        <p class="rw-classline">${CLASS_LINES[this.classId]}</p>
        <div class="rw-look">
          <label>Cloak</label><div class="rw-swatches">${swatches(
            CLOAK_COLOURS,
            (c) => c.cloak === look.cloak,
            (c) => c.cloak,
            'cloak',
          )}</div>
          <label>Skin</label><div class="rw-swatches">${swatches(
            SKIN_TONES,
            (c) => c.value === look.skin,
            (c) => c.value,
            'skin',
          )}</div>
          <label>Hair</label><div class="rw-swatches">${swatches(
            HAIR_COLOURS,
            (c) => c.value === look.hair,
            (c) => c.value,
            'hair',
          )}</div>
          <label>Style</label><div class="rw-chips">${HAIR_STYLES.map((s) => `<button class="rw-chip${s === look.hairStyle ? ' is-on' : ''}" data-style="${s}" aria-pressed="${s === look.hairStyle}">${s}</button>`).join('')}</div>
          <label>Face</label><div class="rw-chips">${FACE_SHAPES.map((f) => `<button class="rw-chip${f === look.face ? ' is-on' : ''}" data-face="${f}" aria-pressed="${f === look.face}">${f}</button>`).join('')}</div>
          <label for="rw-name">Name</label><input id="rw-name" class="rw-input" data-name maxlength="20" value="${hero.name}" autocomplete="off" />
          <label id="rw-word-label">If crowned</label><div class="rw-chips" role="radiogroup" aria-labelledby="rw-word-label" aria-describedby="rw-word-hint">${RULER_WORDS.map((w) => `<button class="rw-chip${w === this.rulerWord ? ' is-on' : ''}" role="radio" aria-checked="${w === this.rulerWord}" data-word="${w}">${w}</button>`).join('')}</div>
          <small id="rw-word-hint" class="rw-newhero__hint">${this.rulerWord ? `Take the throne and the realm calls you ${this.rulerWord}.` : 'Choose one: what the realm calls you if you take the throne.'}</small>
        </div>
        <div class="rw-roll">
          <span class="rw-kicker">As the dice fell</span>
          <dl class="rw-sheet">${stat('Strength', hero.strength)}${stat('Quickness', hero.quickness)}${stat('Energy', hero.maxEnergy)}${stat('Brains', hero.brains)}${stat('Mana', hero.mana)}${stat('Magic level', hero.magicLevel)}</dl>
          <button class="rw-button" data-reroll ${this.reroll >= MAX_REROLLS ? 'disabled' : ''}>Roll again · ${MAX_REROLLS - this.reroll} left</button>
        </div>
        ${this.firstRun ? `<label class="rw-check"><input type="checkbox" data-tutorial checked /> Show me the first steps (about a minute)</label>` : ''}
        <div class="rw-newhero__actions">
          <button class="rw-button" data-back>Back</button>
          <button class="rw-button rw-button--go" data-begin ${this.rulerWord ? '' : 'disabled aria-describedby="rw-word-hint"'}>Set out</button>
        </div>
      </div>`;
    this.wire();
  }

  private wire(): void {
    const on = (selector: string, handle: (node: HTMLElement) => void) =>
      this.root
        .querySelectorAll<HTMLElement>(selector)
        .forEach((node) => node.addEventListener('click', () => handle(node)));
    on('[data-class]', (node) => {
      this.classId = node.dataset.class as ClassId;
      this.hero = this.roll();
      this.redraw('[data-class]', this.classId);
    });
    const restyle = (change: Partial<AdventurerLook>) => {
      this.keepTypedName();
      this.looks = { ...this.looks, [this.classId]: { ...this.looks[this.classId], ...change } };
      this.placeFigure(this.classId);
      this.hero = { ...this.hero, look: this.looks[this.classId] };
      this.draw();
    };
    on('[data-cloak]', (node) => restyle({ ...CLOAK_COLOURS[Number(node.dataset.cloak)]! }));
    on('[data-skin]', (node) => restyle({ skin: SKIN_TONES[Number(node.dataset.skin)]!.value }));
    on('[data-hair]', (node) => restyle({ hair: HAIR_COLOURS[Number(node.dataset.hair)]!.value }));
    on('[data-style]', (node) =>
      restyle({ hairStyle: node.dataset.style as AdventurerLook['hairStyle'] }),
    );
    on('[data-face]', (node) => restyle({ face: node.dataset.face as AdventurerLook['face'] }));
    on('[data-reroll]', () => {
      if (this.reroll >= MAX_REROLLS) return;
      this.reroll++;
      this.hero = this.roll();
      this.redraw('[data-reroll]');
    });
    on('[data-word]', (node) => {
      this.keepTypedName();
      this.rulerWord = node.dataset.word as RulerWord;
      this.redraw('[data-word]', this.rulerWord);
    });
    on('[data-back]', () => this.handlers.back());
    on('[data-begin]', () => {
      if (!this.rulerWord) return;
      const name =
        this.root.querySelector<HTMLInputElement>('[data-name]')!.value.trim() || this.hero.name;
      const tutorial =
        this.root.querySelector<HTMLInputElement>('[data-tutorial]')?.checked ?? false;
      this.handlers.begin(
        { ...this.hero, name, look: this.looks[this.classId] },
        this.seed,
        tutorial,
        this.rulerWord,
      );
    });
  }

  /** A redraw rebuilds the panel from the hero: carry over a name typed in the meantime. */
  private keepTypedName(): void {
    const typed = this.root.querySelector<HTMLInputElement>('[data-name]')?.value.trim();
    if (typed) this.hero = { ...this.hero, name: typed };
  }

  /** Redraws the panel and puts the keyboard back on the control that changed it. */
  private redraw(selector: string, value?: string): void {
    this.draw();
    const target = value
      ? this.root.querySelector<HTMLElement>(`${selector.slice(0, -1)}="${value}"]`)
      : this.root.querySelector<HTMLElement>(selector);
    target?.focus();
  }

  setAppearance(appearance: Appearance): void {
    this.ring.setAppearance(appearance);
  }

  /** The chosen class stands forward and turns; the others wait in an arc behind. */
  private frame(now: number, delta: number): void {
    wind.uTime.value = now;
    const others = CLASS_IDS.filter((id) => id !== this.classId);
    others.forEach((id, index) => {
      const figure = this.figures.get(id)!;
      const angle = (index - (others.length - 1) / 2) * 0.42;
      const x = Math.sin(angle) * 3.6 - 0.6;
      const z = -Math.cos(angle) * 3.6 + 1.2;
      figure.placeAt(x, this.ring.groundAt(x, z), z, -angle * 0.6);
      figure.update(now, delta);
    });
    const chosen = this.figures.get(this.classId)!;
    // Turned a little away from the sun (front left), never from it: the light rakes across the
    // face, so brow, nose and cheek model instead of going flat, and the face stays lit.
    chosen.placeAt(-0.9, this.ring.groundAt(-0.9, 1.4), 1.4, 0.15 + Math.sin(now * 0.3) * 0.3);
    chosen.update(now, delta);
    this.frameChosen(chosen, delta);
    this.ring.update(now, delta, chosen.position);
    this.ring.aimFill(this.stage.camera.position, chosen.position);
  }

  /**
   * Waist up, close enough that face and hands are painted at the size of the approved face
   * sheet, whatever the class's height; the others stand behind in the clearing.
   */
  private frameChosen(chosen: AdventurerFigure, delta: number): void {
    const height = chosen.design.proportions.height;
    const at = chosen.position;
    this.cameraGoal.set(at.x + 0.45, at.y + height * 0.9, at.z + 0.95 * height + 0.65);
    this.lookGoal.set(at.x - 0.15, at.y + height * 0.76, at.z);
    const ease = this.cameraReady ? 1 - Math.exp(-6 * delta) : 1;
    this.cameraAt.lerp(this.cameraGoal, ease);
    this.lookAt.lerp(this.lookGoal, ease);
    this.cameraReady = true;
    this.stage.camera.position.copy(this.cameraAt);
    this.stage.camera.lookAt(this.lookAt);
  }

  destroy(): void {
    this.destroyed = true;
    window.removeEventListener('keydown', this.onKey, true);
    this.root.remove();
  }
}
