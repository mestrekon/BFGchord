const test = require('node:test');
const assert = require('node:assert/strict');
const Chords = require('../chords.js');

const find = (notes, root, type, external = false) => Chords.analyze(notes).candidates.find(candidate => candidate.root === root && candidate.template.id === type && candidate.externalBass === external);
const primary = notes => Chords.analyze(notes).candidates[0];

test('known triads, suspended chords and power chords', () => {
  for (const [notes, name] of [
    [[48, 52, 55], 'C'], [[45, 48, 52], 'Am'], [[47, 50, 53], 'Bdim'],
    [[48, 52, 56], 'Caug'], [[48, 50, 55], 'Csus2'], [[48, 53, 55], 'Csus4'],
    [[40, 47, 52], 'E5']
  ]) assert.equal(Chords.formatName(primary(notes)), name);
});

test('independent fixtures for sevenths, additions, and extensions', () => {
  const fixtures = [
    [[48, 52, 55, 58], 'dominant7', 'C7'], [[48, 52, 55, 59], 'major7', 'Cmaj7'],
    [[48, 51, 55, 58], 'minor7', 'Cm7'], [[48, 51, 55, 59], 'minorMajor7', 'Cm(maj7)'],
    [[48, 51, 54, 58], 'halfDiminished7', 'Cm7♭5'], [[48, 51, 54, 57], 'diminished7', 'Cdim7'],
    [[48, 52, 55, 62], 'add9', 'Cadd9'], [[48, 52, 55, 58, 62], 'dominant9', 'C9'],
    [[48, 52, 55, 59, 62], 'major9', 'Cmaj9'], [[48, 51, 55, 58, 62], 'minor9', 'Cm9'],
    [[48, 52, 55, 58, 62, 65], 'dominant11', 'C11'],
    [[48, 51, 55, 58, 62, 65], 'minor11', 'Cm11'],
    [[48, 52, 55, 58, 62, 65, 69], 'dominant13', 'C13'],
    [[48, 52, 55, 59, 62, 65, 69], 'major13', 'Cmaj13'],
    [[48, 51, 55, 58, 62, 65, 69], 'minor13', 'Cm13']
  ];
  for (const [notes, id, name] of fixtures) {
    const match = find(notes, 0, id);
    assert.ok(match, `${name} is present`);
    assert.equal(Chords.formatName(match), name);
    assert.equal(match.omitted.length, 0);
  }
  assert.equal(find([48, 52, 55, 62], 0, 'dominant9'), undefined, 'add9 cannot imply an absent seventh');
});

test('all 40 templates transpose to every root, preserving required tones', () => {
  for (const template of Chords.templates) {
    for (let root = 0; root < 12; root++) {
      const notes = template.tones.map(tone => 48 + root + tone.semitones);
      const match = find(notes, root, template.id);
      assert.ok(match, `${root}:${template.id}`);
      assert.equal(match.omitted.length, 0);
      for (const tone of template.tones.filter(tone => !template.optional.includes(tone))) {
        const missingRequired = notes.filter(note => note !== 48 + root + tone.semitones);
        assert.equal(find(missingRequired, root, template.id), undefined, `requires ${tone.symbol} for ${root}:${template.id}`);
      }
    }
  }
});

test('only explicitly optional degrees can be omitted, in every combination', () => {
  for (const template of Chords.templates) {
    for (let mask = 0; mask < 2 ** template.optional.length; mask++) {
      const omitted = template.optional.filter((_, index) => mask & (1 << index));
      const notes = template.tones.filter(tone => !omitted.includes(tone)).map(tone => 48 + tone.semitones);
      const match = find(notes, 0, template.id);
      assert.ok(match, `${template.id}, omission mask ${mask}`);
      assert.deepEqual(match.omitted.map(tone => tone.symbol).sort(), omitted.map(tone => tone.symbol).sort());
    }
  }
  const thirteenth = primary([48, 52, 58, 69]);
  assert.equal(Chords.formatName(thirteenth), 'C13(no5,no9,no11)');
  assert.equal(Chords.formatName(thirteenth, 'sharp', false), 'C13');
});

test('actual lowest MIDI pitch determines inversions, regardless of input order', () => {
  for (const [notes, name, inversion] of [
    [[60, 55, 52], 'C/E', 1], [[64, 60, 43], 'C/G', 2],
    [[60, 64, 67, 46], 'C7/B♭', 3]
  ]) {
    const chord = primary(notes);
    assert.equal(Chords.formatName(chord), name);
    assert.equal(chord.inversion, inversion);
  }
  const ninthInBass = find([50, 60, 64, 67, 70], 0, 'dominant9');
  assert.equal(ninthInBass.inversion, null);
  assert.equal(ninthInBass.bassTone.symbol, '9');
});

test('non-chord slash bass is separate from chord-tone inversions', () => {
  const chord = primary([42, 55, 60, 64]);
  assert.equal(Chords.formatName(chord), 'C/F♯');
  assert.equal(chord.externalBass, true);
  assert.equal(chord.inversion, null);
  assert.equal(chord.present.length, 3);
  assert.equal(find([42, 54, 55, 60, 64], 0, 'major', true), undefined, 'a higher repeated F♯ cannot be discarded as bass');
  assert.equal(find([43, 48, 52, 58], 0, 'dominant7', true), undefined, 'G in the bass supplies the fifth of C7; it is not a separate bass with an omitted fifth');
  assert.equal(find([43, 48, 52, 58], 0, 'dominant7').omitted.length, 0);
});

