import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fakeAudio } from './fake-audio.mjs';
import { createSounds } from '../src/sound.mjs';
import { createSynth, MASTER_AT_HALL_DEFAULT } from '../src/synth.mjs';

/** A silent tail follows every envelope: a voice is stopped 30 ms after it has faded out. */
const SILENT_TAIL = 0.03;

/** A synth that has heard its first gesture, on a fake context. */
function awake({ gesture = true } = {}) {
  const audio = fakeAudio();
  const synth = createSynth({ createContext: audio.createContext, now: () => audio.clock.ms });
  const sounds = createSounds(synth, { eagle: () => ({ lockMs: 1800, diveMs: 1200 }) });
  const target = new EventTarget();
  synth.unlockOnGesture(target);
  if (gesture) target.dispatchEvent(new Event('pointerdown'));
  return { audio, synth, sounds, press: () => target.dispatchEvent(new Event('keydown')) };
}

/** Plays one cue and says when its last voice fades out, in seconds. */
function lengthOf(audio, play) {
  audio.forgetVoices();
  audio.clock.ms += 5000;
  play();
  return { voices: audio.voices.length, ends: audio.longestVoice - SILENT_TAIL };
}

test('nothing sounds, and no context exists, before the first key, click or touch', () => {
  const { audio, sounds } = awake({ gesture: false });
  sounds.onEvent({ type: 'pickup', score: 1 });
  sounds.onEvent({ type: 'start' });
  assert.equal(audio.record.created, 0);
  assert.equal(audio.voices.length, 0);
});

test('the first gesture makes the context once, resumes it, and starts the bed that was waiting', () => {
  const { audio, sounds, press } = awake({ gesture: false });
  sounds.onEvent({ type: 'start' });
  press();
  assert.equal(audio.record.created, 1);
  assert.equal(audio.context.state, 'running');
  assert.equal(audio.record.sources.length, 1, 'the grass bed began as soon as sound was allowed');
  press();
  assert.equal(audio.record.created, 1);
});

test('the master gain starts at about a quarter and follows the level the Hall sets', () => {
  const { audio, synth } = awake();
  assert.equal(audio.master.gain.value, MASTER_AT_HALL_DEFAULT);
  assert.equal(MASTER_AT_HALL_DEFAULT, 0.25);
  synth.setLevel(0.5);
  assert.equal(audio.master.gain.targets.at(-1), 0.5);
  synth.setLevel(9);
  assert.equal(audio.master.gain.targets.at(-1), 1);
  synth.setLevel(Number.NaN);
  assert.equal(audio.master.gain.targets.at(-1), 0);
});

test('muted: the master is 0, no voice is built and the bed stops', () => {
  const { audio, synth, sounds } = awake();
  sounds.onEvent({ type: 'start' });
  assert.equal(audio.record.sources.length, 1);
  synth.setLevel(0);
  assert.equal(audio.master.gain.targets.at(-1), 0);
  audio.forgetVoices();
  sounds.onEvent({ type: 'pickup', score: 1 });
  sounds.onEvent({ type: 'shed' });
  assert.equal(audio.voices.length, 0);
  assert.ok(audio.record.sources.length === 0);
});

test('unmuting brings the bed back while a flight is on', () => {
  const { audio, synth, sounds } = awake();
  sounds.onEvent({ type: 'start' });
  synth.setLevel(0);
  audio.forgetVoices();
  synth.setLevel(0.25);
  assert.equal(audio.record.sources.length, 1);
});

test('either pause suspends the context, silences the cues and the bed, and both must lift', () => {
  const { audio, synth, sounds } = awake();
  sounds.onEvent({ type: 'start' });
  synth.hold('hall', true);
  assert.equal(audio.context.state, 'suspended');
  audio.forgetVoices();
  sounds.onEvent({ type: 'pickup', score: 1 });
  assert.equal(audio.voices.length, 0);
  synth.hold('player', true);
  synth.hold('hall', false);
  assert.equal(audio.context.state, 'suspended');
  synth.hold('player', false);
  assert.equal(audio.context.state, 'running');
  assert.equal(audio.record.sources.length, 1, 'the bed picked up again after the pause');
});

