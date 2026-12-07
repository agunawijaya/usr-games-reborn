import type { AnswerMode } from '../engine/classic';
import type { Shelf } from '../engine/bank';
import { h } from '../ui/dom';

/**
 * The pages around the show, laid over the studio while Ray waits at his lectern: the game menu,
 * the set-up pages for each mode, How to play, Settings and the results card. Each page is a
 * plain element whose buttons call the actions the app gives it. Letters press buttons; Escape
 * on a page goes back to the game menu, and on the game menu the Hall takes it back to the Hall.
 */

export interface Screen {
  element: HTMLElement;
  /** The game menu: the Hall shows "Back to the Hall" there, and Escape leaves. */
  isTitle?: boolean;
  focus(): void;
}

// —— building blocks ——

function key(label: string): HTMLElement {
  return h('kbd', { class: 'ew-kbd' }, label);
}

/** Letters on a page press its buttons; Escape goes back. */
function withKeys(element: HTMLElement, back?: () => void): HTMLElement {
  element.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return;
    if (event.key === 'Escape' && back) {
      // Handled here, before the Hall's pause menu hears it on the window.
      event.preventDefault();
      event.stopPropagation();
      back();
      return;
    }
    if ((event.target as HTMLElement).closest('input[type="text"], textarea')) return;
    const pressed = event.key.length === 1 ? event.key.toUpperCase() : event.key;
    const target = element.querySelector<HTMLButtonElement>(
      `button[aria-keyshortcuts="${CSS.escape(pressed)}"]`,
    );
    if (target && !target.disabled) {
      event.preventDefault();
      target.click();
    }
  });
  return element;
}

function page(
  title: string,
  testid: string,
  back: () => void,
  body: (HTMLElement | null)[],
  footer?: HTMLElement,
): Screen {
  const heading = h(
    'h2',
    { class: 'ew-page__title', id: `${testid}-title`, tabindex: '-1' },
    title,
  );
  const element = withKeys(
    h(
      'section',
      { class: 'ew-panel ew-page', 'aria-labelledby': `${testid}-title`, 'data-testid': testid },
      h(
        'header',
        { class: 'ew-page__head' },
        heading,
        h(
          'button',
          {
            type: 'button',
            class: 'ew-button ew-button--quiet',
            onclick: back,
            'data-testid': `${testid}-back`,
          },
          '← Game menu',
          key('Esc'),
        ),
      ),
      h('div', { class: 'ew-page__body' }, ...body),
      footer ?? null,
    ),
    back,
  );
  return { element, focus: () => heading.focus({ preventScroll: true }) };
}

function choiceGroup<T extends string | number>(
  legend: string,
  name: string,
  options: readonly { value: T; label: string; detail?: string; disabled?: boolean }[],
  selected: T,
  change: (value: T) => void,
): HTMLFieldSetElement {
  return h(
    'fieldset',
    { class: 'ew-group' },
    h('legend', {}, legend),
    h(
      'div',
      { class: 'ew-group__row' },
      ...options.map((option) => {
        const input = h('input', {
          type: 'radio',
          name,
          value: String(option.value),
          checked: option.value === selected,
          disabled: option.disabled,
          'data-testid': `${name}-${option.value}`,
        });
        input.addEventListener('change', () => change(option.value));
        return h(
          'label',
          { class: `ew-chip${option.disabled ? ' is-disabled' : ''}` },
          input,
          h(
            'span',
            { class: 'ew-chip__text' },
            h('strong', {}, option.label),
            option.detail ? h('span', {}, option.detail) : null,
          ),
        );
      }),
    ),
  );
}

function primary(
  label: string,
  keyLabel: string,
  run: () => void,
  testid: string,
  disabled = false,
): HTMLButtonElement {
  return h(
    'button',
    {
      type: 'button',
      class: 'ew-button ew-button--primary',
      onclick: run,
      'data-testid': testid,
      'aria-keyshortcuts': keyLabel === 'Enter' ? undefined : keyLabel,
      disabled,
    },
    label,
    key(keyLabel),
  );
}

