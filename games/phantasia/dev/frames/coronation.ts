import { Vector3 } from 'three';
import { AdventurerFigure } from '../../src/actors/adventurer/figure';
import * as gear from '../../src/actors/adventurer/gear';
import { cloakColours, defaultLook } from '../../src/actors/adventurer/look';
import { THRONE_AT, ThroneHill } from '../../src/rings/throne-hill';
import { onDetailLayer } from '../../src/stage/layers';
import { QUALITY } from '../../src/stage/stage';
import { wind } from '../../src/world/wind';
import { THRONE_SEAT_HEIGHT } from '../../src/world/throne';
import { GLYPHS } from '../../src/ui/glyphs';
import type { ComposeFrame } from './composition';
import { SHOWCASE_LOOKS } from './lineup';

/**
 * Hero frame 3: the coronation. Light breaks through the cloud onto the throne, the crown
 * settles, the banners lift, and the rivals nearby kneel or turn away by their memory of the
 * hero: two who were helped kneel, Maren, once taxed, walks off down the hill.
 */
export const coronation: ComposeFrame = ({ stage, overlay, appearance }) => {
  const ring = new ThroneHill({ quality: QUALITY.high, appearance });
  ring.coronationWind = 1;
  const top = ring.top;
  const hero = new AdventurerFigure(SHOWCASE_LOOKS.fighter, {
    seatHeight: THRONE_SEAT_HEIGHT + 0.1,
  });
  hero.placeAt(THRONE_AT.x, top + 0.04, THRONE_AT.z + 0.08, 0);
  hero.setStance('seated');
  hero.setMood('win');
  ring.scene.add(hero.root);
  const crown = onDetailLayer(gear.crown(hero.design.proportions.headSize));
  ring.scene.add(crown);

  const kneeling = [
    {
      look: SHOWCASE_LOOKS.elf,
      at: new Vector3(-1.5, 0, THRONE_AT.z + 2.7),
      facing: Math.PI + 0.45,
    },
    {
      look: SHOWCASE_LOOKS.dwarf,
      at: new Vector3(1.45, 0, THRONE_AT.z + 2.5),
      facing: Math.PI - 0.5,
    },
    {
      look: SHOWCASE_LOOKS.halfling,
      at: new Vector3(0.2, 0, THRONE_AT.z + 3.5),
      facing: Math.PI - 0.1,
    },
  ].map(({ look, at, facing }) => {
    const rival = new AdventurerFigure({ ...look, seed: `${look.seed}-rival` });
    rival.placeAt(at.x, ring.groundAt(at.x, at.z) + 0.04, at.z, facing);
    rival.setStance('kneel');
    ring.scene.add(rival.root);
    return rival;
  });
  const maren = new AdventurerFigure(
    defaultLook('mage', {
      ...cloakColours('Rowan'),
      garment: 0x6e2a24,
      skin: 0xc2916c,
      hair: 0x2b1d14,
      hairStyle: 'tied',
      face: 'heart',
      mark: 'feather',
      seed: 'maren',
    }),
    { hood: 'up-pointed' },
  );
  ring.scene.add(maren.root);

  const card = document.createElement('div');
  card.className = 'rw-hud';
  card.innerHTML = `
    <div class="rw-hall-pill rw-panel">${GLYPHS.pause}<span>Pause</span><kbd>Esc</kbd></div>
    <section class="rw-crowned rw-panel" aria-live="polite">
      <span class="rw-kicker">${GLYPHS.crown} Day 41 · The Throne Hill</span>
      <h1>Queen Wren</h1>
      <p>The crown is yours. Three rivals kneel; Maren turns away and walks down the hill.</p>
    </section>`;
  overlay.append(card);

  const eye = new Vector3(2.5, top + 2.05, 4.9);
  const target = new Vector3(-0.35, top + 1.3, THRONE_AT.z + 0.2);
  const crownAt = new Vector3();
  return {
    ring,
    settle: 3,
    update(now, delta) {
      wind.uTime.value = now;
      // Maren walks off along the dais edge towards the western steps, back to the throne.
      const walked = now * 0.7;
      const mx = -1.9 - walked * 0.8;
      const mz = -1.9 + walked * 0.55;
      maren.position.set(mx, ring.groundAt(mx, mz) + 0.04, mz);
      maren.facing = Math.atan2(-0.8, 0.55);
      maren.speed = 0.7;
      hero.update(now, delta);
      for (const rival of kneeling) rival.update(now, delta);
      maren.update(now, delta);
      hero.headTop(crownAt);
      crown.position.copy(crownAt).add(new Vector3(0, -hero.design.proportions.headSize * 0.42, 0));
      crown.rotation.set(-0.06, 0.3, 0.04);
      ring.update(now, delta, hero.position);
      stage.camera.position.copy(eye);
      stage.camera.lookAt(target);
      ring.aimFill(stage.camera.position, hero.position);
    },
  };
};
