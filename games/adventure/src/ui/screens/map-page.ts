import { travel } from '../../data/travel';
import { LAST_PLAIN_LOCATION } from '../../data/types';
import type { RoomRecipe } from '../../rooms/recipe';
import { applyMotionPreference, button, el, focusSoon, svgEl, type ScreenOptions } from './dom';
import { compassSketch, fogSketch, hereLoop, pencil, roomSketch } from './map-sketch';

export interface MapState {
  visited: readonly number[];
  current: number;
  labels: Readonly<Record<number, string>>;
}

export interface MapPageOptions extends ScreenOptions {
  recipes: ReadonlyMap<number, RoomRecipe>;
  onLabel(location: number, label: string): void;
  onClose(): void;
}

const CELL_WIDTH = 170;
const CELL_HEIGHT = 136;
/** Each room: its little drawing above, its name written under it. */
const CARD_WIDTH = 140;
const CARD_HEIGHT = 104;
const SKETCH_HEIGHT = 64;
const MARGIN = 48;
/**
 * The ways a reader walks: out, in, up, down and the eight points of the compass (the original's
 * motion numbers). Words that jump between named places ("debris", "pit", "xyzzy") are not paths
 * on a hand-drawn map.
 */
const WALKING = new Set([11, 19, 29, 30, 43, 44, 45, 46, 47, 48, 49, 50]);

/** How far a stub runs towards a room it cannot be joined to without crossing something. */
const STUB = 30;
const MAX_ZOOM = 1.7;
const MIN_ZOOM = 0.75;

/** The mazes are left for the reader to sketch: the book neither draws nor connects them. */
function isMaze(recipe: RoomRecipe): boolean {
  return recipe.region === 'maze-alike' || recipe.region === 'maze-different';
}

interface Point {
  x: number;
  y: number;
}

function levelName(level: number): string {
  return level === 0 ? 'Outside' : `Depth ${Math.abs(level)}`;
}

export class MapPage {
  readonly element: HTMLElement;
  private readonly options: MapPageOptions;
  private readonly tabs: HTMLElement;
  private readonly board: HTMLElement;
  private readonly closeButton: HTMLButtonElement;
  private readonly scroller: HTMLElement;
  private state: MapState = { visited: [], current: 0, labels: {} };
  private chosenLevel: number | null = null;
  private lastCurrentLevel: number | null = null;
  private opener: Element | null = null;

