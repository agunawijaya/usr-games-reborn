// Re-verifies this engine against the owner's reference port
// (E:\Projects\BSDGames\bsdgames\robots\ports\procedural-web), which is
// itself already golden-tested turn for turn against the compiled BSD C
// (its tests/golden.test.js, run through scripts/oracle/ — WSL + gcc, not
// available in this environment). Rather than take that faithfulness on
// faith (prompt 16 §4: "re-run them here, don't take them on faith"), this
// file imports the reference engine directly, read-only, from outside the
// repo, and drives both engines through identical key streams, asserting
// the resulting state matches move by move. See docs/NOTES.md "Faithfulness".
//
// This is read-only use of the reference port as a test oracle, the same
// role the original C plays in the reference port's own oracle — no text
// from it is copied into this repo.
import assert from 'node:assert/strict';
import test from 'node:test';
import { advance, arrange, frameOf, heaps, liveRobots, newGame } from '../src/engine/game.js';

const REFERENCE = 'file:///E:/Projects/BSDGames/bsdgames/robots/ports/procedural-web/src/engine/game.js';

// The reference port may not be present on every machine that runs the
// suite (it lives outside the repo, read-only, at a path only this prompt
// is allowed to open). Skip gracefully rather than fail CI elsewhere.
let ref = null;
try {
  ref = await import(REFERENCE);
} catch {
  ref = null;
}

/** A fixed, state-blind key stream: every command the original accepts, cycled. */
function keyStream(length) {
  const cycle = Array.from('hjklyubn..wt', (c) => c.charCodeAt(0));
  return Array.from({ length }, (_, i) => cycle[i % cycle.length]);
}

function runBoth(seed, ai, turns) {
  // Two independent cursors over the *same* key values: if the two engines'
  // control flow genuinely matches, each consumes identically many bytes
  // per turn on its own, so the cursors never need to be forced together.
  // If they ever drifted apart, that drift would itself be the bug to find.
  const keys = keyStream(turns * 3); // generous: `w`/`t` can consume extra turns internally
  let mineAt = 0;
  let theirsAt = 0;
  const myNextKey = () => (mineAt < keys.length ? keys[mineAt++] : null);
  const theirNextKey = () => (theirsAt < keys.length ? keys[theirsAt++] : null);

  const mine = newGame({ seed, ai });
  const theirs = ref.newGame({ seed, ai });
  const results = [];
  for (let t = 0; t < turns; t++) {
    const a = advance(mine, myNextKey);
    const b = ref.advance(theirs, theirNextKey);
    results.push({
      myStatus: a.status,
      theirStatus: b.status,
      mine: { my: { ...mine.my }, score: mine.score, numRobots: mine.numRobots, dead: mine.dead, phase: mine.phase, robots: liveRobots(mine), heaps: heaps(mine) },
      theirs: { my: { ...theirs.my }, score: theirs.score, numRobots: theirs.numRobots, dead: theirs.dead, phase: theirs.phase, robots: ref.liveRobots(theirs), heaps: ref.heaps(theirs) },
    });
    if (a.status === 'over' || a.status === 'quit') break;
  }
  return results;
}

for (const seed of [1, 5, 9, 42, 1984]) {
  for (const ai of ['classic', 'coordinated', 'hunter']) {
    test(`seed=${seed} ai=${ai}: identical state turn by turn for 40 turns`, { skip: !ref }, () => {
      const steps = runBoth(seed, ai, 40);
      assert.ok(steps.length > 0);
      for (const step of steps) {
        assert.equal(step.myStatus, step.theirStatus);
        assert.deepEqual(step.mine, step.theirs);
      }
    });
  }
}

test('arrange() stages the same field as the reference for a hand-built scene', { skip: !ref }, () => {
  const spec = { my: [12, 30], robots: [[12, 27], [10, 33], [4, 12]], heaps: [[14, 26, 2]] };
  const mine = arrange(newGame({ seed: 1 }), spec);
  const theirsArranged = ref.arrange(ref.newGame({ seed: 1 }), spec);
  assert.deepEqual(frameOf(mine).robots, liveRobots(theirsArranged));
  assert.deepEqual(frameOf(mine).heaps, heaps(theirsArranged));
});
