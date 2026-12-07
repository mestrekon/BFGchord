const test = require('node:test');
const assert = require('node:assert/strict');
const Scales = require('../scales.js');
const Chords = require('../chords.js');
const find = (notes, id) => Scales.search(notes).matches.find(scale => scale.id === id);
const screenshot = [67,59,58,54,47,40];

test('name search handles Turkish, English, case, whitespace, and exact tonics', () => {
  assert.deepEqual(Scales.filterByName('  A HARMONİK  ').map(scale=>scale.id), ['9:harmonicMinor']);
  assert.deepEqual(Scales.filterByName('a harmonic').map(scale=>scale.id), ['9:harmonicMinor']);
  assert.deepEqual(Scales.filterByName('A').map(scale=>scale.root), Array(28).fill(9));
  assert.ok(Scales.filterByName('DORIAN').length > 12);
  assert.ok(Scales.filterByName('pentatonik').every(scale=>scale.pattern.family==='pentatonic'));
  assert.equal(Scales.filterByName(' \t ').length, 336);
  assert.deepEqual(Scales.filterByName('no such mode'), []);
});

test('name search accepts ASCII and Unicode accidentals with enharmonic tonics', () => {
  const ids = query => Scales.filterByName(query).map(scale=>scale.id);
  assert.deepEqual(ids('F# minor'), ids('F♯ minör'));
  assert.deepEqual(ids('F# minor'), ids('Gb minör'));
  assert.deepEqual(ids('B♭ Dorian'), ['10:dorian','10:dorianFlat2','10:dorianSharp4']);
  assert.deepEqual(ids('B♭ Dorian'), ids('Bb dorian'));
  assert.deepEqual(ids('C♭ lydian'), ids('B lydian'));
  assert.throws(()=>Scales.filterByName(null), TypeError);
});

test('28 patterns generate 336 immutable rooted scales with unique pitch classes', () => {
  assert.equal(Scales.patterns.length, 28);
  assert.equal(Scales.scales.length, 336);
  assert.equal(new Set(Scales.scales.map(scale => scale.id)).size, 336);
  for (const scale of Scales.scales) {
    assert.equal(new Set(scale.pitchClasses).size, scale.pitchClasses.length);
    assert.ok(scale.pitchClasses.includes(scale.root));
    assert.ok(Object.isFrozen(scale));
    assert.ok(Object.isFrozen(scale.pattern.tones));
  }
});

test('the seven major modes have independent expected interval formulas', () => {
  const expected = {
    ionian:[0,2,4,5,7,9,11], dorian:[0,2,3,5,7,9,10], phrygian:[0,1,3,5,7,8,10],
    lydian:[0,2,4,6,7,9,11], mixolydian:[0,2,4,5,7,9,10], aeolian:[0,2,3,5,7,8,10], locrian:[0,1,3,5,6,8,10]
  };
  for (const [id, intervals] of Object.entries(expected)) {
    assert.deepEqual(Scales.patterns.find(pattern => pattern.id === id).tones.map(tone => tone.semitones), intervals);
  }
});

test('harmonic and ascending melodic minor families preserve their parent collections', () => {
  const parents = {major:[0,2,4,5,7,9,11], harmonicMinor:[0,2,3,5,7,8,11], melodicMinor:[0,2,3,5,7,9,11]};
  for (const [family, intervals] of Object.entries(parents)) {
    for (let parent = 0; parent < 12; parent++) {
      const expected = intervals.map(tone => (tone + parent) % 12).sort((a,b)=>a-b);
      for (const scale of Scales.scales.filter(scale => scale.pattern.family === family && scale.parentRoot === parent)) {
        assert.deepEqual([...scale.pitchClasses].sort((a,b)=>a-b), expected);
      }
    }
  }
});

test('the screenshot belongs to E Dorian sharp four, parent B harmonic minor', () => {
  const result = Scales.search(screenshot, {preferredRoot:4});
  assert.equal(result.matches[0].id, '4:dorianSharp4');
  assert.equal(result.matches[0].parentRoot, 11);
  assert.deepEqual(result.matches[0].pitchClasses, [4,6,7,10,11,1,2]);
  assert.ok(result.matches.some(scale => scale.id === '11:harmonicMinor'));
  assert.equal(find(screenshot, '4:melodicMinor'), undefined, 'A♯ is not D♯ and is outside E melodic minor');
  assert.equal(find(screenshot, '4:aeolian'), undefined);
});

test('pentatonic, blues, whole-tone and diminished formulas match known fixtures', () => {
  for (const [id, notes] of [
    ['0:majorPentatonic',[60,62,64,67,69]], ['9:minorPentatonic',[57,60,62,64,67]],
    ['0:minorBlues',[60,63,65,66,67,70]], ['0:wholeTone',[60,62,64,66,68,70]],
    ['0:diminishedHalfWhole',[60,61,63,64,66,67,69,70]]
  ]) assert.ok(find(notes, id), id);
});

test('scale spelling respects heptatonic degrees including E Dorian sharp four', () => {
  const scale = find(screenshot, '4:dorianSharp4');
  assert.deepEqual(scale.pattern.tones.map((tone,index) => Chords.spellTone('E', tone.degree, scale.pitchClasses[index])), ['E','F♯','G','A♯','B','C♯','D']);
  const cSharp = find([61,65,68], '1:ionian');
  assert.deepEqual(cSharp.pattern.tones.map((tone,index) => Chords.spellTone('C♯', tone.degree, cSharp.pitchClasses[index])), ['C♯','D♯','E♯','F♯','G♯','A♯','B♯']);
});

test('empty and impossible sets do not claim a containing scale', () => {
  assert.deepEqual(Scales.search([]), {pitchClasses:[], matches:[], nearby:[]});
  const result = Scales.search(Array.from({length:12},(_,index)=>60+index));
  assert.equal(result.matches.length, 0);
  assert.ok(result.nearby.every(scale => scale.outside.length > 0));
});

test('doublings, input order, and octave changes do not alter scale containment', () => {
  const notes = Object.freeze([60,64,67]);
  assert.deepEqual(Scales.search(notes).matches.map(scale=>scale.id), Scales.search([79,72,64,60]).matches.map(scale=>scale.id));
  assert.deepEqual(notes, [60,64,67]);
});

test('invalid notes and preferred tonics are rejected', () => {
  for (const input of [null, 'C', 60, {}]) assert.throws(()=>Scales.search(input), TypeError);
  for (const input of [[-1],[128],[2.5],['60'],[null],new Array(2)]) assert.throws(()=>Scales.search(input), RangeError);
  for (const preferredRoot of [-1,12,'0',1.5]) assert.throws(()=>Scales.search([60],{preferredRoot}), RangeError);
});

test('all 4,096 note sets have exhaustive, exact containment and outside-note reporting', () => {
  for (let mask = 0; mask < 4096; mask++) {
    const notes = Array.from({length:12},(_,pitch)=>pitch).filter(pitch => mask & (1 << pitch)).map(pitch=>60+pitch);
    const result = Scales.search(notes);
    if (!notes.length) continue;
    const expected = Scales.scales.filter(scale => (scale.mask & mask) === mask).map(scale=>scale.id).sort();
    assert.deepEqual(result.matches.map(scale=>scale.id).sort(), expected);
    for (const scale of result.nearby) {
      assert.deepEqual(scale.outside, result.pitchClasses.filter(pitch => !scale.pitchClasses.includes(pitch)));
      assert.ok(scale.outside.length);
    }
  }
});
