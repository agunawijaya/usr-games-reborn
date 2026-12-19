import { Vector3 } from 'three';
import { cloakColours } from '../../src/actors/adventurer/look';
import { MAP_RINGS, PaintedMap } from '../../src/map/painted-map';
import { hex } from '../../src/rings/ring';
import { QUALITY } from '../../src/stage/stage';
import { GLYPHS } from '../../src/ui/glyphs';
import type { ComposeFrame } from './composition';

const EXPLORED = 3;

/**
 * Hero frame 4: the painted map. The world in small under the same brush: walked rings in full
 * colour, the rest under cloud; the hero's pin, where rivals were last seen, and a planned journey.
 */
export const map: ComposeFrame = ({ stage, overlay, appearance }) => {
  const ring = new PaintedMap({ quality: QUALITY.high, appearance }, EXPLORED);
  const hero = { x: 5, z: 19 };
  const goal = { x: 22, z: 31 };
  ring.addPin(hero, hex(cloakColours('Kingfisher').cloak), 5.5, true);
  const rivals = [
    {
      name: 'Maren',
      note: 'last seen day 38',
      at: { x: -12, z: 30 },
      colour: cloakColours('Rowan').cloak,
    },
    {
      name: 'Ash',
      note: 'last seen day 40',
      at: { x: 14, z: -24 },
      colour: cloakColours('Moss').cloak,
    },
    {
      name: 'Tamsin',
      note: 'last seen day 35',
      at: { x: 30, z: 18 },
      colour: cloakColours('Saffron').cloak,
    },
  ];
  for (const rival of rivals) ring.addPin(rival.at, hex(rival.colour), 4, false);
  ring.addJourney(hero, goal);

  const layer = document.createElement('div');
  layer.className = 'rw-hud rw-maplayer';
  const labels: { element: HTMLElement; at: Vector3 }[] = [];
  const label = (text: string, at: Vector3, kind: string) => {
    const element = document.createElement('div');
    element.className = `rw-maplabel rw-maplabel--${kind}`;
    element.innerHTML = text;
    layer.append(element);
    labels.push({ element, at });
  };
  // Walked rings are named on the land; rumoured ones are written on the cloud that hides them.
  const placeOf: [number, number][] = [
    [11, 5],
    [-17, 10],
    [-22, -30],
    [-50, 8],
    [-46, -36],
    [-8, -62],
    [40, -70],
    [74, -40],
  ];
  MAP_RINGS.forEach((mapRing, index) => {
    const walked = index < EXPLORED;
    const [x, z] = placeOf[index]!;
    label(
      walked ? mapRing.name : `${mapRing.name}<small>heard of, not yet walked</small>`,
      new Vector3(x, walked ? 6 : 17, z),
      walked ? 'ring' : 'rumour',
    );
  });
  label(`${GLYPHS.crown}<span>The Throne Hill</span>`, new Vector3(0, 6, 0), 'place');
  label('<span>You</span>', new Vector3(hero.x, 9, hero.z), 'you');
  for (const rival of rivals)
    label(
      `<span>${rival.name}</span><small>${rival.note}</small>`,
      new Vector3(rival.at.x, 7.5, rival.at.z),
      'rival',
    );

  const panel = document.createElement('section');
  panel.className = 'rw-mappanel rw-panel';
  panel.innerHTML = `
    <header><span class="rw-kicker">${GLYPHS.map} The map · M</span><h2>The rings of the world</h2></header>
    <ol class="rw-ringlist">
      ${MAP_RINGS.map((mapRing, index) => {
        const state =
          index < EXPLORED
            ? index === 1
              ? 'here'
              : 'walked'
            : index === 6 || index === 7
              ? 'far'
              : 'unknown';
        const words = {
          here: 'You are here',
          walked: 'Walked',
          unknown: 'Not yet walked',
          far: 'Beyond the stones',
        }[state];
        return `<li class="rw-ringlist__item rw-ringlist__item--${state}"><span class="rw-swatch" style="background:#${(appearance === 'light' ? mapRing.ground : mapRing.groundNight).getHexString()}"></span><span>${mapRing.name}</span><small>${words}</small></li>`;
      }).join('')}
    </ol>
    <div class="rw-journey">
      <span class="rw-kicker">Planned journey</span>
      <h3>Into the Stonefold</h3>
      <dl><div><dt>Takes</dt><dd>about 3 days</dd></div><div><dt>Danger</dt><dd>Uneasy</dd></div><div><dt>On the way</dt><dd>a trading post, if the rumour is true</dd></div></dl>
      <div class="rw-journey__actions"><button class="rw-button rw-button--go">Set out <kbd>Enter</kbd></button><button class="rw-button">Close map <kbd>Esc</kbd></button></div>
    </div>`;
  layer.append(panel);
  const pill = document.createElement('div');
  pill.className = 'rw-hall-pill rw-panel';
  pill.innerHTML = `${GLYPHS.pause}<span>Pause</span><kbd>Esc</kbd>`;
  layer.append(pill);
  overlay.append(layer);

  const eye = new Vector3(-8, 112, 116);
  const target = new Vector3(18, 0, 6);
  return {
    ring,
    settle: 1,
    update(now, delta) {
      ring.update(now, delta, new Vector3());
      stage.camera.position.copy(eye);
      stage.camera.lookAt(target);
      stage.camera.updateMatrixWorld();
      ring.aimFill(eye, target);
      for (const { element, at } of labels) {
        const screen = at
          .clone()
          .setY(at.y + ring.groundAt(at.x, at.z))
          .project(stage.camera);
        element.style.left = `${(screen.x * 0.5 + 0.5) * 100}%`;
        element.style.top = `${(-screen.y * 0.5 + 0.5) * 100}%`;
      }
    },
  };
};
