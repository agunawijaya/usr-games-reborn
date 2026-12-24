import type { ClassId } from '../actors/adventurer/classes';
import { EMBLEMS, GLYPHS, type GlyphName } from './glyphs';

export interface StatusView {
  name: string;
  classId: ClassId;
  classLabel: string;
  /** The hero's in-game title, such as "Wayfarer" or the ruler's word. */
  title: string;
  level: number;
  /** "Novice" before the first level, then "Level 3". */
  levelWord: string;
  /** How far along the way to the next level, 0–1, and that level. */
  progress: number;
  nextLevel: number;
  energy: number;
  maxEnergy: number;
  mana: number;
  maxMana: number;
  gold: number;
}

export interface ClockView {
  day: number;
  /** Hour of the day, 0–24. */
  hour: number;
}

export type CardId = 'strike' | 'feint' | 'slip' | 'spell' | 'graze' | 'wits';

export interface CardView {
  id: CardId;
  key: string;
  label: string;
  effect: string;
  /** The honest chance or cost, in words: "Hits 70%". */
  chance: string;
  /** Why the card cannot be played now, or null when it can. */
  unavailable: string | null;
}

export interface FightView {
  foe: {
    name: string;
    strength: number;
    max: number;
    intent: 'charge' | 'gore' | 'snort';
    intentWords: string;
  };
  turns: TurnsView;
  cards: CardView[];
}

/**
 * How many moves the hero gets before the foe acts, from the turns already rolled. The strip
 * always ends on the foe, so a slow foe never reads as a row of "You" with nobody to answer.
 */
export interface TurnsView {
  /** The foe's short name for its slot: "Bogle". */
  foe: string;
  /** The same name in a sentence: "the bogle". */
  foeInSentence: string;
  /** Hero moves before the foe's next action; null when it is further off than the rolls reach. */
  movesBefore: number | null;
  /** At least this many hero moves when `movesBefore` is null. */
  atLeast: number;
  /** Some foes never act unless they are hit. */
  onlyWhenStruck: boolean;
}

/** More hero slots than this are folded into "…" so the strip stays short. */
const SHOWN_HERO_SLOTS = 5;

export interface WitsView {
  prompt: string;
  /** The row of runes or numbers; null marks the gap to fill. A riddle has no row. */
  row: (GlyphName | { text: string } | null)[];
  options: ({ glyph: GlyphName; name: string } | { text: string })[];
  secondsLeft: number;
  seconds: number;
  timerSetting: 'normal' | 'relaxed' | 'off';
}

const DAY_PARTS: [number, string][] = [
  [5, 'Before dawn'],
  [8, 'Early morning'],
  [11, 'Late morning'],
  [14, 'Midday'],
  [17, 'Afternoon'],
  [20, 'Evening'],
  [24, 'Night'],
];

/** The part of the day in words, for the clock. */
export function partOfDay(hour: number): string {
  return DAY_PARTS.find(([until]) => hour < until)?.[1] ?? 'Night';
}

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  html = '',
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  node.innerHTML = html;
  return node;
}

const meter = (kind: string, label: string, value: number, max: number) =>
  `<div class="rw-meter rw-meter--${kind}" role="meter" aria-label="${label}" aria-valuenow="${value}" aria-valuemin="0" aria-valuemax="${max}"><span style="width:${Math.round((100 * value) / Math.max(1, max))}%"></span></div>`;

export interface QuestView {
  goal: string;
  progress: string;
  /** From 0 to 1: how far along the goal is, honestly estimated. */
  share: number;
  daysLeft: number;
  /** The day's number when this is the Daily Quest. */
  daily: number | null;
}

/**
 * The interface over the painting during play. The top right stays clear: the Hall puts its
 * Pause pill there. Toasts rise from the bottom left, so the card bar keeps to the centre.
 */
export class PlayHud {
  readonly root = element('div', 'rw-hud');
  /** The left column: status, then the day clock, then any coaching, stacked and never overlapping. */
  readonly side = element('div', 'rw-side');
  private readonly statusBox = element('section', 'rw-status rw-panel');
  private readonly clockBox = element('div', 'rw-clock rw-panel');
  /** In a Quest: the goal, its honest progress, and the days left. */
  private readonly questBox = element('section', 'rw-quest rw-panel');
  private readonly mapButton = element(
    'button',
    'rw-map rw-panel',
    `${GLYPHS.map}<span>Map</span><kbd>M</kbd>`,
  );
  private readonly rivalsButton = element(
    'button',
    'rw-map rw-rivals-button rw-panel',
    `${GLYPHS.crown}<span>Rivals</span><kbd>P</kbd>`,
  );
  private readonly captionBox = element('p', 'rw-caption rw-panel');
  private readonly foeBox = element('section', 'rw-foe rw-panel');
  private readonly turnsBox = element('div', 'rw-turns');
  private readonly cardsBox = element('div', 'rw-cards');
  private readonly witsBox = element('section', 'rw-wits rw-panel');

