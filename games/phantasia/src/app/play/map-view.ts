import { Raycaster, Vector2, Vector3 } from 'three';
import { cloakColours } from '../../actors/adventurer/look';
import { sceneContents } from '../../engine/scenes';
import type { Cell, SagaState } from '../../engine/types';
import { journeyRisk } from '../../engine/saga';
import { cellOf, RINGS, ringOf } from '../../engine/world';
import { questMarks } from '../../engine/quest-settle';
import type { GroundPoint } from '../../input/ground-cursor';
import { MAP_RINGS, PaintedMap } from '../../map/painted-map';
import { hex, type Appearance } from '../../rings/ring';
import { QUALITY, type Stage } from '../../stage/stage';
import { GLYPHS } from '../../ui/glyphs';

/**
 * The map (M): the painted world in small, the rings walked so far in colour, the rest under
 * cloud. The hero's pin, the trading posts and the throne they know of, and a journey to any place
 * they have seen, with its time and danger told plainly before they set out.
 */
export interface MapHandlers {
  journey(cell: Cell): void;
  close(): void;
}

/** How far out each ring reaches in the original's units: circles of 125 from the throne. */
const RING_REACH = RINGS.map((ring) =>
  Number.isFinite(ring.lastCircle) ? ring.lastCircle * 125 : 1.2e6,
);

/** A world point on the map: each ring keeps its band, so the inner rings are not lost in small. */
/** Where each ring's name sits, as a turn from the map's near side: alternating, widening outward. */
const RING_NAME_BEARINGS = [3.0, -0.5, 0.45, -0.85, 0.8, -1.15, 1.1, -0.2];

export function toMap(x: number, y: number): GroundPoint {
  const distance = Math.hypot(x, y);
  const index = Math.max(
    0,
    RING_REACH.findIndex((reach) => distance < reach),
  );
  const inner = index === 0 ? 0 : RING_REACH[index - 1]!;
  const outer = RING_REACH[index]!;
  const mapInner = index === 0 ? 0 : MAP_RINGS[index - 1]!.outer;
  const mapOuter = MAP_RINGS[index]?.outer ?? mapInner + 10;
  const radius = mapInner + ((distance - inner) / (outer - inner)) * (mapOuter - mapInner);
  const angle = Math.atan2(y, x);
  return { x: Math.cos(angle) * radius, z: -Math.sin(angle) * radius };
}

/** A map point back in the world: the inverse of `toMap`. */
export function fromMap(x: number, z: number): { x: number; y: number } {
  const radius = Math.hypot(x, z);
  const index = Math.max(
    0,
    MAP_RINGS.findIndex((ring) => radius < ring.outer),
  );
  const mapInner = index === 0 ? 0 : MAP_RINGS[index - 1]!.outer;
  const mapOuter = MAP_RINGS[index]!.outer;
  const inner = index === 0 ? 0 : RING_REACH[index - 1]!;
  const outer = RING_REACH[index]!;
  const distance = inner + ((radius - mapInner) / (mapOuter - mapInner)) * (outer - inner);
  const angle = Math.atan2(-z, x);
  return { x: Math.cos(angle) * distance, y: Math.sin(angle) * distance };
}

const cellCentre = (key: string) => {
  const [cx, cy] = key.split(',').map(Number) as [number, number];
  return { cell: { cx, cy }, x: cx * 50, y: cy * 50 };
};

export class MapView {
  private map: PaintedMap | null = null;
  private mapAppearance: Appearance | null = null;
  private mapExplored = 0;
  private readonly layer = document.createElement('div');
  private readonly labels: { element: HTMLElement; at: Vector3 }[] = [];
  private readonly raycaster = new Raycaster();
  private state: SagaState | null = null;
  private target: { cell: Cell; name: string } | null = null;
  private openFlag = false;
  /** Picking a place to teleport to instead of planning a journey: how far the hero can reach. */
  private teleport: { reach: number; done: (cell: Cell) => void } | null = null;
  private readonly eye = new Vector3(-6, 96, 100);
  private readonly look = new Vector3(0, 0, 4);

