import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fakeAudio } from './fake-audio.mjs';
import { changesBetween, createSounds, snapshot } from '../src/sound.mjs';
import { createSynth, MASTER_AT_HALL_DEFAULT } from '../src/synth.mjs';

/** A voice is stopped 30 ms after its envelope has faded out; that tail is silent. */
const SILENT_TAIL = 0.03;

/** A synth that has heard its first gesture, on a fake context. */
function awake({ gesture = true } = {}) {
  const audio = fakeAudio();
  const synth = createSynth({ createContext: audio.createContext, now: () => audio.clock.ms });
  const sounds = createSounds(synth);
  const target = new EventTarget();
  synth.unlockOnGesture(target);
  if (gesture) target.dispatchEvent(new Event('keydown'));
  return { audio, synth, sounds };
}

/** Plays one cue and says how many voices it used and when the last one fades out, in seconds. */
function lengthOf(audio, play) {
  audio.forgetVoices();
  audio.clock.ms += 5000;
  play();
  return { voices: audio.voices.length, ends: audio.longestVoice - SILENT_TAIL };
}

/** The bits of a WellGame the sounds look at. */
function well(overrides = {}) {
  return {
    current: { x: 4, y: 3, rotation: 0 },
    piecesLocked: 0,
    hardDrops: 0,
    lines: 0,
    rubbleRowsSurvived: 0,
    keys: { down: false },
    ...overrides,
  };
}

/** The game two frames apart: the second look is of the same well, with `after`'s numbers. */
const changes = (before, after) => changesBetween(snapshot(before), { ...snapshot(after), game: before });

test('nothing sounds, and no context exists, before the first key, click or touch', () => {
  const { audio, sounds } = awake({ gesture: false });
  sounds.lock(true);
  sounds.clear(2);
  assert.equal(audio.record.created, 0);
  assert.equal(audio.voices.length, 0);
});

test('the first gesture makes the context once and resumes it', () => {
  const { audio } = awake();
  assert.equal(audio.record.created, 1);
  assert.equal(audio.context.state, 'running');
});

test('the master gain starts at about a quarter and follows the level the Hall sets', () => {
  const { audio, synth } = awake();
  assert.equal(audio.master.gain.value, MASTER_AT_HALL_DEFAULT);
  assert.equal(MASTER_AT_HALL_DEFAULT, 0.25);
  synth.setLevel(0.5);
  assert.equal(audio.master.gain.targets.at(-1), 0.5);
  synth.setLevel(9);
  assert.equal(audio.master.gain.targets.at(-1), 1);
});

test('muted: the master is 0 and no voice is built', () => {
  const { audio, synth, sounds } = awake();
  synth.setLevel(0);
  assert.equal(audio.master.gain.targets.at(-1), 0);
  sounds.lock(true);
  sounds.move();
  assert.equal(audio.voices.length, 0);
});

test('either pause suspends the context and drops cues until both are lifted', () => {
  const { audio, synth, sounds } = awake();
  synth.hold('hall', true);
  assert.equal(audio.context.state, 'suspended');
  sounds.lock(true);
  assert.equal(audio.voices.length, 0);
  synth.hold('game', true);
  synth.hold('hall', false);
  assert.equal(audio.context.state, 'suspended');
  synth.hold('game', false);
  assert.equal(audio.context.state, 'running');
  sounds.lock(true);
  assert.ok(audio.voices.length > 0);
});

test('the same cue inside its gap is dropped, and plays again after it', () => {
  const { audio, sounds } = awake();
  sounds.move();
  const first = audio.voices.length;
  audio.clock.ms = 10;
  sounds.move();
  assert.equal(audio.voices.length, first, 'held-key repeat inside 30 ms');
  audio.clock.ms = 100;
  sounds.move();
  assert.ok(audio.voices.length > first);
});

test('a flood of cues cannot stack more voices than the cap', () => {
  const { audio, synth } = awake();
  for (let i = 0; i < 100; i++) {
    audio.clock.ms = i * 1000;
    synth.play(`cue-${i}`, (kit) => kit.tone({ freq: 440, dur: 0.1 }), 0);
  }
  assert.ok(audio.voices.length <= 16);
  assert.equal(synth.voices, audio.voices.length);
  audio.finishAll();
  assert.equal(synth.voices, 0);
});

test('the short cues end inside 0.4 s; the cascade, flood and chime are the long ones', () => {
  const { audio, sounds } = awake();
  for (const [name, play] of Object.entries({
    move: () => sounds.move(),
    rotate: () => sounds.rotate(),
    softDrop: () => sounds.softDrop(),
    lock: () => sounds.lock(true),
  })) {
    const { voices, ends } = lengthOf(audio, play);
    assert.ok(voices > 0, name);
    assert.ok(ends <= 0.4, `${name} ends at ${ends}`);
  }
  const cascade = (rows) => lengthOf(audio, () => sounds.clear(rows));
  assert.ok(cascade(1).ends <= 0.5);
  assert.ok(cascade(4).ends <= 0.6);
  assert.ok(cascade(4).voices > cascade(1).voices, 'more rows, a bigger cascade');
  assert.ok(lengthOf(audio, () => sounds.flood()).ends <= 1);
  const chime = lengthOf(audio, () => sounds.shiftComplete());
  assert.ok(chime.ends > 1 && chime.ends <= 1.3, 'two notes with a long ring');
});

