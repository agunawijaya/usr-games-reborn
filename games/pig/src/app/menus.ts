import type { Character } from '../engine/dice/players';
import type { Target, Variant } from '../engine/dice/rules';
import { suspect } from '../engine/gossip/cast';
import { DIALECTS, type Dialect } from '../engine/latin/pigout';
import type { Album } from '../modes/album';
import { h } from '../ui/dom';
import type { DrillPaceChoice, GameChoice, GossipPace, Prefs, Records } from './saves';

/**
 * The screens around play: the game menu with its switch between the two games, and the pages
 * it opens. Each is a plain element over the farm with its buttons wired to the app's actions.
 * Letters press buttons (E for Eavesdrop and so on); Escape on a page returns to the game menu,
 * and on the game menu the Hall takes it back to the Hall.
 */

export interface Screen {
  element: HTMLElement;
  /** The game menu: the Hall shows only "Back to the Hall" there, and Escape leaves. */
  isTitle?: boolean;
  focus(): void;
}

export const DIALECT_NAMES: Readonly<Record<Dialect, string>> = {
  berkeley: 'Berkeley',
  yay: '-yay',
  hay: '-hay',
};

const DIALECT_BLURBS: Readonly<Record<Dialect, string>> = {
  berkeley: 'The 1993 filter exactly: pig → igpay, apple → appleway, yellow → yelloway.',
  yay: 'The playground way: pig → igpay, apple → appleyay.',
  hay: 'Another playground way: pig → igpay, apple → applehay.',
};

export const VARIANT_NAMES: Readonly<Record<Variant, string>> = {
  standard: 'Pig',
  'two-dice': 'Two-dice Pig',
  'big-pig': 'Big Pig',
};

const VARIANT_BLURBS: Readonly<Record<Variant, string>> = {
  standard: 'One die. Roll as often as you dare; a 1 loses the turn’s points.',
  'two-dice': 'Two dice. A single 1 loses the turn; double 1s lose your whole score.',
  'big-pig': 'Two dice. A single 1 loses the turn; doubles count double, double 1s add 25.',
};

export const CHARACTER_NAMES: Readonly<Record<Character, string>> = {
  hen: 'Henrietta',
  goat: 'Gruff',
  cow: 'Clover',
  fox: 'Rusty',
};

const CHARACTER_BLURBS: Readonly<Record<Character, string>> = {
  hen: 'The hen. Careful: banks early and gets nervous near the end.',
  goat: 'The goat. Reckless: one more roll, always one more roll.',
  cow: 'The cow. Steady: holds at about twenty, like the old advice.',
  fox: 'The fox. Clever: plays the score, but sometimes misreads it.',
};

function menuItem(
  label: string,
  detail: string,
  key: string,
  run: () => void,
  testid: string,
  primary = false,
): HTMLButtonElement {
  return h(
    'button',
    {
      type: 'button',
      class: `ok-menu__item${primary ? ' is-primary' : ''}`,
      'data-testid': testid,
      'aria-keyshortcuts': key,
      onclick: run,
    },
    h('span', { class: 'ok-menu__label' }, label),
    h('span', { class: 'ok-menu__detail' }, detail),
    h('kbd', { class: 'ok-key' }, key),
  );
}

/** Letters on a page press its buttons; Escape on a page goes back to the game menu. */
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
    if ((event.target as HTMLElement).closest('input[type="text"], textarea, select')) return;
    const key = event.key.length === 1 ? event.key.toUpperCase() : event.key;
    const target = element.querySelector<HTMLButtonElement>(
      `button[aria-keyshortcuts="${CSS.escape(key)}"]`,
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
  ...body: (HTMLElement | null)[]
): Screen {
  return pageWith(title, testid, back, null, ...body);
}

