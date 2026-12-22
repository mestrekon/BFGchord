const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');
const Library = require('../library.js');
const ChordAnalyzer = require('../chords.js');
const ScaleAnalyzer = require('../scales.js');
const context = vm.createContext({ ChordAnalyzer, ScaleAnalyzer });
vm.runInContext(readFileSync(join(__dirname, '../script.js'), 'utf8').split('// TRANSLATIONS')[0], context);
const domain = vm.runInContext('({ Tunings, getSelectedNotes, captureChordSnapshot, restoreChordSnapshot, adaptStandardShape })', context);
const plain = value => JSON.parse(JSON.stringify(value));

function storage() {
  const data = new Map();
  return { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
}
function snapshot(selection = [0, 1, 0, 2, 3, null], tuningId = 'standard', accidental = 'sharp') {
  const notes = domain.getSelectedNotes(selection, accidental, tuningId);
  const result = ChordAnalyzer.getInterpretations(notes, ScaleAnalyzer.search(notes).matches, null, accidental);
  return plain(domain.captureChordSnapshot(selection, result.candidates.find(c => c.id === result.primaryId), tuningId, accidental));
}
const record = (overrides = {}) => ({ id: 'test-1', kind: 'chord', title: 'My C chord', createdAt: 1, updatedAt: 1, steps: [snapshot()], keyId: null, ...overrides });
const hasCode = code => error => error instanceof Library.LibraryError && error.code === code;

test('named chords and mixed-tuning progressions survive a fresh storage read', () => {
  const store = storage();
  const chord = record();
  const progression = record({ id: 'sequence', kind: 'progression', title: 'My sequence', keyId: '0:major', steps: [snapshot(), snapshot([0, 0, 0, 2, 2, 0], 'dropD', 'flat')] });
  Library.add(store, chord);
  Library.add(store, progression);
  assert.deepEqual(Library.read(store), { items: [chord, progression], error: null });
  chord.steps[0].selection[0] = 24;
  const first = Library.read(store);
  first.items[1].steps.reverse();
  assert.equal(Library.read(store).items[0].steps[0].selection[0], 0);
  assert.deepEqual(Library.read(store).items[1], progression);
});

test('exact alternate and composed readings restore across all eight tunings and both spellings', () => {
  for (const tuning of domain.Tunings) for (const accidental of ['sharp', 'flat']) {
    for (const shape of [[0, 1, 0, 2, 3, null], [0, 1, 0, 2, 0, null], [3, 0, 3, 4, 2, 0]]) {
      const selection = domain.adaptStandardShape(shape, tuning.id);
      const notes = domain.getSelectedNotes(selection, accidental, tuning.id);
      const modes = ScaleAnalyzer.search(notes).matches;
      const results = ChordAnalyzer.getInterpretations(notes, modes, null, accidental);
      assert.ok(results.candidates.length > 0);
      for (const chord of results.candidates) {
        const saved = Library.snapshot(domain.captureChordSnapshot(selection, chord, tuning.id, accidental));
        const restored = domain.restoreChordSnapshot(JSON.parse(JSON.stringify(saved)));
        assert.equal(restored.chord.id, chord.id);
        assert.equal(ChordAnalyzer.formatName(restored.chord, accidental), saved.label);
        assert.deepEqual(plain(restored.selection), plain(selection));
        assert.deepEqual(plain(restored.pitchClasses).sort(), [...new Set(notes.map(note => note.pitchClass))].sort());
        assert.equal(restored.tuningId, tuning.id);
      }
    }
  }
});

test('unknown tuning or interpretation never silently substitutes a different chord', () => {
  assert.throws(() => domain.restoreChordSnapshot({ ...snapshot(), tuningId: 'future-tuning' }), /Unknown tuning/);
  assert.throws(() => domain.restoreChordSnapshot({ ...snapshot(), chordId: 'future-reading' }), /unavailable/);
});

test('rename rejects duplicates without overwriting and allows the same name in the other kind', () => {
  const store = storage();
  Library.add(store, record());
  Library.add(store, record({ id: 'test-2', title: 'Second' }));
  const before = store.getItem(Library.key);
  assert.throws(() => Library.rename(store, 'test-2', ' MY C CHORD '), hasCode('duplicate'));
  assert.equal(store.getItem(Library.key), before);
  Library.add(store, record({ id: 'sequence', kind: 'progression' }));
  const renamed = Library.rename(store, 'test-2', '  Revised  ', 50);
  assert.equal(renamed.items[1].title, 'Revised');
  assert.equal(renamed.items[1].updatedAt, 50);
});

test('mutations re-read the latest library and preserve another tab’s additions', () => {
  const store = storage();
  Library.add(store, record());
  const stale = Library.read(store);
  Library.add(store, record({ id: 'other-tab', title: 'Other tab' }));
  assert.equal(stale.items.length, 1);
  Library.rename(store, 'test-1', 'Renamed');
  assert.equal(Library.read(store).items[1].title, 'Other tab');
  Library.remove(store, 'test-1');
  assert.equal(Library.read(store).items[0].id, 'other-tab');
  assert.throws(() => Library.rename(store, 'test-1', 'Missing'), hasCode('missing'));
});

test('delete and undo restore every step, interpretation, timestamp, and key', () => {
  const store = storage();
  const original = record({ kind: 'progression', steps: [snapshot(), snapshot([0, 1, 0, 2, 0, null])], keyId: '9:minor' });
  Library.add(store, original);
  const deleted = Library.remove(store, original.id);
  assert.deepEqual(deleted.items, []);
  assert.deepEqual(deleted.removed, original);
  Library.add(store, deleted.removed);
  assert.deepEqual(Library.read(store).items, [original]);
});

test('malformed and future-version data remain untouched on attempted writes', () => {
  const store = storage();
  for (const raw of ['{broken', '{"version":2,"items":[]}', '{"version":1,"items":[{}]}', 'null']) {
    store.setItem(Library.key, raw);
    assert.equal(Library.read(store).error, 'format');
    assert.throws(() => Library.add(store, record()), hasCode('format'));
    assert.equal(store.getItem(Library.key), raw);
  }
});

test('blocked reads and failed writes report failure without inventing saved data', () => {
  let writes = 0;
  const blocked = { getItem() { throw Error('blocked'); }, setItem() { writes++; } };
  assert.equal(Library.read(blocked).error, 'read');
  assert.throws(() => Library.add(blocked, record()), hasCode('read'));
  assert.equal(writes, 0);
  const store = storage();
  Library.add(store, record());
  const before = store.getItem(Library.key);
  const quota = { getItem: store.getItem, setItem() { throw Error('quota'); } };
  assert.throws(() => Library.rename(quota, 'test-1', 'Not saved'), hasCode('write'));
  assert.equal(store.getItem(Library.key), before);
});

test('schema rejects invalid frets, sparse arrays, IDs, keys, names, and sequence lengths', () => {
  const store = storage();
  const saved = snapshot();
  for (const invalid of [
    { steps: [{ ...saved, selection: new Array(6) }] }, { steps: [{ ...saved, selection: [25, null, null, null, null, null] }] },
    { steps: [{ ...saved, selection: [0, 1, 2] }] }, { steps: [{ ...saved, accidental: 'bad' }] },
    { steps: [{ ...saved, contextId: undefined }] }, { id: 'bad"id' }, { title: '  ' }, { title: 'x'.repeat(81) },
    { keyId: '12:major' }, { keyId: { toString: () => '0:major' } }, { updatedAt: -1 },
    { steps: [] }, { steps: new Array(1) }, { kind: 'chord', steps: [saved, saved] }, { kind: 'progression', steps: Array(17).fill(saved) }
  ]) assert.throws(() => Library.add(store, record(invalid)), hasCode('format'));
  assert.deepEqual(Library.read(store).items, []);
});

test('100-item and 16-step bounds reject additions without losing existing records', () => {
  const store = storage();
  Library.add(store, record({ kind: 'progression', steps: Array(16).fill(snapshot()) }));
  for (let i = 1; i < Library.limit; i++) Library.add(store, record({ id: `item-${i}`, title: `Item ${i}` }));
  const before = store.getItem(Library.key);
  assert.throws(() => Library.add(store, record({ id: 'overflow', title: 'Overflow' })), hasCode('limit'));
  assert.equal(store.getItem(Library.key), before);
});

test('user titles and labels remain plain data in storage', () => {
  const store = storage();
  const title = '<img src=x onerror=alert(1)>';
  Library.add(store, record({ title }));
  assert.equal(Library.read(store).items[0].title, title);
  assert.equal(Library.read(store).items[0].steps[0].label, 'C');
});
