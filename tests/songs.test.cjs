const test=require('node:test');
const assert=require('node:assert/strict');
const Analyzer=require('../song-analyzer.js');
const Tools=require('../song-tools.js');
const Chords=require('../chords.js');
const Audio=require('../audio.js');
const Library=require('../library.js');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const rate=22050;
function isolatedChord(notes,seconds=1.5,pluck=false) {
  const samples=new Float32Array(Math.round(rate*seconds));
  for(const midi of notes) {
    if(pluck) {const note=Audio.synthesize(midi,rate);for(let i=0;i<Math.min(note.length,samples.length);i++)samples[i]+=note[i]/notes.length;}
    else for(let i=0;i<samples.length;i++)samples[i]+=.2/notes.length*Math.sin(2*Math.PI*440*2**((midi-69)/12)*i/rate);
  }
  return samples;
}
test('FFT resolves a known bin and rejects incompatible array dimensions',()=>{
  const real=Float64Array.from({length:32},(_,i)=>Math.sin(2*Math.PI*3*i/32)),imaginary=new Float64Array(32);
  Analyzer.fft(real,imaginary);
  assert.ok(Math.abs(imaginary[3]+16)<1e-9);assert.ok(Math.abs(real[3])<1e-9);
  assert.throws(()=>Analyzer.fft(new Float64Array(3),new Float64Array(3)),RangeError);
});
test('all ten chord templates transpose to every root without adding pitch classes',()=>{
  for(let root=0;root<12;root++)for(const pattern of Analyzer.patterns){
    const chroma=Array(12).fill(0),expected=pattern.tones.map(tone=>(root+tone)%12);
    expected.forEach(pitch=>{chroma[pitch]=1;});
    const result=Analyzer.classify(chroma,root);
    assert.ok(result);assert.equal(result.root,root);assert.equal(result.templateId,pattern.id);
    assert.deepEqual(result.pitchClasses,expected);assert.ok(Math.abs(result.score-1)<1e-9);
  }
});
test('isolated major, minor, and seventh PCM recordings have the expected likely chord',async()=>{
  for(const [notes,root,id]of [[[48,52,55],0,'major'],[[45,48,52],9,'minor'],[[43,47,50,53],7,'dominant7'],[[48,52,55,59],0,'major7']]){
    const progress=[],result=await Analyzer.analyze(isolatedChord(notes),rate,value=>progress.push(value));
    const stable=result.segments.find(segment=>segment.kind==='chord'&&segment.end-segment.start>=1);
    assert.ok(stable);assert.equal(stable.root,root);assert.equal(stable.templateId,id);assert.ok(stable.score>.9);
    assert.equal(progress.at(-1),100);assert.ok(progress.every((value,index)=>!index||value>=progress[index-1]));
  }
});
test('decaying plucked triads are recognized while weak ending frames stay reviewable',async()=>{
  for(const [notes,root,id]of [[[48,52,55],0,'major'],[[45,48,52],9,'minor']]){
    const result=await Analyzer.analyze(isolatedChord(notes,4,true),rate);
    const first=result.segments[0];assert.equal(first.root,root);assert.equal(first.templateId,id);
    assert.ok(first.end>=3);assert.ok(result.segments.every(segment=>segment.end-segment.start>=.5||segment.uncertain));
  }
});
test('silence and single tones do not fabricate chords',async()=>{
  const silence=await Analyzer.analyze(new Float32Array(rate),rate);
  assert.equal(silence.segments.length,1);assert.equal(silence.segments[0].kind,'silence');
  const single=await Analyzer.analyze(isolatedChord([48]),rate);
  assert.ok(single.segments.every(segment=>segment.kind==='unknown'));
});
test('leading and trailing silence remain explicit and segment times cover the supplied file',async()=>{
  const samples=new Float32Array(rate*4);samples.set(isolatedChord([48,52,55],2),rate);
  const result=await Analyzer.analyze(samples,rate);
  assert.equal(result.segments[0].kind,'silence');assert.equal(result.segments.at(-1).kind,'silence');
  assert.equal(result.segments[0].start,0);assert.equal(result.segments.at(-1).end,4);
  result.segments.forEach((segment,index)=>{assert.ok(segment.end>segment.start);if(index)assert.equal(segment.start,result.segments[index-1].end);});
});
test('broadband noise does not receive confident chord labels',async()=>{
  let seed=23;const samples=Float32Array.from({length:rate*2},()=>{seed=(seed*1664525+1013904223)>>>0;return(seed/4294967296-.5)*.3;});
  const result=await Analyzer.analyze(samples,rate);
  assert.ok(result.segments.every(segment=>segment.kind!=='chord'));
});
test('invalid, non-finite, short and unsupported-rate inputs fail without partial results',async()=>{
  for(const [data,sr]of [[[],rate],[new Float32Array(10),rate],[new Float32Array(rate),NaN],[new Float32Array(rate),7000],[new Float32Array(rate).fill(NaN),rate]])await assert.rejects(Analyzer.analyze(data,sr),RangeError);
  await assert.rejects(Analyzer.analyze(new Float32Array(rate),rate,()=>{throw Error('cancelled');}),/cancelled/);
});
test('only canonical music references are accepted; no remote audio is accessed',()=>{
  assert.equal(Tools.reference('  '),null);
  assert.deepEqual(Tools.reference('https://youtu.be/abcdefghijk?si=x'),{provider:'YouTube',url:'https://www.youtube.com/watch?v=abcdefghijk'});
  assert.equal(Tools.reference('https://music.youtube.com/watch?v=abcdefghijk&list=123').provider,'YouTube Music');
  assert.equal(Tools.reference(`https://open.spotify.com/intl-tr/track/${'0'.repeat(22)}?si=x`).url,`https://open.spotify.com/track/${'0'.repeat(22)}`);
  for(const value of ['http://youtube.com/watch?v=abcdefghijk','https://youtube.com.evil/watch?v=abcdefghijk','https://evil@youtube.com/watch?v=abcdefghijk','https://youtube.com:8443/watch?v=abcdefghijk','javascript:alert(1)','https://www.youtube.com/playlist?list=123','https://open.spotify.com/album/123',null,'x'.repeat(501)])assert.throws(()=>Tools.reference(value),RangeError);
});
test('all 120 supported guitar snapshots restore through the production chord engine',()=>{
  const context=vm.createContext({ChordAnalyzer:Chords,ScaleAnalyzer:require('../scales.js')});
  vm.runInContext(readFileSync(join(__dirname,'../script.js'),'utf8').split('// TRANSLATIONS')[0],context);
  const restore=vm.runInContext('restoreChordSnapshot',context),open=[64,59,55,50,45,40];
  for(let root=0;root<12;root++)for(const pattern of Analyzer.patterns){
    const snapshot=Tools.snapshot(root,pattern.id,Chords),restored=restore(snapshot);
    assert.equal(restored.chord.root,root);assert.equal(restored.chord.template.id,pattern.id);
    assert.equal(restored.chord.bassPitchClass,root);
    const sounded=[...new Set(snapshot.selection.flatMap((fret,index)=>fret===null?[]:[(open[index]+fret)%12]))].sort((a,b)=>a-b);
    assert.deepEqual(sounded,pattern.tones.map(tone=>(root+tone)%12).sort((a,b)=>a-b));
    assert.ok(snapshot.selection.every(fret=>fret===null||fret>=0&&fret<=24));
  }
});
test('song-derived library entries retain filename and reference through rename, reload and undo',()=>{
  const data=new Map(),storage={getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)};
  const step=Tools.snapshot(0,'major',Chords),source={file:'<recording>.wav',url:'https://www.youtube.com/watch?v=abcdefghijk'};
  const item={id:'song-test',kind:'progression',title:'My recording',createdAt:1,updatedAt:1,keyId:null,steps:[step],source};
  Library.add(storage,item);assert.deepEqual(Library.read(storage).items[0].source,source);
  Library.rename(storage,item.id,'Renamed',2);const removed=Library.remove(storage,item.id).removed;
  Library.add(storage,removed);assert.deepEqual(Library.read(storage).items[0].source,source);
  const before=storage.getItem(Library.key);
  for(const url of ['javascript:alert(1)','https://evil.example/','https://user@www.youtube.com/watch?v=abcdefghijk'])assert.throws(()=>Library.add(storage,{...item,id:'invalid',title:'Invalid',source:{...source,url}}));
  assert.equal(storage.getItem(Library.key),before);
});
