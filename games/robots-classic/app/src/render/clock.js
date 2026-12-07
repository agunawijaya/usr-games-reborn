// One clock for every animation. Normally the page clock; screenshot and
// test scripts switch it to manual and step it, so a mid-animation frame is
// reproducible (scripts/scenes.mjs).
export const clock = {
  manual: false,
  t: 0,
  now() { return this.manual ? this.t : performance.now(); },
};