  constructor(options: MapPageOptions) {
    this.options = options;
    this.element = el('section', 'screen map-page');
    this.element.hidden = true;
    this.element.setAttribute('role', 'dialog');
    this.element.setAttribute('aria-label', 'Map');
    applyMotionPreference(this.element, options.reducedMotion);

    const header = el('div', 'map-header');
    header.append(el('h2', 'map-heading', 'Your map'));
    this.tabs = el('div', 'map-tabs');
    this.tabs.setAttribute('role', 'group');
    this.tabs.setAttribute('aria-label', 'Levels');
    this.closeButton = button('Close map', 'screen-link');
    this.closeButton.addEventListener('click', () => this.close());
    header.append(this.tabs, this.closeButton);

    this.board = el('div', 'map-board');
    const scroller = el('div', 'map-scroll');
    this.scroller = scroller;
    scroller.tabIndex = 0;
    scroller.setAttribute('aria-label', 'Map sheet');
    scroller.setAttribute('role', 'group');
    scroller.append(this.board);
    const hint = el(
      'p',
      'map-note',
      'Only places you have been appear. The mazes are yours to sketch: give each a name.',
    );
    this.element.append(header, scroller, hint, compassSketch());

    this.element.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      this.close();
    });
  }

  get isOpen(): boolean {
    return !this.element.hidden;
  }

  open(): void {
    if (this.isOpen) return;
    this.opener = document.activeElement;
    this.element.hidden = false;
    this.element.classList.remove('shown');
    void this.element.offsetWidth;
    this.element.classList.add('shown');
    this.fitBoard();
    focusSoon(this.closeButton);
  }

  /**
   * A few rooms are drawn large enough to read across the sheet; a big map shrinks a little and
   * then scrolls. Only an open sheet can be measured.
   */
  private fitBoard(): void {
    const width = parseFloat(this.board.style.width);
    const height = parseFloat(this.board.style.height);
    if (!width || !height || this.element.hidden) return;
    const room = Math.min(this.scroller.clientWidth / width, this.scroller.clientHeight / height);
    this.board.style.zoom = String(Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, room)));
  }

  close(): void {
    if (!this.isOpen) return;
    this.element.hidden = true;
    this.element.classList.remove('shown');
    if (this.opener instanceof HTMLElement) focusSoon(this.opener);
    this.opener = null;
    this.options.onClose();
  }

  toggle(): void {
    if (this.isOpen) this.close();
    else this.open();
  }

  render(state: MapState): void {
    this.state = state;
    const currentLevel = this.options.recipes.get(state.current)?.map.level ?? null;
    if (currentLevel !== this.lastCurrentLevel) this.chosenLevel = null;
    this.lastCurrentLevel = currentLevel;

    const rooms = this.visitedRecipes();
    const levels = [...new Set(rooms.map((recipe) => recipe.map.level))].sort((a, b) => a - b);
    const shown =
      this.chosenLevel !== null && levels.includes(this.chosenLevel)
        ? this.chosenLevel
        : (currentLevel ?? levels[0] ?? 0);
    this.renderTabs(levels, shown);
    this.renderBoard(rooms.filter((recipe) => recipe.map.level === shown));
    this.fitBoard();
  }

  private visitedRecipes(): RoomRecipe[] {
    const seen = new Set<number>();
    const rooms: RoomRecipe[] = [];
    for (const location of this.state.visited) {
      const recipe = this.options.recipes.get(location);
      if (recipe && !seen.has(location)) {
        seen.add(location);
        rooms.push(recipe);
      }
    }
    return rooms;
  }

  private renderTabs(levels: readonly number[], shown: number): void {
    this.tabs.replaceChildren(
      ...levels.map((level) => {
        const tab = button(levelName(level), 'map-level');
        tab.dataset.level = String(level);
        tab.setAttribute('aria-pressed', String(level === shown));
        tab.addEventListener('click', () => {
          this.chosenLevel = level;
          this.render(this.state);
          focusSoon(this.tabs.querySelector<HTMLElement>(`[data-level="${level}"]`));
        });
        return tab;
      }),
    );
    this.tabs.hidden = levels.length < 2;
  }

  private renderBoard(rooms: readonly RoomRecipe[]): void {
    const focused = document.activeElement;
    const focusedLocation =
      focused instanceof HTMLInputElement ? focused.dataset.location : undefined;
    const cursor = focused instanceof HTMLInputElement ? focused.selectionStart : null;

    this.board.replaceChildren();
    if (rooms.length === 0) {
      this.board.style.width = '';
      this.board.style.height = '';
      this.board.style.zoom = '';
      this.board.append(el('p', 'map-empty', 'The page is blank. Go and see something.'));
      return;
    }
    const minX = Math.min(...rooms.map((room) => room.map.x));
    const minY = Math.min(...rooms.map((room) => room.map.y));
    const maxX = Math.max(...rooms.map((room) => room.map.x));
    const maxY = Math.max(...rooms.map((room) => room.map.y));
    const width = (maxX - minX) * CELL_WIDTH + CARD_WIDTH + MARGIN * 2;
    const height = (maxY - minY) * CELL_HEIGHT + CARD_HEIGHT + MARGIN * 2;
    this.board.style.width = `${width}px`;
    this.board.style.height = `${height}px`;
    // A room's point on the map is the middle of its drawing; its name hangs below.
    const centre = (room: RoomRecipe): Point => ({
      x: MARGIN + (room.map.x - minX) * CELL_WIDTH + CARD_WIDTH / 2,
      y: MARGIN + (room.map.y - minY) * CELL_HEIGHT + SKETCH_HEIGHT / 2,
    });

    this.board.append(this.linesLayer(rooms, centre, width, height));
    for (const room of rooms) {
      const at = centre(room);
      this.board.append(this.card(room, at.x - CARD_WIDTH / 2, at.y - SKETCH_HEIGHT / 2));
    }

    if (focusedLocation) {
      const input = this.board.querySelector<HTMLInputElement>(
        `input[data-location="${focusedLocation}"]`,
      );
      if (input) {
        focusSoon(input);
        if (cursor !== null) input.setSelectionRange(cursor, cursor);
      }
    }
  }

  /**
   * Pencil lines join mapped rooms the original's travel table connects. Shortest first, each is
   * drawn as a gentle hand-drawn curve only if it crosses no line already drawn and passes over no
   * other room; otherwise each end gets a short stub pointing the way, labelled with where it goes.
   */
  private linesLayer(
    rooms: readonly RoomRecipe[],
    centre: (room: RoomRecipe) => Point,
    width: number,
    height: number,
  ): SVGSVGElement {
    const svg = svgEl('svg', {
      class: 'map-lines',
      width,
      height,
      viewBox: `0 0 ${width} ${height}`,
      'aria-hidden': 'true',
      focusable: 'false',
    });
    const drawable = new Map(
      rooms.filter((room) => !isMaze(room)).map((room) => [room.location, room]),
    );
    const pairs: [RoomRecipe, RoomRecipe][] = [];
    const seen = new Set<string>();
    for (const [from, room] of drawable) {
      for (const entry of travel[from] ?? []) {
        const target = drawable.get(entry.tloc);
        if (!target || entry.tloc > LAST_PLAIN_LOCATION || entry.tloc === from) continue;
        if (!WALKING.has(entry.verb)) continue;
        const key = `${Math.min(from, entry.tloc)}-${Math.max(from, entry.tloc)}`;
        if (seen.has(key)) continue;
        seen.add(key);
        pairs.push([room, target]);
      }
    }
    const distance = ([a, b]: [RoomRecipe, RoomRecipe]) => {
      const p = centre(a);
      const q = centre(b);
      return Math.hypot(p.x - q.x, p.y - q.y);
    };
    pairs.sort((p, q) => distance(p) - distance(q));
    const drawn: [Point, Point][] = [];
    const boxes = rooms.map((room) => ({ location: room.location, at: centre(room) }));
    for (const [a, b] of pairs) {
      const [from, to] = trimmed(centre(a), centre(b));
      const blocked =
        drawn.some(([p, q]) => crosses(from, to, p, q)) ||
        boxes.some(
          (box) =>
            box.location !== a.location &&
            box.location !== b.location &&
            segmentHitsBox(from, to, box.at),
        );
      const seed = a.location * 997 + b.location;
      if (!blocked) {
        drawn.push([from, to]);
        const bend = ((seed % 7) - 3) * 2.2;
        const mid: Point = {
          x: (from.x + to.x) / 2 + ((to.y - from.y) / distance([a, b])) * bend,
          y: (from.y + to.y) / 2 - ((to.x - from.x) / distance([a, b])) * bend,
        };
        svg.append(
          pencil(
            [
              [from.x, from.y],
              [mid.x, mid.y],
              [to.x, to.y],
            ],
            seed,
            'pencil-line',
            1.4,
          ),
        );
        continue;
      }
      for (const [here, there, other] of [
        [from, to, b],
        [to, from, a],
      ] as const) {
        svg.append(this.stub(here, there, other, seed + other.location));
      }
    }
    return svg;
  }

  /** A short pencil stroke and arrowhead from a room towards another, with the other's name. */
  private stub(from: Point, towards: Point, other: RoomRecipe, seed: number): SVGGElement {
    const length = Math.hypot(towards.x - from.x, towards.y - from.y) || 1;
    const ux = (towards.x - from.x) / length;
    const uy = (towards.y - from.y) / length;
    const end = { x: from.x + ux * STUB, y: from.y + uy * STUB };
    const group = svgEl('g', { class: 'map-stub' });
    group.append(
      pencil(
        [
          [from.x, from.y],
          [end.x, end.y],
        ],
        seed,
        'pencil-line',
        1,
      ),
    );
    group.append(
      pencil(
        [
          [end.x - ux * 6 - uy * 4, end.y - uy * 6 + ux * 4],
          [end.x, end.y],
          [end.x - ux * 6 + uy * 4, end.y - uy * 6 - ux * 4],
        ],
        seed + 1,
        'pencil-line',
        0.6,
      ),
    );
    const label = svgEl('text', {
      class: 'stub-label',
      x: (end.x + ux * 6).toFixed(1),
      y: (end.y + uy * 6 + 4).toFixed(1),
      'text-anchor': ux < -0.3 ? 'end' : ux > 0.3 ? 'start' : 'middle',
    });
    label.textContent = `to ${other.title.replace(/^The /, '')}`;
    group.append(label);
    return group;
  }

  private card(room: RoomRecipe, left: number, top: number): HTMLElement {
    const maze = isMaze(room);
    const card = el('div', maze ? 'map-card foggy' : 'map-card');
    card.dataset.location = String(room.location);
    card.style.left = `${left}px`;
    card.style.top = `${top}px`;
    const current = room.location === this.state.current;
    card.classList.toggle('current', current);

    const sketch = svgEl('svg', {
      class: 'card-sketch',
      width: CARD_WIDTH,
      height: SKETCH_HEIGHT,
      viewBox: `${-CARD_WIDTH / 2} -32 ${CARD_WIDTH} ${SKETCH_HEIGHT}`,
      'aria-hidden': 'true',
      focusable: 'false',
    });
    sketch.append(maze ? fogSketch(room.location * 131) : roomSketch(room));
    if (current) sketch.append(hereLoop(room.location * 17));
    card.append(sketch);

    if (maze) {
      const input = el('input', 'maze-label');
      input.type = 'text';
      input.maxLength = 24;
      input.placeholder = 'Name this place';
      input.value = this.state.labels[room.location] ?? '';
      input.dataset.location = String(room.location);
      input.setAttribute('aria-label', 'Your name for this maze room');
      input.addEventListener('input', () => this.options.onLabel(room.location, input.value));
      card.append(input);
    } else {
      card.append(el('span', 'map-tab', room.title));
    }
    if (current) card.append(el('span', 'visually-hidden', ' (you are here)'));
    return card;
  }
}