  constructor(
    private readonly overlay: HTMLElement,
    private readonly stage: Stage,
    private readonly handlers: MapHandlers,
  ) {
    this.layer.className = 'rw-maplayer';
    this.layer.hidden = true;
    overlay.append(this.layer);
    stage.renderer.domElement.addEventListener('pointerdown', (event) => {
      if (this.openFlag) this.pick(event.clientX, event.clientY);
    });
  }

  get isOpen(): boolean {
    return this.openFlag;
  }

  open(state: SagaState, appearance: Appearance): void {
    this.state = state;
    const explored =
      Math.max(...state.stats.ringsVisited.map((id) => RINGS.findIndex((r) => r.id === id))) + 1;
    if (!this.map || this.mapAppearance !== appearance || this.mapExplored !== explored) {
      this.map = new PaintedMap({ quality: QUALITY.balanced, appearance }, explored);
      this.mapAppearance = appearance;
      this.mapExplored = explored;
    }
    this.openFlag = true;
    this.target = null;
    this.frameRings(explored);
    this.stage.scene = this.map.scene;
    this.drawPins();
    this.drawPanel();
    this.layer.hidden = false;
    this.overlay.classList.add('rw-mapopen');
  }

  /** Frames the walked rings and the next one under its cloud, so a young map is not lost in sky. */
  private frameRings(explored: number): void {
    const radius = MAP_RINGS[Math.min(MAP_RINGS.length - 1, explored)]!.outer;
    const distance = radius * 2.4 + 12;
    this.eye.set(-distance * 0.05, distance * 0.72, distance * 0.78);
    this.look.set(radius * 0.18, 0, radius * 0.06);
    this.map?.setViewDistance(distance);
  }

  /**
   * The Grail's moment on the map: no panel, the whole realm framed, a dawn line running out from
   * where the Grail lay. `progress` 0 to 1 is driven by the play screen's timeline.
   */
  openForDawn(state: SagaState, appearance: Appearance, grail: { x: number; y: number }): (progress: number) => void {
    this.open(state, appearance);
    this.layer.querySelector('.rw-mappanel')?.remove();
    this.frameRings(MAP_RINGS.length - 1);
    return this.map!.addDawn(toMap(grail.x, grail.y));
  }

  /** The map as the teleport's chooser: pick a place within reach, and the hero is there at once. */
  openForTeleport(state: SagaState, appearance: Appearance, reach: number, done: (cell: Cell) => void): void {
    this.teleport = { reach, done };
    this.open(state, appearance);
  }

  close(): void {
    this.teleport = null;
    this.openFlag = false;
    this.layer.hidden = true;
    this.overlay.classList.remove('rw-mapopen');
  }

  frame(now: number, delta: number): void {
    const map = this.map;
    if (!map) return;
    map.update(now, delta, new Vector3());
    const camera = this.stage.camera;
    camera.position.copy(this.eye);
    camera.lookAt(this.look);
    camera.updateMatrixWorld();
    map.aimFill(this.eye, this.look);
    for (const { element, at } of this.labels) {
      const screen = at
        .clone()
        .setY(at.y + map.groundAt(at.x, at.z))
        .project(camera);
      element.style.left = `${(screen.x * 0.5 + 0.5) * 100}%`;
      element.style.top = `${(-screen.y * 0.5 + 0.5) * 100}%`;
    }
  }

  onKey(event: KeyboardEvent): void {
    if (event.key === 'Enter' && this.target) {
      event.preventDefault();
      if (this.teleport) {
        if (this.withinReach(this.target.cell)) this.teleport.done(this.target.cell);
      } else this.handlers.journey(this.target.cell);
    } else if (event.key === 'Tab') {
      event.preventDefault();
      this.cycleTarget(event.shiftKey ? -1 : 1);
    }
  }

