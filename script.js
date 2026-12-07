"use strict";

// MUSIC DOMAIN — pure functions; no DOM or application state is needed here.
// Strings are stored from the highest (1) to the lowest (6), as shown on screen.
const Guitar = Object.freeze({
  fretCount: 24,
  strings: Object.freeze([
    { number: 1, name: "E", midi: 64 },
    { number: 2, name: "B", midi: 59 },
    { number: 3, name: "G", midi: 55 },
    { number: 4, name: "D", midi: 50 },
    { number: 5, name: "A", midi: 45 },
    { number: 6, name: "E", midi: 40 }
  ].map(Object.freeze)),
  noteNames: Object.freeze({
    sharp: Object.freeze(["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"]),
    flat: Object.freeze(["C", "D♭", "D", "E♭", "E", "F", "G♭", "G", "A♭", "A", "B♭", "B"])
  })
});

function validatePosition(stringIndex, fret) {
  if (!Number.isInteger(stringIndex) || stringIndex < 0 || stringIndex >= Guitar.strings.length) {
    throw new RangeError("String index must be an integer from 0 to 5.");
  }
  if (fret !== null && (!Number.isInteger(fret) || fret < 0 || fret > Guitar.fretCount)) {
    throw new RangeError("Fret must be null (muted) or an integer from 0 to 24.");
  }
}

function getNote(stringIndex, fret, accidental = "sharp") {
  validatePosition(stringIndex, fret);
  if (fret === null) return null;
  if (!Object.hasOwn(Guitar.noteNames, accidental)) throw new RangeError("Unknown accidental style.");
  // One fret raises the open string by one semitone. C4 is MIDI note 60.
  const midi = Guitar.strings[stringIndex].midi + fret;
  const pitchClass = midi % 12;
  const octave = Math.floor(midi / 12) - 1;
  const name = Guitar.noteNames[accidental][pitchClass];
  return { stringNumber: Guitar.strings[stringIndex].number, fret, midi, pitchClass, octave, name, label: `${name}${octave}` };
}

function createSelection() {
  // null = muted, 0 = open string, 1…24 = fretted note. Never use truthiness here:
  // an open string is a valid selection even though its fret number is zero.
  return Guitar.strings.map(() => null);
}

function withStringFret(selection, stringIndex, fret) {
  validatePosition(stringIndex, fret);
  return selection.map((previous, index) => index === stringIndex ? fret : previous);
}

function getSelectedNotes(selection, accidental = "sharp") {
  return selection.flatMap((fret, index) => {
    const note = getNote(index, fret, accidental);
    return note === null ? [] : [note];
  });
}

function getSelectionSummary(selection, accidental = "sharp") {
  const notes = getSelectedNotes(selection, accidental);
  const ascending = [...notes].sort((a, b) => a.midi - b.midi);
  return {
    notes,
    bass: ascending[0] ?? null,
    // Keep repeated strings in notes, but deduplicate pitch classes for v0.2.
    pitchClasses: [...new Set(ascending.map(note => note.pitchClass))]
  };
}

