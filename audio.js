"use strict";

// A small, sample-free plucked-string instrument. It never fetches audio files.
// The pure renderer is shared with Node tests; browser resources are lazy.
const GuitarAudio = (() => {
  const cacheLimit = 24;
  class PlaybackError extends Error {
    constructor(code) { super(code); this.name = "PlaybackError"; this.code = code; }
  }
  function frequency(midi) {
    if (!Number.isInteger(midi) || midi < 0 || midi > 127) throw new RangeError("Invalid MIDI pitch.");
    return 440 * 2 ** ((midi - 69) / 12);
  }

  function synthesize(midi, sampleRate) {
    const fundamental = frequency(midi);
    if (!Number.isFinite(sampleRate) || sampleRate < 8000 || sampleRate > 192000 || fundamental >= sampleRate * .45) throw new RangeError("Invalid sample rate.");
    const length = Math.ceil(sampleRate * Math.min(4, 2.8 + 140 / fundamental));
    const samples = new Float32Array(length);
    const decay = 1.6 * (196 / fundamental) ** .16;
    const partials = Math.min(24, Math.floor(sampleRate * .45 / fundamental));
    // A pluck excites harmonics; higher harmonics fade faster. Rotating a
    // sine/cosine pair avoids an expensive sine call for every sample.
    for (let harmonic = 1; harmonic <= partials; harmonic++) {
      const pitch = fundamental * harmonic;
      const angle = 2 * Math.PI * pitch / sampleRate;
      const cos = Math.cos(angle), sin = Math.sin(angle);
      const body = 1 + .35 * Math.exp(-(((pitch - 190) / 90) ** 2)) + .2 * Math.exp(-(((pitch - 400) / 140) ** 2));
      let amplitude = Math.sin(Math.PI * harmonic * .19) / harmonic ** 1.15 * body;
      const lifetime = decay / (1 + .18 * (harmonic - 1) ** 1.3);
      const fade = Math.exp(-1 / (sampleRate * lifetime));
      const frames = Math.min(length, Math.ceil(8 * sampleRate * lifetime));
      let x = 0, y = 1;
      for (let index = 0; index < frames; index++) {
        samples[index] += x * amplitude;
        const next = x * cos + y * sin;
        y = y * cos - x * sin;
        x = next;
        amplitude *= fade;
      }
    }
    let peak = 0;
    for (let index = 0; index < length; index++) {
      // Smooth attack and release avoid clicks, including at the buffer end.
      samples[index] *= Math.min(1, index / (sampleRate * .0025)) * Math.min(1, (length - 1 - index) / (sampleRate * .025));
      peak = Math.max(peak, Math.abs(samples[index]));
    }
    if (peak > 0) for (let index = 0; index < length; index++) samples[index] *= .8 / peak;
    return samples;
  }

  function createPlayer({ createContext = () => {
    const Context = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!Context) throw new PlaybackError("unsupported");
    return new Context({ latencyHint: "interactive" });
  }, onState = () => {}, volume = .5, muted = false } = {}) {
    let context = null, master = null, compressor = null;
    let level = .5, silent = Boolean(muted), epoch = 0, requestId = 0;
    const voices = new Map(), revisions = new Map(), pending = new Set(), buffers = new Map();
    const status = () => ({ playing: voices.size > 0, preparing: pending.size > 0, voices: voices.size, muted: silent, volume: level });
    const emit = () => onState(status());
    function setVolume(value) {
      if (!Number.isFinite(value) || value < 0 || value > 1) throw new RangeError("Volume must be between zero and one.");
      level = value;
      if (master) master.gain.setTargetAtTime(silent ? 0 : level ** 1.4, context.currentTime, .012);
      if (level === 0) stop();
      else emit();
    }
    function release(stringNumber) {
      const voice = voices.get(stringNumber);
      if (!voice) return;
      voices.delete(stringNumber);
      voice.gain.gain.cancelScheduledValues(context.currentTime);
      voice.gain.gain.setTargetAtTime(0, context.currentTime, .006);
      // A source stopped before its strum offset must never sound later.
      voice.source.stop(context.currentTime + .025);
    }
    function stopString(stringNumber) {
      revisions.set(stringNumber, (revisions.get(stringNumber) ?? 0) + 1);
      release(stringNumber);
      emit();
    }
    function stop() {
      epoch++;
      pending.clear();
      for (const stringNumber of [...voices.keys()]) release(stringNumber);
      emit();
    }
    function setMuted(value) {
      silent = Boolean(value);
      if (silent) stop();
      if (master) master.gain.setTargetAtTime(silent ? 0 : level ** 1.4, context.currentTime, .012);
      emit();
    }
    function ensureContext() {
      if (context && context.state !== "closed") return context;
      context = createContext();
      master = context.createGain();
      master.gain.value = silent ? 0 : level ** 1.4;
      compressor = context.createDynamicsCompressor();
      compressor.threshold.value = -8;
      compressor.knee.value = 8;
      compressor.ratio.value = 8;
      compressor.attack.value = .003;
      compressor.release.value = .2;
      master.connect(compressor);
      compressor.connect(context.destination);
      buffers.clear();
      return context;
    }
    function bufferFor(midi) {
      if (buffers.has(midi)) {
        const buffer = buffers.get(midi);
        buffers.delete(midi); buffers.set(midi, buffer);
        return buffer;
      }
      const samples = synthesize(midi, context.sampleRate);
      const buffer = context.createBuffer(1, samples.length, context.sampleRate);
      buffer.getChannelData(0).set(samples);
      buffers.set(midi, buffer);
      if (buffers.size > cacheLimit) buffers.delete(buffers.keys().next().value);
      return buffer;
    }
    async function play(notes, { replaceAll = false } = {}) {
      if (!Array.isArray(notes) || notes.length > 6) throw new RangeError("Expected up to six string notes.");
      const pitches = notes.map(note => {
        frequency(note.midi);
        if (!Number.isInteger(note.stringNumber) || note.stringNumber < 1 || note.stringNumber > 6) throw new RangeError("Invalid string number.");
        return { midi: note.midi, stringNumber: note.stringNumber };
      }).sort((a, b) => a.midi - b.midi || b.stringNumber - a.stringNumber);
      if (new Set(pitches.map(note => note.stringNumber)).size !== pitches.length) throw new RangeError("Duplicate string.");
      if (!pitches.length || silent || level === 0) return false;
      if (replaceAll) stop();
      const currentEpoch = epoch;
      const tickets = pitches.map(note => {
        stopString(note.stringNumber);
        return { ...note, revision: revisions.get(note.stringNumber) };
      });
      const id = ++requestId;
      pending.add(id); emit();
      try {
        const currentContext = ensureContext();
        // Called from the user's click/key gesture, including the first play.
        if (currentContext.state !== "running") await currentContext.resume();
        if (epoch !== currentEpoch || silent || level === 0) return false;
        if (currentContext.state !== "running") throw new PlaybackError("blocked");
        const ready = tickets.filter(note => note.revision === revisions.get(note.stringNumber)).map(note => ({ ...note, buffer: bufferFor(note.midi) }));
        const start = currentContext.currentTime + .012;
        ready.forEach((note, index) => {
          const source = currentContext.createBufferSource();
          const gain = currentContext.createGain();
          gain.gain.value = .5 / Math.sqrt(replaceAll ? ready.length : 3);
          source.buffer = note.buffer;
          source.connect(gain); gain.connect(master);
          const voice = { source, gain };
          voices.set(note.stringNumber, voice);
          source.onended = () => {
            if (voices.get(note.stringNumber) === voice) voices.delete(note.stringNumber);
            source.disconnect(); gain.disconnect(); emit();
          };
          source.start(start + (replaceAll ? index * .028 : 0));
        });
        return ready.length > 0;
      } catch (error) {
        if (epoch !== currentEpoch) return false;
        stop();
        throw error instanceof PlaybackError ? error : new PlaybackError("blocked");
      } finally { pending.delete(id); emit(); }
    }
    function dispose() {
      stop();
      const previous = context;
      context = master = compressor = null;
      buffers.clear();
      if (previous && previous.state !== "closed") previous.close().catch(() => {});
    }
    // Initial preferences do not construct an AudioContext or make any request.
    level = volume;
    if (!Number.isFinite(level) || level < 0 || level > 1) throw new RangeError("Invalid volume.");
    return Object.freeze({ play, stop, stopString, setMuted, setVolume, dispose, status });
  }
  return Object.freeze({ frequency, synthesize, createPlayer, cacheLimit, PlaybackError });
})();
if (typeof module !== "undefined" && module.exports) module.exports = GuitarAudio;
