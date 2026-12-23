const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');
const Playback = require('../sequencer.js');
const flush = async () => { for (let i = 0; i < 4; i++) await Promise.resolve(); };
function rig({ renderTime = 0, deferred = false, rejection = false, loop = false } = {}) {
  let time = 0, serial = 0;
  const timers = new Map(), calls = [], states = [], pending = [];
  let stops = 0;
  const player = {
    stop() { stops++; },
    async play(notes, options) {
      calls.push({ at: time, notes, options }); time += renderTime;
      if (deferred) return new Promise((resolve, reject) => pending.push({ resolve, reject }));
      if (rejection) throw { code: 'blocked' };
      return true;
    }
  };
  const sequencer = Playback.createSequencer({ player, loop, now: () => time,
    schedule(fn, delay) { const id = ++serial; timers.set(id, { due: time + delay, fn }); return id; },
    cancel: id => timers.delete(id), onState: value => states.push(value) });
  async function tick(target, late = false) {
    if (late) time = target;
    for (;;) {
      const entry = [...timers.entries()].sort((a, b) => a[1].due - b[1].due)[0];
      if (!entry || entry[1].due > target) break;
      timers.delete(entry[0]); if (!late) time = entry[1].due;
      entry[1].fn(); await flush();
    }
    time = Math.max(time, target); await flush();
  }
  return { sequencer, calls, states, timers, pending, tick, stops: () => stops };
}
const steps = () => [60, 67, 69, 65].map((midi, index) => ({ id: index + 20, notes: [{ midi, stringNumber: 1 }, { midi: midi - 12, stringNumber: 6 }] }));

test('loop repeats all chords at the same absolute tempo until explicitly stopped', async () => {
  const r = rig({loop:true});
  await r.sequencer.start(steps(),120);
  await r.tick(16000);
  assert.deepEqual(r.calls.map(call=>call.notes[0].midi),[60,67,69,65,60,67,69,65,60]);
  assert.deepEqual(r.calls.map(call=>call.at),[0,2000,4000,6000,8000,10000,12000,14000,16000]);
  assert.equal(r.sequencer.status().state,'playing');
  assert.equal(r.sequencer.status().index,0);
  assert.equal(r.timers.size,1);
  assert.ok(r.states.every(state=>state.state!=='complete'));
  const stale = [...r.timers.values()][0].fn;
  r.sequencer.stop(); stale(); await r.tick(40000);
  assert.equal(r.calls.length,9);
  assert.equal(r.sequencer.status().state,'stopped');
  assert.equal(r.timers.size,0);
});

test('single-chord loops repeat without losing the active step or leaking timers', async () => {
  const r = rig({loop:true});
  await r.sequencer.start(steps().slice(0,1),200);
  await r.tick(3600);
  assert.equal(r.calls.length,4);
  assert.equal(r.sequencer.status().stepId,20);
  assert.equal(r.timers.size,1);
  r.sequencer.stop();
});

test('loop can be enabled during a pass and disabled to finish the current pass', async () => {
  const r = rig();
  await r.sequencer.start(steps(),120);
  await r.tick(6000); r.sequencer.setLoop(true);
  await r.tick(8000);
  assert.equal(r.calls.length,5);
  assert.equal(r.sequencer.status().stepId,20);
  r.sequencer.setLoop(false);
  await r.tick(14000);
  assert.equal(r.sequencer.status().state,'playing');
  assert.equal(r.sequencer.status().stepId,23);
  await r.tick(16000);
  assert.equal(r.calls.length,8);
  assert.equal(r.sequencer.status().state,'complete');
  assert.equal(r.timers.size,0);
});

test('loop activation never revives stopped or delayed audio and validates its setting', async () => {
  const r = rig({deferred:true});
  const start = r.sequencer.start(steps());
  r.sequencer.setLoop(true); r.sequencer.stop();
  r.pending[0].resolve(true); assert.equal(await start,false);
  await r.tick(30000);
  assert.equal(r.calls.length,1);
  r.sequencer.setLoop(false); r.sequencer.setLoop(true);
  assert.equal(r.sequencer.status().state,'stopped');
  assert.equal(r.timers.size,0);
  for(const value of [1,'true',null]) assert.throws(()=>r.sequencer.setLoop(value),TypeError);
  assert.throws(()=>rig({loop:'yes'}),TypeError);
});

test('interrupted loop timers stop instead of bursting through overdue passes', async () => {
  const r = rig({loop:true});
  await r.sequencer.start(steps().slice(0,1),120);
  await r.tick(6000,true);
  assert.equal(r.calls.length,1);
  assert.equal(r.sequencer.status().state,'error');
  assert.equal(r.sequencer.status().error,'timing');
  assert.equal(r.timers.size,0);
});

test('all chords play once in order, four beats each, and completion releases the instrument', async () => {
  const r = rig();
  assert.equal(await r.sequencer.start(steps(), 120), true);
  assert.equal(r.calls.length, 1);
  assert.equal(r.sequencer.status().stepId, 20);
  await r.tick(1999); assert.equal(r.calls.length, 1);
  await r.tick(2000); assert.equal(r.sequencer.status().stepId, 21);
  await r.tick(6000); assert.equal(r.sequencer.status().stepId, 23);
  await r.tick(8000);
  assert.deepEqual(r.calls.map(call => call.at), [0, 2000, 4000, 6000]);
  assert.deepEqual(r.calls.map(call => call.notes), steps().map(step => step.notes));
  assert.ok(r.calls.every(call => call.options.replaceAll));
  assert.equal(r.sequencer.status().state, 'complete');
  assert.equal(r.sequencer.status().stepId, null);
  assert.equal(r.sequencer.active(), false);
  assert.equal(r.timers.size, 0);
  assert.ok(r.stops() >= 2);
});

