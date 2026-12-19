import { applyMotionPreference, button, el, focusSoon, type ScreenOptions } from './dom';

export type JourneyMode = 'storybook' | 'classic';

export interface TitleScreenOptions extends ScreenOptions {
  hasJourney: boolean;
  onContinue(): void;
  onNewJourney(mode: JourneyMode): void;
  onSlots(): void;
  onSettings(): void;
  onBackToHall(): void;
}

/**
 * The closed book on the desk. A window is die-cut through the cloth cover, and through it the
 * paper cave inside shows its layers, the way a tunnel book does; a lamp glows at the far end.
 */
const BOOK_ART = `
<svg class="title-book" viewBox="0 0 360 264" aria-hidden="true" focusable="false">
  <defs>
    <pattern id="title-cloth" width="4" height="4" patternUnits="userSpaceOnUse">
      <path d="M0 1 L4 1 M2 0 L2 4" class="cloth-weave"/>
    </pattern>
    <clipPath id="title-window">
      <path d="M150 186 L150 120 Q150 74 199 74 Q248 74 248 120 L248 186 Z"/>
    </clipPath>
    <radialGradient id="title-glow" cx="0.5" cy="0.82" r="0.55">
      <stop offset="0" class="glow-core"/>
      <stop offset="1" class="glow-edge"/>
    </radialGradient>
  </defs>
  <ellipse class="book-shadow" cx="186" cy="242" rx="152" ry="11"/>
  <path class="book-pages" d="M58 36 L330 36 Q336 36 336 42 L336 226 Q336 232 330 232 L58 232 Z"/>
  <path class="book-page-lines" d="M64 229 L330 229 M64 226.5 L331 226.5 M333 44 L333 224 M330.5 40 L330.5 224"/>
  <path class="book-ribbon" d="M272 222 L284 222 L284 256 L278 250 L272 256 Z"/>
  <path class="cover-board" d="M46 28 L318 28 Q328 28 328 38 L328 214 Q328 224 318 224 L46 224 Z"/>
  <path class="cover-cloth" d="M46 28 L318 28 Q328 28 328 38 L328 214 Q328 224 318 224 L46 224 Z"/>
  <path class="cover-spine" d="M40 25 L74 25 L74 227 L40 227 Q32 227 32 219 L32 33 Q32 25 40 25 Z"/>
  <path class="spine-bands" d="M33 50 L74 50 M33 56 L74 56 M33 196 L74 196 M33 202 L74 202"/>
  <text class="spine-title" transform="translate(57 126) rotate(90)" text-anchor="middle">UNDERFOLD</text>
  <path class="cover-hinge" d="M79 28 L79 224"/>
  <path class="cover-frame" d="M92 42 L314 42 L314 210 L92 210 Z M99 49 L307 49 L307 203 L99 203 Z"/>
  <g class="cover-corners">
    <path d="M99 49 q10 2 12 12 q-6 -2 -12 -12 Z M99 49 q2 10 12 12"/>
    <path d="M307 49 q-10 2 -12 12 q6 -2 12 -12 Z M307 49 q-2 10 -12 12"/>
    <path d="M99 203 q10 -2 12 -12 q-6 2 -12 12 Z M99 203 q2 -10 12 -12"/>
    <path d="M307 203 q-10 -2 -12 -12 q6 2 12 12 Z M307 203 q-2 -10 -12 -12"/>
  </g>
  <g clip-path="url(#title-window)">
    <rect class="window-deep" x="140" y="64" width="118" height="130"/>
    <rect x="140" y="64" width="118" height="130" fill="url(#title-glow)"/>
    <g class="window-layer far">
      <path fill-rule="evenodd" d="M130 60 L268 60 L268 200 L130 200 Z M186 176 L186 146 Q186 128 199 128 Q212 128 212 146 L212 176 Z"/>
      <path d="M192 131 l2 7 l2 -6 Z M203 130 l2 8 l2 -7 Z"/>
    </g>
    <g class="window-lamp">
      <ellipse class="lamp-halo" cx="199" cy="166" rx="9" ry="7"/>
      <path class="lamp-body" d="M195 174 L203 174 L202 170 L196 170 Z M196.5 170 L196.5 163 L201.5 163 L201.5 170 M195.5 163 L202.5 163 L199 159.5 Z"/>
      <path class="lamp-flame" d="M199 168.5 Q197.4 166.5 199 164 Q200.6 166.5 199 168.5 Z"/>
    </g>
    <g class="window-layer mid">
      <path fill-rule="evenodd" d="M130 60 L268 60 L268 200 L130 200 Z M172 184 L172 136 Q172 108 199 108 Q226 108 226 136 L226 184 Z"/>
      <path d="M180 114 l3 11 l3 -9 Z M193 108.5 l2.5 9 l2.5 -9 Z M209 110 l3 12 l3 -10 Z M219 118 l2 7 l2.5 -5 Z"/>
      <path d="M176 184 l3 -8 l3 8 Z M218 184 l2.5 -6 l2.5 6 Z"/>
    </g>
    <g class="window-layer near">
      <path fill-rule="evenodd" d="M130 60 L268 60 L268 200 L130 200 Z M158 188 L158 124 Q158 88 199 88 Q240 88 240 124 L240 188 Z"/>
      <path d="M166 100 l4 15 l4 -13 Z M184 91 l3 10 l3 -9 Z M206 90 l3.5 13 l3.5 -12 Z M226 97 l3 11 l3 -9 Z"/>
      <path d="M161 188 l4 -14 l4 14 Z M229 188 l3 -10 l3 10 Z"/>
    </g>
    <path class="window-floor" d="M140 182 Q170 176 199 178 Q230 176 258 182 L258 194 L140 194 Z"/>
  </g>
  <path class="window-rim" d="M150 186 L150 120 Q150 74 199 74 Q248 74 248 120 L248 186 Z"/>
  <path class="window-gilt" d="M144 190 L144 120 Q144 68 199 68 Q254 68 254 120 L254 190 Z"/>
  <path class="cover-fleuron" d="M199 192 q-8 4 -14 1 q6 -1 14 -1 q8 0 14 1 q-6 3 -14 -1 Z"/>
</svg>`;

