// One clock for every animation. Normally the page clock; screenshot and
// test scripts switch it to manual and step it, so a mid-animation frame is
// reproducible. The pause menu (and the Hall's own pause) stops it, so a
// crash, a level change or the proof press freezes where it stands and
// carries on from there.
export const clock = {
  manual: false,
  t: 0,
  offset: 0,
  pausedAt: null,
  now() {
    if (this.manual) return this.t;
    return (this.pausedAt ?? performance.now()) - this.offset;
  },
  pause() {
    if (!this.manual && this.pausedAt === null) this.pausedAt = performance.now();
  },
  resume() {
    if (this.pausedAt === null) return;
    this.offset += performance.now() - this.pausedAt;
    this.pausedAt = null;
  },
  get paused() {
    return this.pausedAt !== null;
  },
};