test('ambiguous and symmetrical sets retain meaningful alternative roots', () => {
  const sixth = Chords.analyze([48, 52, 55, 57]);
  assert.equal(Chords.formatName(sixth.candidates[0]), 'C6');
  assert.ok(sixth.candidates.some(chord => Chords.formatName(chord) === 'Am7/C'));
  const minorSeventh = Chords.analyze([45, 48, 52, 55]);
  assert.equal(Chords.formatName(minorSeventh.candidates[0]), 'Am7');
  assert.ok(minorSeventh.candidates.some(chord => Chords.formatName(chord) === 'C6/A'));
  const diminished = Chords.analyze([48, 51, 54, 57]);
  assert.deepEqual(diminished.candidates.filter(chord => chord.template.id === 'diminished7').map(chord => chord.root).sort((a,b) => a-b), [0, 3, 6, 9]);
  assert.equal(Chords.analyze([48, 52, 56]).candidates.filter(chord => chord.template.id === 'augmented').length, 3);
});

test('single notes, unrecognised dyads, and clusters have honest empty states', () => {
  assert.equal(Chords.analyze([]).status, 'empty');
  assert.equal(Chords.analyze([60, 72, 84]).status, 'single');
  assert.equal(Chords.analyze([60, 64]).status, 'interval');
  assert.equal(Chords.analyze([60, 61, 62]).status, 'unmatched');
  assert.equal(find([52, 55, 58], 0, 'dominant7'), undefined, 'an absent root is not invented');
});

test('chord-aware spelling preserves thirds, altered extensions, and double flats', () => {
  const sharp = primary([49, 53, 56]);
  assert.equal(Chords.formatName(sharp, 'sharp'), 'C♯');
  assert.deepEqual(Chords.getChordTones(sharp).map(tone => tone.name), ['C♯', 'E♯', 'G♯']);
  assert.deepEqual(Chords.getChordTones(sharp, 'flat').map(tone => tone.name), ['D♭', 'F', 'A♭']);
  const diminished = find([48, 51, 54, 57], 0, 'diminished7');
  assert.equal(Chords.getChordTones(diminished).at(-1).name, 'B♭♭');
  const sharpNinth = find([48, 52, 55, 58, 63], 0, 'seventhSharp9');
  assert.equal(Chords.getChordTones(sharpNinth).at(-1).name, 'D♯');
  assert.equal(Chords.formatName(primary([53, 56, 61])), 'C♯/E♯');
});

test('doubling, octave placement, and input objects leave analysis and input intact', () => {
  const notes = Object.freeze([Object.freeze({midi:67}), Object.freeze({midi:60}), Object.freeze({midi:64}), Object.freeze({midi:72})]);
  assert.equal(Chords.formatName(primary(notes)), 'C');
  assert.equal(notes[0].midi, 67);
  assert.deepEqual(Chords.analyze([60,64,67]).pitchClasses, Chords.analyze([67,60,64,72,76]).pitchClasses);
  assert.ok(Object.isFrozen(Chords.templates));
  assert.ok(Chords.templates.every(template => Object.isFrozen(template) && Object.isFrozen(template.tones)));
});

test('invalid inputs cannot silently become pitches', () => {
  for (const input of [null, 60, 'C', {}]) assert.throws(() => Chords.analyze(input), TypeError);
  for (const note of [-1,128,1.5,NaN,Infinity,'60',null,{},undefined]) assert.throws(() => Chords.analyze([note]), RangeError);
  assert.throws(() => Chords.analyze(new Array(3)), RangeError);
  assert.throws(() => Chords.getPitchName(12), RangeError);
  assert.throws(() => Chords.getPitchName(0, 'other'), RangeError);
});

test('all 4,096 pitch-class sets satisfy candidate coverage and omission invariants', () => {
  for (let mask = 0; mask < 4096; mask++) {
    const notes = Array.from({length:12}, (_,pitch) => pitch).filter(pitch => mask & (1 << pitch)).map(pitch => 48 + pitch);
    const result = Chords.analyze(notes);
    for (const chord of result.candidates) {
      assert.ok(result.pitchClasses.includes(chord.root));
      const covered = chord.present.map(tone => (chord.root + tone.semitones) % 12);
      if (chord.externalBass) covered.push(chord.bassPitchClass);
      assert.deepEqual([...new Set(covered)].sort((a,b)=>a-b), [...result.pitchClasses].sort((a,b)=>a-b));
      assert.ok(chord.omitted.every(tone => chord.template.optional.includes(tone)));
      assert.ok(chord.omitted.every(tone => !result.pitchClasses.includes((chord.root + tone.semitones) % 12)));
      if (chord.externalBass) assert.ok(chord.template.tones.every(tone => (chord.root + tone.semitones) % 12 !== chord.bassPitchClass));
    }
  }
});
