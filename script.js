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
    // Keep repeated strings in notes, but deduplicate pitch classes for analysis.
    pitchClasses: [...new Set(ascending.map(note => note.pitchClass))]
  };
}

// TRANSLATIONS — visible text, dynamic summaries, and accessible names live here.
const translations = {
  tr: {
    pageTitle: "ChordLab — Gitar ve akor analizi", skip: "Klavyeye geç", version: "Akor analizi",
    eyebrow: "GİTAR ÇALIŞMA ALANI", title: "Her perde, yeni bir fikir.", intro: "Notaları seç. Kendi şekillerini oluştur. Klavyeyi keşfet.",
    tuning: "STANDART AKORT", fretboard: "Gitar klavyesi", fretCount: "24 perde", showNotes: "Nota adları",
    accidentalLabel: "Nota yazımı", sharp: "Diyez", flat: "Bemol", boardRegion: "Gitar klavyesi, yatay kaydırılabilir",
    boardHint: "Bir perdeye tıkla. Açık tel için tel adına, susturmak için × işaretine dokun.",
    selected: "Seçili nota", open: "Açık tel", muted: "Susturulmuş", scrollHint: "24 perde için yatay kaydır",
    example: "Örnek şekil", openAll: "Telleri aç", clear: "Temizle", yourNotes: "Seçtiğin notalar",
    emptyTitle: "İlk notayla başla.", emptyCopy: "Klavyeden bir perde seç veya örnek şekli yükle.",
    pitchClasses: "BENZERSİZ NOTALAR", lowestNote: "EN PES NOTA",
    analysisTitle: "Akor analizi", intervalTitle: "KÖKE GÖRE NOTALAR VE ARALIKLAR", alternativesTitle: "OLASI ADLAR · İNCELEMEK İÇİN SEÇ", alternativesLabel: "Olası akor adları",
    contextHint: "Aynı sesler birden fazla akoru anlatabilir. Sonuç, seçtiğin notalara dayanır.", examplesTitle: "Keşfet:",
    analysisEmpty: "Bir akor şekli oluştur.", analysisEmptyDetail: "Seçtiğin notaların olası akor adları ve aralıkları burada görünecek.",
    singleTitle: "Şimdilik tek bir ses.", singleDetail: note => `${note}: akor oluşturmak için farklı sesler ekle.`,
    intervalState: "İki ses, bir aralık.", intervalDetail: (notes, interval) => `${notes} · ${interval}. Akor için başka sesler de seçebilirsin.`,
    unmatchedTitle: "Bu nota kümesi için eşleşme yok.", unmatchedDetail: "Seçtiğin sesler desteklenen akor kalıplarına uymuyor. Notaları değiştirerek keşfetmeye devam et.",
    exactMatch: "Tam eşleşme", omittedMatch: "Eksik sesli", slashMatch: "Ayrı bas notası", rootPosition: "Kök durumda", inversion: number => `${number}. çevrim`,
    rootLabel: "Kök", bassLabel: "Bas", bassDegree: degree => `Basta ${degree}`, externalBass: "Akor dışı bas", omittedLabel: degrees => `Çalınmayan sesler: ${degrees}`, chooseChord: name => `${name} olarak incele`,
    chordAnnouncement: name => `Akor yorumu: ${name}.`,
    helpAnalysis: "Akorun kökü ve en pes notası farklı olabilir: C/E, basında E olan C majördür. Eksik sesler ayrıca belirtilir. Kökü çalınmayan akorlar tahmin edilmez; iki farklı ses genellikle bir aralık olarak gösterilir.",
    helpTitle: "Küçük bir klavye rehberi",
    helpStrings: "Üstte ince E (1. tel), altta kalın E (6. tel) bulunur. Her telde aynı anda tek nota seçilir. Seçili perdeye tekrar tıklamak teli susturur.",
    helpFrets: "0 açık teldir. 12 ve 24. perdeler bir ve iki oktav yükseltir. ♯ / ♭ nota yazımını değiştirir. Akor paneli aralığa uygun harfleri kullanır: C♯ majörde E♯, Cdim7 içinde B♭♭ görülebilir.",
    helpKeyboard: "Klavye: Tab ile alana gir, yön tuşlarıyla perdeler arasında ilerle, Home / End ile telin başına / sonuna git. Enter veya Space ile seç.",
    footer: "Merakla tasarlandı. Müzikle gelişiyor.", local: "Tamamen tarayıcında çalışır.",
    string: number => `${number}. tel`, fret: number => `${number}. perde`, count: number => `${number} / 6 tel`,
    muteString: number => `${number}. teli sustur`, openString: (number, note) => `${number}. tel, açık ${note}`,
    fretLabel: (number, fret, note) => `${number}. tel, ${fret}. perde, ${note}`,
    changed: (number, note) => note ? `${number}. tel: ${note}.` : `${number}. tel susturuldu.`,
    cleared: "Tüm teller susturuldu.", opened: "Tüm teller açık.", exampleLoaded: "Örnek şekil yüklendi.", updated: "Görünüm güncellendi."
  },
  en: {
    pageTitle: "ChordLab — Guitar & chord analysis", skip: "Skip to fretboard", version: "Chord analysis",
    eyebrow: "GUITAR WORKSPACE", title: "Every fret, a new idea.", intro: "Pick your notes. Build your own shapes. Explore the fretboard.",
    tuning: "STANDARD TUNING", fretboard: "Guitar fretboard", fretCount: "24 frets", showNotes: "Note names",
    accidentalLabel: "Note spelling", sharp: "Sharps", flat: "Flats", boardRegion: "Guitar fretboard, scroll horizontally",
    boardHint: "Pick a fret. Tap the string name for an open string, or × to mute it.",
    selected: "Selected note", open: "Open string", muted: "Muted", scrollHint: "Scroll horizontally for all 24 frets",
    example: "Try a shape", openAll: "Open all strings", clear: "Clear", yourNotes: "Your selected notes",
    emptyTitle: "Start with a single note.", emptyCopy: "Pick a fret on the board or try the example shape.",
    pitchClasses: "UNIQUE NOTES", lowestNote: "LOWEST NOTE",
    analysisTitle: "Chord analysis", intervalTitle: "NOTES AND INTERVALS FROM THE ROOT", alternativesTitle: "POSSIBLE NAMES · SELECT TO EXPLORE", alternativesLabel: "Possible chord names",
    contextHint: "The same pitches can describe more than one chord. Results are based on your selected notes.", examplesTitle: "Explore:",
    analysisEmpty: "Build a chord shape.", analysisEmptyDetail: "Possible chord names and intervals will appear here as you select notes.",
    singleTitle: "One pitch so far.", singleDetail: note => `${note}: add different pitches to build a chord.`,
    intervalState: "Two pitches, one interval.", intervalDetail: (notes, interval) => `${notes} · ${interval}. Add more pitches to explore chords.`,
    unmatchedTitle: "No matching chord for this set.", unmatchedDetail: "These pitches fall outside the supported chord templates. Change your notes to keep exploring.",
    exactMatch: "Exact match", omittedMatch: "Omitted tones", slashMatch: "Separate bass", rootPosition: "Root position", inversion: number => `${['', '1st', '2nd', '3rd'][number]} inversion`,
    rootLabel: "Root", bassLabel: "Bass", bassDegree: degree => `${degree} in the bass`, externalBass: "Non-chord bass", omittedLabel: degrees => `Not played: ${degrees}`, chooseChord: name => `Explore as ${name}`,
    chordAnnouncement: name => `Chord interpretation: ${name}.`,
    helpAnalysis: "The root and lowest note can differ: C/E is C major with E in the bass. Omitted tones are listed explicitly. Rootless chords are not inferred; two different pitches usually display an interval.",
    helpTitle: "A little fretboard guide",
    helpStrings: "High E (string 1) is at the top, low E (string 6) at the bottom. Select one note per string. Pick a selected fret again to mute that string.",
    helpFrets: "0 is an open string. Frets 12 and 24 raise a note by one and two octaves. ♯ / ♭ changes note spelling. The chord panel uses interval-aware letters: E♯ in C♯ major, or B♭♭ in Cdim7.",
    helpKeyboard: "Keyboard: Tab into the board, use arrow keys to move between frets, and Home / End for the start / end of a string. Press Enter or Space to select.",
    footer: "Built with curiosity. Shaped by music.", local: "Runs entirely in your browser.",
    string: number => `String ${number}`, fret: number => `Fret ${number}`, count: number => `${number} / 6 strings`,
    muteString: number => `Mute string ${number}`, openString: (number, note) => `String ${number}, open ${note}`,
    fretLabel: (number, fret, note) => `String ${number}, fret ${fret}, ${note}`,
    changed: (number, note) => note ? `String ${number}: ${note}.` : `String ${number} muted.`,
    cleared: "All strings muted.", opened: "All strings open.", exampleLoaded: "Example shape loaded.", updated: "Display updated."
  }
};