test('a hard drop lands harder than a slow settle', () => {
  const { audio, sounds } = awake();
  const loudest = () => Math.max(...audio.record.gains.at(-2).gain.ramps);
  lengthOf(audio, () => sounds.lock(true));
  const hard = loudest();
  lengthOf(audio, () => sounds.lock(false));
  assert.ok(loudest() < hard);
});

test('changesBetween: moving, turning and the soft drop are told apart', () => {
  const before = well();
  assert.deepEqual(changes(before, well({ current: { x: 5, y: 3, rotation: 0 } })), [{ cue: 'move' }]);
  assert.deepEqual(changes(before, well({ current: { x: 4, y: 3, rotation: 1 } })), [{ cue: 'rotate' }]);
  assert.deepEqual(changes(before, well({ current: { x: 3, y: 3, rotation: 1 } })), [{ cue: 'rotate' }], 'a kick is still a turn');
  assert.deepEqual(changes(before, well({ current: { x: 4, y: 4, rotation: 0 }, keys: { down: true } })), [{ cue: 'softDrop' }]);
  assert.deepEqual(changes(before, well({ current: { x: 4, y: 4, rotation: 0 } })), [], 'gravity alone is silent');
  assert.deepEqual(changes(before, well()), []);
});

test('changesBetween: a lock, a hard drop, rows cleared, the rubble rising', () => {
  const before = well();
  assert.deepEqual(changes(before, well({ piecesLocked: 1 })), [{ cue: 'lock', hard: false }]);
  assert.deepEqual(changes(before, well({ piecesLocked: 1, hardDrops: 1 })), [{ cue: 'lock', hard: true }]);
  assert.deepEqual(changes(before, well({ piecesLocked: 1, lines: 3 })), [
    { cue: 'lock', hard: false },
    { cue: 'clear', rows: 3 },
  ]);
  assert.deepEqual(changes(before, well({ rubbleRowsSurvived: 1 })), [{ cue: 'flood' }]);
});

test('changesBetween: the first look, and a different shift, have nothing to compare with', () => {
  assert.deepEqual(changesBetween(null, snapshot(well())), []);
  assert.deepEqual(changesBetween(snapshot(well()), snapshot(well({ piecesLocked: 5 }))), [], 'two distinct games are never compared');
});

test('observe: plays what changed, once, and starts again after reset', () => {
  const { audio, sounds } = awake();
  const game = well();
  sounds.observe(game);
  assert.equal(audio.voices.length, 0, 'the first look is silent');
  game.piecesLocked = 1;
  game.lines = 2;
  audio.clock.ms = 1000;
  sounds.observe(game);
  const afterLock = audio.voices.length;
  assert.ok(afterLock > 2, 'a thunk and a cascade');
  audio.clock.ms = 2000;
  sounds.observe(game);
  assert.equal(audio.voices.length, afterLock, 'nothing new, nothing played');
  sounds.reset();
  game.piecesLocked = 2;
  sounds.observe(game);
  assert.equal(audio.voices.length, afterLock, 'a fresh shift starts by only looking');
});

test("the Hall's volume and mute become the master gain (hall.mjs)", async () => {
  const HALL_DEFAULT_VOLUME = 0.35;
  let options = null;
  globalThis.UsrGamesBridge = {
    connectToHall(given) {
      options = given;
      return { hosted: true };
    },
    // The bridge's own rule (packages/bridge/src/game.ts): 0 when muted, the designed level at the
    // Hall's default volume, scaled with the slider, never above 1.
    soundLevel(sound, designed = 1) {
      if (sound.muted || sound.volume <= 0) return 0;
      return Math.min(1, designed * (sound.volume / HALL_DEFAULT_VOLUME));
    },
  };
  const { onHallSound } = await import('../src/hall.mjs');
  options.onSound({ volume: HALL_DEFAULT_VOLUME, muted: false });
  const heard = [];
  onHallSound((level) => heard.push(level), MASTER_AT_HALL_DEFAULT);
  assert.equal(heard.at(-1), MASTER_AT_HALL_DEFAULT, 'told at once, at the default volume');
  options.onSound({ volume: 0.7, muted: false });
  assert.ok(Math.abs(heard.at(-1) - 0.5) < 1e-9, 'twice the volume, twice the gain');
  options.onSound({ volume: 1, muted: false });
  assert.ok(heard.at(-1) <= 1);
  options.onSound({ volume: 0.7, muted: true });
  assert.equal(heard.at(-1), 0, 'muted is silent');
  options.onSound({ volume: 0, muted: false });
  assert.equal(heard.at(-1), 0);
  delete globalThis.UsrGamesBridge;
});