/** Enter starts, from anywhere on the page except a text field or a button. */
function enterStarts(element: HTMLElement, start: () => void): void {
  element.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' || event.defaultPrevented) return;
    const target = event.target as HTMLElement;
    if (target.closest('button, input[type="text"]')) return;
    event.preventDefault();
    start();
  });
}

const SHELF_BLURBS: Readonly<Record<Shelf, string>> = {
  Capitals: 'Countries, states and their capitals',
  Science: 'Elements and number sequences',
  Nature: 'Animals and flowers',
  Words: 'Greek, Latin, Morse and group names',
  Culture: 'Verse, the zodiac and famous trains',
  Computing: 'Unix commands',
};

function shelfPicker(
  shelves: readonly Shelf[],
  chosen: ReadonlySet<Shelf>,
  change: (shelves: Shelf[]) => void,
): HTMLFieldSetElement {
  return h(
    'fieldset',
    { class: 'ew-group' },
    h('legend', {}, 'Subjects from'),
    h(
      'div',
      { class: 'ew-group__row ew-group__row--wrap' },
      ...shelves.map((shelf) => {
        const input = h('input', {
          type: 'checkbox',
          checked: chosen.has(shelf),
          'data-testid': `ew-shelf-${shelf}`,
        });
        input.addEventListener('change', () => {
          const next = new Set(chosen);
          if (input.checked) next.add(shelf);
          else next.delete(shelf);
          // An empty shelf would leave nothing to ask; the last one stays ticked.
          if (next.size === 0) {
            input.checked = true;
            return;
          }
          change(shelves.filter((s) => next.has(s)));
        });
        return h(
          'label',
          { class: 'ew-chip' },
          input,
          h(
            'span',
            { class: 'ew-chip__text' },
            h('strong', {}, shelf),
            h('span', {}, SHELF_BLURBS[shelf]),
          ),
        );
      }),
    ),
  );
}

// —— the game menu ——

export interface TitleModel {
  resumeLine: string | null;
  classicLine: string;
  learnLine: string;
  blitzLine: string;
  partyLine: string;
  dailyNumber: number;
  dailyLine: string;
}

export interface TitleActions {
  resume(): void;
  classic(): void;
  learn(): void;
  blitz(): void;
  party(): void;
  daily(): void;
  help(): void;
  settings(): void;
}

function menuItem(
  label: string,
  detail: string,
  keyLabel: string,
  run: () => void,
  testid: string,
  featured = false,
): HTMLButtonElement {
  return h(
    'button',
    {
      type: 'button',
      class: `ew-menu__item${featured ? ' is-featured' : ''}`,
      onclick: run,
      'aria-keyshortcuts': keyLabel,
      'data-testid': testid,
    },
    h('span', { class: 'ew-menu__label' }, label),
    h('span', { class: 'ew-menu__detail' }, detail),
    key(keyLabel),
  );
}

export function titleScreen(model: TitleModel, actions: TitleActions): Screen {
  const items: HTMLButtonElement[] = [];
  if (model.resumeLine)
    items.push(
      menuItem('Resume round', model.resumeLine, 'R', actions.resume, 'ew-menu-resume', true),
    );
  items.push(
    menuItem(
      'Classic',
      model.classicLine,
      'C',
      actions.classic,
      'ew-menu-classic',
      !model.resumeLine,
    ),
    menuItem('Learn', model.learnLine, 'L', actions.learn, 'ew-menu-learn'),
    menuItem('Blitz', model.blitzLine, 'B', actions.blitz, 'ew-menu-blitz'),
    menuItem('Party', model.partyLine, 'P', actions.party, 'ew-menu-party'),
    menuItem(
      `Daily Ten #${model.dailyNumber}`,
      model.dailyLine,
      'D',
      actions.daily,
      'ew-menu-daily',
    ),
    menuItem('How to play', 'Modes, keys and scoring', '?', actions.help, 'ew-menu-help'),
    menuItem(
      'Settings',
      'Answers, Ray’s chatter, sound',
      'S',
      actions.settings,
      'ew-menu-settings',
    ),
  );
  const element = withKeys(
    h(
      'nav',
      { class: 'ew-menu', 'aria-label': 'Game menu', 'data-testid': 'ew-title' },
      h('h1', { class: 'ew-sr' }, 'Either Way'),
      ...items,
    ),
  );
  return { element, isTitle: true, focus: () => items[0]!.focus({ preventScroll: true }) };
}

