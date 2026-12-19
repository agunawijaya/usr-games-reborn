import { Group } from 'three';
import type { Rng } from '@usr-games/kit';
import { cut, ellipse, handCut, printed, rounded, v, FOLIO, type Outline } from '../paper/cut';
import { hatchFace } from '../paper/prints';
import type { PaperStock } from '../paper/materials';
import { place } from '../scenes/builder';
import { Beat, giveIdle, innerBody, outAndBack, swinging, taps, type Idle } from './idle';

/**
 * The little bird: a round songbird in sunny yellow with russet wings, singing with its beak open.
 * Seen side on, facing +x, feet on y = 0, about a fifth of the dwarf's height. The wing, the head
 * and the lower beak are hinged so it can flutter, look about and sing.
 */

export interface Bird {
  root: Group;
  wing: Group;
  beak: Group;
}

const LAYER = 0.02;
const HEAD_Y = 0.48;
const BEAK_SHUT = -0.08;

export function buildBird(stock: PaperStock, rng: Rng): Bird {
  const root = new Group();
  // Legs: two thin strokes and toes gripping the ground.
  for (const x of [-0.02, 0.06]) {
    root.add(
      place(
        cut(
          stock,
          'beak',
          [v(x - 0.012, 0), v(x + 0.012, 0), v(x + 0.012, 0.12), v(x - 0.012, 0.12)],
          { thickness: FOLIO, shadows: false },
        ),
        0,
        0,
        0,
      ),
    );
    root.add(
      place(
        cut(
          stock,
          'beak',
          [v(x - 0.05, 0), v(x + 0.06, 0), v(x + 0.06, 0.015), v(x - 0.05, 0.015)],
          { thickness: FOLIO, shadows: false },
        ),
        0,
        0,
        0,
      ),
    );
  }
  // The tail: three feathers fanned behind.
  for (let i = 0; i < 3; i++) {
    const feather: Outline = rounded(
      [v(-0.12, 0.22), v(-0.4, 0.3 + i * 0.07), v(-0.42, 0.36 + i * 0.07), v(-0.14, 0.3)],
      2,
    );
    root.add(
      place(
        cut(stock, i === 1 ? 'birdWing' : 'birdBody', handCut(feather, rng, 0.003, 0.03), {
          thickness: FOLIO,
        }),
        0,
        0,
        LAYER * (i - 1),
      ),
    );
  }
  const body: Outline = rounded(
    [
      v(-0.2, 0.14),
      v(0.12, 0.1),
      v(0.24, 0.24),
      v(0.22, 0.42),
      v(0.12, 0.5),
      v(-0.08, 0.46),
      v(-0.22, 0.32),
    ],
    4,
  );
  root.add(
    place(
      printed(stock, 'birdBody', handCut(body, rng, 0.003, 0.03), hatchFace('bird-body', 6, 0.7)),
      0,
      0,
      LAYER,
    ),
  );
  root.add(
    place(
      cut(
        stock,
        'birdBreast',
        rounded([v(0.0, 0.12), v(0.16, 0.16), v(0.22, 0.3), v(0.14, 0.38), v(0.02, 0.28)], 3),
        { thickness: FOLIO },
      ),
      0,
      0,
      LAYER * 2,
    ),
  );
  // The head: a round crown, a bright eye with a glint, and the beak.
  const head = new Group();
  head.position.set(0.16, HEAD_Y, LAYER * 2.5);
  head.add(
    cut(stock, 'birdBody', handCut(ellipse(0, 0, 0.12, 0.11, 18), rng, 0.002, 0.02), {
      thickness: FOLIO,
    }),
  );
  head.add(
    place(
      cut(
        stock,
        'birdWing',
        rounded([v(-0.1, 0.06), v(0.02, 0.11), v(0.08, 0.06), v(-0.04, 0.02)], 2),
        { thickness: FOLIO },
      ),
      0,
      0,
      LAYER * 0.5,
    ),
  );
  head.add(
    place(
      cut(stock, 'ink', ellipse(0.04, 0.02, 0.026, 0.028, 10), {
        thickness: FOLIO,
        shadows: false,
      }),
      0,
      0,
      LAYER,
    ),
  );
  head.add(
    place(
      cut(stock, 'glint', ellipse(0.05, 0.03, 0.008, 0.008, 6), {
        thickness: FOLIO,
        shadows: false,
      }),
      0,
      0,
      LAYER * 1.3,
    ),
  );
  head.add(
    place(
      cut(stock, 'beak', [v(0.1, 0.02), v(0.22, 0.0), v(0.1, -0.02)], { thickness: FOLIO }),
      0,
      0,
      LAYER * 0.8,
    ),
  );
  const beak = new Group();
  beak.position.set(0.1, -0.02, LAYER * 0.7);
  beak.add(cut(stock, 'beak', [v(0, 0), v(0.1, -0.03), v(0, -0.04)], { thickness: FOLIO }));
  beak.rotation.z = BEAK_SHUT;
  head.add(beak);
  root.add(head);
  // The wing: folded at the side, hinged at the shoulder to flutter.
  const wing = new Group();
  wing.position.set(0.06, 0.4, LAYER * 3);
  const feathers: Outline = rounded(
    [v(0, 0), v(-0.28, -0.04), v(-0.34, -0.12), v(-0.22, -0.2), v(0.02, -0.14)],
    3,
  );
  wing.add(
    printed(
      stock,
      'birdWing',
      handCut(feathers, rng, 0.003, 0.03),
      hatchFace('bird-wing', 5, 0.4),
      { thickness: FOLIO },
    ),
  );
  for (let i = 0; i < 3; i++) {
    wing.add(
      place(
        cut(
          stock,
          'birdBody',
          [v(-0.12 - i * 0.07, -0.08), v(-0.2 - i * 0.07, -0.1), v(-0.2 - i * 0.07, -0.16)],
          { thickness: FOLIO, shadows: false },
        ),
        0,
        0,
        LAYER * 0.4,
      ),
    );
  }
  root.add(wing);
  const perch = innerBody(root);
  giveIdle(root, ...birdLife(rng.split('life'), perch, head, wing, beak));
  return { root, wing, beak };
}

