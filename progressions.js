"use strict";

// Ordered, equally weighted chord events. No DOM, storage, or audio dependency.
const ProgressionAnalyzer = (() => {
  const mod12 = value => ((value % 12) + 12) % 12;
  const major = [0, 2, 4, 5, 7, 9, 11];
  const naturalMinor = [0, 2, 3, 5, 7, 8, 10];
  const harmonicMinor = [0, 2, 3, 5, 7, 8, 11];
  const numerals = ["I", "II", "III", "IV", "V", "VI", "VII"];
  const keys = Object.freeze(["major", "minor"].flatMap(mode => Array.from({ length: 12 }, (_, root) => Object.freeze({ id: `${root}:${mode}`, root, mode }))));

  function validateChord(chord) {
    if (!chord || !Number.isInteger(chord.root) || chord.root < 0 || chord.root > 11) throw new RangeError("Invalid chord root.");
    if (!Array.isArray(chord.pitchClasses) || !chord.pitchClasses.length || !chord.pitchClasses.every(pitch => Number.isInteger(pitch) && pitch >= 0 && pitch <= 11)) throw new RangeError("Invalid pitch classes.");
    if (!Array.isArray(chord.tones) || !chord.tones.length || !chord.tones.every(tone => Number.isInteger(tone?.degree) && tone.degree > 0 && Number.isInteger(tone.semitones) && tone.semitones >= 0 && tone.semitones <= 11)) throw new RangeError("Invalid chord tones.");
    if (!chord.tones.some(tone => tone.degree === 1 && tone.semitones === 0) || !chord.pitchClasses.includes(chord.root)) throw new RangeError("The sounded chord root is required.");
  }

  function quality(chord) {
    const third = chord.tones.find(tone => tone.degree === 3)?.semitones;
    const fifth = chord.tones.find(tone => tone.degree === 5)?.semitones;
    if (third === 3 && fifth === 6) return "diminished";
    if (third === 4 && fifth === 8) return "augmented";
    if (third === 4) return "major";
    if (third === 3) return "minor";
    if (chord.tones.some(tone => tone.degree === 2)) return "sus2";
    if (chord.tones.some(tone => tone.degree === 4)) return "sus4";
    return "power";
  }

  function degreeLabel(chord, key, scale) {
    const distance = mod12(chord.root - key.root);
    let index = scale.indexOf(distance);
    let prefix = "";
    if (index < 0) {
      // Spell chromatic roots against this key's natural degrees, preferring
      // a flattened upper degree. This is a pitch-based, not spelling-led model.
      index = scale.findIndex(semitones => mod12(semitones - 1) === distance);
      prefix = "♭";
      if (index < 0) { index = scale.findIndex(semitones => mod12(semitones + 1) === distance); prefix = "♯"; }
    }
    const type = quality(chord);
    let numeral = numerals[index];
    if (type === "minor" || type === "diminished") numeral = numeral.toLowerCase();
    const seventh = chord.tones.find(tone => tone.degree === 7)?.semitones;
    let ending = seventh === 11 ? "maj7" : seventh === 10 ? "7" : "";
    if (type === "diminished") {
      numeral += seventh === 10 ? "ø" : "°";
      if (seventh === 9) ending = "7";
    } else if (type === "augmented") numeral += "+";
    else if (type === "sus2" || type === "sus4") ending += type;
    else if (type === "power") ending += "5";
    return { roman: `${prefix}${numeral}${ending}`, degree: index + 1, chromaticRoot: prefix !== "", quality: type };
  }

  function inKey(chord, key) {
    const variants = key.mode === "major" ? [{ id: "major", scale: major }] : [{ id: "naturalMinor", scale: naturalMinor }, { id: "harmonicMinor", scale: harmonicMinor }];
    const fits = variants.map(variant => ({ ...variant, outside: [...new Set(chord.pitchClasses)].filter(pitch => !variant.scale.includes(mod12(pitch - key.root))) }));
    fits.sort((a, b) => a.outside.length - b.outside.length);
    const best = fits[0];
    return { ...degreeLabel(chord, key, best.scale), outside: best.outside, variant: best.id };
  }

  function analyze(chords) {
    if (!Array.isArray(chords)) throw new TypeError("Expected an ordered array of chords.");
    chords.forEach(validateChord);
    if (!chords.length) return { status: "empty", candidates: [] };
    const candidates = keys.map(key => {
      const steps = chords.map(chord => inKey(chord, key));
      const tonic = index => chords[index].root === key.root && steps[index].quality === key.mode && !steps[index].outside.length;
      const dominant = index => mod12(chords[index].root - key.root) === 7 && steps[index].quality === "major" && !steps[index].outside.length;
      const fitCount = steps.filter(step => !step.outside.length).length;
      const outsideCount = steps.reduce((sum, step) => sum + step.outside.length, 0);
      let score = steps.reduce((sum, step) => sum + (step.outside.length ? -8 - step.outside.length * 2 : 12), 0);
      const evidence = [];
      chords.forEach((_, index) => { if (tonic(index)) score += 3; });
      if (tonic(0)) { score += 4; evidence.push({ type: "startsTonic", from: 0, to: 0 }); }
      if (tonic(chords.length - 1)) { score += 6; evidence.push({ type: "endsTonic", from: chords.length - 1, to: chords.length - 1 }); }
      for (let index = 1; index < chords.length; index++) {
        if (dominant(index - 1) && tonic(index)) {
          score += 9;
          evidence.push({ type: "dominantTonic", from: index - 1, to: index });
          if (index >= 2 && steps[index - 2].degree === 2 && ["minor", "diminished"].includes(steps[index - 2].quality) && !steps[index - 2].chromaticRoot && !steps[index - 2].outside.length) {
            score += 4;
            evidence.push({ type: "twoFiveOne", from: index - 2, to: index });
          }
        }
      }
      return { ...key, steps, fitCount, outsideCount, score, evidence };
    });
    candidates.sort((a, b) => b.fitCount - a.fitCount || b.score - a.score || a.outsideCount - b.outsideCount || a.root - b.root || a.mode.localeCompare(b.mode));
    return { status: chords.length < 2 ? "single" : "analyzed", candidates };
  }

  return Object.freeze({ analyze, keys });
})();

if (typeof module !== "undefined" && module.exports) module.exports = ProgressionAnalyzer;