/** The board's face on the game menu: the show's title card, and its mirror on the back. */
export function titleCard(backwards: boolean): HTMLElement {
  return h(
    'div',
    { class: `ew-titlecard${backwards ? ' is-backwards' : ''}` },
    h('p', { class: 'ew-titlecard__kicker' }, 'Inspired by the Berkeley random-knowledge quiz'),
    h(
      'p',
      { class: 'ew-titlecard__logo', 'aria-hidden': 'true' },
      backwards ? 'Way Either' : 'Either Way',
    ),
    h(
      'p',
      { class: 'ew-titlecard__tagline' },
      backwards ? 'Answer it backwards. Ask it forwards.' : 'Ask it forwards. Answer it backwards.',
    ),
  );
}

// —— Classic ——

export interface SubjectChoice {
  id: string;
  title: string;
  shelf: Shelf;
  size: number;
}

export interface ColumnChoice {
  index: number;
  label: string;
}

export interface ClassicModel {
  subjects: readonly SubjectChoice[];
  subject: string;
  columns: readonly ColumnChoice[];
  ask: number;
  answer: number;
  /** Pairs that exist for this subject, as "ask>answer" keys, with what they allow. */
  pairs: ReadonlyMap<string, { typed: boolean; choice: boolean; size: number }>;
  mode: AnswerMode;
  length: number;
}

export interface ClassicActions {
  subject(id: string): void;
  pair(ask: number, answer: number): void;
  mode(mode: AnswerMode): void;
  length(length: number): void;
  start(): void;
  back(): void;
}

/** On the Capitals shelf the shelf already says "Capitals": a tile needs only the place. */
function shortTitle(subject: SubjectChoice): string {
  if (subject.shelf !== 'Capitals') return subject.title;
  const place = subject.title.replace(/^Capitals of /, '');
  return place.charAt(0).toUpperCase() + place.slice(1);
}

function subjectGrid(
  subjects: readonly SubjectChoice[],
  selected: string,
  choose: (id: string) => void,
  extra?: (id: string) => HTMLElement | null,
): HTMLElement {
  const shelves = [...new Set(subjects.map((s) => s.shelf))];
  return h(
    'fieldset',
    { class: 'ew-subjects' },
    h('legend', { class: 'ew-sr' }, 'Subject'),
    ...shelves.map((shelf) =>
      h(
        'div',
        { class: 'ew-shelf' },
        h('h3', { class: 'ew-shelf__name' }, shelf),
        h(
          'div',
          { class: 'ew-shelf__tiles' },
          ...subjects
            .filter((s) => s.shelf === shelf)
            .map((s) => {
              const input = h('input', {
                type: 'radio',
                name: 'ew-subject',
                value: s.id,
                checked: s.id === selected,
                'data-testid': `ew-subject-${s.id}`,
              });
              input.addEventListener('change', () => choose(s.id));
              return h(
                'label',
                { class: 'ew-tile', 'data-shelf': shelf },
                input,
                h('span', { class: 'ew-tile__title', 'aria-label': s.title }, shortTitle(s)),
                extra?.(s.id) ?? h('span', { class: 'ew-tile__meta' }, `${s.size} questions`),
              );
            }),
        ),
      ),
    ),
  );
}

