// Shared by the School's lessons: where the Lieutenant points on the real screen, and small
// helpers the lessons' checks use. See ../lessons.js for the shape of a lesson.

/** The screen, as the Lieutenant points at it. */
export const SPOT = {
  slate: '#slate',
  moveRow: '#slate tr:nth-child(6)',
  vane: '#vane',
  fleet: '#roster',
  log: '#log',
  helm: '#orders fieldset:nth-of-type(1)',
  port: '#orders fieldset:nth-of-type(2)',
  starboard: '#orders fieldset:nth-of-type(3)',
  broadsides: '#orders fieldset:nth-of-type(2), #orders fieldset:nth-of-type(3)',
  sails: '#orders fieldset:nth-of-type(4)',
  cmd: '#cmdrow',
  go: '#go',
  gauge: '#gauge',
};

export const anyLanded = (f, pred = () => true) => f.fired.some((s) => s.landed && pred(s));

