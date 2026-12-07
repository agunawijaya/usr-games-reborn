// glibc rand() — the TYPE_3 additive-feedback generator behind srand()/rand()
// on Linux (x^31 + x^3 + 1, 31 words of state, 310 warm-up draws).
//
// The original seeds it with srand(getpid()) (main.c:165) and draws with
// rand() % range (rnd_pos.c:69). Reproducing it bit for bit means seed N here
// is exactly `srand(N)` in the C: the same robot layouts, the same teleports.
// This is deliberately NOT the kit's own `createRng` (sfc32): the kit's RNG
// has no relationship to glibc's algorithm, and using it here would silently
// break the one property this generator exists for. See NOTES.md "Seeding".
//
// State is a plain object so a game can be cloned or serialised.

export function seedRng(seed) {
  let s = Number(seed) >>> 0;
  if (s === 0) s = 1; // glibc: "make sure the seed is not 0"
  const r = new Array(31);
  let word = s | 0;
  r[0] = word;
  for (let i = 1; i < 31; i++) {
    // r[i] = (16807 * r[i-1]) % 2147483647 without overflowing 31 bits
    const hi = Math.trunc(word / 127773);
    const lo = word % 127773;
    word = 16807 * lo - 2836 * hi;
    if (word < 0) word += 2147483647;
    r[i] = word;
  }
  const rng = { r, f: 3, b: 0 };
  for (let i = 0; i < 310; i++) nextRand(rng);
  return rng;
}

export function nextRand(rng) {
  const r = rng.r;
  const v = (r[rng.f] + r[rng.b]) | 0;
  r[rng.f] = v;
  if (++rng.f >= 31) {
    rng.f = 0;
    ++rng.b;
  } else if (++rng.b >= 31) rng.b = 0;
  return v >>> 1;
}

/** rnd_pos.c:64-70 — `rand() % range`. */
export const rnd = (rng, range) => nextRand(rng) % range;

export const cloneRng = (rng) => ({ r: rng.r.slice(), f: rng.f, b: rng.b });
