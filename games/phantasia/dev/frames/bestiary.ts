import { Box3, Vector3 } from 'three';
import { buildCreature, formOf } from '../../src/actors/creatures/bestiary';
import { Clearing } from '../../src/rings/clearing';
import { QUALITY } from '../../src/stage/stage';
import { wind } from '../../src/world/wind';
import type { ComposeFrame } from './composition';

/**
 * A row of creatures from the bestiary, `?ids=19,24,35`, each scaled to the same height so a
 * pixie reads as well as a titan (each fitted to its slot); `?turn=` turns them all.
 */
export const bestiary: ComposeFrame = ({ stage, appearance, params }) => {
  const ring = new Clearing({ quality: QUALITY.high, appearance });
  const ids = (params.get('ids') ?? '19,24,35,66,47,93').split(',').map(Number);
  const turn = Number(params.get('turn') ?? '0');
  // Each creature fills a slot this wide; its own size is fitted to the slot, long ones by length.
  const slot = 2.2;
  const creatures = ids.flatMap((id, k) => {
    const form = formOf(id);
    const creature = form ? buildCreature(form, k) : null;
    if (!creature) return [];
    const x = (k - (ids.length - 1) / 2) * slot;
    const long = form!.plan === 'beast' || form!.plan === 'wyrm' || form!.plan === 'crawler';
    const box = new Box3().setFromObject(creature.root);
    creature.update(0, 0);
    box.setFromObject(creature.root);
    const extent = box.getSize(new Vector3());
    const fit = Math.min((slot * 0.9) / Math.max(extent.x, extent.z, 0.1), 1.9 / Math.max(extent.y, 0.1));
    creature.root.scale.setScalar(fit);
    creature.position.set(x, ring.groundAt(x, 0), 0);
    // Long creatures stand side on, heads to the right, so their length and head both read.
    creature.facing = turn + (long ? Math.PI / 2 : 0);
    ring.scene.add(creature.root);
    creature.setNight(appearance === 'dark');
    return [creature];
  });
  stage.camera.fov = 30;
  stage.camera.updateProjectionMatrix();
  stage.camera.position.set(0, 1.25, ids.length * slot * 0.95 + 1.5);
  return {
    ring,
    settle: 1.5,
    update(now, delta) {
      wind.uTime.value = now;
      for (const creature of creatures) creature.update(now, delta);
      ring.update(now, delta, creatures[0]?.position ?? stage.camera.position);
      stage.camera.lookAt(0, 0.9, 0);
      ring.aimFill(stage.camera.position, creatures[0]?.position ?? stage.camera.position);
    },
  };
};