// TRANSLATIONS — visible text, dynamic summaries, and accessible names live here.
const translations = {
  tr: {
    pageTitle: "ChordLab — Gitar çalışma alanı", skip: "Klavyeye geç", version: "Klavye",
    eyebrow: "GİTAR ÇALIŞMA ALANI", title: "Her perde, yeni bir fikir.", intro: "Notaları seç. Kendi şekillerini oluştur. Klavyeyi keşfet.",
    tuning: "STANDART AKORT", fretboard: "Gitar klavyesi", fretCount: "24 perde", showNotes: "Nota adları",
    accidentalLabel: "Nota yazımı", sharp: "Diyez", flat: "Bemol", boardRegion: "Gitar klavyesi, yatay kaydırılabilir",
    boardHint: "Bir perdeye tıkla. Açık tel için tel adına, susturmak için × işaretine dokun.",
    selected: "Seçili nota", open: "Açık tel", muted: "Susturulmuş", scrollHint: "24 perde için yatay kaydır",
    example: "Örnek şekil", openAll: "Telleri aç", clear: "Temizle", yourNotes: "Seçtiğin notalar",
    emptyTitle: "İlk notayla başla.", emptyCopy: "Klavyeden bir perde seç veya örnek şekli yükle.",
    pitchClasses: "BENZERSİZ NOTALAR", lowestNote: "EN PES NOTA", nextStep: "BİR SONRAKİ ADIM",
    chordTitle: "Bu notalar hangi akor?", chordCopy: "Akor tanıma, alternatif isimler ve aralık analizi bir sonraki sürümde burada olacak.", planned: "Geliştirme planında",
    helpTitle: "Küçük bir klavye rehberi",
    helpStrings: "Üstte ince E (1. tel), altta kalın E (6. tel) bulunur. Her telde aynı anda tek nota seçilir. Seçili perdeye tekrar tıklamak teli susturur.",
    helpFrets: "0 açık teldir. 12. perdede nota bir oktav, 24. perdede iki oktav yükselir. ♯ / ♭ aynı ses için farklı bir yazım seçer; akora göre nota yazımı ileride eklenecek.",
    helpKeyboard: "Klavye: Tab ile alana gir, yön tuşlarıyla perdeler arasında ilerle, Home / End ile telin başına / sonuna git. Enter veya Space ile seç.",
    footer: "Merakla tasarlandı. Müzikle gelişiyor.", local: "Tamamen tarayıcında çalışır.",
    string: number => `${number}. tel`, fret: number => `${number}. perde`, count: number => `${number} / 6 tel`,
    muteString: number => `${number}. teli sustur`, openString: (number, note) => `${number}. tel, açık ${note}`,
    fretLabel: (number, fret, note) => `${number}. tel, ${fret}. perde, ${note}`,
    changed: (number, note) => note ? `${number}. tel: ${note}.` : `${number}. tel susturuldu.`,
    cleared: "Tüm teller susturuldu.", opened: "Tüm teller açık.", exampleLoaded: "Örnek şekil yüklendi.", updated: "Görünüm güncellendi."
  },
  en: {
    pageTitle: "ChordLab — Guitar workspace", skip: "Skip to fretboard", version: "Fretboard",
    eyebrow: "GUITAR WORKSPACE", title: "Every fret, a new idea.", intro: "Pick your notes. Build your own shapes. Explore the fretboard.",
    tuning: "STANDARD TUNING", fretboard: "Guitar fretboard", fretCount: "24 frets", showNotes: "Note names",
    accidentalLabel: "Note spelling", sharp: "Sharps", flat: "Flats", boardRegion: "Guitar fretboard, scroll horizontally",
    boardHint: "Pick a fret. Tap the string name for an open string, or × to mute it.",
    selected: "Selected note", open: "Open string", muted: "Muted", scrollHint: "Scroll horizontally for all 24 frets",
    example: "Try a shape", openAll: "Open all strings", clear: "Clear", yourNotes: "Your selected notes",
    emptyTitle: "Start with a single note.", emptyCopy: "Pick a fret on the board or try the example shape.",
    pitchClasses: "UNIQUE NOTES", lowestNote: "LOWEST NOTE", nextStep: "UP NEXT",
    chordTitle: "What chord is this?", chordCopy: "Chord recognition, alternative names, and interval analysis will arrive here in the next version.", planned: "On the roadmap",
    helpTitle: "A little fretboard guide",
    helpStrings: "High E (string 1) is at the top, low E (string 6) at the bottom. Select one note per string. Pick a selected fret again to mute that string.",
    helpFrets: "0 is an open string. Fret 12 raises a note by one octave, fret 24 by two. ♯ / ♭ changes how the same pitch is written; chord-aware spelling is planned for later.",
    helpKeyboard: "Keyboard: Tab into the board, use arrow keys to move between frets, and Home / End for the start / end of a string. Press Enter or Space to select.",
    footer: "Built with curiosity. Shaped by music.", local: "Runs entirely in your browser.",
    string: number => `String ${number}`, fret: number => `Fret ${number}`, count: number => `${number} / 6 strings`,
    muteString: number => `Mute string ${number}`, openString: (number, note) => `String ${number}, open ${note}`,
    fretLabel: (number, fret, note) => `String ${number}, fret ${fret}, ${note}`,
    changed: (number, note) => note ? `String ${number}: ${note}.` : `String ${number} muted.`,
    cleared: "All strings muted.", opened: "All strings open.", exampleLoaded: "Example shape loaded.", updated: "Display updated."
  }
};

// APPLICATION STATE — future analysis consumes state.selection through the pure
// domain functions above, rather than reading classes or text from the DOM.
const state = {
  selection: createSelection(),
  language: "tr",
  accidental: "sharp",
  showNotes: true,
  focus: { stringIndex: 0, fret: 0 }
};

// Preferences are optional. Opening via file:// or blocking storage must still work.
try {
  const saved = JSON.parse(localStorage.getItem("chordlab.preferences"));
  if (saved?.language === "tr" || saved?.language === "en") state.language = saved.language;
  if (saved?.accidental === "sharp" || saved?.accidental === "flat") state.accidental = saved.accidental;
  if (typeof saved?.showNotes === "boolean") state.showNotes = saved.showNotes;
} catch { /* Missing, blocked, or malformed storage: use the defaults. */ }