// APPLICATION STATE — analysis consumes state.selection through the pure
// domain functions above, rather than reading classes or text from the DOM.
const state = {
  selection: createSelection(),
  language: "tr",
  accidental: "sharp",
  showNotes: true,
  analysisChoice: null,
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
  showNotes: document.querySelector("#show-notes"), clear: document.querySelector("#clear-selection"),
  analysisEmpty: document.querySelector("#analysis-empty"), analysisContent: document.querySelector("#analysis-content"),
  analysisMessage: document.querySelector("#analysis-message"), analysisDetail: document.querySelector("#analysis-message-detail"),
  chordName: document.querySelector("#chord-name"), chordQuality: document.querySelector("#chord-quality"),
  chordPosition: document.querySelector("#chord-position"), matchBadge: document.querySelector("#match-badge"),
  chordTones: document.querySelector("#chord-tones"), omittedTones: document.querySelector("#omitted-tones"),
  alternatives: document.querySelector("#chord-alternatives"), alternativesSection: document.querySelector("#alternatives-section")
};

const exampleShapes = Object.freeze({
  em: [0, 0, 0, 2, 2, 0], c: [0, 1, 0, 2, 3, null], am7: [0, 1, 0, 2, 0, null],
  cmaj7: [0, 0, 0, 2, 3, null], cOverE: [0, 1, 0, 2, 3, 0],
  c13: [5, 5, 3, 2, 3, null], cOverSharpF: [0, 1, 0, null, null, 2], cdim7: [2, 1, 2, 1, 3, null]
});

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
  updateAnalysis(summary);
}

