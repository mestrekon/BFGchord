const test = require('node:test');
const assert = require('node:assert/strict');
const Audio = require('../audio.js');

function context({ suspended = false, deferred = false, reject = false } = {}) {
  const sources = [], createdBuffers = [], gains = [];
  const parameter = () => ({ value: 0, cancelScheduledValues() {}, setTargetAtTime(value) { this.value = value; } });
  const node = () => ({ connect() {}, disconnect() { this.disconnected = true; } });
  const ctx = {
    state: suspended ? 'suspended' : 'running', sampleRate: 22050, currentTime: 10, destination: {}, sources, createdBuffers, gains,
    createGain() { const gain = { ...node(), gain: parameter() }; gains.push(gain); return gain; },
    createDynamicsCompressor() { return { ...node(), ...Object.fromEntries(['threshold', 'knee', 'ratio', 'attack', 'release'].map(name => [name, parameter()])) }; },
    createBuffer(channels, length, rate) {
      const data = new Float32Array(length);
      const buffer = { channels, length, sampleRate: rate, getChannelData: () => data };
      createdBuffers.push(buffer); return buffer;
    },
    createBufferSource() {
      const source = { ...node(), start(time) { this.started = time; }, stop(time) { this.stopped = time; }, finish() { this.onended?.(); } };
      sources.push(source); return source;
    },
    resume() {
      if (reject) return Promise.reject(Error('blocked'));
      if (deferred) return new Promise((resolve, fail) => { ctx.accept = () => { ctx.state = 'running'; resolve(); }; ctx.deny = () => fail(Error('blocked')); });
      ctx.state = 'running'; return Promise.resolve();
    },
    close() { ctx.state = 'closed'; return Promise.resolve(); }
  };
  return ctx;
}
const note = (midi = 64, stringNumber = 1) => ({ midi, stringNumber });
const powerAt = (samples, frequency, rate) => {
  let real = 0, imaginary = 0;
  for (let i = Math.floor(rate * .03); i < Math.floor(rate * .5); i++) {
    const phase = 2 * Math.PI * frequency * i / rate;
    real += samples[i] * Math.cos(phase); imaginary += samples[i] * Math.sin(phase);
  }
  return real ** 2 + imaginary ** 2;
};

test('all 51 pitches used by every tuning and fret have tuned, finite, decaying audio', () => {
  assert.equal(Audio.frequency(69), 440);
  assert.ok(Math.abs(Audio.frequency(40) - 82.406889) < .00001);
  assert.equal(Audio.frequency(76) / Audio.frequency(64), 2);
  for (let midi = 38; midi <= 88; midi++) {
    const rate = 22050, data = Audio.synthesize(midi, rate);
    assert.ok(data.length >= rate * 2.8 && data.length <= rate * 4);
    assert.ok(data[0] === 0 && data.at(-1) === 0);
    let first = 0, last = 0, peak = 0;
    for (let i = 0; i < data.length; i++) {
      assert.ok(Number.isFinite(data[i])); peak = Math.max(peak, Math.abs(data[i]));
      if (i < rate * .3) first += data[i] ** 2;
      if (i >= data.length - rate * .3) last += data[i] ** 2;
    }
    assert.ok(peak > .79 && peak < .801);
    assert.ok(first > last * 10);
    const f = Audio.frequency(midi), actual = powerAt(data, f, rate);
    assert.ok(actual > powerAt(data, f * 2 ** (1 / 24), rate) * 3, `Sharp pitch: ${midi}`);
    assert.ok(actual > powerAt(data, f / 2 ** (1 / 24), rate) * 3, `Flat pitch: ${midi}`);
  }
});

test('rendering follows actual 44.1 and 48 kHz output rates and rejects invalid pitches', () => {
  for (const rate of [44100, 48000]) {
    const data = Audio.synthesize(64, rate);
    assert.ok(powerAt(data, Audio.frequency(64), rate) > powerAt(data, Audio.frequency(65), rate) * 3);
  }
  for (const invalid of [-1, 128, 60.5, NaN, '60']) assert.throws(() => Audio.frequency(invalid), RangeError);
  for (const rate of [0, 7999, Infinity, '44100']) assert.throws(() => Audio.synthesize(64, rate), RangeError);
});

test('initial, empty, muted, and zero-volume states allocate no audio resources', async () => {
  let creations = 0;
  const player = Audio.createPlayer({ createContext() { creations++; return context(); } });
  assert.equal(creations, 0);
  assert.equal(await player.play([]), false);
  player.setMuted(true);
  assert.equal(await player.play([note()]), false);
  player.setMuted(false); player.setVolume(0);
  assert.equal(await player.play([note()]), false);
  assert.equal(creations, 0);
});

