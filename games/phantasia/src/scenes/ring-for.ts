import { Beyond } from '../rings/beyond';
import { CinderBarrens } from '../rings/cinder-barrens';
import { EmberWood } from '../rings/ember-wood';
import { Frostwall } from '../rings/frostwall';
import { Heartland } from '../rings/heartland';
import { LastMile } from '../rings/last-mile';
import type { Ring, RingContext } from '../rings/ring';
import { Saltreach } from '../rings/saltreach';
import { Stonefold } from '../rings/stonefold';
import {
  cinderLayout,
  emberLayout,
  frostwallLayout,
  heartlandLayout,
  saltreachLayout,
  stonefoldLayout,
  type SceneSpec,
} from './layouts';

/** The painted ring for a scene, composed from its seed by that ring's own layout. */
export function ringFor(spec: SceneSpec, context: RingContext): Ring {
  switch (spec.ring) {
    case 'ember-wood':
      return new EmberWood(context, emberLayout(spec));
    case 'stonefold':
      return new Stonefold(context, stonefoldLayout(spec));
    case 'saltreach':
      return new Saltreach(context, saltreachLayout(spec));
    case 'frostwall':
      return new Frostwall(context, frostwallLayout(spec));
    case 'cinder-barrens':
      return new CinderBarrens(context, cinderLayout(spec));
    // The edge of the world keeps its one composed scene: the stones, the mist, the last cairn.
    case 'last-mile':
      return new LastMile(context);
    case 'beyond':
      return new Beyond(context, heartlandLayout(spec));
    default:
      return new Heartland(context, heartlandLayout(spec));
  }
}