  /** Places the hero has seen that are worth travelling to: landmarks, and where they have been. */
  private destinations(): { cell: Cell; name: string; at: GroundPoint }[] {
    const state = this.state!;
    const places = state.seen.map((key) => {
      const { cell, x, y } = cellCentre(key);
      const contents = sceneContents(state.seed, cell, state.visits[key] ?? 1);
      const landmark = contents.landmarks.find((l) => l.kind !== 'waymarker' && l.kind !== 'cart');
      const ring = RINGS.find((r) => r.id === contents.ring)?.title ?? '';
      const name = landmark
        ? `${landmark.kind === 'trading-post' ? 'The trading post' : 'The Throne Hill'}, ${ring}`
        : `A place you passed, ${ring}`;
      return { cell, name, at: toMap(x, y), landmark: !!landmark };
    });
    // The Throne Hill is known to everyone: every waymarker's arrow points to it.
    if (!state.seen.includes('0,0'))
      places.push({
        cell: { cx: 0, cy: 0 },
        name: 'The Throne Hill',
        at: toMap(0, 0),
        landmark: true,
      });
    return places.sort((a, b) => Number(b.landmark) - Number(a.landmark));
  }

  private cycleTarget(step: number): void {
    const places = this.destinations().filter(
      (p) => `${p.cell.cx},${p.cell.cy}` !== this.hereKey(),
    );
    if (places.length === 0) return;
    const index = this.target
      ? places.findIndex(
          (p) => p.cell.cx === this.target!.cell.cx && p.cell.cy === this.target!.cell.cy,
        )
      : -1;
    const next = places[(index + step + places.length) % places.length]!;
    this.choose(next.cell, next.name);
  }

  private hereKey(): string {
    return `${this.state!.place.cell.cx},${this.state!.place.cell.cy}`;
  }

