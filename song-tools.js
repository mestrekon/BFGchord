"use strict";

const SongTools = (() => {
  function reference(input) {
    if (typeof input !== "string" || input.length > 500) throw new RangeError("reference");
    if (!input.trim()) return null;
    let url;
    try { url = new URL(input); } catch { throw new RangeError("reference"); }
    if (url.protocol !== "https:" || url.username || url.password || url.port) throw new RangeError("reference");
    const host = url.hostname.toLowerCase();
    if (host === "open.spotify.com") {
      const match = url.pathname.match(/^\/(?:intl-[a-z]{2}\/)?track\/([a-zA-Z0-9]{22})\/?$/);
      if (match) return { provider: "Spotify", url: `https://open.spotify.com/track/${match[1]}` };
    }
    const id = host === "youtu.be" ? url.pathname.slice(1) : ["youtube.com", "www.youtube.com", "music.youtube.com", "m.youtube.com"].includes(host) && url.pathname === "/watch" ? url.searchParams.get("v") : null;
    if (id && /^[a-zA-Z0-9_-]{11}$/.test(id)) return { provider: host === "music.youtube.com" ? "YouTube Music" : "YouTube", url: `${host === "music.youtube.com" ? "https://music.youtube.com" : "https://www.youtube.com"}/watch?v=${id}` };
    throw new RangeError("reference");
  }

  // Find a compact guitar fingering containing exactly the requested pitch
  // classes. Octaves may change; no extra chord tones are filled in.
  function fingering(pitches, root) {
    const classes = [...new Set(pitches)];
    if (!classes.length || classes.length > 6 || !classes.includes(root) || classes.some(pitch => !Number.isInteger(pitch) || pitch < 0 || pitch > 11)) throw new RangeError("pitches");
    const open = [64, 59, 55, 50, 45, 40], full = (1 << classes.length) - 1;
    let best = null;
    for (let low = 0; low <= 20; low++) {
      let states = new Map([["0:-", { mask: 0, bass: null, selection: [], cost: 0 }]]);
      [...open].reverse().forEach(midi => {
        const choices = [null];
        for (let fret = 0; fret <= 24; fret++) if ((fret === 0 || fret >= low && fret <= low + 4) && classes.includes((midi + fret) % 12)) choices.push(fret);
        const next = new Map();
        for (const previous of states.values()) for (const fret of choices) {
          if (fret !== null && (previous.bass === null ? (midi + fret) % 12 !== root : midi + fret < previous.bass)) continue;
          const mask = fret === null ? previous.mask : previous.mask | 1 << classes.indexOf((midi + fret) % 12);
          const bass = previous.bass ?? (fret === null ? null : midi + fret);
          const key = `${mask}:${bass ?? "-"}`;
          const candidate = { mask, bass, selection: [...previous.selection, fret], cost: previous.cost + (fret === null ? .6 : .05 * fret) };
          if (!next.has(key) || next.get(key).cost > candidate.cost) next.set(key, candidate);
        }
        states = next;
      });
      const found = [...states.values()].filter(item => item.mask === full).sort((a,b) => a.cost - b.cost)[0];
      if (!found) continue;
      if (!best || best.score > found.cost) best = { selection: [...found.selection].reverse(), score: found.cost };
    }
    if (!best) throw new RangeError("voicing");
    return best.selection;
  }

  function snapshot(root, templateId, analyzer = ChordAnalyzer) {
    const template = analyzer.templates.find(item => item.id === templateId);
    if (!Number.isInteger(root) || root < 0 || root > 11 || !template) throw new RangeError("chord");
    const pitches = template.tones.map(tone => (root + tone.semitones) % 12);
    const selection = fingering(pitches, root), open = [64, 59, 55, 50, 45, 40];
    const notes = selection.flatMap((fret, index) => fret === null ? [] : [open[index] + fret]);
    const chord = analyzer.analyze(notes).candidates.find(item => item.root === root && item.template.id === templateId);
    if (!chord) throw new RangeError("voicing");
    return { selection, tuningId: "standard", chordId: chord.id, contextId: null, accidental: "sharp", label: analyzer.formatName(chord) };
  }
  function time(seconds) { const tenths = Math.round(seconds * 10); return `${Math.floor(tenths / 600)}:${String(Math.floor(tenths / 10) % 60).padStart(2, "0")}.${tenths % 10}`; }
  return Object.freeze({ reference, fingering, snapshot, time });
})();
if (typeof module !== "undefined" && module.exports) module.exports = SongTools;