/** A page with an extra button in its header, beside "Game menu" (a Start that is always in view). */
function pageWith(
  title: string,
  testid: string,
  back: () => void,
  action: HTMLElement | null,
  ...body: (HTMLElement | null)[]
): Screen {
  const heading = h(
    'h2',
    { class: 'ok-page__title', id: `${testid}-title`, tabindex: '-1' },
    title,
  );
  const element = withKeys(
    h(
      'section',
      { class: 'ok-panel ok-page', 'aria-labelledby': `${testid}-title`, 'data-testid': testid },
      h(
        'header',
        { class: 'ok-page__head' },
        heading,
        h(
          'div',
          { class: 'ok-page__head-actions' },
          h(
            'button',
            {
              type: 'button',
              class: 'ok-button',
              onclick: back,
              'data-testid': `${testid}-back`,
            },
            '← Game menu',
            h('kbd', { class: 'ok-key' }, 'Esc'),
          ),
          action,
        ),
      ),
      h('div', { class: 'ok-page__body' }, ...body),
    ),
    back,
  );
  return { element, focus: () => heading.focus() };
}

// —— the game menu ——

export interface TitleModel {
  game: GameChoice;
  eavesdropLine: string;
  decodeLine: string;
  encodeLine: string;
  notesLine: string;
  gossipNumber: number;
  gossipLine: string;
  continueLine: string | null;
  newGameLine: string;
  diceNumber: number;
  diceLine: string;
  albumLine: string;
}

export interface TitleActions {
  switchGame(game: GameChoice): void;
  eavesdrop(): void;
  decode(): void;
  encode(): void;
  notes(): void;
  dailyGossip(): void;
  continueGame(): void;
  newGame(): void;
  dailyDice(): void;
  album(): void;
  help(): void;
  settings(): void;
}

export function titleScreen(model: TitleModel, actions: TitleActions): Screen {
  const tab = (game: GameChoice, label: string) =>
    h(
      'button',
      {
        type: 'button',
        role: 'tab',
        class: 'ok-switch__tab',
        'aria-selected': model.game === game ? 'true' : 'false',
        'data-testid': `ok-switch-${game}`,
        onclick: () => model.game !== game && actions.switchGame(game),
      },
      label,
    );
  const items: HTMLButtonElement[] =
    model.game === 'latin'
      ? [
          menuItem(
            'Eavesdrop',
            model.eavesdropLine,
            'E',
            actions.eavesdrop,
            'ok-menu-eavesdrop',
            true,
          ),
          menuItem('Decode', model.decodeLine, 'D', actions.decode, 'ok-menu-decode'),
          menuItem('Encode', model.encodeLine, 'N', actions.encode, 'ok-menu-encode'),
          menuItem('Secret Notes', model.notesLine, 'W', actions.notes, 'ok-menu-notes'),
          menuItem(
            `Daily Gossip #${model.gossipNumber}`,
            model.gossipLine,
            'T',
            actions.dailyGossip,
            'ok-menu-daily-gossip',
          ),
        ]
      : [
          ...(model.continueLine
            ? [
                menuItem(
                  'Continue',
                  model.continueLine,
                  'C',
                  actions.continueGame,
                  'ok-menu-continue',
                  true,
                ),
              ]
            : []),
          menuItem(
            'New game',
            model.newGameLine,
            'N',
            actions.newGame,
            'ok-menu-new',
            !model.continueLine,
          ),
          menuItem(
            `Daily Dice #${model.diceNumber}`,
            model.diceLine,
            'T',
            actions.dailyDice,
            'ok-menu-daily-dice',
          ),
        ];
  const small = (label: string, key: string, run: () => void, testid: string) =>
    h(
      'button',
      {
        type: 'button',
        class: 'ok-menu__small',
        'data-testid': testid,
        'aria-keyshortcuts': key,
        onclick: run,
      },
      label,
      h('kbd', { class: 'ok-key' }, key),
    );
  const extras = h(
    'div',
    { class: 'ok-menu__row' },
    small('Farm album', 'A', actions.album, 'ok-menu-album'),
    small('How to play', '?', actions.help, 'ok-menu-help'),
    small('Settings', 'S', actions.settings, 'ok-menu-settings'),
  );
  const switchButton = h(
    'button',
    {
      type: 'button',
      class: 'ok-switch__key',
      'aria-keyshortcuts': 'G',
      'aria-label': 'Switch game',
      onclick: () => actions.switchGame(model.game === 'latin' ? 'dice' : 'latin'),
    },
    h('kbd', { class: 'ok-key' }, 'G'),
  );
  const element = withKeys(
    h(
      'section',
      {
        class: 'ok-panel ok-title',
        'aria-labelledby': 'ok-title-heading',
        'data-testid': 'ok-title',
        'data-game': model.game,
      },
      h('p', { class: 'ok-kicker' }, 'Pig Latin, from the Berkeley games'),
      h('h1', { class: 'ok-title__logo', id: 'ok-title-heading' }, 'Oinkway'),
      h('p', { class: 'ok-title__tagline' }, 'Ellohay! Can you speak pig?'),
      h(
        'div',
        { class: 'ok-switch' },
        h(
          'div',
          { class: 'ok-switch__tabs', role: 'tablist', 'aria-label': 'Which game' },
          tab('latin', 'Pig Latin'),
          tab('dice', 'Pig, the dice game'),
        ),
        switchButton,
      ),
      h('nav', { class: 'ok-menu', 'aria-label': 'Game menu' }, ...items, extras),
      h('p', { class: 'ok-title__album' }, model.albumLine),
    ),
  );
  return { element, isTitle: true, focus: () => items[0]!.focus() };
}