  private pick(clientX: number, clientY: number): void {
    const map = this.map;
    if (!map) return;
    const box = this.stage.renderer.domElement.getBoundingClientRect();
    const pointer = new Vector2(
      ((clientX - box.left) / box.width) * 2 - 1,
      -((clientY - box.top) / box.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(pointer, this.stage.camera);
    const hit = this.raycaster.intersectObject(map.terrain.mesh, false)[0];
    if (!hit) return;
    // A known place near the click is the goal; otherwise the very spot, seen or not.
    let best: { cell: Cell; name: string; d: number } | null = null;
    for (const place of this.destinations()) {
      const d = Math.hypot(place.at.x - hit.point.x, place.at.z - hit.point.z);
      if (!best || d < best.d) best = { cell: place.cell, name: place.name, d };
    }
    if (best && best.d < 2.5) {
      this.choose(best.cell, best.name);
      return;
    }
    const world = fromMap(hit.point.x, hit.point.z);
    const cell = cellOf(world.x, world.y);
    const ring = RINGS.find((r) => r.id === ringOf(cell.cx * 50, cell.cy * 50))!;
    this.choose(cell, `Into ${ring.title.replace(/^The /, 'the ')}`);
  }

  /** A word for a pick that cannot be travelled to. */
  private notice: string | null = null;

  private choose(cell: Cell, name: string): void {
    this.notice = null;
    this.target = { cell, name };
    this.drawPins();
    this.drawPanel();
  }

  private drawPins(): void {
    const map = this.map!;
    const state = this.state!;
    map.pins.clear();
    for (const { element } of this.labels) element.remove();
    this.labels.length = 0;
    const hero = toMap(state.hero.x, state.hero.y);
    map.addPin(hero, hex(state.hero.look.cloak), 5.5, true);
    this.label('<span>You</span>', new Vector3(hero.x, 9, hero.z), 'you');
    this.label(`${GLYPHS.crown}<span>The Throne Hill</span>`, new Vector3(0, 6, 0), 'place');
    for (const place of this.destinations()) {
      if (place.name.startsWith('The trading post')) {
        map.addPin(place.at, hex(cloakColours('Saffron').cloak), 3.2, false);
        this.label(
          `${GLYPHS.gold}<span>Trading post</span>`,
          new Vector3(place.at.x, 5, place.at.z),
          'place',
        );
      }
    }
    map.addTrail([
      ...state.seen.map((key) => {
        const { x, y } = cellCentre(key);
        return toMap(x, y);
      }),
      hero,
    ]);
    this.nameRings();
    // A quest's own marks: only what its words have already told the hero.
    for (const mark of questMarks(state)) {
      const at = toMap(mark.x, mark.y);
      map.addPin(at, hex(0xe0a832), 3.6, false);
      this.label(`${GLYPHS.crown}<span>${mark.label}</span>`, new Vector3(at.x, 6, at.z), 'place');
    }
    if (this.target) {
      const { x, y } = cellCentre(`${this.target.cell.cx},${this.target.cell.cy}`);
      const end = toMap(x, y);
      map.addJourney(hero, end);
      map.addLanding(end);
      // Raised above the other labels: the end of a short journey often lies by the throne's.
      this.label(`<span>Journey's end</span>`, new Vector3(end.x, 11, end.z), 'place');
    }
  }

  /**
   * Each walked ring named on its own band, and the next one under its cloud. The names fan out
   * across the near half of the map, each at its own bearing, so they never stack into a column
   * and each sits plainly on the colour it names.
   */
  private nameRings(): void {
    const near = Math.atan2(-0.42, 0.9);
    MAP_RINGS.slice(0, this.mapExplored + 1).forEach((ring, index) => {
      const inner = index === 0 ? 0 : MAP_RINGS[index - 1]!.outer;
      const middle = index === 0 ? ring.outer * 0.55 : (inner + ring.outer) / 2;
      const walked = index < this.mapExplored;
      const bearing = near + RING_NAME_BEARINGS[index]!;
      const at = new Vector3(Math.sin(bearing) * middle, 2.5, Math.cos(bearing) * middle);
      this.label(
        walked ? ring.name : `${ring.name}<small>under cloud</small>`,
        at,
        walked ? 'ring' : 'rumour',
      );
    });
  }

  private label(html: string, at: Vector3, kind: string): void {
    const element = document.createElement('div');
    element.className = `rw-maplabel rw-maplabel--${kind}`;
    element.innerHTML = html;
    this.layer.append(element);
    this.labels.push({ element, at });
  }

  private drawPanel(): void {
    const state = this.state!;
    const visited = new Set(state.stats.ringsVisited);
    const here = RINGS.find((r) => r.id === state.stats.ringsVisited.at(-1));
    const ringList = MAP_RINGS.map((ring) => {
      const kind = visited.has(ring.id as never)
        ? here?.id === ring.id
          ? 'here'
          : 'walked'
        : 'unknown';
      const words = { here: 'Walked', walked: 'Walked', unknown: 'Not yet walked' }[kind];
      return `<li class="rw-ringlist__item rw-ringlist__item--${kind}"><span class="rw-swatch" style="background:#${(this.mapAppearance === 'light' ? ring.ground : ring.groundNight).getHexString()}"></span><span>${ring.name}</span><small>${words}</small></li>`;
    }).join('');
    if (this.teleport) {
      this.drawTeleportPanel(ringList);
      return;
    }
    const journey = this.target ? this.journeyWords(this.target.cell) : null;
    const panel = document.createElement('section');
    panel.className = 'rw-mappanel rw-panel';
    panel.innerHTML = `
      <header><span class="rw-kicker">${GLYPHS.map} The map · M</span><h2>The rings of the world</h2></header>
      <ol class="rw-ringlist">${ringList}</ol>
      <div class="rw-journey">
        <span class="rw-kicker">Planned journey</span>
        ${
          journey
            ? `<h3>${this.target!.name}</h3>
               <dl><div><dt>Takes</dt><dd>${journey.time}</dd></div><div><dt>Danger</dt><dd>${journey.danger}</dd></div></dl>`
            : `<p class="rw-journey__hint">${this.notice ?? 'Click anywhere in the walked rings, or press Tab for a place you know, to plan a journey.'}</p>`
        }
        <div class="rw-journey__actions">
          ${journey ? '<button class="rw-button rw-button--go" data-go>Set out <kbd>Enter</kbd></button>' : ''}
          <button class="rw-button" data-close>Close map <kbd>Esc</kbd></button>
        </div>
      </div>`;
    panel
      .querySelector('[data-go]')
      ?.addEventListener('click', () => this.handlers.journey(this.target!.cell));
    panel.querySelector('[data-close]')?.addEventListener('click', () => this.handlers.close());
    this.layer.querySelector('.rw-mappanel')?.remove();
    this.layer.append(panel);
  }

  private distanceTo(cell: Cell): number {
    const hero = this.state!.hero;
    return Math.hypot(cell.cx * 50 - hero.x, cell.cy * 50 - hero.y);
  }

  private withinReach(cell: Cell): boolean {
    return this.teleport !== null && this.distanceTo(cell) <= this.teleport.reach;
  }

  /** The teleport's chooser: the same map, with reach in place of a journey's time and danger. */
  private drawTeleportPanel(ringList: string): void {
    const target = this.target;
    const reach = this.teleport!.reach;
    const inReach = target ? this.withinReach(target.cell) : false;
    const panel = document.createElement('section');
    panel.className = 'rw-mappanel rw-panel';
    panel.innerHTML = `
      <header><span class="rw-kicker">${GLYPHS.spell} Teleport</span><h2>Where to?</h2></header>
      <ol class="rw-ringlist">${ringList}</ol>
      <div class="rw-journey">
        <span class="rw-kicker">You can reach ${Math.round(reach)} paces</span>
        ${
          target
            ? `<h3>${target.name}</h3>
               <dl><div><dt>Distance</dt><dd>${Math.round(this.distanceTo(target.cell))} paces</dd></div><div><dt>Reach</dt><dd>${inReach ? 'Within reach' : 'Too far for you yet'}</dd></div></dl>`
            : `<p class="rw-journey__hint">Click a place on the map, or press Tab for one you know.</p>`
        }
        <div class="rw-journey__actions">
          ${target ? `<button class="rw-button rw-button--go" data-go ${inReach ? '' : 'disabled'}>Teleport here <kbd>Enter</kbd></button>` : ''}
          <button class="rw-button" data-close>Cancel <kbd>Esc</kbd></button>
        </div>
      </div>`;
    panel.querySelector('[data-go]')?.addEventListener('click', () => {
      if (target && this.teleport && inReach) this.teleport.done(target.cell);
    });
    panel.querySelector('[data-close]')?.addEventListener('click', () => this.handlers.close());
    this.layer.querySelector('.rw-mappanel')?.remove();
    this.layer.append(panel);
  }

  /** The journey's cost in plain words: how long, and how likely something finds you on the way. */
  private journeyWords(to: Cell): { time: string; danger: string } {
    const state = this.state!;
    // The engine's own reckoning: legs as long as the hero's stride, and one stop at most.
    const { hours, interruptChance: chance } = journeyRisk(state, to);
    const time =
      hours < 20
        ? `about ${Math.max(1, Math.round(hours))} hours`
        : `about ${Math.round(hours / 24)} days`;
    const danger = chance < 0.25 ? 'Calm' : chance < 0.6 ? 'Uneasy' : 'Dangerous';
    return {
      time,
      danger: `${danger} · something may find you on the way (${Math.round(chance * 100)}%)`,
    };
  }
}