export function classicScreen(model: ClassicModel, actions: ClassicActions): Screen {
  const pairKey = `${model.ask}>${model.answer}`;
  const pair = model.pairs.get(pairKey);
  const label = (index: number) => model.columns.find((c) => c.index === index)?.label ?? '';
  const hasReverse = model.pairs.has(`${model.answer}>${model.ask}`);
  const askOptions = model.columns.map((column) => ({
    value: column.index,
    label: column.label,
    disabled: ![...model.pairs.keys()].some((k) => k.startsWith(`${column.index}>`)),
  }));
  const answerOptions = model.columns
    .filter((column) => column.index !== model.ask)
    .map((column) => ({
      value: column.index,
      label: column.label,
      disabled: !model.pairs.has(`${model.ask}>${column.index}`),
    }));
  const typedPossible = pair?.typed ?? false;
  const choicePossible = pair?.choice ?? false;
  const mode: AnswerMode = !typedPossible ? 'choice' : !choicePossible ? 'typed' : model.mode;
  const preview = h(
    'div',
    { class: 'ew-direction', 'aria-live': 'polite' },
    h('span', { class: 'ew-direction__side' }, label(model.ask)),
    h('span', { class: 'ew-direction__arrow', 'aria-label': 'to' }, '→'),
    h('span', { class: 'ew-direction__side' }, label(model.answer)),
    hasReverse
      ? h(
          'button',
          {
            type: 'button',
            class: 'ew-button ew-button--quiet ew-direction__swap',
            onclick: () => actions.pair(model.answer, model.ask),
            'aria-keyshortcuts': 'F',
            'data-testid': 'ew-classic-swap',
          },
          'Flip it',
          key('F'),
        )
      : null,
  );
  const note = !pair
    ? 'Choose two categories.'
    : !typedPossible
      ? 'This way round is answered from four choices.'
      : !choicePossible
        ? 'This way round is typed only.'
        : `${pair.size} questions this way round.`;
  const start = primary('Start the round', 'Enter', actions.start, 'ew-classic-start', !pair);
  const screen = page('Classic', 'ew-classic', actions.back, [
    h(
      'div',
      { class: 'ew-split' },
      subjectGrid(model.subjects, model.subject, actions.subject),
      h(
        'div',
        { class: 'ew-split__side' },
        choiceGroup('Ask with', 'ew-ask', askOptions, model.ask, (ask) => {
          const answer = model.pairs.has(`${ask}>${model.answer}`)
            ? model.answer
            : [...model.pairs.keys()].find((k) => k.startsWith(`${ask}>`))?.split('>')[1];
          actions.pair(ask, Number(answer ?? model.answer));
        }),
        choiceGroup('Answer with', 'ew-answer', answerOptions, model.answer, (answer) =>
          actions.pair(model.ask, answer),
        ),
        preview,
        h('p', { class: 'ew-note' }, note),
        choiceGroup(
          'Answers',
          'ew-mode',
          [
            {
              value: 'typed' as AnswerMode,
              label: 'Typed',
              detail: 'The original way',
              disabled: !typedPossible,
            },
            {
              value: 'choice' as AnswerMode,
              label: 'Multiple choice',
              detail: 'Pick from four',
              disabled: !choicePossible,
            },
          ],
          mode,
          actions.mode,
        ),
        choiceGroup(
          'Questions',
          'ew-length',
          [10, 20, 30].map((value) => ({ value, label: String(value) })),
          model.length,
          actions.length,
        ),
        start,
      ),
    ),
  ]);
  enterStarts(screen.element, () => pair && actions.start());
  return screen;
}

// —— Learn ——

export interface LearnPair {
  key: string;
  label: string;
  mastery: number;
  size: number;
}

export interface LearnModel {
  subjects: readonly SubjectChoice[];
  subject: string;
  pairs: readonly LearnPair[];
  /** Every pair on the shelf, for the wall: subject id and mastery 0–1. */
  wall: readonly { subject: string; title: string; label: string; mastery: number }[];
  subjectMastery: ReadonlyMap<string, number>;
  mastered: number;
}

export interface LearnActions {
  subject(id: string): void;
  start(pairKey: string): void;
  back(): void;
}

