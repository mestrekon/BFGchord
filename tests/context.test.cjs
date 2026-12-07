const test = require('node:test');
const assert = require('node:assert/strict');
const Chords = require('../chords.js');
const Scales = require('../scales.js');
const screenshot = [67,59,58,54,47,40];
const interpret = notes => Chords.analyzeWithContext(notes, Scales.search(notes, {preferredRoot:Math.min(...notes)%12}).matches);

test('screenshot regression: Em(add9,sharp11) is composed without an invented seventh', () => {
  assert.equal(Chords.analyze(screenshot).status, 'unmatched');
  const candidate = interpret(screenshot).candidates[0];
  assert.equal(Chords.formatName(candidate), 'Em(add9,♯11)');
  assert.equal(Chords.formatBaseName(candidate), 'Em(add9)');
  assert.equal(candidate.method, 'derived');
  assert.equal(candidate.contextId, '4:dorianSharp4');
  assert.deepEqual(Chords.getChordTones(candidate).map(tone=>[tone.name,tone.symbol]), [['E','1'],['G','♭3'],['B','5'],['F♯','9'],['A♯','♯11']]);
  assert.equal(candidate.omitted.length, 0);
  assert.deepEqual(candidate.additions.map(tone=>tone.symbol), ['♯11']);
});

test('known chords keep their complete strict result regardless of mode preference', () => {
  for (const notes of [[48,52,55],[45,48,52,55],[52,55,60],[48,52,58,69],[42,55,60,64]]) {
    const exact = Chords.analyze(notes);
    const contextual = Chords.analyzeWithContext(notes, Scales.search(notes).matches, '9:aeolian');
    assert.deepEqual(contextual, exact);
    assert.equal(contextual.candidates[0].method, 'template');
  }
});

test('a different minor-major ninth fixture remains a known chord, not the screenshot', () => {
  const known = interpret([40,47,54,59,63,67]).candidates[0];
  assert.equal(Chords.formatName(known), 'Em(maj9)');
  assert.equal(known.method, 'template');
});

test('derived inversions retain the real bass and include every selected note', () => {
  const notes = [42,47,54,58,67];
  const result = interpret(notes);
  assert.ok(result.candidates.length);
  for (const candidate of result.candidates) {
    assert.equal(candidate.bassMidi, 42);
    const represented = Chords.getChordTones(candidate).map(tone=>tone.pitchClass).sort((a,b)=>a-b);
    assert.deepEqual(represented, [...new Set(notes.map(note=>note%12))].sort((a,b)=>a-b));
  }
});

test('sparse selections preserve empty, single, and interval states', () => {
  for (const [notes,status] of [[[],'empty'],[[60,72],'single'],[[60,64],'interval']]) {
    assert.equal(Chords.analyzeWithContext(notes).status,status);
  }
});

test('an incompatible selected mode cannot masquerade as supporting evidence', () => {
  const wrong = Scales.scales.find(scale=>scale.id==='4:aeolian');
  const result = Chords.analyzeWithContext(screenshot,[wrong],wrong.id);
  assert.ok(result.candidates.length);
  assert.ok(result.candidates.every(candidate=>candidate.contextId===null));
});

test('derived names, omitted degrees and context stay consistent across every pitch-class set', () => {
  for (let mask = 0; mask < 4096; mask++) {
    const notes = Array.from({length:12},(_,pitch)=>pitch).filter(pitch=>mask & (1<<pitch)).map(pitch=>48+pitch);
    if (Chords.analyze(notes).status !== 'unmatched') continue;
    const modes = Scales.search(notes).matches;
    const result = Chords.analyzeWithContext(notes,modes);
    assert.ok(result.candidates.length <= 8);
    assert.equal(new Set(result.candidates.map(candidate=>Chords.formatName(candidate))).size, result.candidates.length);
    for (const candidate of result.candidates) {
      assert.equal(candidate.method,'derived');
      assert.ok(result.pitchClasses.includes(candidate.root));
      assert.deepEqual(candidate.present.map(tone=>(candidate.root+tone.semitones)%12).sort((a,b)=>a-b), [...result.pitchClasses].sort((a,b)=>a-b));
      assert.ok(candidate.omitted.every(tone=>tone.symbol==='5' && !result.pitchClasses.includes((candidate.root+tone.semitones)%12)));
      if(candidate.contextId) assert.ok(modes.some(mode=>mode.id===candidate.contextId && result.pitchClasses.every(pitch=>mode.pitchClasses.includes(pitch))));
      assert.ok(!Chords.formatName(candidate).includes('undefined'));
    }
  }
});
