/**
 * The panels beside the board: the rival's card at the top, the Coach's note, the Notation box,
 * the buttons and your card at the bottom of the right-hand column, and the score pad on the
 * left. Plain DOM on the design sheet; the director fills it with `update`.
 */

export interface PlayerCard {
  readonly name: string;
  readonly role: string;
  readonly pips: number;
  readonly onTurn: boolean;
}

export interface CoachNote {
  readonly on: boolean;
  /** Whether "What would the coach do?" makes sense now (your turn, dice rolled). */
  readonly askable: boolean;
  readonly lead: string;
  readonly detail: string;
  readonly facts: readonly { text: string; tone: 'good' | 'risky' | 'plain' }[];
}

export interface ActionButton {
  readonly id: string;
  readonly label: string;
  readonly key: string;
  readonly primary?: boolean;
  readonly disabled?: boolean;
}

export interface ScorePad {
  readonly title: string;
  readonly rows: readonly { name: string; score: number }[];
  readonly note: string;
}

/** One line of the game's record: who, the dice, and the move in the 1980 notation. */
export interface LogLine {
  readonly who: string;
  readonly dice: string;
  readonly move: string;
  readonly mine: boolean;
}

export interface HudState {
  readonly rival: PlayerCard;
  readonly you: PlayerCard;
  readonly coach: CoachNote | null;
  readonly log: readonly LogLine[];
  readonly notation: { text: string; hints: readonly string[]; visible: boolean };
  readonly actions: readonly ActionButton[];
  readonly pad: ScorePad | null;
  readonly callout: { text: string; detail?: string; x: number; y: number } | null;
}

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export class Hud {
  readonly side: HTMLElement;
  private readonly rival: HTMLElement;
  private readonly you: HTMLElement;
  private readonly coach: HTMLElement;
  private readonly log: HTMLElement;
  private readonly notation: HTMLElement;
  readonly notationInput: HTMLInputElement;
  private readonly actions: HTMLElement;
  private readonly pad: HTMLElement;
  private readonly callout: HTMLElement;

  constructor(
    sheet: HTMLElement,
    private readonly onAction: (id: string) => void,
  ) {
    this.side = element('div', 'hw-side');
    this.rival = element('section', 'hw-panel hw-player');
    this.rival.setAttribute('aria-label', 'Your rival');
    this.coach = element('section', 'hw-panel hw-coach');
    this.coach.setAttribute('aria-live', 'polite');
    this.log = element('section', 'hw-panel hw-log');
    this.log.setAttribute('aria-label', 'Moves so far');
    this.notation = element('div', 'hw-panel hw-notation');
    const label = element('label', '');
    label.htmlFor = 'hw-notation-input';
    label.append(element('span', '', 'Notation'), element('span', 'hw-key', 'N'));
    this.notationInput = element('input', '');
    this.notationInput.id = 'hw-notation-input';
    this.notationInput.autocomplete = 'off';
    this.notationInput.spellcheck = false;
    this.notationInput.placeholder = '13-8 or 13/5';
    this.notation.append(label, this.notationInput, element('ul', 'hw-notation__hints'));
    this.actions = element('div', 'hw-actions');
    this.you = element('section', 'hw-panel hw-player');
    this.you.setAttribute('aria-label', 'You');
    this.side.append(this.rival, this.coach, this.log, this.notation, this.actions, this.you);
    this.pad = element('section', 'hw-panel hw-pad');
    this.pad.setAttribute('aria-label', 'Match score');
    this.callout = element('div', 'hw-callout');
    this.callout.setAttribute('role', 'status');
    sheet.append(this.side, this.pad, this.callout);
  }

  update(state: HudState): void {
    this.fillPlayer(this.rival, state.rival, 'rival');
    this.fillPlayer(this.you, state.you, 'you');
    this.fillCoach(state.coach);
    this.fillLog(state.log);
    this.notation.hidden = !state.notation.visible;
    if (document.activeElement !== this.notationInput)
      this.notationInput.value = state.notation.text;
    const hints = this.notation.querySelector('ul')!;
    hints.replaceChildren(...state.notation.hints.map((hint) => element('li', '', hint)));
    this.fillActions(state.actions);
    this.fillPad(state.pad);
    this.callout.hidden = !state.callout;
    if (state.callout) {
      this.callout.replaceChildren(document.createTextNode(state.callout.text));
      if (state.callout.detail) this.callout.append(element('small', '', state.callout.detail));
      this.callout.style.left = `${state.callout.x}px`;
      this.callout.style.top = `${state.callout.y}px`;
    }
  }

  private fillPlayer(card: HTMLElement, player: PlayerCard, seat: 'you' | 'rival'): void {
    card.classList.toggle('is-turn', player.onTurn);
    const pips = element('div', 'hw-player__pips');
    pips.append(element('strong', '', String(player.pips)), element('span', '', 'pips'));
    const words = element('div', '');
    words.append(
      element('p', 'hw-player__name', player.name),
      element('p', 'hw-player__role', player.role),
    );
    card.replaceChildren(
      element('span', `hw-player__swatch hw-player__swatch--${seat}`),
      words,
      pips,
    );
  }

  private fillCoach(note: CoachNote | null): void {
    this.coach.hidden = !note;
    if (!note) return;
    const head = element('div', 'hw-coach__head');
    head.append(
      element('h2', 'hw-coach__title', 'Coach'),
      element('span', 'hw-coach__state', note.on ? 'On' : 'Off'),
    );
    const facts = element('ul', 'hw-coach__facts');
    for (const fact of note.facts) {
      facts.append(
        element(
          'li',
          fact.tone === 'good' ? 'is-good' : fact.tone === 'risky' ? 'is-risky' : '',
          fact.text,
        ),
      );
    }
    const ask = element('button', 'hw-button hw-button--coach hw-coach__ask');
    ask.type = 'button';
    ask.append(document.createTextNode('What would the coach do?'), element('span', 'hw-key', 'H'));
    ask.addEventListener('click', () => this.onAction('hint'));
    this.coach.replaceChildren(
      head,
      element('p', 'hw-coach__lead', note.lead),
      element('p', 'hw-coach__detail', note.detail),
      facts,
    );
    if (note.askable) this.coach.append(ask);
  }

  private fillLog(lines: readonly LogLine[]): void {
    const list = element('ol', 'hw-log__list');
    for (const line of lines) {
      const row = element('li', line.mine ? 'is-mine' : '');
      row.append(
        element('span', 'hw-log__who', line.who),
        element('span', 'hw-log__dice', line.dice),
        element('span', 'hw-log__move', line.move),
      );
      list.append(row);
    }
    this.log.replaceChildren(element('h2', 'hw-log__title', 'Moves'), list);
  }

  private fillActions(actions: readonly ActionButton[]): void {
    this.actions.replaceChildren(
      ...actions.map((action) => {
        const button = element('button', `hw-button${action.primary ? ' hw-button--primary' : ''}`);
        button.type = 'button';
        button.disabled = action.disabled ?? false;
        button.dataset.testid = `hw-${action.id}`;
        button.append(document.createTextNode(action.label), element('span', 'hw-key', action.key));
        button.addEventListener('click', () => this.onAction(action.id));
        return button;
      }),
    );
  }

  private fillPad(pad: ScorePad | null): void {
    this.pad.hidden = !pad;
    if (!pad) return;
    this.pad.replaceChildren(
      element('h2', 'hw-pad__title', pad.title),
      ...pad.rows.map((row) => {
        const line = element('p', 'hw-pad__row');
        line.append(element('span', '', row.name), element('strong', '', String(row.score)));
        return line;
      }),
      element('p', 'hw-pad__note', pad.note),
    );
  }
}