const percent = (value: number) => `${Math.round(value * 100)} %`;

export function learnScreen(model: LearnModel, actions: LearnActions): Screen {
  const wall = h(
    'div',
    {
      class: 'ew-wall',
      role: 'img',
      'aria-label': `Mastery wall: ${model.mastered} of ${model.wall.length} pairs mastered`,
    },
    ...model.wall.map((tile) =>
      h('span', {
        class: `ew-wall__tile${tile.subject === model.subject ? ' is-current' : ''}`,
        style: `--ew-fill:${tile.mastery.toFixed(3)}`,
        title: `${tile.title} · ${tile.label}: ${percent(tile.mastery)}`,
      }),
    ),
  );
  const pairs = h(
    'div',
    { class: 'ew-pairs' },
    ...model.pairs.map((pair) =>
      h(
        'button',
        {
          type: 'button',
          class: 'ew-pair',
          style: `--ew-fill:${pair.mastery.toFixed(3)}`,
          onclick: () => actions.start(pair.key),
          'data-testid': `ew-learn-pair-${pair.key}`,
        },
        h('span', { class: 'ew-pair__label' }, pair.label),
        h('span', { class: 'ew-pair__meter', 'aria-hidden': 'true' }, h('span', {})),
        h('span', { class: 'ew-pair__value' }, `${percent(pair.mastery)} of ${pair.size}`),
      ),
    ),
  );
  return page('Learn', 'ew-learn', actions.back, [
    h(
      'div',
      { class: 'ew-wallrow' },
      h(
        'div',
        {},
        h('h3', { class: 'ew-subhead' }, 'Mastery wall'),
        h(
          'p',
          { class: 'ew-note' },
          `${model.mastered} of ${model.wall.length} ways round mastered. Each tile fills as you learn one.`,
        ),
      ),
      wall,
    ),
    h(
      'div',
      { class: 'ew-split' },
      subjectGrid(model.subjects, model.subject, actions.subject, (id) =>
        h(
          'span',
          { class: 'ew-tile__meta' },
          `Mastery ${percent(model.subjectMastery.get(id) ?? 0)}`,
        ),
      ),
      h(
        'div',
        { class: 'ew-split__side' },
        h('h3', { class: 'ew-subhead' }, 'Pick a way round'),
        h('p', { class: 'ew-note' }, 'Fifteen questions a session. Missed ones come back sooner.'),
        pairs,
      ),
    ),
  ]);
}

// —— Blitz ——

export interface BlitzModel {
  shelves: readonly Shelf[];
  chosen: readonly Shelf[];
  best: { score: number; rights: number } | null;
}

export interface BlitzActions {
  shelves(shelves: Shelf[]): void;
  start(): void;
  back(): void;
}

export function blitzScreen(model: BlitzModel, actions: BlitzActions): Screen {
  const screen = page('Blitz', 'ew-blitz', actions.back, [
    h(
      'div',
      { class: 'ew-intro' },
      h('p', { class: 'ew-lead' }, 'Sixty seconds of questions from every subject you pick.'),
      h(
        'ul',
        { class: 'ew-facts' },
        h('li', {}, h('b', {}, 'Type'), ' an answer for 100 points.'),
        h('li', {}, h('b', {}, 'Enter on empty'), ' swaps typing for four choices, worth 60.'),
        h('li', {}, h('b', {}, 'Every five in a row'), ' raises the combo: ×1.5, ×2, up to ×3.'),
        h('li', {}, 'One try a question; the clock stops while paused.'),
      ),
      model.best
        ? h(
            'p',
            { class: 'ew-record' },
            `Your best: ${model.best.rights} right · ${model.best.score.toLocaleString('en')} points`,
          )
        : null,
    ),
    shelfPicker(model.shelves, new Set(model.chosen), actions.shelves),
    primary('Start the clock', 'Enter', actions.start, 'ew-blitz-start'),
  ]);
  enterStarts(screen.element, actions.start);
  return screen;
}

// —— Party ——

