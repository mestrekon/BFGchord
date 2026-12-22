const test = require('node:test');
const assert = require('node:assert/strict');
const Chords = require('../chords.js');
const Scales = require('../scales.js');
const interpretations = (notes, accidental='sharp') => Chords.getInterpretations(notes,Scales.search(notes).matches,null,accidental);
const signature = chord => `${chord.root}|${chord.present.map(tone=>`${tone.semitones}:${(tone.degree-1)%7+1}`).sort().join(',')}|${chord.externalBass}`;

test('known chords gain distinct alternatives while keeping their recognized primary', () => {
  for(const [notes,name,minCount] of [
    [[48,52,55],'C',4], [[45,48,52,55],'Am7',6], [[48,50,55],'Csus2',4]
  ]) {
    const result=interpretations(notes);
    assert.ok(result.candidates.length>=minCount);
    assert.equal(Chords.formatName(result.candidates.find(chord=>chord.id===result.primaryId)),name);
    assert.equal(new Set(result.candidates.map(signature)).size,result.candidates.length);
  }
});

test('upper dyads explicitly omit the fifth and keep every actual bass note', () => {
  const result=interpretations([48,52,55]);
  const shell=result.candidates.find(chord=>Chords.formatName(chord)==='Em(no5)/C');
  assert.ok(shell);
  assert.equal(shell.externalBass,true);
  assert.equal(shell.method,'derived');
  assert.deepEqual(shell.omitted.map(tone=>tone.symbol),['5']);
  assert.deepEqual(shell.present.map(tone=>(shell.root+tone.semitones)%12),[4,7]);
  assert.equal(shell.bassPitchClass,0);
  const doubled=interpretations([48,60,64,67]);
  assert.ok(doubled.candidates.every(chord=>!chord.externalBass));
});

test('short names sort first inside known and composed groups for both spellings', () => {
  for(const accidental of ['sharp','flat']) {
    const result=interpretations([40,47,54,58,67],accidental);
    for(const method of ['template','derived']) {
      const lengths=result.candidates.filter(chord=>chord.method===method).map(chord=>Chords.formatName(chord,accidental,false).length);
      assert.deepEqual(lengths,[...lengths].sort((a,b)=>a-b));
    }
  }
});

test('sparse or clustered selections are not padded with invented alternatives', () => {
  for(const [notes,status] of [[[],'empty'],[[60,72],'single'],[[60,64],'interval']]) {
    assert.equal(interpretations(notes).status,status);
    assert.equal(interpretations(notes).candidates.length,0);
  }
  const cluster=interpretations([48,49,50]);
  assert.equal(cluster.candidates.length,1);
  assert.equal(cluster.status,'matched');
  assert.equal(Chords.formatName(cluster.candidates[0]),'Csus2(add♭9)(no5)');
});

test('every guitar-sized pitch set has names, unique roles, and exact sounded coverage', () => {
  let checked=0;
  for(let mask=0;mask<4096;mask++) {
    const notes=Array.from({length:12},(_,pitch)=>pitch).filter(pitch=>mask&(1<<pitch)).map(pitch=>48+pitch);
    if(notes.length<3||notes.length>6)continue;
    const before=[...notes];
    const result=interpretations(notes);
    assert.equal(result.status,'matched');
    assert.ok(result.candidates.length>0&&result.candidates.length<=12);
    assert.ok(result.candidates.some(chord=>chord.id===result.primaryId));
    assert.equal(new Set(result.candidates.map(signature)).size,result.candidates.length);
    assert.equal(new Set(result.candidates.map(chord=>Chords.formatName(chord,'sharp',false))).size,result.candidates.length);
    for(const chord of result.candidates) {
      const sounded=chord.present.map(tone=>(chord.root+tone.semitones)%12);
      if(chord.externalBass)sounded.push(chord.bassPitchClass);
      assert.deepEqual([...new Set(sounded)].sort((a,b)=>a-b),notes.map(note=>note%12));
      assert.ok(result.pitchClasses.includes(chord.root));
      assert.ok(!Chords.formatName(chord).includes('undefined'));
      const present=new Set(chord.present.map(tone=>tone.semitones));
      assert.ok(chord.omitted.every(tone=>!present.has(tone.semitones)));
    }
    assert.deepEqual(notes,before);
    checked++;
  }
  assert.equal(checked,2431);
});

test('invalid notes, spelling, and mode inputs are rejected', () => {
  assert.throws(()=>Chords.getInterpretations([60,NaN,67]),RangeError);
  assert.throws(()=>Chords.getInterpretations([60,64,67],null),TypeError);
  assert.throws(()=>interpretations([60,64,67],'unknown'),RangeError);
});
