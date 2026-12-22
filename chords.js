"use strict";

// BFGchord's dependency-free recognition engine. It accepts MIDI pitches (or
// objects with a midi property), and has no dependency on the fretboard or DOM.
const ChordAnalyzer = (() => {
  const pitchNames = Object.freeze({
    sharp: Object.freeze(["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"]),
    flat: Object.freeze(["C", "D♭", "D", "E♭", "E", "F", "G♭", "G", "A♭", "A", "B♭", "B"])
  });
  const mod12 = value => ((value % 12) + 12) % 12;
  const interval = (semitones, degree, symbol, tr, en) => Object.freeze({
    semitones, degree, symbol, names: Object.freeze({ tr, en })
  });
  const intervals = Object.freeze({
    "1": interval(0, 1, "1", "Kök", "Root"),
    "2": interval(2, 2, "2", "Majör ikili", "Major second"),
    "b3": interval(3, 3, "♭3", "Minör üçlü", "Minor third"),
    "3": interval(4, 3, "3", "Majör üçlü", "Major third"),
    "4": interval(5, 4, "4", "Tam dörtlü", "Perfect fourth"),
    "b5": interval(6, 5, "♭5", "Eksilmiş beşli", "Diminished fifth"),
    "5": interval(7, 5, "5", "Tam beşli", "Perfect fifth"),
    "#5": interval(8, 5, "♯5", "Artmış beşli", "Augmented fifth"),
    "6": interval(9, 6, "6", "Majör altılı", "Major sixth"),
    "bb7": interval(9, 7, "♭♭7", "Eksilmiş yedili", "Diminished seventh"),
    "b7": interval(10, 7, "♭7", "Minör yedili", "Minor seventh"),
    "7": interval(11, 7, "7", "Majör yedili", "Major seventh"),
    "b9": interval(1, 9, "♭9", "Minör dokuzlu", "Minor ninth"),
    "9": interval(2, 9, "9", "Majör dokuzlu", "Major ninth"),
    "#9": interval(3, 9, "♯9", "Artmış dokuzlu", "Augmented ninth"),
    "11": interval(5, 11, "11", "Tam on birli", "Perfect eleventh"),
    "#11": interval(6, 11, "♯11", "Artmış on birli", "Augmented eleventh"),
    "b13": interval(8, 13, "♭13", "Minör on üçlü", "Minor thirteenth"),
    "13": interval(9, 13, "13", "Majör on üçlü", "Major thirteenth")
  });

  function template(id, suffix, degrees, optional, tr, en) {
    const tones = degrees.split(" ").map(key => intervals[key]);
    return Object.freeze({
      id, suffix, tones: Object.freeze(tones),
      optional: Object.freeze(optional ? optional.split(" ").map(key => intervals[key]) : []),
      names: Object.freeze({ tr, en })
    });
  }

  // Optional degrees are explicit musical choices, never arbitrary mismatches.
  // Roots, defining thirds/suspensions, sevenths, and the named extension remain
  // required. An altered fifth is always required. Triads must be complete.
  const templates = Object.freeze([
    template("major", "", "1 3 5", "", "Majör", "Major"),
    template("minor", "m", "1 b3 5", "", "Minör", "Minor"),
    template("diminished", "dim", "1 b3 b5", "", "Eksilmiş", "Diminished"),
    template("augmented", "aug", "1 3 #5", "", "Artmış", "Augmented"),
    template("sus2", "sus2", "1 2 5", "", "Suspended 2", "Suspended second"),
    template("sus4", "sus4", "1 4 5", "", "Suspended 4", "Suspended fourth"),
    template("power", "5", "1 5", "", "Power akor · üçlüsüz", "Power chord · no third"),
    template("sixth", "6", "1 3 5 6", "", "Majör altılı akor", "Major sixth chord"),
    template("minor6", "m6", "1 b3 5 6", "", "Minör altılı akor", "Minor sixth chord"),
    template("add9", "add9", "1 3 5 9", "", "Majör, ek dokuzlu", "Major added ninth"),
    template("minorAdd9", "m(add9)", "1 b3 5 9", "", "Minör, ek dokuzlu", "Minor added ninth"),
    template("add11", "add11", "1 3 5 11", "", "Majör, ek on birli", "Major added eleventh"),
    template("minorAdd11", "m(add11)", "1 b3 5 11", "", "Minör, ek on birli", "Minor added eleventh"),
    template("sixNine", "6/9", "1 3 5 6 9", "", "Majör altılı ve dokuzlu", "Major sixth / ninth"),
    template("minorSixNine", "m6/9", "1 b3 5 6 9", "", "Minör altılı ve dokuzlu", "Minor sixth / ninth"),
    template("dominant7", "7", "1 3 5 b7", "5", "Dominant yedili", "Dominant seventh"),
    template("major7", "maj7", "1 3 5 7", "5", "Majör yedili akor", "Major seventh chord"),
    template("minor7", "m7", "1 b3 5 b7", "5", "Minör yedili akor", "Minor seventh chord"),
    template("minorMajor7", "m(maj7)", "1 b3 5 7", "5", "Minör-majör yedili", "Minor-major seventh"),
    template("halfDiminished7", "m7♭5", "1 b3 b5 b7", "", "Yarı eksilmiş yedili", "Half-diminished seventh"),
    template("diminished7", "dim7", "1 b3 b5 bb7", "", "Eksilmiş yedili akor", "Diminished seventh chord"),
    template("augmented7", "7♯5", "1 3 #5 b7", "", "Dominant yedili, artmış beşli", "Augmented dominant seventh"),
    template("augmentedMajor7", "maj7♯5", "1 3 #5 7", "", "Majör yedili, artmış beşli", "Augmented major seventh"),
    template("seventhSus2", "7sus2", "1 2 5 b7", "5", "Suspended 2, yedili", "Suspended second seventh"),
    template("seventhSus4", "7sus4", "1 4 5 b7", "5", "Suspended 4, yedili", "Suspended fourth seventh"),
    template("dominant9", "9", "1 3 5 b7 9", "5", "Dominant dokuzlu", "Dominant ninth"),
    template("major9", "maj9", "1 3 5 7 9", "5", "Majör dokuzlu akor", "Major ninth chord"),
    template("minor9", "m9", "1 b3 5 b7 9", "5", "Minör dokuzlu akor", "Minor ninth chord"),
    template("minorMajor9", "m(maj9)", "1 b3 5 7 9", "5", "Minör-majör dokuzlu", "Minor-major ninth"),
    template("ninthSus4", "9sus4", "1 4 5 b7 9", "5", "Suspended 4, dokuzlu", "Suspended fourth ninth"),
    template("dominant11", "11", "1 3 5 b7 9 11", "5 9", "Dominant on birli", "Dominant eleventh"),
    template("major11", "maj11", "1 3 5 7 9 11", "5 9", "Majör on birli akor", "Major eleventh chord"),
    template("minor11", "m11", "1 b3 5 b7 9 11", "5 9", "Minör on birli akor", "Minor eleventh chord"),
    template("dominant13", "13", "1 3 5 b7 9 11 13", "5 9 11", "Dominant on üçlü", "Dominant thirteenth"),
    template("major13", "maj13", "1 3 5 7 9 11 13", "5 9 11", "Majör on üçlü akor", "Major thirteenth chord"),
    template("minor13", "m13", "1 b3 5 b7 9 11 13", "5 9 11", "Minör on üçlü akor", "Minor thirteenth chord"),
    template("seventhFlat5", "7♭5", "1 3 b5 b7", "", "Dominant yedili, eksilmiş beşli", "Dominant seventh flat fifth"),
    template("seventhFlat9", "7♭9", "1 3 5 b7 b9", "5", "Dominant yedili, bemol dokuzlu", "Dominant seventh flat ninth"),
    template("seventhSharp9", "7♯9", "1 3 5 b7 #9", "5", "Dominant yedili, diyez dokuzlu", "Dominant seventh sharp ninth"),
    template("seventhSharp11", "7♯11", "1 3 5 b7 #11", "5", "Dominant yedili, diyez on birli", "Dominant seventh sharp eleventh")
  ]);

  function getPitchName(pitchClass, accidental = "sharp") {
    if (!Number.isInteger(pitchClass) || pitchClass < 0 || pitchClass > 11) throw new RangeError("Invalid pitch class.");
    if (!Object.hasOwn(pitchNames, accidental)) throw new RangeError("Unknown accidental style.");
    return pitchNames[accidental][pitchClass];
  }

  function spellTone(rootName, degree, pitchClass) {
    // Preserve the interval's letter: C♯ major needs E♯, Cdim7 needs B♭♭.
    const letters = ["C", "D", "E", "F", "G", "A", "B"];
    const naturals = [0, 2, 4, 5, 7, 9, 11];
    const letterIndex = (letters.indexOf(rootName[0]) + degree - 1) % 7;
    let alteration = mod12(pitchClass - naturals[letterIndex]);
    if (alteration > 6) alteration -= 12;
    return letters[letterIndex] + (alteration > 0 ? "♯".repeat(alteration) : "♭".repeat(-alteration));
  }

  function getChordTones(candidate, accidental = "sharp") {
    const rootName = getPitchName(candidate.root, accidental);
    return candidate.present.map(tone => {
      const pitchClass = mod12(candidate.root + tone.semitones);
      return { ...tone, pitchClass, name: spellTone(rootName, tone.degree, pitchClass), isBass: pitchClass === candidate.bassPitchClass };
    });
  }

  function formatName(candidate, accidental = "sharp", includeOmissions = true) {
    const rootName = getPitchName(candidate.root, accidental);
    const omissions = includeOmissions && candidate.omitted.length ? `(${candidate.omitted.map(tone => `no${tone.symbol}`).join(",")})` : "";
    const bassTone = getChordTones(candidate, accidental).find(tone => tone.isBass);
    const bassName = bassTone?.name ?? getPitchName(candidate.bassPitchClass, accidental);
    const slash = candidate.bassPitchClass === candidate.root ? "" : `/${bassName}`;
    return `${rootName}${candidate.template.suffix}${omissions}${slash}`;
  }

  function matchTemplate(pitchClasses, root, chordTemplate, bassMidi, externalBass) {
    const relative = pitchClasses.map(pitchClass => mod12(pitchClass - root));
    if (!relative.every(semitones => chordTemplate.tones.some(tone => tone.semitones === semitones))) return null;
    const omitted = chordTemplate.tones.filter(tone => !relative.includes(tone.semitones));
    if (!omitted.every(tone => chordTemplate.optional.includes(tone))) return null;
    const bassPitchClass = bassMidi % 12;
    const bassTone = chordTemplate.tones.find(tone => mod12(root + tone.semitones) === bassPitchClass);
    // A degree supplied by the bass is present, even if optional in the upper
    // voicing. Keep the normal chord-tone candidate, not a false non-chord bass.
    if (externalBass && bassTone) return null;
    // Ordinal inversion labels are reserved for thirds/fifths/sevenths. For a
    // suspension, sixth, or extension in the bass, report its degree instead.
    let inversion = null;
    if (!externalBass && bassTone) {
      inversion = bassTone.degree === 1 ? 0 : bassTone.degree === 3 ? 1 : bassTone.degree === 5 ? 2 : bassTone.degree === 7 ? 3 : null;
    }
    return {
      id: `${root}:${chordTemplate.id}:${externalBass ? "slash" : "chord"}`,
      root, template: chordTemplate, bassMidi, bassPitchClass, bassTone: externalBass ? null : bassTone, method: "template",
      externalBass, inversion, omitted,
      present: chordTemplate.tones.filter(tone => relative.includes(tone.semitones)),
      // This is an ordering rule, not a statistical confidence. Prefer full
      // matches, then fewer omissions, then a root in the bass and simpler sets.
      score: 1000 - omitted.length * 40 - (externalBass ? 200 : 0) + (root === bassPitchClass ? 20 : 0) - chordTemplate.tones.length
    };
  }

  function analyze(input) {
    if (!Array.isArray(input)) throw new TypeError("Expected an array of MIDI notes.");
    const midi = Array.from(input, note => typeof note === "number" ? note : note?.midi);
    if (!midi.every(note => Number.isInteger(note) && note >= 0 && note <= 127)) throw new RangeError("MIDI notes must be integers from 0 to 127.");
    const ascending = [...midi].sort((a, b) => a - b);
    const pitchClasses = [...new Set(ascending.map(note => note % 12))];
    const bassMidi = ascending[0] ?? null;
    const result = { status: "empty", pitchClasses, bassMidi, candidates: [] };
    if (pitchClasses.length === 0) return result;
    if (pitchClasses.length === 1) return { ...result, status: "single" };
    const candidates = [];
    for (const root of pitchClasses) {
      for (const chordTemplate of templates) {
        const match = matchTemplate(pitchClasses, root, chordTemplate, bassMidi, false);
        if (match) candidates.push(match);
      }
    }
    // A non-chord slash bass is allowed only when that pitch class occurs
    // exclusively at the lowest MIDI pitch, and a rooted upper chord matches.
    // A repeated out-of-chord pitch higher up cannot be ignored.
    const upper = ascending.filter(note => note > bassMidi);
    const bassClass = bassMidi % 12;
    const upperClasses = [...new Set(upper.map(note => note % 12))];
    if (upperClasses.length >= 3 && !upperClasses.includes(bassClass)) {
      for (const root of upperClasses) {
        for (const chordTemplate of templates) {
          const match = matchTemplate(upperClasses, root, chordTemplate, bassMidi, true);
          if (match) candidates.push(match);
        }
      }
    }
    candidates.sort((a, b) => b.score - a.score || a.root - b.root || a.template.id.localeCompare(b.template.id, "en"));
    return { ...result, status: candidates.length ? "matched" : pitchClasses.length === 2 ? "interval" : "unmatched", candidates };
  }

  function analyzeWithContext(input, modes = [], preferredScaleId = null) {
    const exact = analyze(input);
    // A scale must never replace an already supported chord or invent pitches.
    if (exact.status !== "unmatched") return exact;
    const expanded = deriveInterpretations(exact, modes, preferredScaleId);
    return { ...expanded, candidates: expanded.candidates.slice(0, 8) };
  }

  function deriveInterpretations(exact, modes, preferredScaleId, allowIncompleteUpper = false) {
    if (!Array.isArray(modes)) throw new TypeError("Expected an array of scale matches.");
    const compatible = modes.filter(mode => mode && Array.isArray(mode.pitchClasses) && exact.pitchClasses.every(pitch => mode.pitchClasses.includes(pitch)));
    const preferred = compatible.find(mode => mode.id === preferredScaleId);
    const candidates = [];
    for (const root of exact.pitchClasses) {
      const relative = exact.pitchClasses.map(pitch => mod12(pitch - root));
      const rootedModes = compatible.filter(mode => mode.root === root);
      const context = (preferred?.root === root ? preferred : null) ?? rootedModes[0] ?? compatible[0] ?? null;
      for (const base of templates) {
        const hasThird = relative.includes(3) || relative.includes(4);
        if ((base.id === "power" || base.id.toLowerCase().includes("sus")) && hasThird) continue;
        if ((base.id.toLowerCase().includes("diminished") || base.id.toLowerCase().includes("augmented")) && relative.includes(7)) continue;
        // Keep the sounded root and every defining tone. Only a natural fifth
        // can be absent from a comparison base; show that omission explicitly.
        const omitted = base.tones.filter(tone => !relative.includes(tone.semitones));
        if (omitted.some(tone => tone.symbol !== "5")) continue;
        const shared = base.tones.length - omitted.length;
        if (shared < 2) continue;
        if (base.tones.some(tone => tone.symbol === "♭3") && relative.includes(4)) continue;
        const extraSemitones = relative.filter(distance => !base.tones.some(tone => tone.semitones === distance));
        const incompleteUpper = allowIncompleteUpper && omitted.length === 1 && ["major", "minor", "sus2", "sus4"].includes(base.id);
        if ((!extraSemitones.length && !incompleteUpper) || extraSemitones.length > 3) continue;
        const hasSeventh = base.tones.some(tone => tone.degree === 7);
        const additions = extraSemitones.map(distance => {
          const modeTone = context?.root === root ? context.pattern?.tones.find(tone => tone.semitones === distance) : null;
          const keys = {1:"b9", 2:"9", 3:"#9", 4:"3", 5:"11", 6:"#11", 7:"5", 8:"b13", 9:hasSeventh ? "13" : "6", 10:"b7", 11:"7"};
          // Where the fifth is absent, a mode's altered fifth can supply the
          // role. With a natural fifth present, a tritone is spelled as ♯11.
          if (modeTone?.degree === 5 && !relative.includes(7)) {
            if (distance === 6) keys[6] = "b5";
            if (distance === 8) keys[8] = "#5";
          }
          return intervals[keys[distance]];
        }).sort((a,b) => a.degree - b.degree || a.semitones - b.semitones);
        const existingAdd = base.suffix.match(/^(m?)\(?add(9|11)\)?$/);
        let suffix;
        if (!additions.length) {
          suffix = base.suffix;
        } else if (existingAdd) {
          const degrees = [intervals[existingAdd[2]], ...additions].sort((a,b) => a.degree - b.degree || a.semitones - b.semitones);
          suffix = `${existingAdd[1]}(add${degrees.map(tone => tone.symbol).join(",")})`;
        } else {
          suffix = `${base.suffix}(add${additions.map(tone => tone.symbol).join(",")})`;
        }
        const tones = [...base.tones, ...additions].sort((a,b) => a.degree - b.degree || a.semitones - b.semitones);
        const present = tones.filter(tone => relative.includes(tone.semitones));
        const bassPitchClass = exact.bassMidi % 12;
        const bassTone = present.find(tone => mod12(root + tone.semitones) === bassPitchClass);
        const inversion = bassTone.degree === 1 ? 0 : bassTone.degree === 3 ? 1 : bassTone.degree === 5 ? 2 : bassTone.degree === 7 ? 3 : null;
        const synthetic = Object.freeze({
          id: `derived-${base.id}-${additions.map(tone => tone.symbol).join("-")}`, suffix,
          tones: Object.freeze(tones), optional: Object.freeze([...new Set([...base.optional, ...omitted])]), names: base.names
        });
        candidates.push({
          id: `${root}:${synthetic.id}`, root, template: synthetic, baseTemplate: base,
          method: "derived", present, omitted, bassMidi: exact.bassMidi, bassPitchClass, bassTone,
          inversion, externalBass: false, additions,
          comparison: {shared, total:base.tones.length, added:additions.length, omitted:omitted.length},
          contextId: context?.id ?? null,
          // Similarity is an edit-cost ranking. Scale containment supports an
          // interval interpretation; it does not establish a tonal centre.
          score: shared * 12 - additions.length * 12 - omitted.length * 24
            + (root === bassPitchClass ? 30 : 0) + (rootedModes.length ? 6 : compatible.length ? 2 : 0)
            + (preferred?.root === root ? 8 : 0) - base.tones.length
        });
      }
    }
    candidates.sort((a,b) => b.score - a.score || a.root - b.root || a.id.localeCompare(b.id, "en"));
    const unique = new Map();
    candidates.forEach(candidate => {
      const name = formatName(candidate);
      if (!unique.has(name)) unique.set(name, candidate);
    });
    const interpretations = [...unique.values()];
    return { ...exact, status: interpretations.length ? "matched" : exact.status, candidates: interpretations };
  }

  // A presentation-oriented search: retain strict recognition, but also explore
  // rooted interval interpretations and a genuine separate bass. Never pad the
  // requested result count with duplicate spellings or unexplained pitches.
  function getInterpretations(input, modes = [], preferredScaleId = null, accidental = "sharp") {
    const exact = analyze(input);
    getPitchName(0, accidental); // Validate the requested display spelling.
    if (exact.pitchClasses.length < 3) return exact;
    if (!Array.isArray(modes)) throw new TypeError("Expected an array of scale matches.");
    const compatible = modes.filter(mode => mode && Array.isArray(mode.pitchClasses) && exact.pitchClasses.every(pitch => mode.pitchClasses.includes(pitch)));
    const expanded = deriveInterpretations(exact, compatible, preferredScaleId);
    const candidates = [...exact.candidates, ...expanded.candidates];
    const midi = input.map(note => typeof note === "number" ? note : note.midi);
    const upper = midi.filter(note => note > exact.bassMidi);
    const upperClasses = [...new Set(upper.map(note => note % 12))];
    const bassClass = exact.bassMidi % 12;
    // An upper root + third may be named with an explicit no5, provided the
    // separate bass is absent above and does not supply a missing chord tone.
    if (upperClasses.length >= 2 && !upperClasses.includes(bassClass)) {
      const upperExact = analyze(upper);
      const upperExpanded = deriveInterpretations(upperExact, compatible, preferredScaleId, true);
      for (const chord of [...upperExact.candidates, ...upperExpanded.candidates]) {
        if (chord.externalBass || chord.template.tones.some(tone => mod12(chord.root + tone.semitones) === bassClass)) continue;
        candidates.push({ ...chord, id: `${chord.id}:upper-bass`, bassMidi: exact.bassMidi,
          bassPitchClass: bassClass, bassTone: null, externalBass: true, inversion: null,
          score: chord.score - 200 - (chord.root === upperExact.bassMidi % 12 ? chord.method === "template" ? 20 : 30 : 0) });
      }
    }
    const compare = (a, b) => (a.method === "template" ? 0 : 1) - (b.method === "template" ? 0 : 1)
      || formatName(a, accidental, false).length - formatName(b, accidental, false).length
      || formatName(a, accidental).length - formatName(b, accidental).length
      || b.score - a.score || formatName(a, accidental).localeCompare(formatName(b, accidental), "en") || a.id.localeCompare(b.id, "en");
    candidates.sort(compare);
    const seen = new Set();
    const unique = [];
    for (const chord of candidates) {
      // Normalize 2/9, 4/11 and 6/13 aliases. Root, sounded interval roles and
      // separate-bass treatment distinguish interpretations, not typography.
      const roles = chord.present.map(tone => `${tone.semitones}:${(tone.degree - 1) % 7 + 1}`).sort().join(",");
      const signature = `${chord.root}|${roles}|${chord.externalBass}`;
      if (seen.has(signature)) continue;
      seen.add(signature);
      unique.push(chord);
    }
    const primary = exact.candidates[0] ?? expanded.candidates[0];
    const visible = unique.slice(0, 12);
    if (primary && !visible.some(chord => chord.id === primary.id)) {
      const roles = chord => chord.present.map(tone => `${tone.semitones}:${(tone.degree - 1) % 7 + 1}`).sort().join(",");
      // A shorter equivalent can replace the same-root alias; otherwise retain
      // the recognizer's original primary interpretation as a selectable item.
      const equivalent = unique.find(chord => chord.root === primary.root && chord.externalBass === primary.externalBass && roles(chord) === roles(primary));
      if (equivalent && !visible.includes(equivalent)) { visible.pop(); visible.push(equivalent); }
      visible.sort(compare);
      return { ...exact, status: visible.length ? "matched" : exact.status, candidates: visible, primaryId: equivalent?.id };
    }
    return { ...exact, status: visible.length ? "matched" : exact.status, candidates: visible, primaryId: primary?.id };
  }

  function formatBaseName(candidate, accidental = "sharp") {
    const base = candidate.baseTemplate ?? candidate.template;
    const omissions = candidate.omitted.length ? `(${candidate.omitted.map(tone => `no${tone.symbol}`).join(",")})` : "";
    return `${getPitchName(candidate.root, accidental)}${base.suffix}${omissions}`;
  }

  return Object.freeze({ analyze, analyzeWithContext, getInterpretations, formatName, formatBaseName, getChordTones, getPitchName, spellTone, templates });
})();

// Keep classic browser scripts working from file://, and use the same engine in
// Node's built-in test runner without a bundler or separate implementation.
if (typeof module !== "undefined" && module.exports) module.exports = ChordAnalyzer;