function updateAnalysis(summary) {
  const analysis = ChordAnalyzer.analyze(summary.notes);
  const matched = analysis.status === "matched";
  elements.analysisEmpty.hidden = matched;
  elements.analysisContent.hidden = !matched;
  elements.matchBadge.hidden = !matched;
  elements.alternatives.setAttribute("aria-label", t("alternativesLabel"));
  if (!matched) {
    // Clear stale result text, including content hidden from the visual layout.
    elements.chordName.textContent = "";
    elements.chordQuality.textContent = "";
    elements.chordPosition.textContent = "";
    elements.omittedTones.textContent = "";
    elements.omittedTones.hidden = true;
    elements.chordTones.replaceChildren();
    elements.alternatives.replaceChildren();
    elements.alternativesSection.hidden = true;
    elements.matchBadge.textContent = "";
    let title = "analysisEmpty";
    let detail = t("analysisEmptyDetail");
    if (analysis.status === "single") {
      title = "singleTitle"; detail = t("singleDetail", summary.bass.label);
    } else if (analysis.status === "interval") {
      title = "intervalState";
      const intervalNames = state.language === "tr"
        ? ["Birli", "Minör ikili", "Majör ikili", "Minör üçlü", "Majör üçlü", "Tam dörtlü", "Triton", "Tam beşli", "Minör altılı", "Majör altılı", "Minör yedili", "Majör yedili"]
        : ["Unison", "Minor second", "Major second", "Minor third", "Major third", "Perfect fourth", "Tritone", "Perfect fifth", "Minor sixth", "Major sixth", "Minor seventh", "Major seventh"];
      const distance = (analysis.pitchClasses[1] - analysis.pitchClasses[0] + 12) % 12;
      const names = analysis.pitchClasses.map(pitch => ChordAnalyzer.getPitchName(pitch, state.accidental)).join(" – ");
      detail = t("intervalDetail", names, intervalNames[distance]);
    } else if (analysis.status === "unmatched") {
      title = "unmatchedTitle"; detail = t("unmatchedDetail");
    }
    elements.analysisMessage.textContent = t(title);
    elements.analysisDetail.textContent = detail;
    return;
  }
  const candidate = analysis.candidates.find(chord => chord.id === state.analysisChoice) ?? analysis.candidates[0];
  state.analysisChoice = candidate.id;
  elements.chordName.textContent = ChordAnalyzer.formatName(candidate, state.accidental, false);
  elements.chordQuality.textContent = candidate.template.names[state.language];
  elements.matchBadge.textContent = t(candidate.externalBass ? "slashMatch" : candidate.omitted.length ? "omittedMatch" : "exactMatch");
  const root = ChordAnalyzer.getPitchName(candidate.root, state.accidental);
  const position = candidate.externalBass ? t("externalBass") : candidate.inversion === 0 ? t("rootPosition") : candidate.inversion !== null ? t("inversion", candidate.inversion) : t("bassDegree", candidate.bassTone.symbol);
  elements.chordPosition.textContent = `${t("rootLabel")}: ${root} · ${t("bassLabel")}: ${summary.bass.label} · ${position}`;
  elements.omittedTones.hidden = candidate.omitted.length === 0;
  elements.omittedTones.textContent = candidate.omitted.length ? t("omittedLabel", candidate.omitted.map(tone => tone.symbol).join(", ")) : "";
  const tones = document.createDocumentFragment();
  ChordAnalyzer.getChordTones(candidate, state.accidental).forEach(tone => {
    const item = makeElement("li", "chord-tone");
    item.append(makeElement("span", "tone-note", tone.name), makeElement("span", "tone-degree", tone.symbol));
    item.title = tone.names[state.language];
    item.setAttribute("aria-label", `${tone.name}: ${tone.names[state.language]} (${tone.symbol})`);
    tones.append(item);
  });
  if (candidate.externalBass) {
    const item = makeElement("li", "chord-tone external-bass-tone");
    const name = ChordAnalyzer.getPitchName(candidate.bassPitchClass, state.accidental);
    item.append(makeElement("span", "tone-note", name), makeElement("span", "tone-degree", t("bassLabel")));
    item.title = t("externalBass");
    tones.append(item);
  }
  elements.chordTones.replaceChildren(tones);
  const alternatives = document.createDocumentFragment();
  analysis.candidates.forEach(chord => {
    const name = ChordAnalyzer.formatName(chord, state.accidental);
    const button = makeElement("button", "alternative-button", name);
    button.type = "button";
    button.dataset.candidate = chord.id;
    button.setAttribute("aria-pressed", String(chord.id === candidate.id));
    button.setAttribute("aria-label", t("chooseChord", name));
    alternatives.append(button);
  });
  elements.alternatives.replaceChildren(alternatives);
  elements.alternativesSection.hidden = analysis.candidates.length < 2;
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
  const chord = elements.chordName.textContent;
  const omissions = elements.omittedTones.hidden ? "" : ` ${elements.omittedTones.textContent}.`;
  const description = elements.analysisContent.hidden ? elements.analysisMessage.textContent : t("chordAnnouncement", chord) + omissions;
  elements.status.textContent = `${message} ${description}`;
}

