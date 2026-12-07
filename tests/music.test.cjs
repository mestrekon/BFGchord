const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const assert = require('node:assert/strict');

// Exercise the exact production domain code without loading or mocking its UI.
const source = readFileSync(join(__dirname, '../script.js'), 'utf8');
const context = vm.createContext({});
vm.runInContext(source.split('// TRANSLATIONS')[0], context);
const domain = vm.runInContext('({ Guitar, getNote, createSelection, withStringFret, getSelectedNotes, getSelectionSummary })', context);
const plain = value => JSON.parse(JSON.stringify(value));

test('standard tuning, open-string octaves and all 150 playable positions', () => {
  const midi = [64, 59, 55, 50, 45, 40];
  const labels = ['E4', 'B3', 'G3', 'D3', 'A2', 'E2'];
  labels.forEach((label, index) => {
    assert.equal(domain.getNote(index, 0).label, label);
    for (let fret = 0; fret <= 24; fret++) {
      const note = domain.getNote(index, fret);
      assert.equal(note.midi, midi[index] + fret);
      assert.equal(note.stringNumber, index + 1);
      assert.ok(note.pitchClass >= 0 && note.pitchClass <= 11);
      const flat = domain.getNote(index, fret, 'flat');
      assert.equal(flat.midi, note.midi);
      assert.equal(flat.pitchClass, note.pitchClass);
    }
    assert.equal(domain.getNote(index, 12).octave, domain.getNote(index, 0).octave + 1);
    assert.equal(domain.getNote(index, 24).octave, domain.getNote(index, 0).octave + 2);
    assert.equal(domain.getNote(index, 24).pitchClass, domain.getNote(index, 0).pitchClass);
  });
});

test('known pitches cross the B/C octave boundary correctly', () => {
  assert.equal(domain.getNote(1, 0).label, 'B3');
  assert.equal(domain.getNote(1, 1).label, 'C4');
  assert.equal(domain.getNote(5, 3).label, 'G2');
  assert.equal(domain.getNote(0, 24).label, 'E6');
});

test('all five accidental pairs use equivalent pitches', () => {
  [[9, 'C♯5', 'D♭5'], [11, 'D♯5', 'E♭5'], [2, 'F♯4', 'G♭4'], [4, 'G♯4', 'A♭4'], [6, 'A♯4', 'B♭4']].forEach(([fret, sharp, flat]) => {
    assert.equal(domain.getNote(0, fret, 'sharp').label, sharp);
    assert.equal(domain.getNote(0, fret, 'flat').label, flat);
  });
});

test('mute and open are distinct, and updates preserve the original selection', () => {
  const empty = domain.createSelection();
  assert.deepEqual(plain(empty), [null, null, null, null, null, null]);
  assert.equal(domain.getNote(0, null), null);
  const open = domain.withStringFret(empty, 5, 0);
  assert.deepEqual(plain(empty), [null, null, null, null, null, null]);
  assert.equal(domain.getSelectedNotes(open).length, 1);
  assert.equal(domain.getSelectedNotes(open)[0].label, 'E2');
  const fretted = domain.withStringFret(open, 5, 3);
  assert.equal(domain.getSelectedNotes(fretted).length, 1);
  assert.equal(domain.getSelectedNotes(fretted)[0].label, 'G2');
  assert.equal(domain.getSelectedNotes(domain.withStringFret(fretted, 5, null)).length, 0);
});

test('example preserves six string notes and deduplicates E/G/B for analysis', () => {
  const summary = domain.getSelectionSummary([0, 0, 0, 2, 2, 0]);
  assert.deepEqual(plain(summary.notes.map(note => note.label)), ['E4', 'B3', 'G3', 'E3', 'B2', 'E2']);
  assert.deepEqual(plain(summary.pitchClasses), [4, 11, 7]);
  assert.equal(summary.bass.label, 'E2');
});

test('bass is the lowest actual pitch, even when the sixth string is fretted high', () => {
  const selection = [null, null, null, null, 0, 24];
  const summary = domain.getSelectionSummary(selection);
  assert.equal(summary.bass.label, 'A2');
  assert.equal(summary.bass.stringNumber, 5);
  assert.deepEqual(selection, [null, null, null, null, 0, 24]);
});

test('empty input has no bass and no pitch classes', () => {
  const summary = domain.getSelectionSummary(domain.createSelection());
  assert.equal(summary.bass, null);
  assert.equal(summary.notes.length, 0);
  assert.equal(summary.pitchClasses.length, 0);
});

test('invalid physical positions are rejected', () => {
  for (const index of [-1, 6, 1.5, NaN, '0']) {
    assert.throws(() => domain.getNote(index, 0), { name: 'RangeError' });
  }
  for (const fret of [-1, 25, 2.5, NaN, '0', undefined]) {
    // Undefined uses no fallback for fret, so it is an invalid position too.
    assert.throws(() => domain.getNote(0, fret), { name: 'RangeError' });
  }
  assert.throws(() => domain.getNote(0, 0, 'unknown'), { name: 'RangeError' });
  assert.throws(() => domain.withStringFret(domain.createSelection(), 8, 2), { name: 'RangeError' });
});

test('blocked, malformed, and unsupported saved preferences fall back safely', () => {
  const prefix = source.split('const elements =')[0];
  for (const localStorage of [
    { getItem() { throw new Error('Storage blocked'); } },
    { getItem() { return '{invalid JSON'; } },
    { getItem() { return JSON.stringify({language:'xx', accidental:'other', showNotes:0, showScale:'yes'}); } }
  ]) {
    const preferenceContext = vm.createContext({ localStorage });
    vm.runInContext(prefix, preferenceContext);
    const result = plain(vm.runInContext('state', preferenceContext));
    assert.equal(result.language, 'tr');
    assert.equal(result.accidental, 'sharp');
    assert.equal(result.showNotes, true);
    assert.equal(result.showScale, false);
    assert.deepEqual(result.selection, [null, null, null, null, null, null]);
  }
});

test('valid saved display preferences load without persisting musical selections', () => {
  const preferences = JSON.stringify({language:'en', accidental:'flat', showNotes:false, showScale:true, selection:[1,2,3,4,5,6]});
  for (const stored of [
    {'bfgchord.preferences':preferences, 'chordlab.preferences':JSON.stringify({language:'tr'})},
    {'chordlab.preferences':preferences}
  ]) {
    const preferenceContext = vm.createContext({localStorage:{getItem(key){return stored[key] ?? null;}}});
    vm.runInContext(source.split('const elements =')[0], preferenceContext);
    const result = plain(vm.runInContext('state', preferenceContext));
    assert.equal(result.language, 'en');
    assert.equal(result.accidental, 'flat');
    assert.equal(result.showNotes, false);
    assert.equal(result.showScale, true);
    assert.deepEqual(result.selection, [null, null, null, null, null, null]);
  }
});