// —— choices ——

function choice(
  name: string,
  value: string,
  label: string,
  detail: string,
  checked: boolean,
  onchange: () => void,
  type: 'radio' | 'checkbox' = 'radio',
  disabled = false,
): HTMLLabelElement {
  return h(
    'label',
    { class: `ok-choice${disabled ? ' is-disabled' : ''}` },
    h('input', {
      type,
      name,
      value,
      checked,
      disabled,
      onchange,
      'data-testid': `ok-choice-${name}-${value}`,
    }),
    h('span', { class: 'ok-choice__text' }, h('strong', {}, label), h('span', {}, detail)),
  );
}

function group(legend: string, ...choices: HTMLElement[]): HTMLFieldSetElement {
  return h('fieldset', { class: 'ok-group' }, h('legend', {}, legend), ...choices);
}

function toggle(
  label: string,
  detail: string,
  checked: boolean,
  onchange: (on: boolean) => void,
  testid: string,
): HTMLLabelElement {
  const input = h('input', { type: 'checkbox', checked, 'data-testid': testid });
  input.addEventListener('change', () => onchange(input.checked));
  return h(
    'label',
    { class: 'ok-choice ok-choice--toggle' },
    input,
    h('span', { class: 'ok-choice__text' }, h('strong', {}, label), h('span', {}, detail)),
  );
}

function dialectGroup(prefs: Prefs, change: (patch: Partial<Prefs>) => void): HTMLFieldSetElement {
  return group(
    'Dialect',
    ...DIALECTS.map((dialect) =>
      choice(
        'dialect',
        dialect,
        DIALECT_NAMES[dialect],
        DIALECT_BLURBS[dialect],
        prefs.dialect === dialect,
        () => change({ dialect }),
      ),
    ),
  );
}

// —— Decode and Encode: choose the pace ——

export interface DrillActions {
  change(patch: Partial<Prefs>): void;
  start(pace: DrillPaceChoice): void;
  back(): void;
}

export function drillScreen(
  kind: 'decode' | 'encode',
  prefs: Prefs,
  records: Records,
  actions: DrillActions,
): Screen {
  const best = records.bestRush[kind];
  const what =
    kind === 'decode'
      ? 'A word in Pig Latin appears on the sign. Type the English.'
      : 'An English word appears on the sign. Type it in Pig Latin.';
  const start = (pace: DrillPaceChoice, label: string, detail: string, key: string) =>
    h(
      'button',
      {
        type: 'button',
        class: `ok-start${prefs.drillPace === pace ? ' is-primary' : ''}`,
        'aria-keyshortcuts': key,
        'data-testid': `ok-start-${pace}`,
        onclick: () => actions.start(pace),
      },
      h('strong', {}, label),
      h('span', {}, detail),
      h('kbd', { class: 'ok-key' }, key),
    );
  return page(
    kind === 'decode' ? 'Decode' : 'Encode',
    `ok-${kind}`,
    actions.back,
    h(
      'p',
      { class: 'ok-lead' },
      what,
      ' The words get trickier as you go: clusters, “qu”, “y” and capitals.',
    ),
    h(
      'div',
      { class: 'ok-starts' },
      start('calm', 'Calm', 'Ten words, no clock. Take your time.', 'C'),
      start(
        'rush',
        'Rush',
        `As many as you can in 90 seconds.${best > 0 ? ` Your best: ${best}.` : ''}`,
        'R',
      ),
    ),
    dialectGroup(prefs, actions.change),
  );
}

