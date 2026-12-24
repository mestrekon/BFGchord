"use strict";

// Versioned browser-local music library. Store bounded data, never executable
// candidates or HTML. Re-read before each write to preserve other-tab changes.
const SavedLibrary = (() => {
  const key = "bfgchord.library.v1";
  const limit = 100;
  const maxLength = 1500000;
  class LibraryError extends Error {
    constructor(code) { super(code); this.name = "LibraryError"; this.code = code; }
  }
  const fail = code => { throw new LibraryError(code); };
  const text = (value, max, allowEmpty = false) => typeof value === "string" && value.length <= max && (allowEmpty || value.trim().length > 0);

  function snapshot(value) {
    if (!value || !Array.isArray(value.selection) || value.selection.length !== 6 || !Array.from(value.selection).every(fret => fret === null || Number.isInteger(fret) && fret >= 0 && fret <= 24)) fail("format");
    if (!text(value.tuningId, 40) || !text(value.chordId, 500) || !text(value.label, 300)) fail("format");
    if (value.contextId !== null && !text(value.contextId, 100)) fail("format");
    if (!["sharp", "flat"].includes(value.accidental)) fail("format");
    return { selection: [...value.selection], tuningId: value.tuningId, chordId: value.chordId,
      contextId: value.contextId, accidental: value.accidental, label: value.label };
  }

  function item(value) {
    if (!value || !text(value.id, 100) || !/^[a-zA-Z0-9_-]+$/.test(value.id)) fail("format");
    if (!["chord", "progression"].includes(value.kind) || !text(value.title, 80)) fail("format");
    if (!Number.isSafeInteger(value.createdAt) || value.createdAt < 0 || !Number.isSafeInteger(value.updatedAt) || value.updatedAt < value.createdAt) fail("format");
    if (!Array.isArray(value.steps) || value.steps.length < 1 || value.steps.length > 16 || value.kind === "chord" && value.steps.length !== 1) fail("format");
    if (value.keyId !== null && (typeof value.keyId !== "string" || !/^(?:[0-9]|1[01]):(?:major|minor)$/.test(value.keyId))) fail("format");
    const record = { id: value.id, kind: value.kind, title: value.title.trim(), createdAt: value.createdAt,
      updatedAt: value.updatedAt, steps: Array.from(value.steps, snapshot), keyId: value.keyId };
    if (value.source !== undefined) {
      if (!value.source || !text(value.source.file, 180)) fail("format");
      const source = { file: value.source.file, url: null };
      if (value.source.url !== null) {
        if (!text(value.source.url, 500)) fail("format");
        let url;
        try { url = new URL(value.source.url); } catch { fail("format"); }
        if (url.protocol !== "https:" || url.username || url.password || url.port || !["open.spotify.com", "www.youtube.com", "music.youtube.com"].includes(url.hostname)) fail("format");
        source.url = url.href;
      }
      record.source = source;
    }
    return record;
  }

  function normalize(items) {
    if (!Array.isArray(items) || items.length > limit) fail("limit");
    const clean = Array.from(items, item);
    if (new Set(clean.map(entry => entry.id)).size !== clean.length) fail("format");
    return clean;
  }

  function read(storage) {
    let raw;
    try { raw = storage.getItem(key); } catch { return { items: [], error: "read" }; }
    if (raw === null) return { items: [], error: null };
    try {
      if (typeof raw !== "string" || raw.length > maxLength) fail("format");
      const parsed = JSON.parse(raw);
      if (parsed?.version !== 1) fail("format");
      return { items: normalize(parsed.items), error: null };
    } catch { return { items: [], error: "format" }; }
  }

  function commit(storage, update) {
    const latest = read(storage);
    if (latest.error) fail(latest.error);
    const clean = normalize(update(latest.items));
    const raw = JSON.stringify({ version: 1, items: clean });
    if (raw.length > maxLength) fail("space");
    try { storage.setItem(key, raw); } catch { fail("write"); }
    return { items: clean, error: null };
  }

  function uniqueTitle(items, title, kind, exceptId = null) {
    if (!text(title, 80)) fail("title");
    if (items.some(entry => entry.id !== exceptId && entry.kind === kind && entry.title.toLowerCase() === title.trim().toLowerCase())) fail("duplicate");
  }

  function add(storage, value) {
    const record = item(value);
    return commit(storage, items => {
      if (items.length >= limit) fail("limit");
      if (items.some(entry => entry.id === record.id)) fail("duplicate");
      uniqueTitle(items, record.title, record.kind);
      return [...items, record];
    });
  }

  function rename(storage, id, title, now = Date.now()) {
    return commit(storage, items => {
      const found = items.find(entry => entry.id === id);
      if (!found) fail("missing");
      uniqueTitle(items, title, found.kind, id);
      return items.map(entry => entry.id === id ? { ...entry, title: title.trim(), updatedAt: Math.max(now, entry.createdAt) } : entry);
    });
  }

  function remove(storage, id) {
    let removed;
    const result = commit(storage, items => {
      removed = items.find(entry => entry.id === id);
      if (!removed) fail("missing");
      return items.filter(entry => entry.id !== id);
    });
    return { ...result, removed };
  }

  return Object.freeze({ key, limit, read, add, rename, remove, snapshot, LibraryError });
})();

if (typeof module !== "undefined" && module.exports) module.exports = SavedLibrary;
