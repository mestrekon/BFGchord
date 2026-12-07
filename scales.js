"use strict";

// Independent pitch-set search. A containing scale is evidence of compatible
// notes, not proof of a key or of a unique chord interpretation.
const ScaleAnalyzer = (() => {
  const mod12 = value => ((value % 12) + 12) % 12;
  const majorDegrees = [0, 2, 4, 5, 7, 9, 11];
  const families = Object.freeze({
    major: Object.freeze({ tr: "Majör modları", en: "Major modes" }),
    melodicMinor: Object.freeze({ tr: "Melodik minör modları", en: "Melodic minor modes" }),
    harmonicMinor: Object.freeze({ tr: "Harmonik minör modları", en: "Harmonic minor modes" }),
    pentatonic: Object.freeze({ tr: "Pentatonik", en: "Pentatonic" }),
    blues: Object.freeze({ tr: "Blues", en: "Blues" }),
    symmetric: Object.freeze({ tr: "Simetrik gamlar", en: "Symmetrical scales" })
  });
  const patterns = [];

  function addPattern(id, family, semitones, degrees, tr, en, modeIndex = null, parentOffset = 0) {
    const tones = semitones.map((distance, index) => {
      const degree = degrees[index];
      let alteration = mod12(distance - majorDegrees[(degree - 1) % 7]);
      if (alteration > 6) alteration -= 12;
      const symbol = `${alteration > 0 ? "♯".repeat(alteration) : "♭".repeat(-alteration)}${degree}`;
      return Object.freeze({ semitones: distance, degree, symbol });
    });
    patterns.push(Object.freeze({ id, family, tones: Object.freeze(tones), names: Object.freeze({tr, en}), modeIndex, parentOffset }));
  }

  function addModes(family, parent, names) {
    names.forEach(([id, tr, en], modeIndex) => {
      const semitones = parent.map((_, index) => mod12(parent[(index + modeIndex) % 7] - parent[modeIndex]));
      addPattern(id, family, semitones, [1,2,3,4,5,6,7], tr, en, modeIndex, parent[modeIndex]);
    });
  }

  addModes("major", [0,2,4,5,7,9,11], [
    ["ionian", "Ionian (Majör)", "Ionian (Major)"], ["dorian", "Dorian", "Dorian"],
    ["phrygian", "Phrygian", "Phrygian"], ["lydian", "Lydian", "Lydian"],
    ["mixolydian", "Mixolydian", "Mixolydian"], ["aeolian", "Aeolian (Doğal minör)", "Aeolian (Natural minor)"],
    ["locrian", "Locrian", "Locrian"]
  ]);
  addModes("melodicMinor", [0,2,3,5,7,9,11], [
    ["melodicMinor", "Melodik minör", "Melodic minor"], ["dorianFlat2", "Dorian ♭2", "Dorian ♭2"],
    ["lydianAugmented", "Lydian augmented", "Lydian augmented"], ["lydianDominant", "Lydian dominant", "Lydian dominant"],
    ["mixolydianFlat6", "Mixolydian ♭6", "Mixolydian ♭6"], ["locrianNatural2", "Locrian ♮2", "Locrian ♮2"],
    ["altered", "Altered (Super Locrian)", "Altered (Super Locrian)"]
  ]);
  addModes("harmonicMinor", [0,2,3,5,7,8,11], [
    ["harmonicMinor", "Harmonik minör", "Harmonic minor"], ["locrianNatural6", "Locrian ♮6", "Locrian ♮6"],
    ["ionianSharp5", "Ionian ♯5", "Ionian ♯5"], ["dorianSharp4", "Dorian ♯4", "Dorian ♯4"],
    ["phrygianDominant", "Phrygian dominant", "Phrygian dominant"], ["lydianSharp2", "Lydian ♯2", "Lydian ♯2"],
    ["ultralocrian", "Ultralocrian", "Ultralocrian"]
  ]);
  addPattern("majorPentatonic", "pentatonic", [0,2,4,7,9], [1,2,3,5,6], "Majör pentatonik", "Major pentatonic");
  addPattern("minorPentatonic", "pentatonic", [0,3,5,7,10], [1,3,4,5,7], "Minör pentatonik", "Minor pentatonic");
  addPattern("majorBlues", "blues", [0,2,3,4,7,9], [1,2,3,3,5,6], "Majör blues", "Major blues");
  addPattern("minorBlues", "blues", [0,3,5,6,7,10], [1,3,4,5,5,7], "Minör blues", "Minor blues");
  addPattern("wholeTone", "symmetric", [0,2,4,6,8,10], [1,2,3,4,5,7], "Tam ton", "Whole tone");
  addPattern("diminishedHalfWhole", "symmetric", [0,1,3,4,6,7,9,10], [1,2,3,3,4,5,6,7], "Eksilmiş (yarım–tam)", "Diminished (half–whole)");
  addPattern("diminishedWholeHalf", "symmetric", [0,2,3,5,6,8,9,11], [1,2,3,4,5,6,6,7], "Eksilmiş (tam–yarım)", "Diminished (whole–half)");

  Object.freeze(patterns);
  const scales = Object.freeze(patterns.flatMap(pattern => Array.from({length:12}, (_, root) => {
    const pitchClasses = Object.freeze(pattern.tones.map(tone => mod12(root + tone.semitones)));
    return Object.freeze({
      id: `${root}:${pattern.id}`, root, pattern, pitchClasses,
      mask: pitchClasses.reduce((mask, pitch) => mask | (1 << pitch), 0),
      parentRoot: pattern.modeIndex === null ? null : mod12(root - pattern.parentOffset)
    });
  })));

  function search(input, { preferredRoot = null } = {}) {
    if (!Array.isArray(input)) throw new TypeError("Expected MIDI notes.");
    const midi = Array.from(input, note => typeof note === "number" ? note : note?.midi);
    if (!midi.every(note => Number.isInteger(note) && note >= 0 && note <= 127)) throw new RangeError("Invalid MIDI note.");
    if (preferredRoot !== null && (!Number.isInteger(preferredRoot) || preferredRoot < 0 || preferredRoot > 11)) throw new RangeError("Invalid preferred root.");
    const pitchClasses = [...new Set(midi.map(note => note % 12))].sort((a,b) => a-b);
    if (!pitchClasses.length) return { pitchClasses, matches: [], nearby: [] };
    const selectedMask = pitchClasses.reduce((mask, pitch) => mask | (1 << pitch), 0);
    const candidates = scales.map(scale => {
      const outside = pitchClasses.filter(pitch => !(scale.mask & (1 << pitch)));
      const extra = scale.pitchClasses.filter(pitch => !(selectedMask & (1 << pitch)));
      return { ...scale, outside, extra,
        score: (scale.root === preferredRoot ? 100 : 0) + (pitchClasses.includes(scale.root) ? 10 : 0) - extra.length * 4
      };
    });
    const order = (a,b) => a.outside.length - b.outside.length || b.score - a.score || patterns.indexOf(a.pattern) - patterns.indexOf(b.pattern) || a.root - b.root;
    return {
      pitchClasses,
      matches: candidates.filter(scale => scale.outside.length === 0).sort(order),
      nearby: candidates.filter(scale => scale.outside.length > 0).sort(order)
    };
  }

  function normalizeSearch(value) {
    return value.replace(/[ıİ]/g, "i").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
      .replace(/♯/g, "#").replace(/♭/g, "b").trim();
  }

  function filterByName(query) {
    if (typeof query !== "string") throw new TypeError("Expected a search string.");
    const terms = normalizeSearch(query).split(/\s+/).filter(Boolean);
    // A leading note is an exact tonic, so A does not also match A♯.
    const rootToken = /^([a-g])([#b]?)$/.exec(terms[0] ?? "");
    const root = rootToken ? mod12(({c:0,d:2,e:4,f:5,g:7,a:9,b:11})[rootToken[1]] + (rootToken[2] === "#" ? 1 : rootToken[2] === "b" ? -1 : 0)) : null;
    if (rootToken) terms.shift();
    return scales.filter(scale => (root === null || scale.root === root) && terms.every(term =>
      normalizeSearch(`${scale.pattern.names.tr} ${scale.pattern.names.en}`).includes(term)));
  }

  return Object.freeze({ search, filterByName, patterns, scales, families });
})();

if (typeof module !== "undefined" && module.exports) module.exports = ScaleAnalyzer;