// —— a new dice game ——

export interface NewGameActions {
  change(patch: Partial<Prefs>): void;
  start(): void;
  back(): void;
}

export function newGameScreen(prefs: Prefs, actions: NewGameActions): Screen {
  const seatsLeft = 3 - prefs.opponents.length - prefs.extraHumans;
  const toggleOpponent = (character: Character) => {
    const chosen = prefs.opponents.includes(character);
    const opponents = chosen
      ? prefs.opponents.filter((c) => c !== character)
      : [...prefs.opponents, character];
    if (opponents.length === 0) return actions.change({});
    actions.change({ opponents });
  };
  const startButton = h(
    'button',
    {
      type: 'button',
      class: 'ok-button ok-button--go',
      'data-testid': 'ok-new-start',
      'aria-keyshortcuts': 'Enter',
      onclick: actions.start,
    },
    'Start the game',
    h('kbd', { class: 'ok-key' }, 'Enter'),
  );
  const screen = pageWith(
    'A game of Pig',
    'ok-new',
    actions.back,
    startButton,
    group(
      'Rules',
      ...(['standard', 'two-dice', 'big-pig'] as const).map((variant) =>
        choice(
          'variant',
          variant,
          VARIANT_NAMES[variant],
          VARIANT_BLURBS[variant],
          prefs.variant === variant,
          () => actions.change({ variant }),
        ),
      ),
    ),
    group(
      'Play to, and help',
      ...([50, 100] as const).map((target: Target) =>
        choice(
          'target',
          String(target),
          String(target),
          target === 50 ? 'A quick game' : 'The classic game',
          prefs.target === target,
          () => actions.change({ target }),
        ),
      ),
      toggle(
        'The Coach',
        'The chance the next roll ends your turn, and when to hold.',
        prefs.coach,
        (coach) => actions.change({ coach }),
        'ok-new-coach',
      ),
    ),
    group(
      'Who plays (one to three farm animals)',
      ...(['hen', 'goat', 'cow', 'fox'] as const).map((character) => {
        const chosen = prefs.opponents.includes(character);
        return choice(
          'opponent',
          character,
          CHARACTER_NAMES[character],
          CHARACTER_BLURBS[character],
          chosen,
          () => toggleOpponent(character),
          'checkbox',
          !chosen && seatsLeft <= 0,
        );
      }),
      toggle(
        'A friend plays Truffle',
        'Pass the keyboard: Truffle takes a turn at the trough too.',
        prefs.extraHumans > 0,
        (on) => actions.change({ extraHumans: on ? 1 : 0 }),
        'ok-new-friend',
      ),
    ),
  );
  screen.element.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !(event.target as HTMLElement).closest('button')) {
      event.preventDefault();
      actions.start();
    }
  });
  return screen;
}

// —— settings ——

export interface SettingsActions {
  change(patch: Partial<Prefs>): void;
  hallSettings(): void;
  forget(): void;
  back(): void;
}

