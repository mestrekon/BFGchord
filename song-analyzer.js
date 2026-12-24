"use strict";

// Experimental STFT/chroma template analysis of user-supplied PCM only.
// No network access, song catalogue, or missing/silent-region reconstruction.
const SongAnalyzer = (() => {
  const limits = Object.freeze({ bytes: 25 * 1024 * 1024, seconds: 480, sampleRate: 22050 });
  const patterns = Object.freeze([
    ["major", "", [0, 4, 7]], ["minor", "m", [0, 3, 7]],
    ["diminished", "dim", [0, 3, 6]], ["augmented", "aug", [0, 4, 8]],
    ["sus2", "sus2", [0, 2, 7]], ["sus4", "sus4", [0, 5, 7]],
    ["dominant7", "7", [0, 4, 7, 10]], ["major7", "maj7", [0, 4, 7, 11]],
    ["minor7", "m7", [0, 3, 7, 10]], ["halfDiminished7", "m7♭5", [0, 3, 6, 10]]
  ].map(([id, suffix, tones]) => Object.freeze({ id, suffix, tones: Object.freeze(tones) })));
  const names = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
  const label = (root, templateId) => `${names[root]}${patterns.find(pattern => pattern.id === templateId)?.suffix ?? ""}`;

  function fft(real, imaginary) {
    const size = real.length;
    if (size < 2 || size & (size - 1) || imaginary.length !== size) throw new RangeError("FFT requires matching power-of-two arrays.");
    for (let i = 1, j = 0; i < size; i++) {
      let bit = size >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) { [real[i], real[j]] = [real[j], real[i]]; [imaginary[i], imaginary[j]] = [imaginary[j], imaginary[i]]; }
    }
    for (let width = 2; width <= size; width *= 2) {
      const angle = -2 * Math.PI / width, cosine = Math.cos(angle), sine = Math.sin(angle);
      for (let offset = 0; offset < size; offset += width) {
        let x = 1, y = 0;
        for (let j = 0; j < width / 2; j++) {
          const a = offset + j, b = a + width / 2;
          const tr = x * real[b] - y * imaginary[b], ti = x * imaginary[b] + y * real[b];
          real[b] = real[a] - tr; imaginary[b] = imaginary[a] - ti;
          real[a] += tr; imaginary[a] += ti;
          const next = x * cosine - y * sine;
          y = x * sine + y * cosine; x = next;
        }
      }
    }
  }

  function classify(chroma, bass = null) {
    const norm = Math.hypot(...chroma), peak = Math.max(...chroma);
    if (!norm || !Number.isFinite(norm)) return null;
    const candidates = [];
    for (let root = 0; root < 12; root++) for (const pattern of patterns) {
      const pitches = pattern.tones.map(tone => (root + tone) % 12);
      if (pitches.some(pitch => chroma[pitch] < peak * .18)) continue;
      const similarity = pitches.reduce((sum, pitch) => sum + chroma[pitch], 0) / (norm * Math.sqrt(pitches.length));
      candidates.push({ root, templateId: pattern.id, pitchClasses: pitches, score: similarity,
        rank: similarity + (root === bass ? .035 : 0) });
    }
    candidates.sort((a, b) => b.rank - a.rank || a.root - b.root);
    const best = candidates[0];
    if (!best || best.score < .8) return null;
    const margin = best.rank - (candidates[1]?.rank ?? 0);
    if (margin < .01) return null;
    return { root: best.root, templateId: best.templateId, pitchClasses: best.pitchClasses,
      score: best.score, uncertain: margin < .06, label: label(best.root, best.templateId) };
  }

  function features(samples, center, rate, real, imaginary, window, magnitudes) {
    const size = real.length;
    let energy = 0;
    for (let index = 0; index < size; index++) {
      const value = samples[center + index - size / 2] ?? 0;
      energy += value * value;
      real[index] = value * window[index]; imaginary[index] = 0;
    }
    fft(real, imaginary);
    let maximum = 0;
    for (let k = 1; k < size / 2; k++) { magnitudes[k] = Math.hypot(real[k], imaginary[k]); maximum = Math.max(maximum, magnitudes[k]); }
    const peaks = [];
    for (let k = Math.max(2, Math.ceil(65 * size / rate)); k < Math.min(size / 2 - 1, 2000 * size / rate); k++) {
      const amplitude = magnitudes[k];
      if (amplitude < maximum * .035 || amplitude <= magnitudes[k - 1] || amplitude < magnitudes[k + 1]) continue;
      const left = Math.log(magnitudes[k - 1] + 1e-12), middle = Math.log(amplitude + 1e-12), right = Math.log(magnitudes[k + 1] + 1e-12);
      const divisor = left - 2 * middle + right;
      const delta = divisor ? Math.max(-.5, Math.min(.5, .5 * (left - right) / divisor)) : 0;
      const frequency = (k + delta) * rate / size;
      const midi = 69 + 12 * Math.log2(frequency / 440);
      if (Math.abs(midi - Math.round(midi)) > .35) continue;
      peaks.push({ frequency, midi: Math.round(midi), amplitude });
    }
    const chroma = Array(12).fill(0);
    for (let i = 0; i < peaks.length; i++) {
      const peak = peaks[i]; let weight = peak.amplitude;
      for (let j = 0; j < i; j++) {
        const ratio = peak.frequency / peaks[j].frequency, harmonic = Math.round(ratio);
        if (harmonic >= 2 && harmonic <= 6 && Math.abs(ratio - harmonic) < harmonic * .012 && peaks[j].amplitude > peak.amplitude * .8) { weight *= .03; break; }
      }
      chroma[peak.midi % 12] += Math.sqrt(weight) * Math.min(1.3, Math.sqrt(220 / peak.frequency));
    }
    return { chroma, bass: peaks[0]?.midi % 12, rms: Math.sqrt(energy / size) };
  }

  async function analyze(samples, rate = limits.sampleRate, onProgress = () => {}) {
    if (!(samples instanceof Float32Array) || !Number.isFinite(rate) || rate < 8000 || rate > 96000 || samples.length < rate * .5 || samples.length > rate * limits.seconds) throw new RangeError("Invalid audio length or rate.");
    let energy = 0;
    for (const value of samples) { if (!Number.isFinite(value)) throw new RangeError("Invalid sample."); energy += value * value; }
    const silenceGate = Math.max(.0001, Math.sqrt(energy / samples.length) * .08);
    const size = 8192, hop = Math.round(rate * .25), duration = samples.length / rate;
    const window = Float64Array.from({ length: size }, (_, index) => .5 - .5 * Math.cos(2 * Math.PI * index / (size - 1)));
    const real = new Float64Array(size), imaginary = new Float64Array(size), magnitudes = new Float64Array(size / 2);
    const segments = [];
    for (let offset = 0, frame = 0; offset < samples.length; offset += hop, frame++) {
      const end = Math.min(duration, (offset + hop) / rate);
      const feature = features(samples, Math.round(offset + hop / 2), rate, real, imaginary, window, magnitudes);
      const chord = feature.rms <= silenceGate ? null : classify(feature.chroma, feature.bass);
      const kind = feature.rms <= silenceGate ? "silence" : chord ? "chord" : "unknown";
      const previous = segments.at(-1);
      if (previous && previous.kind === kind && previous.root === chord?.root && previous.templateId === chord?.templateId) {
        previous.end = end; previous.score = (previous.score * previous.frames + (chord?.score ?? 0)) / (previous.frames + 1);
        previous.frames++; previous.uncertain ||= chord?.uncertain ?? false;
      } else segments.push({ start: offset / rate, end, kind, root: chord?.root, templateId: chord?.templateId,
        pitchClasses: chord?.pitchClasses ?? [], score: chord?.score ?? 0, uncertain: chord?.uncertain ?? false, frames: 1 });
      if (frame % 16 === 0) { onProgress(Math.round(end / duration * 100)); await new Promise(resolve => setTimeout(resolve, 0)); }
    }
    onProgress(100);
    return { duration, segments: segments.map(segment => ({ ...segment, uncertain: segment.uncertain || segment.end - segment.start < .5 })) };
  }
  return Object.freeze({ limits, patterns, label, fft, classify, analyze });
})();
if (typeof module !== "undefined" && module.exports) module.exports = SongAnalyzer;