export interface PartyModel {
  players: 2 | 3 | 4;
  names: readonly string[];
  colours: readonly string[];
  mode: AnswerMode;
  rounds: 3 | 5 | 8;
  shelves: readonly Shelf[];
  chosen: readonly Shelf[];
}

export interface PartyActions {
  players(count: 2 | 3 | 4): void;
  name(index: number, name: string): void;
  mode(mode: AnswerMode): void;
  rounds(rounds: 3 | 5 | 8): void;
  shelves(shelves: Shelf[]): void;
  start(): void;
  back(): void;
}

export function partyScreen(model: PartyModel, actions: PartyActions): Screen {
  const names = h(
    'div',
    { class: 'ew-names' },
    ...model.names.slice(0, model.players).map((name, index) => {
      const input = h('input', {
        type: 'text',
        value: name,
        maxlength: 12,
        'aria-label': `Player ${index + 1}’s name`,
        'data-testid': `ew-party-name-${index}`,
        autocomplete: 'off',
        spellcheck: 'false',
      });
      input.addEventListener('change', () => actions.name(index, input.value));
      return h(
        'label',
        { class: 'ew-name' },
        h('span', {
          class: 'ew-name__swatch',
          style: `background:${model.colours[index]}`,
          'aria-hidden': 'true',
        }),
        h('span', { class: 'ew-name__seat' }, `Podium ${index + 1}`),
        input,
      );
    }),
  );
  const screen = page('Party', 'ew-party', actions.back, [
    h(
      'div',
      { class: 'ew-split ew-split--even' },
      h(
        'div',
        {},
        choiceGroup(
          'Players',
          'ew-players',
          [2, 3, 4].map((value) => ({ value: value as 2 | 3 | 4, label: String(value) })),
          model.players,
          actions.players,
        ),
        names,
      ),
      h(
        'div',
        { class: 'ew-split__side' },
        choiceGroup(
          'Answers',
          'ew-party-mode',
          [
            { value: 'choice' as AnswerMode, label: 'Multiple choice', detail: '60 points' },
            { value: 'typed' as AnswerMode, label: 'Typed', detail: '100 points' },
          ],
          model.mode,
          actions.mode,
        ),
        choiceGroup(
          'Questions each',
          'ew-rounds',
          [3, 5, 8].map((value) => ({ value: value as 3 | 5 | 8, label: String(value) })),
          model.rounds,
          actions.rounds,
        ),
        h(
          'p',
          { class: 'ew-note' },
          'A question asked the other way round is worth 20 more. Points are scores only.',
        ),
      ),
    ),
    shelfPicker(model.shelves, new Set(model.chosen), actions.shelves),
    primary('Start the party', 'Enter', actions.start, 'ew-party-start'),
  ]);
  enterStarts(screen.element, actions.start);
  return screen;
}

// —— Daily Ten ——

export interface DailyModel {
  number: number;
  dateLabel: string;
  played: {
    rights: number;
    reversedRights: number;
    time: string;
    cells: readonly ('typed' | 'choice' | 'wrong')[];
  } | null;
  days: number;
}

export interface DailyActions {
  play(): void;
  share(): void;
  back(): void;
}

export function dailyCells(cells: readonly ('typed' | 'choice' | 'wrong')[]): HTMLElement {
  const words = { typed: 'typed right', choice: 'chosen right', wrong: 'missed' };
  return h(
    'ol',
    { class: 'ew-cells', 'aria-label': 'Your ten answers' },
    ...cells.map((cell, i) =>
      h(
        'li',
        { class: `ew-cell is-${cell}`, 'aria-label': `${i + 1}: ${words[cell]}` },
        cell === 'wrong' ? '✗' : '✓',
      ),
    ),
  );
}