export function settingsScreen(prefs: Prefs, actions: SettingsActions): Screen {
  return page(
    'Settings',
    'ok-settings',
    actions.back,
    group(
      'Game',
      choice(
        'game',
        'latin',
        'Pig Latin',
        'Eavesdrop, Decode, Encode and Secret Notes.',
        prefs.game === 'latin',
        () => actions.change({ game: 'latin' }),
      ),
      choice(
        'game',
        'dice',
        'Pig, the dice game',
        'Push your luck at the feed trough.',
        prefs.game === 'dice',
        () => actions.change({ game: 'dice' }),
      ),
    ),
    dialectGroup(prefs, actions.change),
    group(
      'Gossip pace',
      ...(
        [
          ['gentle', 'Gentle', 'The whispers speed up a little each round.'],
          ['lively', 'Lively', 'The whispers speed up a lot: the farmer cannot keep up.'],
        ] as const
      ).map(([pace, label, detail]) =>
        choice('gossip', pace, label, detail, prefs.gossipPace === pace, () =>
          actions.change({ gossipPace: pace as GossipPace }),
        ),
      ),
    ),
    group(
      'Dice rules',
      ...(['standard', 'two-dice', 'big-pig'] as const).map((variant) =>
        choice(
          'rules',
          variant,
          VARIANT_NAMES[variant],
          VARIANT_BLURBS[variant],
          prefs.variant === variant,
          () => actions.change({ variant }),
        ),
      ),
      toggle(
        'The Coach',
        'Odds and a hint during your turns (never in the Daily).',
        prefs.coach,
        (coach) => actions.change({ coach }),
        'ok-settings-coach',
      ),
    ),
    h(
      'div',
      { class: 'ok-page__actions' },
      h(
        'button',
        {
          type: 'button',
          class: 'ok-button',
          onclick: actions.hallSettings,
          'data-testid': 'ok-settings-hall',
        },
        'Sound, motion and appearance…',
      ),
      h(
        'button',
        {
          type: 'button',
          class: 'ok-button ok-button--quiet',
          onclick: actions.forget,
          'data-testid': 'ok-settings-forget',
        },
        'Forget my data',
      ),
    ),
  );
}

// —— the farm album ——

export function albumScreen(album: Album, records: Records, back: () => void): Screen {
  const stickers = h(
    'ul',
    { class: 'ok-stickers' },
    ...DIALECTS.map((dialect) => {
      const sticker = album.stickers[dialect];
      return h(
        'li',
        {
          class: `ok-sticker${sticker.perfect ? ' is-earned' : ''}`,
          'data-testid': `ok-sticker-${dialect}`,
        },
        h('b', { 'aria-hidden': 'true' }, sticker.perfect ? '🐷' : '·'),
        h('strong', {}, DIALECT_NAMES[dialect]),
        h(
          'span',
          {},
          sticker.perfect
            ? 'Mastered: a perfect Calm round'
            : sticker.right > 0
              ? `Best Calm round: ${sticker.right} of 10`
              : 'Ten right in a Calm round earns it',
        ),
      );
    }),
  );
  const stories =
    album.stories.length === 0
      ? h('p', { class: 'ok-empty' }, 'No secrets cracked yet. Go and eavesdrop by the barn.')
      : h(
          'ul',
          { class: 'ok-stories' },
          ...album.stories
            .slice(0, 24)
            .map((story) =>
              h(
                'li',
                { class: 'ok-story' },
                h('strong', {}, story.title),
                h('span', {}, `It was ${suspect(story.culprit).name}.`),
                h(
                  'span',
                  { class: 'ok-story__score' },
                  `${story.right}/${story.of}${story.daily ? ' · Daily' : ''}`,
                ),
              ),
            ),
        );
  const facts: [string, string][] = [
    ['Words decoded', String(records.decoded)],
    ['Words encoded', String(records.encoded)],
    ['Secrets caught', String(records.secretsCaught)],
    ['Best Decode rush', String(records.bestRush.decode)],
    ['Games of Pig won', `${records.diceWins} of ${records.diceGames}`],
    ['Best turn at the trough', String(records.bestTurn)],
  ];
  return page(
    'Farm album',
    'ok-album',
    back,
    h('h3', { class: 'ok-subhead' }, 'Dialect stickers'),
    stickers,
    h('h3', { class: 'ok-subhead' }, 'Secrets cracked'),
    stories,
    h(
      'dl',
      { class: 'ok-stats' },
      ...facts.map(([label, value]) =>
        h('div', { class: 'ok-stat' }, h('dt', {}, label), h('dd', {}, value)),
      ),
    ),
  );
}

// —— the Dailies ——

export interface DailyModel {
  kind: 'gossip' | 'dice';
  number: number;
  dateLabel: string;
  /** Today's result, once played. */
  today: string | null;
  days: number;
}

