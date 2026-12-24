import type { Level } from '../engine/ai/minds';
import { LEVELS } from '../engine/ai/minds';
import type { Lesson } from '../engine/lessons/types';
import { MATCH_LENGTHS, type MatchLength } from '../engine/match';
import { OPPONENTS } from '../play/seats';
import { h } from '../ui/dom';
import type { Prefs } from './saves';

/**
 * The game menu and its pages, drawn in HTML on a card over the table: the menu itself (the
 * Hall's "← Back to the Hall" sits beside it), the match set-up, the lesson list, the Daily
 * Position's page, How to play and Settings. Every item has a letter key; Escape on a page
 * comes back to the menu.
 */

export interface Screen {
  readonly element: HTMLElement;
  readonly isTitle?: boolean;
  focus(): void;
}

type Item = {
  label: string;
  line: string;
  key: string;
  testid: string;
  run: () => void;
  lead?: boolean;
};

function menuItem(item: Item): HTMLButtonElement {
  return h(
    'button',
    {
      type: 'button',
      class: `hw-menu__item${item.lead ? ' is-lead' : ''}`,
      'data-testid': item.testid,
      'data-key': item.key.toLowerCase(),
      onclick: item.run,
    },
    h('span', { class: 'hw-menu__label' }, item.label),
    h('span', { class: 'hw-menu__line' }, item.line),
    h('span', { class: 'hw-key' }, item.key),
  );
}

/** Letter keys pick items; Escape goes back when the page has somewhere to go back to. */
function page(element: HTMLElement, back: (() => void) | null, isTitle = false): Screen {
  element.addEventListener('keydown', (event) => {
    // Escape goes first: a radio or switch has focus on most pages and must not swallow it.
    if (event.key === 'Escape' && back) {
      event.preventDefault();
      event.stopPropagation();
      back();
      return;
    }
    const target = event.target as HTMLElement;
    if (target.closest('input, select')) return;
    if (event.ctrlKey || event.metaKey || event.altKey || event.key.length !== 1) return;
    const item = element.querySelector<HTMLButtonElement>(
      `[data-key="${event.key.toLowerCase()}"]`,
    );
    if (item) {
      event.preventDefault();
      item.click();
    }
  });
  return {
    element,
    isTitle,
    focus: () => {
      // The suggested item first (the next lesson, Play); otherwise the first control.
      const lead = element.querySelector<HTMLElement>('.is-lead');
      (lead ?? element.querySelector<HTMLElement>('button, [tabindex]'))?.focus({
        preventScroll: true,
      });
    },
  };
}

function backButton(back: () => void): HTMLButtonElement {
  return h(
    'button',
    { type: 'button', class: 'hw-link', 'data-testid': 'hw-page-back', onclick: back },
    '← Game menu',
    h('span', { class: 'hw-key' }, 'Esc'),
  );
}

export interface TitleModel {
  readonly continueLine: string | null;
  readonly matchLine: string;
  readonly learnLine: string;
  readonly dailyNumber: number;
  readonly dailyLine: string;
  readonly recordLine: string;
}

export interface TitleActions {
  continueMatch(): void;
  match(): void;
  learn(): void;
  daily(): void;
  table(): void;
  classic(): void;
  help(): void;
  settings(): void;
}