  constructor(host: HTMLElement) {
    this.statusBox.setAttribute('aria-label', 'Your hero');
    this.clockBox.setAttribute('role', 'timer');
    this.captionBox.setAttribute('aria-live', 'polite');
    this.cardsBox.setAttribute('role', 'group');
    this.cardsBox.setAttribute('aria-label', 'Your moves');
    this.witsBox.setAttribute('role', 'dialog');
    this.witsBox.setAttribute('aria-label', 'Battle of wits');
    for (const box of [this.captionBox, this.foeBox, this.turnsBox, this.cardsBox, this.witsBox])
      box.hidden = true;
    this.questBox.setAttribute('aria-label', 'Your quest');
    this.questBox.setAttribute('aria-live', 'polite');
    this.questBox.hidden = true;
    this.side.append(this.statusBox, this.clockBox, this.questBox);
    this.root.append(
      this.side,
      this.mapButton,
      this.rivalsButton,
      this.captionBox,
      this.foeBox,
      this.turnsBox,
      this.cardsBox,
      this.witsBox,
    );
    host.append(this.root);
  }

  /** The quest line, or none in a Saga. */
  quest(view: QuestView | null): void {
    this.questBox.hidden = view === null;
    if (!view) return;
    const days = view.daysLeft === 1 ? 'Last day' : `${view.daysLeft} days left`;
    this.questBox.innerHTML = `
      <span class="rw-kicker">${view.daily ? `Daily Quest #${view.daily}` : 'Quest'} · ${days}</span>
      <p class="rw-quest__goal">${view.goal}</p>
      <div class="rw-meter rw-meter--quest" role="meter" aria-label="Quest progress" aria-valuenow="${Math.round(view.share * 100)}" aria-valuemin="0" aria-valuemax="100"><span style="width:${Math.round(view.share * 100)}%"></span></div>
      <p class="rw-quest__progress">${view.progress}</p>`;
  }

  onMap(handler: () => void): void {
    this.mapButton.addEventListener('click', handler);
  }

  onRivals(handler: () => void): void {
    this.rivalsButton.addEventListener('click', handler);
  }

  status(view: StatusView): void {
    this.statusBox.innerHTML = `
      <div class="rw-portrait" aria-hidden="true">${EMBLEMS[view.classId]}${view.level > 0 ? `<span class="rw-level">${view.level}</span>` : ''}</div>
      <div class="rw-who">
        <div class="rw-name">${view.name}</div>
        <div class="rw-role">${view.classLabel} · ${view.title} · ${view.levelWord}</div>
        <div class="rw-xp" role="meter" aria-label="On the way to level ${view.nextLevel}" aria-valuenow="${Math.round(view.progress * 100)}" aria-valuemin="0" aria-valuemax="100" title="${Math.round(view.progress * 100)} % of the way to level ${view.nextLevel}"><span style="width:${(view.progress * 100).toFixed(1)}%"></span></div>
      </div>
      <div class="rw-bars">
        <div class="rw-bar">${GLYPHS.energy}${meter('energy', 'Energy', view.energy, view.maxEnergy)}<span class="rw-num">${view.energy}</span></div>
        <div class="rw-bar">${GLYPHS.mana}${meter('mana', 'Mana', view.mana, view.maxMana)}<span class="rw-num">${view.mana}</span></div>
      </div>
      <div class="rw-gold">${GLYPHS.gold}<span>${view.gold}</span><span class="rw-unit">gold</span></div>`;
  }

  /** The day clock: an arc the sun (or moon) travels along, with the day and its part in words. */
  clock(view: ClockView): void {
    const night = view.hour < 5.5 || view.hour > 20.5;
    const t = night ? ((view.hour + 24 - 20.5) % 24) / 9 : (view.hour - 5.5) / 15;
    const angle = Math.PI * (1 - Math.min(1, Math.max(0, t)));
    const x = 30 + Math.cos(angle) * 22;
    const y = 28 - Math.sin(angle) * 18;
    this.clockBox.innerHTML = `
      <svg class="rw-dial" viewBox="0 0 60 32" aria-hidden="true">
        <path d="M8 28a22 18 0 0 1 44 0" class="rw-dial__arc"/>
        <path d="M4 28h52" class="rw-dial__horizon"/>
        <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.2" class="rw-dial__${night ? 'moon' : 'sun'}"/>
      </svg>
      <span><b>Day ${view.day}</b> · ${partOfDay(view.hour)}</span>`;
  }

  caption(text: string | null): void {
    this.captionBox.hidden = text === null;
    if (text !== null) this.captionBox.textContent = text;
  }

  fight(view: FightView | null): void {
    const on = view !== null;
    // On the game's own root, so a fight never marks the Hall's page.
    this.root.closest('.rw-root')?.classList.toggle('rw-fighting', on);
    this.foeBox.hidden = !on;
    this.turnsBox.hidden = !on;
    this.cardsBox.hidden = !on;
    if (!view) return;
    const { foe } = view;
    this.foeBox.innerHTML = `
      <div class="rw-foe__title"><h2>${foe.name}</h2><span class="rw-num">Strength ${foe.strength} / ${foe.max}</span></div>
      ${meter('foe', `${foe.name} strength`, foe.strength, foe.max)}
      <div class="rw-intent">${GLYPHS[foe.intent]}<span><b>Next:</b> ${foe.intentWords}</span></div>`;
    this.turnsBox.innerHTML = turnStripMarkup(view.turns);
    this.cardsBox.replaceChildren(
      ...view.cards.map((card) => {
        const button = element(
          'button',
          `rw-card rw-card--${card.id}`,
          `<span class="rw-card__head">${GLYPHS[card.id]}<kbd>${card.key}</kbd></span>
           <span class="rw-card__label">${card.label}</span>
           <span class="rw-card__effect">${card.effect}</span>
           <span class="rw-card__chance">${card.unavailable ?? card.chance}</span>`,
        );
        button.dataset.card = card.id;
        if (card.unavailable) button.setAttribute('aria-disabled', 'true');
        button.setAttribute(
          'aria-label',
          `${card.label}. ${card.effect} ${card.unavailable ?? card.chance}. Key ${card.key}.`,
        );
        return button;
      }),
    );
  }

  wits(view: WitsView | null): void {
    this.witsBox.hidden = view === null;
    if (!view) return;
    const share = view.seconds > 0 ? view.secondsLeft / view.seconds : 1;
    const circumference = 2 * Math.PI * 17;
    const timer =
      view.timerSetting === 'off'
        ? '<span class="rw-wits__untimed">No timer</span>'
        : `<div class="rw-timer" role="timer" aria-label="${Math.ceil(view.secondsLeft)} seconds left">
            <svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="17" class="rw-timer__track"/>
            <circle cx="20" cy="20" r="17" class="rw-timer__left" stroke-dasharray="${(circumference * share).toFixed(1)} ${circumference.toFixed(1)}"/></svg>
            <span>${Math.ceil(view.secondsLeft)}</span></div>`;
    this.witsBox.innerHTML = `
      <header><div><span class="rw-kicker">${GLYPHS.wits} Battle of wits · once a fight</span><h2>${view.prompt}</h2></div>${timer}</header>
      ${
        view.row.length
          ? `<div class="rw-wits__row">${view.row
              .map((item) =>
                item === null
                  ? '<span class="rw-rune rw-rune--gap" aria-label="the gap to fill">?</span>'
                  : typeof item === 'string'
                    ? `<span class="rw-rune">${GLYPHS[item]}</span>`
                    : `<span class="rw-rune rw-rune--word">${item.text}</span>`,
              )
              .join('')}</div>`
          : ''
      }
      <div class="rw-wits__options">${view.options
        .map(
          (option, index) =>
            `<button class="rw-option" data-option="${index}"><kbd>${index + 1}</kbd>${
              'glyph' in option
                ? `<span class="rw-rune">${GLYPHS[option.glyph]}</span><span>${option.name}</span>`
                : `<span class="rw-option__word">${option.text}</span>`
            }</button>`,
        )
        .join('')}</div>
      <p class="rw-wits__note">Solve it and the foe yields. The timer can be relaxed or turned off in Settings.</p>`;
  }
}

function turnWords(turns: TurnsView): string {
  const who = turns.foeInSentence;
  if (turns.onlyWhenStruck) return `${capitalise(who)} acts only when struck`;
  if (turns.movesBefore === null) return `At least ${turns.atLeast} moves before ${who} acts`;
  if (turns.movesBefore === 0) return `${capitalise(who)} acts next`;
  return `${turns.movesBefore} move${turns.movesBefore > 1 ? 's' : ''} before ${who} acts`;
}

/** Your moves up to the foe's, folded after a few, then the foe by name. */
function turnStripMarkup(turns: TurnsView): string {
  const yours = turns.onlyWhenStruck ? 1 : (turns.movesBefore ?? turns.atLeast);
  const slots: string[] = [];
  for (let k = 0; k < Math.min(yours, SHOWN_HERO_SLOTS); k++)
    slots.push(`<li class="rw-turn rw-turn--you${k === 0 ? ' rw-turn--now' : ''}">You</li>`);
  if (yours > SHOWN_HERO_SLOTS)
    slots.push('<li class="rw-turn rw-turn--more" aria-hidden="true">…</li>');
  const foeNote = turns.onlyWhenStruck ? ' <small>if struck</small>' : '';
  slots.push(
    `<li class="rw-turn rw-turn--foe${yours === 0 ? ' rw-turn--now' : ''}">${turns.foe}${foeNote}</li>`,
  );
  return `<span class="rw-turns__label">${turnWords(turns)}</span><ol>${slots.join('')}</ol>`;
}

function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