test('absolute deadlines prevent accumulating per-chord rendering overhead', async () => {
  const r = rig({ renderTime: 50 });
  await r.sequencer.start(steps(), 120);
  await r.tick(8100);
  assert.deepEqual(r.calls.map(call => call.at), [0, 2050, 4050, 6050]);
  assert.equal(r.sequencer.status().state, 'complete');
});

test('snapshots preserve fingering pitches and repeats without mutating the live sequence', async () => {
  const r = rig(), input = steps();
  input[1].notes = input[0].notes.map(note => ({ ...note }));
  const expected = structuredClone(input);
  await r.sequencer.start(input, 200);
  input[1].notes[0].midi = 100; input.reverse();
  await r.tick(4800);
  assert.deepEqual(r.calls.map(call => call.notes), expected.map(step => step.notes));
  assert.deepEqual(r.states.filter(state => state.state === 'playing').map(state => state.stepId), [20, 21, 22, 23]);
});

test('stop cancels future chords and stale callbacks; replay starts from chord one', async () => {
  const r = rig();
  await r.sequencer.start(steps());
  const stale = [...r.timers.values()][0].fn;
  r.sequencer.stop();
  assert.equal(r.sequencer.status().state, 'stopped');
  stale(); await r.tick(30000);
  assert.equal(r.calls.length, 1);
  assert.equal(r.sequencer.status().stepId, null);
  await r.sequencer.start(steps());
  assert.equal(r.sequencer.status().index, 0);
  r.sequencer.stop({ reset: true });
  assert.equal(r.sequencer.status().state, 'idle');
});

test('stop during first audio activation cannot queue a later chord', async () => {
  const r = rig({ deferred: true });
  const start = r.sequencer.start(steps());
  assert.equal(r.sequencer.status().state, 'preparing');
  r.sequencer.stop(); r.pending[0].resolve(true);
  assert.equal(await start, false);
  await r.tick(30000);
  assert.equal(r.calls.length, 1);
  assert.equal(r.timers.size, 0);
});

test('an obsolete activation rejection cannot interrupt a new sequence', async () => {
  const r = rig({ deferred: true });
  const old = r.sequencer.start(steps());
  const current = r.sequencer.start(steps().slice(2));
  r.pending[1].resolve(true); assert.equal(await current, true);
  r.pending[0].reject({ code: 'blocked' }); await old;
  assert.equal(r.sequencer.status().state, 'playing');
  assert.equal(r.sequencer.status().stepId, 22);
  r.sequencer.stop();
});

test('later audio failure stops the sequence and reports a recoverable error', async () => {
  const r = rig({ deferred: true });
  const start = r.sequencer.start(steps(), 120);
  r.pending[0].resolve(true); await start;
  await r.tick(2000);
  r.pending[1].reject({ code: 'blocked' }); await flush();
  assert.equal(r.sequencer.status().state, 'error');
  assert.equal(r.sequencer.status().error, 'blocked');
  assert.equal(r.timers.size, 0);
  const failed = rig({ rejection: true });
  assert.equal(await failed.sequencer.start(steps()), false);
  assert.equal(failed.sequencer.status().error, 'blocked');
});

test('a delayed browser timer stops instead of rapidly replaying missed chords', async () => {
  const r = rig();
  await r.sequencer.start(steps(), 120);
  await r.tick(5000, true);
  assert.equal(r.calls.length, 1);
  assert.equal(r.sequencer.status().state, 'error');
  assert.equal(r.sequencer.status().error, 'timing');
  assert.equal(r.timers.size, 0);
});

test('tempo, step limits, empty states, and invalid note data are rejected before playback', async () => {
  assert.equal(Playback.stepDuration(40), 6000);
  assert.equal(Playback.stepDuration(200), 1200);
  const r = rig();
  for (const tempo of [0, 39, 201, NaN, 90.5, '90']) await assert.rejects(r.sequencer.start(steps(), tempo), RangeError);
  for (const input of [[], new Array(1), Array(17).fill(steps()[0]), [{notes:[]}], [{notes:new Array(1)}], [{notes:[{midi:NaN,stringNumber:1}]}], [{notes:[{midi:60,stringNumber:0}]}], [{notes:[{midi:60,stringNumber:1},{midi:64,stringNumber:1}]}]]) await assert.rejects(r.sequencer.start(input), RangeError);
  assert.equal(r.calls.length, 0);
  await r.sequencer.start(Array.from({length:16},(_,id)=>({...steps()[0],id})),200);
  await r.tick(19200); assert.equal(r.calls.length,16);
});

test('mixed-tuning steps use each saved six-string shape, including octave doublings', () => {
  const context = vm.createContext({});
  vm.runInContext(readFileSync(join(__dirname,'../script.js'),'utf8').split('// TRANSLATIONS')[0],context);
  const domain = vm.runInContext('({getProgressionPlaybackSteps,Tunings})',context);
  const entries = Array.from(domain.Tunings,(tuning,index)=>({id:index, tuningId:tuning.id, selection:[0,null,12,3,24,0]}));
  const input = structuredClone(entries);
  const result = domain.getProgressionPlaybackSteps(entries);
  result.forEach((step,index)=>{
    const open = domain.Tunings[index].midi;
    assert.deepEqual(Array.from(step.notes,note=>note.midi),[open[0],open[2]+12,open[3]+3,open[4]+24,open[5]]);
    assert.deepEqual(Array.from(step.notes,note=>note.stringNumber),[1,3,4,5,6]);
  });
  assert.deepEqual(entries,input);
});
