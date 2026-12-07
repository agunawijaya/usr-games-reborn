/**
 * The studio is composed on a 1920 × 1080 sheet. The canvas and the DOM layer above it share
 * one mapping from sheet to screen, so a podium drawn on the canvas and the name typed into the
 * DOM always line up. The sheet is fitted whole into the window; the canvas paints the wall and
 * floor on past its edges, so other aspect ratios show more studio, never black bars.
 */

export const SHEET = { width: 1920, height: 1080 } as const;

export interface SheetFit {
  readonly scale: number;
  readonly offsetX: number;
  readonly offsetY: number;
  readonly viewWidth: number;
  readonly viewHeight: number;
}

export function fitSheet(viewWidth: number, viewHeight: number): SheetFit {
  const scale = Math.min(viewWidth / SHEET.width, viewHeight / SHEET.height);
  return {
    scale,
    offsetX: (viewWidth - SHEET.width * scale) / 2,
    offsetY: (viewHeight - SHEET.height * scale) / 2,
    viewWidth,
    viewHeight,
  };
}

/** The part of the sheet's coordinate space the window shows, which may reach past the sheet. */
export function visibleSheetRect(fit: SheetFit): {
  x: number;
  y: number;
  width: number;
  height: number;
} {
  return {
    x: -fit.offsetX / fit.scale,
    y: -fit.offsetY / fit.scale,
    width: fit.viewWidth / fit.scale,
    height: fit.viewHeight / fit.scale,
  };
}

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** Where everything stands, in sheet pixels. Party moves the host aside for four podiums. */
export interface StageLayout {
  readonly horizon: number;
  readonly board: Box;
  readonly header: Box;
  readonly host: { readonly collarX: number; readonly collarY: number; readonly scale: number };
  readonly lectern: Box;
  readonly desk: {
    readonly cx: number;
    readonly top: number;
    readonly rx: number;
    readonly ry: number;
    readonly depth: number;
  } | null;
  readonly deskScreen: Box | null;
  readonly podiums: readonly Box[];
  readonly bubble: Box;
}

export const SOLO_LAYOUT: StageLayout = {
  horizon: 640,
  header: { x: 560, y: 80, width: 800, height: 64 },
  board: { x: 470, y: 158, width: 980, height: 420 },
  host: { collarX: 286, collarY: 452, scale: 1 },
  lectern: { x: 148, y: 618, width: 276, height: 350 },
  desk: { cx: 960, top: 700, rx: 560, ry: 50, depth: 212 },
  deskScreen: { x: 624, y: 732, width: 672, height: 138 },
  podiums: [{ x: 1528, y: 588, width: 262, height: 372 }],
  bubble: { x: 28, y: 118, width: 420, height: 100 },
};

export const PARTY_LAYOUT: StageLayout = {
  horizon: 640,
  header: { x: 560, y: 72, width: 800, height: 60 },
  board: { x: 470, y: 144, width: 980, height: 470 },
  host: { collarX: 210, collarY: 470, scale: 0.92 },
  lectern: { x: 86, y: 628, width: 248, height: 340 },
  desk: null,
  deskScreen: null,
  podiums: [
    { x: 398, y: 664, width: 286, height: 300 },
    { x: 738, y: 664, width: 286, height: 300 },
    { x: 1078, y: 664, width: 286, height: 300 },
    { x: 1418, y: 664, width: 286, height: 300 },
  ],
  bubble: { x: 24, y: 140, width: 400, height: 100 },
};