const elements = {
  board: document.querySelector("#fretboard"), scroll: document.querySelector("#fretboard-scroll"),
  selectedNotes: document.querySelector("#selected-notes"), empty: document.querySelector("#selection-empty"),
  count: document.querySelector("#selection-count"), pitches: document.querySelector("#pitch-classes"),
  bass: document.querySelector("#lowest-note"), status: document.querySelector("#status-message"),
  showNotes: document.querySelector("#show-notes"), clear: document.querySelector("#clear-selection")
};

function t(key, ...args) {
  const value = translations[state.language][key];
  return typeof value === "function" ? value(...args) : value;
}

function savePreferences() {
  try {
    localStorage.setItem("chordlab.preferences", JSON.stringify({ language: state.language, accidental: state.accidental, showNotes: state.showNotes }));
  } catch { /* A storage restriction does not affect the workspace. */ }
}

function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function makePositionButton(stringIndex, fret, className, text) {
  const button = makeElement("button", className, text);
  button.type = "button";
  button.dataset.string = stringIndex;
  button.dataset.fret = fret === null ? "mute" : fret;
  // A single tab stop enters the note matrix; arrows navigate within it.
  button.tabIndex = -1;
  return button;
}

function buildFretboard() {
  const fragment = document.createDocumentFragment();
  const header = makeElement("div", "fret-header");
  header.setAttribute("aria-hidden", "true");
  header.append(makeElement("span", "rail-heading", "0"));
  const markers = new Set([3, 5, 7, 9, 12, 15, 17, 19, 21, 24]);
  for (let fret = 1; fret <= Guitar.fretCount; fret++) {
    header.append(makeElement("span", `fret-number${markers.has(fret) ? " marker-number" : ""}`, fret));
  }
  fragment.append(header);
  Guitar.strings.forEach((string, index) => {
    const row = makeElement("div", "string-row");
    row.style.setProperty("--string-thickness", `${1 + index * .3}px`);
    const rail = makeElement("div", "string-rail");
    const number = makeElement("span", "string-number", string.number);
    number.setAttribute("aria-hidden", "true");
    rail.append(number, makePositionButton(index, null, "string-control mute-control", "×"), makePositionButton(index, 0, "string-control open-control", string.name));
    row.append(rail);
    for (let fret = 1; fret <= Guitar.fretCount; fret++) {
      const button = makePositionButton(index, fret, "fret-cell");
      button.append(makeElement("span", "fret-note"));
      row.append(button);
    }
    fragment.append(row);
  });
  const inlays = makeElement("div", "fret-markers");
  inlays.setAttribute("aria-hidden", "true");
  inlays.append(makeElement("span"));
  for (let fret = 1; fret <= Guitar.fretCount; fret++) {
    const marker = makeElement("span");
    if (markers.has(fret)) marker.append(makeElement("i"));
    if (fret === 12 || fret === 24) marker.append(makeElement("i"));
    inlays.append(marker);
  }
  fragment.append(inlays);
  elements.board.replaceChildren(fragment);
}

function readPosition(button) {
  return { stringIndex: Number(button.dataset.string), fret: button.dataset.fret === "mute" ? null : Number(button.dataset.fret) };
}

function updateBoard() {
  elements.board.classList.toggle("hide-note-names", !state.showNotes);
  elements.board.querySelectorAll("button[data-string]").forEach(button => {
    const { stringIndex, fret } = readPosition(button);
    const number = Guitar.strings[stringIndex].number;
    const note = getNote(stringIndex, fret, state.accidental);
    button.setAttribute("aria-pressed", String(state.selection[stringIndex] === fret));
    button.setAttribute("aria-label", fret === null ? t("muteString", number) : fret === 0 ? t("openString", number, note.label) : t("fretLabel", number, fret, note.label));
    button.title = button.getAttribute("aria-label");
    if (fret !== null && fret > 0) button.firstElementChild.textContent = note.name;
    button.tabIndex = stringIndex === state.focus.stringIndex && fret === state.focus.fret ? 0 : -1;
  });
  // Only show a scrolling instruction where horizontal overflow actually exists.
  document.querySelector(".scroll-hint").hidden = elements.scroll.scrollWidth <= elements.scroll.clientWidth + 1;
}

function updateSummary() {
  const summary = getSelectionSummary(state.selection, state.accidental);
  elements.count.textContent = t("count", summary.notes.length);
  elements.empty.hidden = summary.notes.length > 0;
  elements.selectedNotes.hidden = summary.notes.length === 0;
  elements.clear.disabled = summary.notes.length === 0;
  const fragment = document.createDocumentFragment();
  // Reading a guitar shape conventionally goes from low E to high E.
  for (let index = Guitar.strings.length - 1; index >= 0; index--) {
    const note = getNote(index, state.selection[index], state.accidental);
    const card = makeElement("li", `note-card${note ? "" : " is-muted"}`);
    card.append(makeElement("span", "note-string", t("string", Guitar.strings[index].number)));
    const name = makeElement("span", "note-name", note?.name ?? "×");
    if (note) name.append(makeElement("sub", "", note.octave));
    card.append(name, makeElement("span", "note-position", note ? note.fret === 0 ? t("open") : t("fret", note.fret) : t("muted")));
    fragment.append(card);
  }
  elements.selectedNotes.replaceChildren(fragment);
  elements.pitches.textContent = summary.pitchClasses.length ? summary.pitchClasses.map(pitch => Guitar.noteNames[state.accidental][pitch]).join(" · ") : "—";
  elements.bass.textContent = summary.bass?.label ?? "—";
}