test('the same cue inside its gap is dropped, and plays again after it', () => {
  const { audio, sounds } = awake();
  sounds.onEvent({ type: 'pickup', score: 1 });
  const first = audio.voices.length;
  audio.clock.ms = 10;
  sounds.onEvent({ type: 'pickup', score: 2 });
  assert.equal(audio.voices.length, first);
  audio.clock.ms = 80;
  sounds.onEvent({ type: 'pickup', score: 3 });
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

test('fruit: a tok each time, and a higher ring only when the goal count is first reached', () => {
  const { audio, sounds } = awake();
  sounds.setGoal(3);
  sounds.onEvent({ type: 'start' });
  const voices = (score) => lengthOf(audio, () => sounds.onEvent({ type: 'pickup', score })).voices;
  assert.equal(voices(1), 1);
  assert.equal(voices(2), 1);
  assert.equal(voices(3), 2, 'the goal count');
  assert.equal(voices(4), 1, 'only once per flight');
});

test('every short cue ends inside 0.4 s', () => {
  const { audio, sounds } = awake();
  const cues = {
    pickup: () => sounds.onEvent({ type: 'pickup', score: 1 }),
    peck: () => sounds.onEvent({ type: 'pecked' }),
    shed: () => sounds.onEvent({ type: 'shed' }),
    escape: () => sounds.onEvent({ type: 'escape' }),
    caught: () => sounds.onEvent({ type: 'caught' }),
  };
  for (const [name, play] of Object.entries(cues)) {
    const { voices, ends } = lengthOf(audio, play);
    assert.ok(voices > 0, name);
    assert.ok(ends <= 0.4, `${name} ends at ${ends}`);
  }
});

test("the bird's approach is slow by design: the shadow lasts the lock, the dive lasts the dive", () => {
  const { audio, sounds } = awake();
  const shadow = lengthOf(audio, () => sounds.onEvent({ type: 'lock', quarry: 'you' }));
  assert.ok(Math.abs(shadow.ends - 1.8) < 0.02);
  const ramp = audio.record.gains.at(-1).gain.ramps;
  assert.ok(ramp[0] > 0.0001 && ramp[0] > ramp[1], 'it swells to its peak, then lets go');
  const dive = lengthOf(audio, () => sounds.onEvent({ type: 'dive', quarry: 'you' }));
  assert.equal(dive.voices, 2, 'the whistle and the whoosh');
  assert.ok(Math.abs(dive.ends - 1.2) < 0.02);
});

test('a bird hunting a rival is quieter than one hunting you', () => {
  const { audio, sounds } = awake();
  const loudest = () => Math.max(...audio.record.gains.at(-1).gain.ramps);
  lengthOf(audio, () => sounds.onEvent({ type: 'lock', quarry: 'you' }));
  const forYou = loudest();
  audio.clock.ms += 5000;
  lengthOf(audio, () => sounds.onEvent({ type: 'lock', quarry: 'rival' }));
  assert.ok(loudest() < forYou / 2);
});

test('a flight ending cuts the whoosh and stops the bed', () => {
  const { audio, sounds } = awake();
  sounds.onEvent({ type: 'start' });
  sounds.onEvent({ type: 'lock', quarry: 'you' });
  const whoosh = audio.record.gains.at(-1);
  sounds.onEvent({ type: 'caught' });
  assert.equal(whoosh.gain.targets.at(-1), 0, 'faded out at once');
  assert.ok(audio.record.sources[0].stoppedAt > 0, 'the bed was told to stop');
});

test('a challenge ending stops the bed without a cue', () => {
  const { audio, sounds } = awake();
  sounds.onEvent({ type: 'start' });
  audio.forgetVoices();
  sounds.onEvent({ type: 'challenge-over', reason: 'time' });
  assert.equal(audio.voices.length, 0);
});

test('unknown events make no sound', () => {
  const { audio, sounds } = awake();
  for (const type of ['frame', 'dodged', 'rival-ate', 'withered', 'edge-closed']) sounds.onEvent({ type });
  assert.equal(audio.voices.length, 0);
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