export function titleScreen(model: TitleModel, actions: TitleActions): Screen {
  const items: Item[] = [];
  if (model.continueLine)
    items.push({
      label: 'Continue',
      line: model.continueLine,
      key: 'C',
      testid: 'hw-menu-continue',
      run: actions.continueMatch,
      lead: true,
    });
  items.push(
    {
      label: 'Match',
      line: model.matchLine,
      key: 'M',
      testid: 'hw-menu-match',
      run: actions.match,
      lead: !model.continueLine,
    },
    {
      label: 'Learn',
      line: model.learnLine,
      key: 'L',
      testid: 'hw-menu-learn',
      run: actions.learn,
    },
    {
      label: `Daily Position #${model.dailyNumber}`,
      line: model.dailyLine,
      key: 'D',
      testid: 'hw-menu-daily',
      run: actions.daily,
    },
    {
      label: 'Table for two',
      line: 'Two players, one board; the gamekeeper checks every move',
      key: 'T',
      testid: 'hw-menu-table',
      run: actions.table,
    },
    {
      label: 'Classic notation',
      line: 'Beat the 1980 program typing moves only, as in 1980',
      key: 'K',
      testid: 'hw-menu-classic',
      run: actions.classic,
    },
  );
  const element = h(
    'section',
    {
      class: 'hw-screen hw-title',
      'data-testid': 'hw-title',
      'aria-labelledby': 'hw-title-heading',
    },
    h('h1', { id: 'hw-title-heading', class: 'hw-title__name' }, 'Homeward'),
    h('p', { class: 'hw-title__tagline' }, 'Race your fifteen home. Learn every trick on the way.'),
    h('nav', { class: 'hw-menu', 'aria-label': 'Game menu' }, ...items.map(menuItem)),
    h(
      'div',
      { class: 'hw-title__foot' },
      h('p', { class: 'hw-title__record' }, model.recordLine),
      h(
        'div',
        { class: 'hw-title__small' },
        h(
          'button',
          {
            type: 'button',
            class: 'hw-link',
            'data-key': '?',
            'data-testid': 'hw-menu-help',
            onclick: actions.help,
          },
          'How to play',
          h('span', { class: 'hw-key' }, '?'),
        ),
        h(
          'button',
          {
            type: 'button',
            class: 'hw-link',
            'data-key': 's',
            'data-testid': 'hw-menu-settings',
            onclick: actions.settings,
          },
          'Settings',
          h('span', { class: 'hw-key' }, 'S'),
        ),
      ),
    ),
  );
  return page(element, null, true);
}

// —— Match set-up ——

export interface MatchActions {
  change(patch: Partial<Prefs>): void;
  start(): void;
  back(): void;
}

function choiceRow<T extends string | number>(
  legend: string,
  name: string,
  options: readonly { value: T; label: string; line?: string }[],
  current: T,
  pick: (value: T) => void,
): HTMLElement {
  return h(
    'fieldset',
    { class: 'hw-choices' },
    h('legend', {}, legend),
    ...options.map((option) => {
      const id = `hw-${name}-${option.value}`;
      const input = h('input', {
        type: 'radio',
        name,
        id,
        value: String(option.value),
        checked: option.value === current,
      });
      input.addEventListener('change', () => pick(option.value));
      return h(
        'label',
        { class: 'hw-choice', for: id, 'data-testid': id },
        input,
        h('span', { class: 'hw-choice__label' }, option.label),
        option.line ? h('span', { class: 'hw-choice__line' }, option.line) : null,
      );
    }),
  );
}

function toggle(
  label: string,
  line: string,
  on: boolean,
  flip: (on: boolean) => void,
  testid: string,
  disabled = false,
): HTMLElement {
  const input = h('input', {
    type: 'checkbox',
    role: 'switch',
    checked: on,
    disabled,
    'data-testid': testid,
  });
  input.addEventListener('change', () => flip(input.checked));
  return h(
    'label',
    { class: 'hw-toggle' },
    input,
    h('span', { class: 'hw-toggle__label' }, label),
    h('span', { class: 'hw-toggle__line' }, line),
  );
}

export function matchScreen(prefs: Prefs, actions: MatchActions): Screen {
  const element = h(
    'section',
    {
      class: 'hw-screen hw-page',
      'data-testid': 'hw-match-setup',
      'aria-labelledby': 'hw-match-heading',
    },
    backButton(actions.back),
    h('h1', { id: 'hw-match-heading', class: 'hw-page__title' }, 'A match'),
    choiceRow<Level>(
      'Opponent',
      'opponent',
      LEVELS.map((level) => ({
        value: level,
        label: OPPONENTS[level].name,
        line: OPPONENTS[level].blurb,
      })),
      prefs.opponent,
      (opponent) => actions.change({ opponent }),
    ),
    choiceRow<MatchLength>(
      'Play to',
      'length',
      MATCH_LENGTHS.map((length) => ({
        value: length,
        label: length === 1 ? '1 point' : `${length} points`,
      })),
      prefs.length,
      (length) => actions.change({ length }),
    ),
    h(
      'div',
      { class: 'hw-toggles' },
      toggle(
        'Cube',
        'Double the points a game is worth; Crawford rule in matches',
        prefs.cube && prefs.length > 1,
        (cube) => actions.change({ cube }),
        'hw-toggle-cube',
        prefs.length === 1,
      ),
      toggle(
        'Coach',
        'Notes on every move, and hints on H',
        prefs.coach && !prefs.ranked,
        (coach) => actions.change({ coach }),
        'hw-toggle-coach',
        prefs.ranked,
      ),
      toggle(
        'Ranked',
        'No coach, no hints: a win counts for a little more',
        prefs.ranked,
        (ranked) => actions.change({ ranked }),
        'hw-toggle-ranked',
      ),
    ),
    h(
      'button',
      {
        type: 'button',
        class: 'hw-button hw-button--primary hw-page__go',
        'data-key': 'p',
        'data-testid': 'hw-match-start',
        onclick: actions.start,
      },
      'Play',
      h('span', { class: 'hw-key' }, 'P'),
    ),
  );
  return page(element, actions.back);
}

