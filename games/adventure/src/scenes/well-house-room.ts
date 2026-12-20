import { Vector3 } from 'three';
import type { Rng } from '@usr-games/kit';
import { meadowFace } from '../paper/prints';
import type { PaperStock } from '../paper/materials';
import { framing } from '../stage/camera';
import { roomSentences } from '../story/text';
import { RoomBuilder, type PlanPoint } from './builder';
import { GROUND_WORDS } from './click-words';
import { buildWellHouse, HOUSE } from './well-house';
import type { RoomScene } from './room';

/**
 * Inside the building, location 3: the well house with its front cut away like a doll's house,
 * drawn at a larger size so the room fills the page. It is the same model the reader saw from the
 * road, so the table, the spring and the outlet are where the open door and window showed them,
 * and whatever is still here stands on the same places.
 */

/** The room is the house drawn half as big again, so its things read as clearly as the reader needs. */
const SCALE = 1.7;

export function buildWellHouseRoom(stock: PaperStock, rng: Rng): RoomScene {
  const b = new RoomBuilder(stock, rng.split('well-house-room'));
  const ground: PlanPoint[] = [
    [-11, -9],
    [11, -9],
    [11, 8],
    [-11, 8],
  ];
  b.labelled(GROUND_WORDS, () =>
    b.flap('grass', ground, {
      delay: 0,
      line: 0,
      face: meadowFace('well-house-ground'),
      duration: 0.4,
    }),
  );
  const house = buildWellHouse(b.stock, b.rng.split('house'), { cutaway: true });
  house.group.scale.setScalar(SCALE);
  b.labelled(['wall', 'walls', 'building', 'house'], () =>
    b.stand(house.group, {
      at: [0, (HOUSE.depth * SCALE) / 2 - 0.4],
      delay: 0.1,
      duration: 0.6,
      line: 0,
      crease: HOUSE.width * SCALE,
    }),
  );
  const backWall = -HOUSE.depth * SCALE + (HOUSE.depth * SCALE) / 2 - 0.4;
  return {
    id: 'well-house',
    page: 'surface',
    title: 'Inside the Well House',
    lines: roomSentences(3),
    group: b.group,
    popup: b.popup,
    framing: framing(new Vector3(0.9, 4.9, 12.8), new Vector3(0.2, 2.2, backWall + 1.2)),
    spots: {},
    places: house.places,
    anchors: b.anchors,
    setAppearance: house.setAppearance,
  };
}
