/**
 * Tests build the book's rooms in Node, where there is no canvas to paint paper faces on. This
 * stands in a canvas whose drawing calls do nothing, so geometry, hinges and anchors can be
 * checked without a browser. Only the test run loads it.
 */

const noop = () => undefined;
const gradient = { addColorStop: noop };

const context = new Proxy(
  {},
  {
    get: (_, key) => {
      if (key === 'createLinearGradient' || key === 'createRadialGradient') return () => gradient;
      if (key === 'measureText') return () => ({ width: 0 });
      return noop;
    },
    set: () => true,
  },
);

function fakeCanvas() {
  return { width: 1, height: 1, style: {}, getContext: () => context };
}

if (typeof globalThis.document === 'undefined') {
  Object.assign(globalThis, {
    document: { createElement: (tag: string) => (tag === 'canvas' ? fakeCanvas() : {}) },
  });
}
