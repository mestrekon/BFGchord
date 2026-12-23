"use strict";

// Coordinate the existing instrument without reading the DOM or changing
// fingerings. Absolute deadlines prevent adding each render's delay to tempo.
const ProgressionPlayback = (() => {
  function stepDuration(bpm) {
    if (!Number.isInteger(bpm) || bpm < 40 || bpm > 200) throw new RangeError("Tempo must be an integer from 40 to 200 BPM.");
    return 4 * 60000 / bpm;
  }
  function snapshot(steps) {
    if (!Array.isArray(steps) || steps.length < 1 || steps.length > 16) throw new RangeError("Expected 1–16 chords.");
    return Array.from(steps, (step, index) => {
      if (!step || !Array.isArray(step.notes) || step.notes.length < 1 || step.notes.length > 6) throw new RangeError("Expected 1–6 notes per chord.");
      const notes = Array.from(step.notes, note => {
        if (!note || !Number.isInteger(note.midi) || note.midi < 0 || note.midi > 127 || !Number.isInteger(note.stringNumber) || note.stringNumber < 1 || note.stringNumber > 6) throw new RangeError("Invalid string note.");
        return { midi: note.midi, stringNumber: note.stringNumber };
      });
      if (new Set(notes.map(note => note.stringNumber)).size !== notes.length) throw new RangeError("Duplicate string.");
      return { id: step.id ?? index, notes };
    });
  }
  function createSequencer({ player, loop = false, now = () => performance.now(), schedule = (fn, delay) => setTimeout(fn, delay), cancel = id => clearTimeout(id), onState = () => {} }) {
    if (typeof loop !== "boolean") throw new TypeError("Loop must be a boolean.");
    let view = { state: "idle", index: -1, total: 0, stepId: null, bpm: 90, error: null, loop };
    let generation = 0, timer = null;
    const status = () => ({ ...view });
    const active = () => view.state === "preparing" || view.state === "playing";
    function update(value) { view = { ...view, ...value }; onState(status()); }
    function setLoop(value) {
      if (typeof value !== "boolean") throw new TypeError("Loop must be a boolean.");
      update({ loop: value });
    }
    function clearTimer() { if (timer !== null) cancel(timer); timer = null; }
    function stop({ reset = false } = {}) {
      const wasActive = active();
      generation++; clearTimer();
      // Invalidate first: stopping the instrument can emit synchronous updates.
      update({ state: reset || !wasActive ? "idle" : "stopped", index: -1, stepId: null, error: null });
      if (wasActive) player.stop();
    }
    function finish(state, error = null) {
      generation++; clearTimer();
      update({ state, index: -1, stepId: null, error });
      player.stop();
    }
    async function start(input, bpm = 90) {
      const steps = snapshot(input), duration = stepDuration(bpm);
      stop({ reset: true });
      player.stop();
      const token = generation;
      update({ state: "preparing", index: -1, total: steps.length, stepId: null, bpm, error: null });
      try {
        // First play stays in the user's gesture so audio can be unlocked.
        const played = await player.play(steps[0].notes, { replaceAll: true });
        if (token !== generation) return false;
        if (!played) { finish("stopped"); return false; }
        const origin = now();
        update({ state: "playing", index: 0, stepId: steps[0].id });
        function queue(index) {
          timer = schedule(() => { timer = null; advance(index); }, Math.max(0, origin + index * duration - now()));
        }
        async function advance(index) {
          if (token !== generation) return;
          const stepIndex = index % steps.length;
          // Keep absolute deadlines across passes. Turning loop off completes
          // the current pass without cutting its last chord short.
          if (stepIndex === 0 && !view.loop) { finish("complete"); return; }
          // A stalled/background timer must not rush through missed chords.
          if (now() - (origin + index * duration) >= duration) { finish("error", "timing"); return; }
          try {
            const played = await player.play(steps[stepIndex].notes, { replaceAll: true });
            if (token !== generation) return;
            if (!played) { finish("stopped"); return; }
            update({ state: "playing", index: stepIndex, stepId: steps[stepIndex].id });
            queue(index + 1);
          } catch (error) { if (token === generation) finish("error", error.code ?? "blocked"); }
        }
        queue(1);
        return true;
      } catch (error) {
        if (token === generation) finish("error", error.code ?? "blocked");
        return false;
      }
    }
    return Object.freeze({ start, stop, status, active, setLoop });
  }
  return Object.freeze({ createSequencer, stepDuration });
})();
if (typeof module !== "undefined" && module.exports) module.exports = ProgressionPlayback;
