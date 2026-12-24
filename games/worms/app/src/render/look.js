// The two looks of the sea floor. Night is the abyss: its colours live in the shaders, because
// the worms are the only light there. Day is the sunlit shallows: a lagoon at midday seen from
// above through clear water. Every colour of the day look is here, so one edit changes it.
//
// All values are sRGB, the way a designer reads a hex. The day shaders write them straight to the
// screen (no tone mapping), so what is written here is what the player sees.

export const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

export const DAY = Object.freeze({
  sand: rgb('#E6D9BD'),         // pale wet sand
  damp: rgb('#C9B58A'),         // the few patches where the sand is still wet
  relief: rgb('#B9A67F'),       // the shade side of a ripple, a burrow's inside
  caustic: rgb('#FFF6DC'),      // the network of sunlight the ripples cast on the floor
  water: rgb('#BFE0DA'),        // clear water seen at a slant toward the edges
  groove: rgb('#6B5738'),       // what a worm's trail presses into the sand
  shadow: rgb('#4A3A22'),       // the soft shadow under every worm
  plankton: rgb('#2F6B5C'),     // the -f letters, pressed into wet sand
});

/** The classic view's palette in each look: the terminal's screen and its three kinds of glyph. */
export const CLASSIC = Object.freeze({
  night: { screen: '#030604', worm: '#b6ffc4', trail: '#4f8a5c', field: '#2f6b3e' },
  day: { screen: '#E6D9BD', worm: '#16323A', trail: '#4A5F5B', field: '#386148' },
});

/** The ring of light round a sighting, and the ring round a worm you have met, in each look. */
export const MARKS = Object.freeze({
  night: { glow: '255, 240, 200', halo: '160, 255, 235', ring: '215, 255, 245', met: '255, 255, 255' },
  day: { glow: '255, 246, 220', halo: '255, 246, 220', ring: '255, 246, 220', met: '255, 246, 220', outline: '22, 50, 58' },
});
