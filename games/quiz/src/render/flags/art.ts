/**
 * The drawing kit for national flags. Each flag is drawn on its own grid (`width` × `height` in the
 * units of its construction sheet, so the official ratio), and every number in a flag's recipe can
 * be checked against that sheet line by line. Everything is plain SVG markup: no raster, no fonts
 * except where a flag carries Latin lettering.
 */

export interface FlagArt {
  /** The flag's grid, in the units of its construction sheet. */
  readonly width: number;
  readonly height: number;
  /** SVG elements in that grid. */
  readonly body: string;
}

/** A flag recipe, keyed by ISO 3166-1 alpha-2 code in the region files. */
export type FlagRecipes = Readonly<Record<string, () => FlagArt>>;

/** Flags deliberately not drawn, with the reason; their countries keep every other question. */
export type SkippedFlags = Readonly<Record<string, string>>;

const round = (value: number): string => String(Math.round(value * 1000) / 1000);

export const rect = (x: number, y: number, w: number, h: number, fill: string): string =>
  `<rect x="${round(x)}" y="${round(y)}" width="${round(w)}" height="${round(h)}" fill="${fill}"/>`;

export const circle = (cx: number, cy: number, r: number, fill: string): string =>
  `<circle cx="${round(cx)}" cy="${round(cy)}" r="${round(r)}" fill="${fill}"/>`;

export const ellipse = (cx: number, cy: number, rx: number, ry: number, fill: string): string =>
  `<ellipse cx="${round(cx)}" cy="${round(cy)}" rx="${round(rx)}" ry="${round(ry)}" fill="${fill}"/>`;

export const polygon = (points: readonly (readonly [number, number])[], fill: string): string =>
  `<polygon points="${points.map(([x, y]) => `${round(x)},${round(y)}`).join(' ')}" fill="${fill}"/>`;

/** Free path data, for curves the shapes above cannot make. */
export const path = (d: string, fill: string, extra = ''): string =>
  `<path d="${d}" fill="${fill}"${extra ? ` ${extra}` : ''}/>`;

/** A group, for transforms (rotation, mirroring) shared by several shapes. */
export const group = (transform: string, ...children: string[]): string =>
  `<g transform="${transform}">${children.join('')}</g>`;

/**
 * A regular star. `rotation` is in degrees, clockwise; 0 puts a point straight up. The inner
 * radius of a true five-pointed star is outer × 0.381966; pass `inner` for other stars.
 */
export function star(
  cx: number,
  cy: number,
  outer: number,
  fill: string,
  options: { points?: number; inner?: number; rotation?: number } = {},
): string {
  const points = options.points ?? 5;
  const inner = options.inner ?? (points === 5 ? outer * 0.381966 : outer * 0.5);
  const start = ((options.rotation ?? 0) - 90) * (Math.PI / 180);
  const corners: [number, number][] = [];
  for (let i = 0; i < points * 2; i++) {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = start + (i * Math.PI) / points;
    corners.push([cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)]);
  }
  return polygon(corners, fill);
}

/** Equal horizontal bands, top to bottom. */
export function horizontal(width: number, height: number, colours: readonly string[]): FlagArt {
  const band = height / colours.length;
  return { width, height, body: colours.map((c, i) => rect(0, i * band, width, band, c)).join('') };
}

/** Equal vertical bands, hoist to fly. */
export function vertical(width: number, height: number, colours: readonly string[]): FlagArt {
  const band = width / colours.length;
  return {
    width,
    height,
    body: colours.map((c, i) => rect(i * band, 0, band, height, c)).join(''),
  };
}

/** Unequal horizontal bands: each `[colour, size]` in grid units, top to bottom. */
export function stripes(
  width: number,
  height: number,
  bands: readonly (readonly [string, number])[],
): string {
  let y = 0;
  return bands
    .map(([colour, size]) => {
      const band = rect(0, y, width, size, colour);
      y += size;
      return band;
    })
    .join('');
}

/** A Nordic cross: the vertical bar sits towards the hoist. */
export function nordic(
  width: number,
  height: number,
  field: string,
  cross: string,
  barX: number,
  barWidth: number,
  inner?: { colour: string; inset: number },
): FlagArt {
  const barY = (height - barWidth) / 2;
  let body =
    rect(0, 0, width, height, field) +
    rect(barX, 0, barWidth, height, cross) +
    rect(0, barY, width, barWidth, cross);
  if (inner) {
    const w = barWidth - 2 * inner.inset;
    body +=
      rect(barX + inner.inset, 0, w, height, inner.colour) +
      rect(0, barY + inner.inset, width, w, inner.colour);
  }
  return { width, height, body };
}

/** A flag as a whole: its grid and the shapes on it. */
export const flag = (width: number, height: number, ...shapes: string[]): FlagArt => ({
  width,
  height,
  body: shapes.join(''),
});
