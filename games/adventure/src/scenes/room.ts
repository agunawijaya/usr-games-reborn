import type { Group, Vector3 } from 'three';
import type { PopUp } from '../paper/hinge';
import type { Appearance, PageKind } from '../paper/palette';
import type { RoomId } from '../story/world';
import type { Framing } from '../stage/camera';

/** Where an object rests in a room, and whether it lies flat there or stands up. */
export interface DropSpot {
  at: Vector3;
  yaw: number;
}

/** Everything the book needs to open, light and frame one room. */
export interface RoomScene {
  id: RoomId;
  page: PageKind;
  /** The heading on the text page. */
  title: string;
  /** The room's description, one sentence per line; pieces rise in step with these. */
  lines: readonly string[];
  /** The room's pieces, in room coordinates; the book places it on the page. */
  group: Group;
  popup: PopUp;
  /** Where the reader looks from once the room stands. */
  framing: Framing;
  /**
   * For rooms too tall for one view: the camera starts at `framing` and tilts up to this as the
   * room rises, so the reader feels the height.
   */
  rising?: Framing;
  spots: Record<string, DropSpot>;
  /** Named places for events, such as where the dwarf hides and where its axe strikes. */
  marks?: Record<string, Vector3>;
  /** Small living motions once the room stands: water, smoke, a swaying snake. */
  animate?(now: number, reducedMotion: boolean): void;
  /** Pieces that differ between day and night, such as the sun and the moon. */
  setAppearance?(appearance: Appearance): void;
}
