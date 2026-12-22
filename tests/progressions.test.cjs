const test = require('node:test');
const assert = require('node:assert/strict');
const Chords = require('../chords.js');
const Scales = require('../scales.js');
const Progressions = require('../progressions.js');

function chord(root, templateId, extra = []) {
  const template = Chords.templates.find(item => item.id === templateId);
  return { root, tones: template.tones, pitchClasses: [...new Set([...template.tones.map(tone=>(root+tone.semitones)%12), ...extra])] };
}
const candidate = (sequence, id) => Progressions.analyze(sequence).candidates.find(key=>key.id===id);

test('empty and single chord input do not establish a key', () => {
  assert.deepEqual(Progressions.analyze([]), {status:'empty', candidates:[]});
  assert.equal(Progressions.analyze([chord(0,'major')]).status,'single');
  assert.equal(Progressions.keys.length,24);
});

test('ii–V–I in every major key ranks the resolved tonic and labels sevenths', () => {
  for(let root=0;root<12;root++) {
    const sequence=[chord((root+2)%12,'minor7'),chord((root+7)%12,'dominant7'),chord(root,'major7')];
    const result=Progressions.analyze(sequence).candidates[0];
    assert.equal(result.id,`${root}:major`);
    assert.deepEqual(result.steps.map(step=>step.roman),['ii7','V7','Imaj7']);
    assert.equal(result.fitCount,3);
    assert.ok(result.evidence.some(item=>item.type==='twoFiveOne'));
  }
});

test('minor accepts natural and harmonic minor per chord without hiding outside pitches', () => {
  const sequence=[chord(9,'minor'),chord(2,'minor'),chord(4,'dominant7'),chord(9,'minor')];
  const best=Progressions.analyze(sequence).candidates[0];
  assert.equal(best.id,'9:minor');
  assert.deepEqual(best.steps.map(step=>step.roman),['i','iv','V7','i']);
  assert.equal(best.steps[2].variant,'harmonicMinor');
  assert.equal(best.fitCount,4);
  // A single chord containing both G and G♯ fits neither A minor variant.
  const mixed=chord(9,'minor7',[8]);
  assert.ok(candidate([mixed],'9:minor').steps[0].outside.length>0);
});

test('relative major and minor remain separate alternatives; order affects evidence', () => {
  const pop=[chord(0,'major'),chord(7,'major'),chord(9,'minor'),chord(5,'major')];
  assert.equal(Progressions.analyze(pop).candidates[0].id,'0:major');
  assert.equal(candidate(pop,'9:minor').fitCount,4);
  const cadence=[chord(7,'dominant7'),chord(0,'major')];
  assert.ok(candidate(cadence,'0:major').score>candidate([...cadence].reverse(),'0:major').score);
  assert.ok(!candidate([...cadence].reverse(),'0:major').evidence.some(item=>item.type==='dominantTonic'));
});

test('slash bass is included in coverage while the chord root determines the degree', () => {
  const entry=chord(0,'major',[6]);
  const key=candidate([entry],'0:major');
  assert.equal(key.steps[0].roman,'I');
  assert.deepEqual(key.steps[0].outside,[6]);
});

test('suspensions, diminished sevenths, and added sharp elevens retain their real quality', () => {
  assert.equal(candidate([chord(7,'seventhSus4')],'0:major').steps[0].roman,'V7sus4');
  assert.equal(candidate([chord(11,'halfDiminished7')],'0:major').steps[0].roman,'viiø7');
  assert.equal(candidate([chord(8,'diminished7')],'9:minor').steps[0].roman,'vii°7');
  const notes=[67,59,58,54,47,40];
  const derived=Chords.analyzeWithContext(notes,Scales.search(notes).matches).candidates[0];
  const entry={root:derived.root,tones:derived.template.tones,pitchClasses:notes.map(note=>note%12)};
  assert.equal(candidate([entry],'4:minor').steps[0].quality,'minor');
});

test('chromatic roots and all outside pitches are explained without input mutation', () => {
  const sequence=[chord(1,'major'),chord(6,'minor'),chord(11,'augmented')];
  const before=JSON.stringify(sequence);
  const result=Progressions.analyze(sequence);
  assert.equal(candidate(sequence,'0:major').steps[0].roman,'♭II');
  for(const key of result.candidates) {
    assert.equal(key.steps.length,3);
    assert.equal(key.fitCount,key.steps.filter(step=>step.outside.length===0).length);
    assert.ok(key.steps.every(step=>!step.roman.includes('undefined')));
  }
  assert.equal(JSON.stringify(sequence),before);
  assert.deepEqual(Progressions.analyze(sequence),result);
});

test('invalid progression inputs fail explicitly', () => {
  assert.throws(()=>Progressions.analyze(null),TypeError);
  assert.throws(()=>Progressions.analyze([{root:12}]),RangeError);
  assert.throws(()=>Progressions.analyze([{...chord(0,'major'),pitchClasses:[NaN]}]),RangeError);
  assert.throws(()=>Progressions.analyze([{...chord(0,'major'),tones:[]}]),RangeError);
});

test('every template and transposition has complete, finite key comparisons', () => {
  for(const template of Chords.templates) for(let root=0;root<12;root++) {
    const entry=chord(root,template.id);
    const candidates=Progressions.analyze([entry]).candidates;
    assert.equal(candidates.length,24);
    assert.equal(new Set(candidates.map(key=>key.id)).size,24);
    for(const key of candidates) {
      assert.ok(Number.isFinite(key.score));
      assert.ok(!key.steps[0].roman.includes('undefined'));
      assert.ok(key.steps[0].outside.every(pitch=>entry.pitchClasses.includes(pitch)));
    }
  }
  const suspended=[chord(2,'sus4'),chord(7,'dominant7'),chord(0,'major')];
  assert.ok(!candidate(suspended,'0:major').evidence.some(item=>item.type==='twoFiveOne'));
});