/**
 * The little bird is never still for long: it flutters its wing, hops on the spot, cocks its head,
 * and now and then sings, its beak opening on every chirp of the song it starts.
 */
function birdLife(rng: Rng, body: Group, head: Group, wing: Group, beak: Group): Idle[] {
  const flutter = swinging(rng.split('flutter'), wing, 'z', -0.95, [2.5, 6], 0.55, (u) =>
    taps(u, 4),
  );
  const cock = swinging(
    rng.split('cock'),
    head,
    'z',
    () => (rng.chance(0.5) ? 0.22 : -0.16),
    [1.6, 4],
    0.9,
  );
  const hopping = new Beat(rng.split('hop'), [3.5, 8], 0.36);
  const hop: Idle = {
    run({ now }) {
      const u = hopping.at(now);
      body.position.y = u < 0 ? 0 : 0.14 * Math.sin(Math.PI * u);
      body.rotation.z = u < 0 ? 0 : 0.12 * Math.sin(Math.PI * u);
    },
    rest() {
      body.position.y = 0;
      body.rotation.z = 0;
    },
  };
  const song = new Beat(rng.split('song'), [4, 9], 0.6, [0.8, 3]);
  let singing = false;
  const sing: Idle = {
    run({ now, cue }) {
      const u = song.at(now);
      if (u >= 0 && !singing) cue('bird-song');
      singing = u >= 0;
      // Three chirps, as the song's own voice sings them, with the head lifted a little.
      beak.rotation.z = BEAK_SHUT - 0.5 * taps(u, 3);
      head.position.y = HEAD_Y + 0.02 * outAndBack(u);
    },
    rest() {
      beak.rotation.z = BEAK_SHUT;
      head.position.y = HEAD_Y;
    },
  };
  return [flutter, cock, hop, sing];
}