/**
 * A connection starts and ends at the edge of each room's drawing, not at its middle; one leaving
 * a room downwards starts below the room's name, so no line is drawn through the writing.
 */
function trimmed(from: Point, to: Point): [Point, Point] {
  const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  const ux = (to.x - from.x) / length;
  const uy = (to.y - from.y) / length;
  // An ellipse round the drawing: wider than it is tall.
  const around = 1 / Math.hypot(ux / 40, uy / 34);
  const belowName = CARD_HEIGHT - SKETCH_HEIGHT / 2 + 6;
  const leave = (downwards: number) => (downwards > 0.6 ? belowName / downwards : around);
  const out = leave(uy);
  const back = leave(-uy);
  return [
    { x: from.x + ux * out, y: from.y + uy * out },
    { x: to.x - ux * back, y: to.y - uy * back },
  ];
}

/** Whether two segments cross (sharing an end does not count). */
function crosses(a: Point, b: Point, c: Point, d: Point): boolean {
  const side = (p: Point, q: Point, r: Point) =>
    (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  const d1 = side(c, d, a);
  const d2 = side(c, d, b);
  const d3 = side(a, b, c);
  const d4 = side(a, b, d);
  return d1 * d2 < -1e-6 && d3 * d4 < -1e-6;
}

/** Whether a segment passes over a room's drawing or its name. */
function segmentHitsBox(from: Point, to: Point, centre: Point): boolean {
  const left = centre.x - CARD_WIDTH / 2 + 10;
  const right = centre.x + CARD_WIDTH / 2 - 10;
  const top = centre.y - SKETCH_HEIGHT / 2;
  const bottom = centre.y + CARD_HEIGHT - SKETCH_HEIGHT / 2 - 6;
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const x = from.x + (to.x - from.x) * t;
    const y = from.y + (to.y - from.y) * t;
    if (x > left && x < right && y > top && y < bottom) return true;
  }
  return false;
}