export function dailyScreen(
  model: DailyModel,
  actions: { play(): void; share(): void; back(): void },
): Screen {
  const gossip = model.kind === 'gossip';
  return page(
    gossip ? `Daily Gossip #${model.number}` : `Daily Dice #${model.number}`,
    `ok-daily-${model.kind}`,
    actions.back,
    h('p', { class: 'ok-kicker' }, model.dateLabel),
    h(
      'p',
      { class: 'ok-lead' },
      gossip
        ? 'One mystery for everyone today, whispered in the Berkeley dialect over five rounds. Answer the questions and name who did it.'
        : 'The same dice for everyone today. Play Pig to 100 against Clover the cow, without the Coach.',
    ),
    model.today
      ? h('p', { class: 'ok-today', 'data-testid': 'ok-daily-today' }, `Today: ${model.today}`)
      : null,
    h(
      'div',
      { class: 'ok-page__actions' },
      h(
        'button',
        {
          type: 'button',
          class: 'ok-button ok-button--go',
          'aria-keyshortcuts': 'P',
          onclick: actions.play,
          'data-testid': 'ok-daily-play',
        },
        model.today ? 'Play again (for fun)' : 'Play',
        h('kbd', { class: 'ok-key' }, 'P'),
      ),
      model.today
        ? h(
            'button',
            {
              type: 'button',
              class: 'ok-button',
              'aria-keyshortcuts': 'S',
              onclick: actions.share,
              'data-testid': 'ok-daily-share',
            },
            'Share today’s result',
            h('kbd', { class: 'ok-key' }, 'S'),
          )
        : null,
    ),
    h(
      'p',
      { class: 'ok-note' },
      model.days > 0 ? `Days played: ${model.days}.` : 'Only your first try of the day counts.',
    ),
  );
}

// —— how to play ——

export function helpScreen(back: () => void): Screen {
  const section = (title: string, ...lines: (string | HTMLElement)[]) =>
    h(
      'section',
      { class: 'ok-help' },
      h('h3', { class: 'ok-subhead' }, title),
      ...lines.map((l) => (typeof l === 'string' ? h('p', {}, l) : l)),
    );
  const keys: [string, string][] = [
    ['E D N W T', 'Eavesdrop, Decode, Encode, Secret Notes, today’s Daily (game menu)'],
    ['G', 'Switch between Pig Latin and the dice game'],
    ['Enter', 'Answer, or go on to the next word'],
    ['1 – 4', 'Choose an answer in Eavesdrop'],
    ['A', 'Hear the gossip again (twice per game)'],
    ['Space or R', 'Roll the dice'],
    ['H', 'Hold: bank your turn total'],
    ['Esc', 'Pause, or back to the game menu from a page'],
  ];
  return page(
    'How to play',
    'ok-help',
    back,
    section(
      'Pig Latin',
      'A word that starts with a vowel keeps its letters and takes an ending: “way” in the Berkeley dialect (apple → appleway), “yay” or “hay” in the playground ones.',
      'Otherwise the letters before the first vowel hop to the end and “ay” follows: pig → igpay, string → ingstray. A “qu” travels together (queen → eenquay), and a “y” inside a word counts as a vowel (rhythm → ythmrhay).',
      'Capitals stay where they belong (Hello → Ellohay) and a word in capitals stays in capitals (PIG → IGPAY).',
    ),
    section(
      'The modes',
      'Eavesdrop: two piglets whisper a mystery over five rounds, faster each time. Answer the questions after each round and, at the end, name who hid the farmer’s things.',
      'Decode and Encode: one word or phrase at a time, Calm (ten, no clock) or Rush (ninety seconds). A wrong answer shows which rule was at work.',
      'Secret Notes: write a note and read it back in Pig Latin, or read a friend’s note in English. The 1993 filter gave up on a word longer than 1,024 letters: so does this one.',
    ),
    section(
      'Pig, the dice game',
      'On your turn roll as often as you like, adding each roll to your turn total. Roll a 1 and the turn total is lost. Hold to bank it. The first to the target wins.',
      'Two-dice Pig: a single 1 loses the turn; double 1s lose your whole score. Big Pig: doubles count double and double 1s add 25.',
      'The Coach shows the chance your next roll ends the turn, and what the best play says.',
    ),
    section(
      'Keys',
      h(
        'table',
        { class: 'ok-keys' },
        ...keys.map(([key, what]) =>
          h('tr', {}, h('th', {}, h('kbd', { class: 'ok-key' }, key)), h('td', {}, what)),
        ),
      ),
    ),
  );
}

export function characterLine(opponents: readonly Character[]): string {
  return opponents.map((c) => CHARACTER_NAMES[c]).join(', ');
}
