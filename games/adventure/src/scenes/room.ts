import type { RoomFill } from '../stage/lighting';
import type { Group, Object3D, Vector3 } from 'three';
import type { PopUp } from '../paper/hinge';
import type { Appearance, PageKind } from '../paper/palette';
import type { Framing } from '../stage/camera';
import type { Anchor } from './builder';

/** Where an object rests in a room, and whether it lies flat there or stands up. */
export interface DropSpot {
  at: Vector3;
  yaw: number;
}

/** Everything the book needs to open, light and frame one room. */
export interface RoomScene {
  id: string;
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
  /**
   * The air of a big room: how far the paper fades into haze, and its colour. Giant halls fade
   * their far arches into a paler haze, so they read as receding layers instead of black.
   */
  haze?: { near: number; far: number; colour?: Record<Appearance, number> };
  /**
   * Places where things stand in this room: empty anchors inside its pieces, so an object rises
   * and folds with whatever it stands on. Rooms without them use `spots`.
   */
  places?: Record<string, Object3D>;
  /**
   * Other locations whose things can be seen from here, such as the inside of the well house
   * through its open door. The book shows what is still there on these places.
   */
  glimpses?: { location: number; places: Record<string, Object3D> }[];
  /**
   * The original's objects that this room draws as part of its scenery (the snake, the troll, the
   * steps, the crystal bridge), by object number. The book shows each only while the engine has it
   * here in a state the original describes (or, if the drawing sets `userData.states`, in one of
   * those states), and the object check counts them as placed.
   */
  fixedObjects?: Record<number, Object3D>;
  /** A cave room's own fill light, for halls too big for the lamp alone (see Lighting). */
  fill?: RoomFill;
  /** A room so low that the lamp's light must fall off more gently (see Lighting.setLowRoom). */
  lowRoom?: boolean;
  /** Other named viewpoints on the finished room, such as a close look through a doorway. */
  views?: Record<string, Framing>;
  /**
   * Above ground: how far round the sun has moved for this page, in radians. Variants of a
   * looping room use it so the same woods fall under a different light.
   */
  sunTurn?: number;
  /** Every hung piece and the ceiling it hangs from, for the anchoring test. */
  anchors?: readonly Anchor[];
  /** Lines about the objects and creatures here, each shown as its piece rises. */
  extraLines?: { text: string; at: number }[];
}
