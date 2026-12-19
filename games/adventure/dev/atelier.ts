import '../src/ui/styles.css';
import './fonts';
import { Vector3 } from 'three';
import { Bag } from '../src/ui/overlays';
import { ThingsLayer } from '../src/book/things';
import { objectLocations } from '../src/data';
import { PLATES } from './plates';
import { Showcase } from './showcase';
import { NO_WEBGL, showNotice, webglAvailable } from '../src/stage/support';

/**
 * The atelier: one hero plate on the full game screen, for the owner's checkpoints.
 *
 * `?plate=<name>` picks the plate, `?look=light|dark` the appearance, `?lamp=low` a weak
 * battery, `?at=<seconds>` stops the clock that far into the plate's act (otherwise the act is
 * played to its end), `?motion=reduce` reduced motion.
 */

const params = new URLSearchParams(location.search);
const plateName = params.get('plate') ?? 'road';
const plate = PLATES[plateName];
if (!plate) throw new Error(`no plate called ${plateName}`);
const appearance = params.get('look') === 'dark' ? 'dark' : 'light';
const reducedMotion = params.get('motion') === 'reduce';

const app = document.getElementById('app')!;
// The book's styles are scoped to its root (as inside the Hall).
app.classList.add('uf-root');
// `?nowebgl` shows the card a browser without WebGL gets, for its screenshot.
if (!webglAvailable() || params.has('nowebgl')) {
  showNotice(app, NO_WEBGL);
  throw new Error('WebGL 2 is not available');
}
app.replaceChildren();
const stageHost = document.createElement('main');
stageHost.className = 'stage';
stageHost.setAttribute('aria-label', 'The pop-up book');
const pageHost = document.createElement('div');
pageHost.className = 'page-host';
app.append(stageHost, pageHost);

await document.fonts.ready;
const show = new Showcase(stageHost, pageHost, { appearance, reducedMotion });
show.text.setStatus(plate.status ?? { score: 0, turns: 0, lamp: 1 });
show.text.setChips(plate.chips ?? { verbs: [], here: [] });
if (plate.carried !== undefined) {
  const bag = new Bag();
  bag.set(plate.carried);
  stageHost.append(bag.element);
}
const scenes = plate.rooms(show.stock, show.rng);
const rooms = scenes.map((scene, i) =>
  show.place(scene, plate.origins?.[i] ?? new Vector3(i * 60, 0, 0)),
);
// Things stand where the game starts them; `?taken=2,19` takes some away, to show that a
// glimpse through a door keeps step with the room it looks into.
const taken = new Set((params.get('taken') ?? '').split(',').filter(Boolean).map(Number));
const objectsAt = (location: number) =>
  Object.entries(objectLocations)
    .filter(
      ([object, placement]) => placement.initialLocation === location && !taken.has(Number(object)),
    )
    .map(([object]) => ({ object: Number(object), state: 0 }));
if (plate.location !== undefined) {
  const things = new ThingsLayer(show.stock, show.rng.split('things'));
  const scene = scenes[scenes.length - 1]!;
  // As in the game: what a drawing already shows (the rug under the dragon) gets no cutout.
  const shown = new Set(
    Object.values(scene.fixedObjects ?? {}).flatMap(
      (drawn) => (drawn.userData.represents as number[] | undefined) ?? [],
    ),
  );
  things.stockRoom(
    scene,
    (where) => objectsAt(where).filter((t) => !shown.has(t.object)),
    plate.location,
  );
}
show.setLowLamp(plate.lowLamp ?? params.get('lamp') === 'low');
if (params.get('lamp') === 'off') show.lighting.lampScale = 0;
show.start();
show.stage.clock.hold();
const shown = rooms[rooms.length - 1]!;
if (plate.move && rooms.length > 1) {
  show.open(rooms[0]!);
  show.finish();
  show.travel(rooms[0]!, shown, plate.move);
} else {
  show.open(shown);
}
const at = params.get('at');
if (at === null) show.finish();
const view = params.get('view');
const placed = shown.scene.views?.[view ?? ''];
if (placed) {
  show.rig.current = {
    eye: placed.eye.clone().add(shown.origin),
    look: placed.look.clone().add(shown.origin),
  };
} else show.stage.clock.advance(Number(at));
show.stage.draw();
if (at === null && !params.has('hold')) show.stage.clock.release();

Object.assign(window, {
  __atelier: {
    report: () => ({
      plate: plateName,
      fps: Math.round(show.stage.fps),
      coverage: shown.scene.page === 'cave' ? show.borderCoverage() : null,
    }),
    advance: (seconds: number) => {
      show.stage.clock.advance(seconds);
      show.stage.draw();
    },
  },
  __ready: true,
});