export class TitleScreen {
  readonly element: HTMLElement;
  private readonly options: TitleScreenOptions;
  private readonly menu: HTMLElement;
  private readonly choice: HTMLElement;
  private readonly continueButton: HTMLButtonElement | null;
  private readonly newJourneyButton: HTMLButtonElement;
  private readonly backButton: HTMLButtonElement;
  private readonly storybookCard: HTMLButtonElement;

  constructor(options: TitleScreenOptions) {
    this.options = options;
    this.element = el('section', 'screen title-screen');
    this.element.setAttribute('aria-label', 'Game menu');
    this.element.hidden = true;
    applyMotionPreference(this.element, options.reducedMotion);

    const book = el('div', 'title-book-wrap');
    book.innerHTML = BOOK_ART;

    const heading = el('h1', 'title-heading', 'Underfold');
    const tagline = el('p', 'title-tagline', 'A whole cave, folded into a book. Mind the dwarves.');

    this.menu = el('div', 'title-menu');
    this.menu.setAttribute('role', 'group');
    this.menu.setAttribute('aria-label', 'Main menu');
    this.continueButton = options.hasJourney
      ? this.menuButton('Continue', options.onContinue)
      : null;
    this.newJourneyButton = this.menuButton(
      'New journey',
      () => this.openChoice(),
      !options.hasJourney,
    );
    this.menuButton('Slots', options.onSlots);
    this.menuButton('Settings', options.onSettings);

    this.storybookCard = this.modeCard(
      'storybook',
      'Storybook',
      'Recommended',
      'A kinder lamp, dwarves who miss more often, gentle hints, and three save slots.',
    );
    const classicCard = this.modeCard(
      'classic',
      'Classic',
      '',
      'The 1977 rules exactly, as one continuous journey.',
    );
    this.choice = el('div', 'title-choice');
    this.choice.hidden = true;
    this.choice.setAttribute('role', 'group');
    this.choice.setAttribute('aria-label', 'Choose how to play');
    this.choice.append(this.storybookCard, classicCard);

    this.backButton = button('← Back to the Hall', 'screen-link title-back');
    this.backButton.addEventListener('click', options.onBackToHall);

    this.element.append(book, heading, tagline, this.menu, this.choice, this.backButton);
    this.element.addEventListener('keydown', (event) => this.onKeyDown(event));
  }

  show(): void {
    this.element.hidden = false;
    this.closeChoice();
    // Restarting the animation by toggling the class lets the book settle every time the menu shows.
    this.element.classList.remove('open');
    void this.element.offsetWidth;
    this.element.classList.add('open');
    focusSoon(this.continueButton ?? this.newJourneyButton);
  }

  hide(): void {
    this.element.hidden = true;
    this.element.classList.remove('open');
  }

  private menuButton(label: string, action: () => void, primary = false): HTMLButtonElement {
    const node = button(label, primary ? 'screen-button primary' : 'screen-button');
    if (label === 'Continue') node.classList.add('primary');
    node.addEventListener('click', action);
    this.menu.append(node);
    return node;
  }

  private modeCard(
    mode: JourneyMode,
    name: string,
    badge: string,
    blurb: string,
  ): HTMLButtonElement {
    const card = button('', 'mode-card');
    card.dataset.mode = mode;
    card.append(el('span', 'mode-name', name));
    if (badge) card.append(el('span', 'mode-badge', badge));
    card.append(el('span', 'mode-blurb', blurb));
    card.addEventListener('click', () => this.options.onNewJourney(mode));
    return card;
  }

  private openChoice(): void {
    this.choice.hidden = false;
    this.menu.hidden = true;
    focusSoon(this.storybookCard);
  }

  private closeChoice(): void {
    const wasOpen = !this.choice.hidden;
    this.choice.hidden = true;
    this.menu.hidden = false;
    if (wasOpen) focusSoon(this.newJourneyButton);
  }

  private onKeyDown(event: KeyboardEvent): void {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    if (!this.choice.hidden) this.closeChoice();
    else this.options.onBackToHall();
  }
}