export function dailyScreen(model: DailyModel, actions: DailyActions): Screen {
  const body = model.played
    ? [
        h(
          'p',
          { class: 'ew-lead' },
          `You played today’s ten: ${model.played.rights} of 10 right in ${model.played.time}.`,
        ),
        dailyCells(model.played.cells),
        h(
          'p',
          { class: 'ew-note' },
          'Green squares were typed, yellow ones chosen from four. A new ten arrives tomorrow.',
        ),
        h('div', { class: 'ew-actions' }, primary('Share', 'S', actions.share, 'ew-daily-share')),
      ]
    : [
        h(
          'p',
          { class: 'ew-lead' },
          'Ten questions from across the shelf, the same for everyone today.',
        ),
        h(
          'ul',
          { class: 'ew-facts' },
          h(
            'li',
            {},
            'Type the answer for a green square, or press Enter on an empty answer for four choices and a yellow one.',
          ),
          h('li', {}, 'Some are asked the other way round. Your time is kept for the share line.'),
          h('li', {}, 'You get one go a day.'),
        ),
        h(
          'div',
          { class: 'ew-actions' },
          primary('Play today’s ten', 'Enter', actions.play, 'ew-daily-play'),
        ),
      ];
  const screen = page(`Daily Ten #${model.number}`, 'ew-daily', actions.back, [
    h('p', { class: 'ew-kicker' }, model.dateLabel),
    ...body,
    model.days > 0 ? h('p', { class: 'ew-note' }, `Days played: ${model.days}.`) : null,
  ]);
  if (!model.played) enterStarts(screen.element, actions.play);
  return screen;
}

// —— How to play ——

export function helpScreen(back: () => void): Screen {
  const row = (keys: string, what: string) =>
    h('tr', {}, h('th', { scope: 'row' }, keys), h('td', {}, what));
  return page('How to play', 'ew-help', back, [
    h(
      'div',
      { class: 'ew-split ew-split--even' },
      h(
        'div',
        { class: 'ew-prose' },
        h(
          'p',
          {},
          'Every subject is a table of categories: a country, its capital and its flag; an element, its symbol and its number. Pick any two and the board asks from one, you answer with the other. Then flip it and go the other way.',
        ),
        h(
          'p',
          {},
          'Typed answers forgive what does not matter: capitals, accents, spacing, punctuation and, on longer answers, one slip of the keys. Every accepted spelling counts (Vienna or Wien). An answer that belongs to a different question is never forgiven.',
        ),
        h(
          'ul',
          { class: 'ew-facts' },
          h(
            'li',
            {},
            h('b', {}, 'Classic: '),
            'twenty questions on one subject, scored like the original: rights, wrongs, extra guesses.',
          ),
          h(
            'li',
            {},
            h('b', {}, 'Learn: '),
            'what you miss comes back sooner, what you know waits longer; the mastery wall fills.',
          ),
          h(
            'li',
            {},
            h('b', {}, 'Blitz: '),
            'sixty seconds of mixed subjects with a combo for streaks.',
          ),
          h('li', {}, h('b', {}, 'Party: '), 'two to four players take turns at the podiums.'),
          h('li', {}, h('b', {}, 'Daily Ten: '), 'the same ten questions for everyone today.'),
        ),
      ),
      h(
        'table',
        { class: 'ew-keys' },
        h('caption', {}, 'Keys'),
        h(
          'tbody',
          {},
          row('Enter', 'Answer'),
          row(
            'Enter on empty',
            'Show the answer (Classic, Learn) or four choices (Blitz, Party, Daily)',
          ),
          row('1 – 4', 'Choose an answer'),
          row('↑ or ↓ (F when not typing)', 'Flip the board: ask the other way round'),
          row('Esc', 'Pause, or back to the game menu from a page'),
          row('R · H', 'On a results card: play again · back to the Hall'),
        ),
      ),
    ),
  ]);
}

// —— Settings ——

export interface SettingsModel {
  answerMode: AnswerMode;
  chatter: 'full' | 'quiet';
}

export interface SettingsActions {
  answerMode(mode: AnswerMode): void;
  chatter(chatter: 'full' | 'quiet'): void;
  hallSettings(): void;
  forget(): void;
  back(): void;
}