function setSelection(selection, message) {
  state.selection = [...selection];
  state.analysisChoice = null;
  updateBoard();
  updateSummary();
  announce(message);
}

elements.board.addEventListener("click", event => {
  const button = event.target.closest("button[data-string]");
  if (!button) return;
  const { stringIndex, fret } = readPosition(button);
  const nextFret = fret !== null && state.selection[stringIndex] === fret ? null : fret;
  state.selection = withStringFret(state.selection, stringIndex, nextFret);
  state.analysisChoice = null;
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
  // Presets supply fingerings; their chord names still come from the analyzer.
  setSelection(exampleShapes.em, t("exampleLoaded"));
});
document.querySelector("#open-strings").addEventListener("click", () => {
  setSelection(Guitar.strings.map(() => 0), t("opened"));
});
elements.clear.addEventListener("click", () => {
  setSelection(createSelection(), t("cleared"));
});
document.querySelectorAll("[data-example]").forEach(button => {
  button.addEventListener("click", () => setSelection(exampleShapes[button.dataset.example], t("exampleLoaded")));
});
elements.alternatives.addEventListener("click", event => {
  const button = event.target.closest("button[data-candidate]");
  if (!button) return;
  state.analysisChoice = button.dataset.candidate;
  updateAnalysis(getSelectionSummary(state.selection, state.accidental));
  // Re-rendering must keep the selected interpretation reachable by keyboard.
  elements.alternatives.querySelector(`[data-candidate="${state.analysisChoice}"]`).focus({ preventScroll: true });
  announce(t("updated"));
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
