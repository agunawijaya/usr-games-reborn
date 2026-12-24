// The two looks of the pond: NIGHT (the original, drawn by the constants in the shaders) and
// DAY ("a grey afternoon": the same pond and rain under a soft overcast sky).
//
// Night has no palette here on purpose: it is what the shaders do when uDay is 0, so it stays
// byte for byte what it was. DAY is the one place to retune the daylight; every colour is the
// sRGB hex a person would pick, turned into the linear light the scene is computed in.
//
// The Hall chooses the look (its light appearance is the grey afternoon); opened on its own
// the pond stays at night unless the URL asks for `look=day`.

const GAMMA = 2.2; // the composite pass encodes with the same simple curve

function linear(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => (c / 255) ** GAMMA);
}

function srgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => c / 255);
}

export const DAY = {
  // the overcast, brightest at the far bank and a little deeper overhead; what a ring of water
  // near the camera reflects is the deeper end, what the far water reflects the bright end
  skyHorizon: '#D3DBDC',
  skyHigh: '#B4C1C3',
  // slate green-grey water, deeper toward the viewer, seen through the reflection
  waterFar: '#6E8481',
  waterNear: '#566D6B',
  // the far bank: sage woods and wet stone, a little darker than the sky it stands against
  bankTree: '#5E6E62',
  bankStone: '#889086',
  // rain: thin cool grey streaks; splash crowns pale grey-white
  streak: '#7F8E91',
  crown: '#EEF2F2',
  // a ring is a dark line with a thin light rim on the side the sky shows in
  ringRim: '#F2F6F6',
  // the page behind the canvas, what the first second fades up from
  paper: '#C5D0D1',
};

/** Writes the look into a program's uniforms (a name a program does not use is skipped). */
export function setLookUniforms(gl, loc, look) {
  const day = look === 'day';
  gl.uniform1f(loc.uDay, day ? 1 : 0);
  if (!day) return;
  gl.uniform3fv(loc.uSkyHorizon, linear(DAY.skyHorizon));
  gl.uniform3fv(loc.uSkyHigh, linear(DAY.skyHigh));
  gl.uniform3fv(loc.uWaterFar, linear(DAY.waterFar));
  gl.uniform3fv(loc.uWaterNear, linear(DAY.waterNear));
  gl.uniform3fv(loc.uBankTree, linear(DAY.bankTree));
  gl.uniform3fv(loc.uBankStone, linear(DAY.bankStone));
  gl.uniform3fv(loc.uStreak, linear(DAY.streak));
  gl.uniform3fv(loc.uCrown, linear(DAY.crown));
  gl.uniform3fv(loc.uRingRim, linear(DAY.ringRim));
  gl.uniform3fv(loc.uPaper, srgb(DAY.paper));
}
