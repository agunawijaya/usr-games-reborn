import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fakeAudio } from './fake-audio.mjs';
import { bindSounds, createSounds } from '../src/sound.mjs';
import { createSynth, MASTER_AT_HALL_DEFAULT } from '../src/synth.mjs';

const SILENT_TAIL = 0.03;
const ROOMS = ['pirate', 'lab', 'temple', 'crypt', 'void'];

/** A synth that has heard its first gesture, on a fake context. */
function awake(level) {
  const audio = fakeAudio();
  const synth = createSynth({ createContext: audio.createContext, now: () => audio.clock.ms });
  if (level !== undefined) synth.setLevel(level);
  const target = new EventTarget();
  synth.unlockOnGesture(target);
  target.dispatchEvent(new Event('keydown'));
  return { audio, synth, sounds: createSounds(synth) };
}

test('nothing sounds, and no context exists, before the first key or click', () => {
  const audio = fakeAudio();
  const synth = createSynth({ createContext: audio.createContext });
  const sounds = createSounds(synth);
  sounds.correct('pirate', 1);
  assert.equal(audio.record.created, 0);
  assert.equal(audio.voices.length, 0);
});

test('the first gesture makes the context once and resumes it', () => {
  const { audio } = awake();
  assert.equal(audio.record.created, 1);
  assert.equal(audio.context.state, 'running');
});

test('the master gain starts quiet and follows the level the Hall sets', () => {
  const { audio, synth } = awake();
  assert.equal(audio.master.gain.value, MASTER_AT_HALL_DEFAULT);
  synth.setLevel(0.5);
  assert.equal(audio.master.gain.targets.at(-1), 0.5);
  synth.setLevel(7);
  assert.equal(audio.master.gain.targets.at(-1), 1);
});

test('muted: the master is 0 and no voice is even built', () => {
  const { audio, synth, sounds } = awake();
  synth.setLevel(0);
  assert.equal(audio.master.gain.targets.at(-1), 0);
  sounds.correct('lab', 1);
  sounds.wrong('lab');
  assert.equal(audio.voices.length, 0);
});

test('a hold (the Hall paused, or a hidden tab) suspends the context and drops cues until released', () => {
  const { audio, synth, sounds } = awake();
  synth.hold('hall', true);
  assert.equal(audio.context.state, 'suspended');
  sounds.correct('crypt', 1);
  assert.equal(audio.voices.length, 0);
  synth.hold('game', true);
  synth.hold('hall', false);
  assert.equal(audio.context.state, 'suspended', 'still held by the game');
  synth.hold('game', false);
  assert.equal(audio.context.state, 'running');
  sounds.correct('crypt', 1);
  assert.ok(audio.voices.length > 0);
});

test('the same cue inside its gap is dropped, and plays again after it', () => {
  const { audio, sounds } = awake();
  sounds.correct('void', 1);
  const first = audio.voices.length;
  audio.clock.ms = 20;
  sounds.correct('void', 2);
  assert.equal(audio.voices.length, first);
  audio.clock.ms = 100;
  sounds.correct('void', 2);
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

for (const room of ROOMS) {
  test(`${room}: every cue is short, and the room's own`, () => {
    const { audio, sounds } = awake();
    const measure = (play) => {
      audio.forgetVoices();
      audio.clock.ms += 5000;
      play();
      // A voice is stopped 30 ms after its envelope has faded to nothing; that tail is silent.
      return { voices: audio.voices.length, ends: audio.longestVoice - SILENT_TAIL };
    };
    const right = measure(() => sounds.correct(room, 1));
    const wrong = measure(() => sounds.wrong(room));
    const solved = measure(() => sounds.solved(room));
    const lost = measure(() => sounds.lost(room));
    for (const [name, cue] of Object.entries({ right, wrong, solved })) {
      assert.ok(cue.voices > 0, name);
      assert.ok(cue.ends <= 0.4, `${name} ends at ${cue.ends}`);
    }
    assert.equal(lost.voices, 2, 'two notes');
    assert.ok(lost.ends > 0.4 && lost.ends <= 0.7, 'the slow one, still under 0.7 s');
  });
}

test('bindSounds: a right letter, a wrong one, the solved word, the lost room and the pause card', () => {
  const { audio, synth, sounds } = awake();
  const page = new EventTarget();
  bindSounds(page, sounds, synth);
  const say = (name, detail) => {
    audio.clock.ms += 5000;
    audio.forgetVoices();
    page.dispatchEvent(new CustomEvent(name, { detail }));
    return audio.voices.length;
  };
  assert.ok(say('gallows:guess', { theme: 'lab', hit: true, found: 2, solved: false }) > 0);
  const wrongVoices = say('gallows:guess', { theme: 'lab', hit: false, found: 2, solved: false });
  assert.ok(wrongVoices >= 2, 'the low note and the hiss');
  assert.equal(say('gallows:guess', { theme: 'lab', hit: true, found: 5, solved: true }), 4 * 2, 'four notes of two partials');
  assert.equal(say('gallows:end', { outcome: 'win', theme: 'lab' }), 0, 'a win was already played by the last letter');
  assert.equal(say('gallows:end', { outcome: 'loss', theme: 'lab' }), 2);
  page.dispatchEvent(new CustomEvent('gallows:hold', { detail: { held: true } }));
  assert.equal(audio.context.state, 'suspended');
  page.dispatchEvent(new CustomEvent('gallows:hold', { detail: { held: false } }));
  assert.equal(audio.context.state, 'running');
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