// —— Learn ——

export function learnScreen(
  lessons: readonly Lesson[],
  done: readonly string[],
  actions: { open(lesson: Lesson): void; back(): void },
): Screen {
  const next = lessons.find((lesson) => !done.includes(lesson.id));
  const element = h(
    'section',
    {
      class: 'hw-screen hw-page hw-page--wide',
      'data-testid': 'hw-learn',
      'aria-labelledby': 'hw-learn-heading',
    },
    backButton(actions.back),
    h('h1', { id: 'hw-learn-heading', class: 'hw-page__title' }, 'Learn'),
    h(
      'p',
      { class: 'hw-page__lead' },
      `Nine short lessons on the real board, with a teacher at your elbow. ${done.length} of ${lessons.length} done.`,
    ),
    h(
      'ol',
      { class: 'hw-lessons' },
      ...lessons.map((lesson) =>
        h(
          'li',
          {},
          h(
            'button',
            {
              type: 'button',
              class: `hw-lesson${lesson === next ? ' is-lead' : ''}${done.includes(lesson.id) ? ' is-done' : ''}`,
              'data-key': String(lesson.number),
              'data-testid': `hw-lesson-${lesson.number}`,
              onclick: () => actions.open(lesson),
            },
            h('span', { class: 'hw-lesson__number' }, String(lesson.number)),
            h('span', { class: 'hw-lesson__title' }, lesson.title),
            h('span', { class: 'hw-lesson__blurb' }, lesson.blurb),
            h('span', { class: 'hw-lesson__done' }, done.includes(lesson.id) ? 'Done' : ''),
          ),
        ),
      ),
    ),
  );
  return page(element, actions.back);
}

// —— Daily Position ——

export interface DailyModel {
  readonly number: number;
  readonly dateLabel: string;
  readonly today: string | null;
  readonly solvedDays: number;
}

export function dailyScreen(
  model: DailyModel,
  actions: { play(): void; share(): void; back(): void },
): Screen {
  const element = h(
    'section',
    {
      class: 'hw-screen hw-page',
      'data-testid': 'hw-daily',
      'aria-labelledby': 'hw-daily-heading',
    },
    backButton(actions.back),
    h('h1', { id: 'hw-daily-heading', class: 'hw-page__title' }, `Daily Position #${model.number}`),
    h('p', { class: 'hw-page__date' }, model.dateLabel),
    h(
      'p',
      { class: 'hw-page__lead' },
      'One position and one roll, the same for everyone today. Find the best move: the coach has played it out hundreds of times to be sure there is one. No hints today.',
    ),
    model.today
      ? h(
          'p',
          { class: 'hw-page__today', 'data-testid': 'hw-daily-today' },
          `Today: ${model.today}`,
        )
      : null,
    h(
      'p',
      { class: 'hw-page__small' },
      `Solved on ${model.solvedDays} ${model.solvedDays === 1 ? 'day' : 'days'} so far.`,
    ),
    h(
      'div',
      { class: 'hw-page__row' },
      h(
        'button',
        {
          type: 'button',
          class: 'hw-button hw-button--primary',
          'data-key': 'p',
          'data-testid': 'hw-daily-play',
          onclick: actions.play,
        },
        model.today ? 'Look again' : 'Play',
        h('span', { class: 'hw-key' }, 'P'),
      ),
      model.today
        ? h(
            'button',
            {
              type: 'button',
              class: 'hw-button',
              'data-key': 's',
              'data-testid': 'hw-daily-share',
              onclick: actions.share,
            },
            'Share',
            h('span', { class: 'hw-key' }, 'S'),
          )
        : null,
    ),
  );
  return page(element, actions.back);
}