function updateLanguage() {
  document.documentElement.lang = state.language;
  document.title = t("pageTitle");
  document.querySelectorAll("[data-i18n]").forEach(element => { element.textContent = t(element.dataset.i18n); });
  document.querySelectorAll("[data-language]").forEach(button => { button.setAttribute("aria-pressed", String(button.dataset.language === state.language)); });
  document.querySelectorAll("[data-accidental]").forEach(button => {
    button.setAttribute("aria-pressed", String(button.dataset.accidental === state.accidental));
    button.setAttribute("aria-label", t(button.dataset.accidental));
  });
  document.querySelector("#accidental-control").setAttribute("aria-label", t("accidentalLabel"));
  elements.scroll.setAttribute("aria-label", t("boardRegion"));
  elements.selectedNotes.setAttribute("aria-label", t("yourNotes"));
  elements.showNotes.checked = state.showNotes;
}

function render() {
  updateLanguage();
  updateBoard();
  updateSummary();
}

function announce(message) {
  elements.status.textContent = message;
}

elements.board.addEventListener("click", event => {
  const button = event.target.closest("button[data-string]");
  if (!button) return;
  const { stringIndex, fret } = readPosition(button);
  const nextFret = fret !== null && state.selection[stringIndex] === fret ? null : fret;
  state.selection = withStringFret(state.selection, stringIndex, nextFret);
  state.focus = { stringIndex, fret };
  updateBoard();
  updateSummary();
  announce(t("changed", Guitar.strings[stringIndex].number, getNote(stringIndex, nextFret, state.accidental)?.label));
});

elements.board.addEventListener("keydown", event => {
  // Preserve browser shortcuts such as Ctrl+Home, Alt+Left, and Meta+Right.
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const button = event.target.closest("button[data-string]");
  if (!button) return;
  let { stringIndex, fret } = readPosition(button);
  // Treat mute as column -1, open as column 0, and frets as columns 1…24.
  let column = fret ?? -1;
  switch (event.key) {
    case "ArrowRight": column = Math.min(Guitar.fretCount, column + 1); break;
    case "ArrowLeft": column = Math.max(-1, column - 1); break;
    case "ArrowDown": stringIndex = Math.min(5, stringIndex + 1); break;
    case "ArrowUp": stringIndex = Math.max(0, stringIndex - 1); break;
    case "Home": column = 0; break;
    case "End": column = Guitar.fretCount; break;
    default: return; // Native button behavior handles Enter and Space.
  }
  event.preventDefault();
  fret = column === -1 ? null : column;
  state.focus = { stringIndex, fret };
  updateBoard();
  const target = elements.board.querySelector(`[data-string="${stringIndex}"][data-fret="${fret === null ? "mute" : fret}"]`);
  target.focus({ preventScroll: true });
  target.scrollIntoView({ block: "nearest", inline: "nearest" });
});

document.querySelector("#load-example").addEventListener("click", () => {
  // A fixed E-minor fingering (low-to-high: 0 2 2 0 0 0), not chord recognition.
  state.selection = [0, 0, 0, 2, 2, 0];
  updateBoard(); updateSummary(); announce(t("exampleLoaded"));
});
document.querySelector("#open-strings").addEventListener("click", () => {
  state.selection = Guitar.strings.map(() => 0);
  updateBoard(); updateSummary(); announce(t("opened"));
});
elements.clear.addEventListener("click", () => {
  state.selection = createSelection();
  updateBoard(); updateSummary(); announce(t("cleared"));
});
document.querySelectorAll("[data-language]").forEach(button => {
  button.addEventListener("click", () => { state.language = button.dataset.language; savePreferences(); render(); announce(t("updated")); });
});
document.querySelectorAll("[data-accidental]").forEach(button => {
  button.addEventListener("click", () => { state.accidental = button.dataset.accidental; savePreferences(); render(); announce(t("updated")); });
});
elements.showNotes.addEventListener("change", () => {
  state.showNotes = elements.showNotes.checked;
  savePreferences(); updateBoard();
});
window.addEventListener("resize", updateBoard);

buildFretboard();
render();