test('six strings strum low to high with exact output buffers and natural completion', async () => {
  const ctx = context({ suspended: true });
  const states = [];
  const player = Audio.createPlayer({ createContext: () => ctx, onState: value => states.push(value) });
  const pitches = [64, 59, 55, 50, 45, 40];
  assert.equal(await player.play(pitches.map((midi, index) => note(midi, index + 1)), { replaceAll: true }), true);
  assert.equal(ctx.state, 'running'); assert.equal(player.status().voices, 6);
  const ordered = [...pitches].reverse();
  ctx.sources.forEach((source, index) => {
    assert.ok(Math.abs(source.started - (10.012 + index * .028)) < 1e-8);
    const samples = source.buffer.getChannelData(0);
    assert.ok(powerAt(samples, Audio.frequency(ordered[index]), ctx.sampleRate) > powerAt(samples, Audio.frequency(ordered[index] + 1), ctx.sampleRate) * 3);
    source.finish();
    assert.equal(source.disconnected, true);
  });
  assert.equal(player.status().playing, false);
  assert.equal(states.at(-1).preparing, false);
});

test('replaying a string replaces that voice and muting a string leaves others playing', async () => {
  const ctx = context();
  const player = Audio.createPlayer({ createContext: () => ctx });
  await player.play([note(64, 1), note(59, 2)]);
  await player.play([note(65, 1)]);
  assert.ok(ctx.sources[1].stopped > ctx.currentTime);
  assert.equal(player.status().voices, 2);
  ctx.sources[1].finish(); // The old voice must not delete its replacement.
  assert.equal(player.status().voices, 2);
  player.stopString(1);
  assert.equal(player.status().voices, 1);
  player.stop(); assert.equal(player.status().playing, false);
});

test('stop, mute, and zero volume cancel a delayed resume before any source starts', async () => {
  for (const cancel of [player => player.stop(), player => player.setMuted(true), player => player.setVolume(0), player => player.stopString(1)]) {
    const ctx = context({ suspended: true, deferred: true });
    const player = Audio.createPlayer({ createContext: () => ctx });
    const request = player.play([note()]);
    assert.equal(player.status().preparing, true);
    cancel(player); ctx.accept();
    assert.equal(await request, false);
    assert.equal(ctx.sources.length, 0);
    assert.equal(player.status().playing, false);
    assert.equal(player.status().preparing, false);
  }
});

test('rejecting an obsolete resume cannot stop a newer successful request', async () => {
  const ctx = context({ suspended: true, deferred: true });
  const player = Audio.createPlayer({ createContext: () => ctx });
  const old = player.play([note()]);
  player.stop(); ctx.state = 'running';
  await player.play([note(60, 2)]);
  ctx.deny();
  assert.equal(await old, false);
  assert.equal(player.status().voices, 1);
});

test('buffers are reused, the cache is bounded, and disposal permits a clean next visit', async () => {
  const contexts = [];
  const player = Audio.createPlayer({ createContext() { const ctx = context(); contexts.push(ctx); return ctx; } });
  await player.play([note()]); await player.play([note()]);
  assert.equal(contexts[0].createdBuffers.length, 1);
  for (let midi = 38; midi < 38 + Audio.cacheLimit; midi++) await player.play([note(midi)]);
  const before = contexts[0].createdBuffers.length;
  await player.play([note()]);
  assert.equal(contexts[0].createdBuffers.length, before + 1);
  player.dispose();
  assert.equal(contexts[0].state, 'closed'); assert.equal(player.status().playing, false);
  await player.play([note()]); assert.equal(contexts.length, 2);
});

test('volume updates the output and mute stops scheduled strum sources', async () => {
  const ctx = context();
  const player = Audio.createPlayer({ createContext: () => ctx });
  await player.play([note(64, 1), note(40, 6)], { replaceAll: true });
  player.setVolume(.25);
  assert.equal(ctx.gains[0].gain.value, .25 ** 1.4);
  player.setMuted(true);
  assert.equal(ctx.gains[0].gain.value, 0);
  assert.equal(player.status().playing, false);
  assert.ok(ctx.sources.every(source => source.stopped !== undefined));
  player.setMuted(false);
  assert.equal(ctx.sources.length, 2); // Unmute never replays old notes.
});

test('unsupported output and rejected resume fail cleanly; invalid voicings never start', async () => {
  const unsupported = Audio.createPlayer({ createContext() { throw new Audio.PlaybackError('unsupported'); } });
  await assert.rejects(unsupported.play([note()]), error => error.code === 'unsupported');
  assert.equal(unsupported.status().preparing, false);
  const ctx = context({ suspended: true, reject: true });
  const player = Audio.createPlayer({ createContext: () => ctx });
  await assert.rejects(player.play([note()]), error => error.code === 'blocked');
  assert.equal(ctx.sources.length, 0);
  for (const notes of [[note(NaN)], [note(64, 0)], [note(), note(60, 1)]]) await assert.rejects(player.play(notes), RangeError);
  for (const value of [-1, 2, NaN, '0.5']) assert.throws(() => player.setVolume(value), RangeError);
});