// —— How to play and Settings ——

const CONTROLS: readonly [string, string][] = [
  [
    'Click or drag a checker',
    'Pick it up; its legal places light up with the die that takes it there',
  ],
  ['Double-click a checker', 'Move it by its biggest die'],
  ['Arrow keys', 'Walk the cursor over the points'],
  ['Enter', 'Pick up or put down at the cursor; Confirm the turn'],
  ['1–6', 'Move the checker in hand by that die'],
  ['B / O', 'Pick up from the bar / bear the checker in hand off'],
  ['Space', 'Roll'],
  ['D', 'Offer the cube (before you roll)'],
  ['T / P', 'Take or pass the cube'],
  ['Z', 'Undo the last move of this turn'],
  ['H', 'What would the coach do?'],
  ['N', 'Type a move in the 1980 notation: 13-8, 13/5, 13/34, b, h'],
  ['Esc', 'Pause'],
];

export function helpScreen(back: () => void): Screen {
  const element = h(
    'section',
    {
      class: 'hw-screen hw-page hw-page--wide',
      'data-testid': 'hw-help',
      'aria-labelledby': 'hw-help-heading',
    },
    backButton(back),
    h('h1', { id: 'hw-help-heading', class: 'hw-page__title' }, 'How to play'),
    h(
      'div',
      { class: 'hw-help' },
      h(
        'div',
        {},
        h('h2', {}, 'The race'),
        h(
          'p',
          {},
          'You and your rival each have fifteen checkers racing round the board in opposite directions. Roll two dice and move by each number. Bring all fifteen into your home board, then bear them off. First to bear off all fifteen wins.',
        ),
        h('h2', {}, 'Hitting'),
        h(
          'p',
          {},
          'A point with two or more of your rival’s checkers is closed. A lone checker is a blot: land on it and it goes to the bar, and must come back in from the start before its side may move anything else.',
        ),
        h('h2', {}, 'Winning big'),
        h(
          'p',
          {},
          'Win before your rival bears any checker off and it is a gammon, worth 2. If they still have one on the bar or in your home board, a backgammon, worth 3. The cube doubles what a game is worth in the match.',
        ),
      ),
      h(
        'table',
        { class: 'hw-controls' },
        h('caption', {}, 'Controls'),
        h(
          'tbody',
          {},
          ...CONTROLS.map(([key, what]) =>
            h('tr', {}, h('th', { scope: 'row' }, key), h('td', {}, what)),
          ),
        ),
      ),
    ),
  );
  return page(element, back);
}

export function settingsScreen(
  prefs: Prefs,
  actions: {
    change(patch: Partial<Prefs>): void;
    hallSettings(): void;
    forget(): void;
    back(): void;
  },
): Screen {
  const element = h(
    'section',
    {
      class: 'hw-screen hw-page',
      'data-testid': 'hw-settings',
      'aria-labelledby': 'hw-settings-heading',
    },
    backButton(actions.back),
    h('h1', { id: 'hw-settings-heading', class: 'hw-page__title' }, 'Settings'),
    h(
      'div',
      { class: 'hw-toggles' },
      toggle(
        'Coach',
        'Notes on every move, and “What would the coach do?”',
        prefs.coach,
        (coach) => actions.change({ coach }),
        'hw-setting-coach',
      ),
      toggle(
        'Cube in matches',
        'Off plays every game for its plain value',
        prefs.cube,
        (cube) => actions.change({ cube }),
        'hw-setting-cube',
      ),
    ),
    h(
      'div',
      { class: 'hw-page__row' },
      h(
        'button',
        {
          type: 'button',
          class: 'hw-button',
          'data-testid': 'hw-settings-hall',
          onclick: actions.hallSettings,
        },
        'Sound, looks and motion',
      ),
      h(
        'button',
        {
          type: 'button',
          class: 'hw-button',
          'data-testid': 'hw-settings-forget',
          onclick: actions.forget,
        },
        'Forget Homeward’s data',
      ),
    ),
  );
  return page(element, actions.back);
}