export function settingsScreen(model: SettingsModel, actions: SettingsActions): Screen {
  return page('Settings', 'ew-settings', actions.back, [
    choiceGroup(
      'Answers in Classic and Learn',
      'ew-setting-mode',
      [
        {
          value: 'typed' as AnswerMode,
          label: 'Typed',
          detail: 'Forgiving patterns, the original way',
        },
        {
          value: 'choice' as AnswerMode,
          label: 'Multiple choice',
          detail: 'Four options, quicker',
        },
      ],
      model.answerMode,
      actions.answerMode,
    ),
    choiceGroup(
      'Ray’s chatter',
      'ew-setting-chatter',
      [
        { value: 'full' as const, label: 'After every answer', detail: 'Ray has something to say' },
        {
          value: 'quiet' as const,
          label: 'Big moments only',
          detail: 'Streaks, slips forgiven, wrong answers',
        },
      ],
      model.chatter,
      actions.chatter,
    ),
    h(
      'div',
      { class: 'ew-actions' },
      h(
        'button',
        {
          type: 'button',
          class: 'ew-button',
          onclick: actions.hallSettings,
          'data-testid': 'ew-hall-settings',
        },
        'Sound, motion and appearance…',
      ),
      h(
        'button',
        {
          type: 'button',
          class: 'ew-button ew-button--quiet',
          onclick: actions.forget,
          'data-testid': 'ew-forget',
        },
        'Forget my Either Way data…',
      ),
    ),
  ]);
}

// —— results ——

export interface ResultsAction {
  id: string;
  label: string;
  key?: string;
  primary?: boolean;
  run(): void;
}

export interface ResultsModel {
  kicker: string;
  title: string;
  story: string;
  figure: { value: string; label: string };
  stats: readonly { label: string; value: string }[];
  footnotes: readonly string[];
  actions: readonly ResultsAction[];
  extra?: HTMLElement;
}

export function resultsScreen(model: ResultsModel, back: () => void): Screen {
  const heading = h(
    'h2',
    { class: 'ew-results__title', id: 'ew-results-title', tabindex: '-1' },
    model.title,
  );
  const element = h(
    'section',
    {
      class: 'ew-panel ew-results',
      'aria-labelledby': 'ew-results-title',
      'data-testid': 'ew-results',
    },
    h(
      'div',
      { class: 'ew-results__head' },
      h(
        'div',
        {},
        h('p', { class: 'ew-kicker' }, model.kicker),
        heading,
        h('p', { class: 'ew-results__story' }, model.story),
      ),
      h(
        'div',
        { class: 'ew-results__figure' },
        h('b', {}, model.figure.value),
        h('span', {}, model.figure.label),
      ),
    ),
    h(
      'dl',
      { class: 'ew-stats' },
      ...model.stats.map((stat) =>
        h('div', { class: 'ew-stat' }, h('dt', {}, stat.label), h('dd', {}, stat.value)),
      ),
    ),
    model.extra ?? null,
    model.footnotes.length > 0
      ? h('ul', { class: 'ew-footnotes' }, ...model.footnotes.map((note) => h('li', {}, note)))
      : null,
    h(
      'div',
      { class: 'ew-actions' },
      ...model.actions.map((action) =>
        h(
          'button',
          {
            type: 'button',
            class: `ew-button${action.primary ? ' ew-button--primary' : ' ew-button--quiet'}`,
            onclick: action.run,
            'aria-keyshortcuts': action.key,
            'data-testid': `ew-results-${action.id}`,
          },
          action.label,
          action.key ? key(action.key) : null,
        ),
      ),
    ),
  );
  const shownAt = performance.now();
  element.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      back();
      return;
    }
    // Keys still held from the last answer must not land on the card.
    if (performance.now() - shownAt < 600) return;
    const action = model.actions.find((a) => a.key?.toLowerCase() === event.key.toLowerCase());
    if (!action) return;
    event.preventDefault();
    event.stopPropagation();
    action.run();
  });
  return { element, focus: () => heading.focus({ preventScroll: true }) };
}
