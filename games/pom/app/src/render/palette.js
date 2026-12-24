// The daylight look's colours, in one place. The night scene keeps its physical,
// tone-mapped colours inside scene.js; the day look is a plain painted palette
// (sRGB, no tone map), so the whole afternoon is changed by editing this object.
// Each entry becomes a `DAY_*` GLSL constant (see dayConstants).

export const DAY = {
  skyZenith: '#6E9CCB',
  skyMid: '#9FC1E0',
  skyHorizon: '#DDE8F0',
  horizonLift: '#F6EEE2',   // the faint warm lift right at the horizon
  lakeNear: '#4F7A92',
  lakeFar: '#7FA3B8',
  glint: '#F2F8FC',
  ridgeFar: '#8EA3B6',
  ridgeNear: '#5B7184',
  shore: '#46596B',
  moonChalk: '#F7F8F6',
  moonMaria: '#B4BEC8',     // the soft grey the maria settle to
  // high contrast: flat sky, ink land, a slate unlit limb so the whole disc stays visible
  hcSky: '#DCE9F4',
  hcInk: '#10202F',
  hcWater: '#4E7C9C',
  hcLimb: '#4A6178',
  // calendar mini Moons sit on a paper panel, so the unlit part is drawn, not left clear
  miniUnlit: '#7A92A9',
  miniRim: '#58728C',
};

function rgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => (v / 255).toFixed(4));
}

/** GLSL `const vec3 DAY_<NAME>` lines for every palette entry. */
export function dayConstants() {
  return Object.entries(DAY)
    .map(([key, hex]) => `const vec3 DAY_${key.replace(/[A-Z]/g, (c) => `_${c}`).toUpperCase()} = vec3(${rgb(hex).join(', ')});`)
    .join('\n');
}
