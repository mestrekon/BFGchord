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
    pageTitle: "BFGchord | Gitar Akor Bulucu, Gam ve Mod Analizi", skip: "Klavyeye geç", version: "Gamlar ve modlar",
    eyebrow: "GİTAR ÇALIŞMA ALANI", title: "Her perde, yeni bir fikir.", intro: "24 perdeli gitar klavyesinde akorları bul; gamları, modları ve nota aralıklarını keşfet.",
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
    modeDerived: "Mod destekli yorum", intervalDerived: "Türetilen yorum", addedTone: "Ek ses",
    comparisonBase: (name, shared, total) => `Yakın kalıp: ${name} · ${shared}/${total} kalıp sesi çalınıyor.`,
    additionsLabel: degrees => `Eklenen aralıklar: ${degrees}`, modeSupport: name => `Uyumlu bağlam: ${name}`, noModeSupport: "Desteklenen gamlarda tam uyum yok; bu ad aralıklardan türetildi.",
    scaleEyebrow: "SESİN BAĞLAMINI KEŞFET", scaleTitle: "Gam ve mod bulucu", scaleIntro: "Seçtiğin sesleri içeren gamları bul. Bir mod seçerek notaları ve derecelerini klavyede incele.",
    scaleRoot: "Tonik", scaleFamily: "Aile", showScale: "Gamı klavyede göster", allRoots: "Tüm tonikler", allFamilies: "Tüm aileler",
    boardScale: "Klavyedeki gam / mod", modeRings: "Mod halkaları", automaticScale: "Otomatik · seçili notalara göre",
    modePitch: "Gam / mod notası · kalın halka tonik", noBoardScale: "Bir gam / mod seç veya klavyeden nota seçerek önerileri gör.",
    automaticMode: name => `Önerilen: ${name}`, pinnedMode: "Mod sabit. Yeşil halkaları izleyerek nota ve akor seçebilirsin.",
    selectSuggestedScale: "Bu modu seç", scaleSelected: "Seçildi",
    searchModes: "Gam / mod ara", searchModesDialog: "Gam / mod ara ve seç", searchModesPlaceholder: "Örn. A harmonik, Dorian, F# minör",
    searchModeCount: count => `${count} gam / mod`, noModeResults: "Sonuç bulunamadı. Başka bir ad veya tonik dene.",
    scaleEmpty: "Nota seç veya bir tonik/aile seçerek gamları keşfet.", selectedScale: "İNCELENEN GAM / MOD",
    scaleContext: "Uyum, tüm seçili seslerin bu koleksiyonda bulunmasıdır. Tek bir akor tonal merkezi kesin olarak belirlemez.",
    scaleResultsLabel: "Gam ve mod sonuçları", scaleCount: count => `${count} uyumlu`, scaleBrowseCount: count => `${count} koleksiyon`,
    scaleFits: count => `${count} seçili sesin tümünü içeriyor`, scaleOutsideCount: count => `${count} ses dışarıda`,
    scaleNear: "Bu filtrelerde tam uyum yok. Aşağıdakiler yakın koleksiyonlar; dışarıda kalan sesleri incele.", scaleBrowsing: "Keşif görünümü · Henüz nota seçilmedi.",
    moreScales: count => `${count} sonucu daha göster`, lessScales: "Daha az göster", selectedPitch: "Seçtiğin ses", scalePitch: "Gamın diğer sesleri",
    outsidePitches: notes => `Gam dışında: ${notes}`, scaleDegree: degree => `gam derecesi ${degree}`,
    parentNames: {major:"Majör", melodicMinor:"Melodik minör", harmonicMinor:"Harmonik minör"}, parentScale: (root, name, number) => `${root} ${name} · ${number}. mod`,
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
    pageTitle: "BFGchord | Guitar Chord Finder, Scales & Modes", skip: "Skip to fretboard", version: "Scales & modes",
    eyebrow: "GUITAR WORKSPACE", title: "Every fret, a new idea.", intro: "Find guitar chords on a 24-fret interactive fretboard. Explore scales, modes, notes, and intervals.",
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
    modeDerived: "Mode-supported", intervalDerived: "Derived interpretation", addedTone: "Added tone",
    comparisonBase: (name, shared, total) => `Nearby template: ${name} · ${shared}/${total} template tones played.`,
    additionsLabel: degrees => `Added intervals: ${degrees}`, modeSupport: name => `Compatible context: ${name}`, noModeSupport: "No supported scale contains every pitch; this name is derived from intervals.",
    scaleEyebrow: "EXPLORE THE CONTEXT", scaleTitle: "Scale & mode finder", scaleIntro: "Find scales containing your selected pitches. Choose a mode to explore its notes and degrees on the fretboard.",
    scaleRoot: "Tonic", scaleFamily: "Family", showScale: "Show scale on fretboard", allRoots: "All tonics", allFamilies: "All families",
    boardScale: "Fretboard scale / mode", modeRings: "Mode rings", automaticScale: "Automatic · based on selected notes",
    modePitch: "Scale / mode note · thick ring is tonic", noBoardScale: "Choose a scale / mode, or select fretboard notes to see suggestions.",
    automaticMode: name => `Suggested: ${name}`, pinnedMode: "Mode pinned. Follow the green rings while selecting notes and chords.",
    selectSuggestedScale: "Select this mode", scaleSelected: "Selected",
    searchModes: "Search scales / modes", searchModesDialog: "Search and select a scale / mode", searchModesPlaceholder: "E.g. A harmonic, Dorian, F# minor",
    searchModeCount: count => `${count} scales / modes`, noModeResults: "No results. Try another name or tonic.",
    scaleEmpty: "Select notes, or choose a tonic/family to explore scales.", selectedScale: "SELECTED SCALE / MODE",
    scaleContext: "A match means every selected pitch belongs to the collection. A single chord does not establish a tonal centre.",
    scaleResultsLabel: "Scale and mode results", scaleCount: count => `${count} compatible`, scaleBrowseCount: count => `${count} collections`,
    scaleFits: count => `Contains all ${count} selected pitches`, scaleOutsideCount: count => `${count} outside pitches`,
    scaleNear: "No exact fit with these filters. These are nearby collections; inspect the outside pitches.", scaleBrowsing: "Explore view · No notes selected yet.",
    moreScales: count => `Show ${count} more results`, lessScales: "Show fewer", selectedPitch: "Selected pitch", scalePitch: "Other scale pitches",
    outsidePitches: notes => `Outside the scale: ${notes}`, scaleDegree: degree => `scale degree ${degree}`,
    parentNames: {major:"Major", melodicMinor:"Melodic minor", harmonicMinor:"Harmonic minor"}, parentScale: (root, name, number) => `${root} ${name} · Mode ${number}`,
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
  scaleRoot: "all", scaleFamily: "all", scaleChoice: null, pinnedScale: null, activeScale: null, showScale: false, showAllScales: false,
  scaleMenuOpen: false, scaleQuery: "", scaleMenuIds: [], scaleMenuCursor: 0,
  focus: { stringIndex: 0, fret: 0 }
};

// Preferences are optional. Opening via file:// or blocking storage must still work.
try {
  // Preserve display preferences from the application's previous name.
  const saved = JSON.parse(localStorage.getItem("bfgchord.preferences") ?? localStorage.getItem("chordlab.preferences"));
  if (saved?.language === "tr" || saved?.language === "en") state.language = saved.language;
  if (saved?.accidental === "sharp" || saved?.accidental === "flat") state.accidental = saved.accidental;
  if (typeof saved?.showNotes === "boolean") state.showNotes = saved.showNotes;
  if (typeof saved?.showScale === "boolean") state.showScale = saved.showScale;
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
  alternatives: document.querySelector("#chord-alternatives"), alternativesSection: document.querySelector("#alternatives-section"),
  derivation: document.querySelector("#derivation-info"), comparisonBase: document.querySelector("#comparison-base"),
  addedTones: document.querySelector("#added-tones"), modeSupport: document.querySelector("#mode-support"),
  scaleRoot: document.querySelector("#scale-root-filter"), scaleFamily: document.querySelector("#scale-family-filter"),
  scaleCount: document.querySelector("#scale-count"), scaleEmpty: document.querySelector("#scale-empty"),
  scaleStatus: document.querySelector("#scale-list-status"), scaleWorkspace: document.querySelector("#scale-workspace"),
  scaleResults: document.querySelector("#scale-results"), scaleMore: document.querySelector("#scale-more"),
  scaleName: document.querySelector("#scale-name"), scaleParent: document.querySelector("#scale-parent"),
  scaleNotes: document.querySelector("#scale-notes"), scaleOutside: document.querySelector("#scale-outside"), showScale: document.querySelector("#show-scale"),
  boardScale: document.querySelector("#board-scale-select"), boardShowScale: document.querySelector("#show-scale-board"),
  boardScaleStatus: document.querySelector("#board-scale-status"), modeRingLegend: document.querySelector("#mode-ring-legend"),
  selectSuggestedScale: document.querySelector("#select-suggested-scale"),
  scalePicker: document.querySelector(".board-scale-picker"), boardScaleValue: document.querySelector("#board-scale-value"),
  scaleMenu: document.querySelector("#board-scale-menu"), scaleSearch: document.querySelector("#board-scale-search"),
  scaleSearchStatus: document.querySelector("#board-scale-search-status"), scaleOptions: document.querySelector("#board-scale-options")
};

const exampleShapes = Object.freeze({
  em: [0, 0, 0, 2, 2, 0], c: [0, 1, 0, 2, 3, null], am7: [0, 1, 0, 2, 0, null],
  cmaj7: [0, 0, 0, 2, 3, null], cOverE: [0, 1, 0, 2, 3, 0],
  c13: [5, 5, 3, 2, 3, null], cOverSharpF: [0, 1, 0, null, null, 2], cdim7: [2, 1, 2, 1, 3, null],
  emSharp11: [3, 0, 3, 4, 2, 0]
});

function t(key, ...args) {
  const value = translations[state.language][key];
  return typeof value === "function" ? value(...args) : value;
}

function savePreferences() {
  try {
    localStorage.setItem("bfgchord.preferences", JSON.stringify({ language: state.language, accidental: state.accidental, showNotes: state.showNotes, showScale: state.showScale }));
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
    const scale = state.showScale ? state.activeScale : null;
    const scaleIndex = note && scale ? scale.pitchClasses.indexOf(note.pitchClass) : -1;
    button.classList.toggle("in-scale", scaleIndex >= 0);
    button.classList.toggle("scale-tonic", Boolean(note && scale && note.pitchClass === scale.root));
    button.classList.toggle("outside-scale", Boolean(note && scale && state.selection[stringIndex] === fret && scaleIndex < 0));
    button.setAttribute("aria-pressed", String(state.selection[stringIndex] === fret));
    button.setAttribute("aria-label", fret === null ? t("muteString", number) : fret === 0 ? t("openString", number, note.label) : t("fretLabel", number, fret, note.label));
    if (scaleIndex >= 0) button.setAttribute("aria-label", `${button.getAttribute("aria-label")}, ${t("scaleDegree", scale.pattern.tones[scaleIndex].symbol)}`);
    button.title = button.getAttribute("aria-label");
    if (fret !== null && fret > 0) button.firstElementChild.textContent = note.name;
    button.tabIndex = stringIndex === state.focus.stringIndex && fret === state.focus.fret ? 0 : -1;
  });
  // Only show a scrolling instruction where horizontal overflow actually exists.
  document.querySelector(".scroll-hint").hidden = elements.scroll.scrollWidth <= elements.scroll.clientWidth + 1;
  updateBoardScaleControls();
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
  const strict = ChordAnalyzer.analyze(summary.notes);
  const preferredRoot = strict.candidates[0]?.root ?? summary.bass?.pitchClass ?? null;
  const scaleSearch = ScaleAnalyzer.search(summary.notes, { preferredRoot });
  updateScalePanel(summary, scaleSearch);
  updateAnalysis(summary, scaleSearch);
  updateBoard();
}

function updateAnalysis(summary, scaleSearch = ScaleAnalyzer.search(summary.notes, {preferredRoot:summary.bass?.pitchClass ?? null})) {
  const analysis = ChordAnalyzer.analyzeWithContext(summary.notes, scaleSearch.matches, state.scaleChoice);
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
    elements.derivation.hidden = true;
    elements.comparisonBase.textContent = "";
    elements.addedTones.textContent = "";
    elements.modeSupport.textContent = "";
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
  elements.matchBadge.textContent = t(candidate.method === "derived" ? candidate.contextId ? "modeDerived" : "intervalDerived" : candidate.externalBass ? "slashMatch" : candidate.omitted.length ? "omittedMatch" : "exactMatch");
  elements.matchBadge.classList.toggle("is-derived", candidate.method === "derived");
  elements.derivation.hidden = candidate.method !== "derived";
  if (candidate.method === "derived") {
    elements.comparisonBase.textContent = t("comparisonBase", ChordAnalyzer.formatBaseName(candidate, state.accidental), candidate.comparison.shared, candidate.comparison.total);
    elements.addedTones.textContent = t("additionsLabel", candidate.additions.map(tone => tone.symbol).join(", "));
    const context = scaleSearch.matches.find(scale => scale.id === candidate.contextId);
    elements.modeSupport.textContent = context ? t("modeSupport", scaleName(context)) : t("noModeSupport");
  }
  const root = ChordAnalyzer.getPitchName(candidate.root, state.accidental);
  const position = candidate.externalBass ? t("externalBass") : candidate.inversion === 0 ? t("rootPosition") : candidate.inversion !== null ? t("inversion", candidate.inversion) : t("bassDegree", candidate.bassTone.symbol);
  elements.chordPosition.textContent = `${t("rootLabel")}: ${root} · ${t("bassLabel")}: ${summary.bass.label} · ${position}`;
  elements.omittedTones.hidden = candidate.omitted.length === 0;
  elements.omittedTones.textContent = candidate.omitted.length ? t("omittedLabel", candidate.omitted.map(tone => tone.symbol).join(", ")) : "";
  const tones = document.createDocumentFragment();
  ChordAnalyzer.getChordTones(candidate, state.accidental).forEach(tone => {
    const item = makeElement("li", "chord-tone");
    const isAdded = candidate.additions?.some(added => added.semitones === tone.semitones && added.degree === tone.degree);
    item.classList.toggle("is-added", Boolean(isAdded));
    item.append(makeElement("span", "tone-note", tone.name), makeElement("span", "tone-degree", tone.symbol));
    if (isAdded) item.append(makeElement("span", "tone-role", t("addedTone")));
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

function scaleName(scale) {
  return `${ChordAnalyzer.getPitchName(scale.root, state.accidental)} ${scale.pattern.names[state.language]}`;
}

function updateScalePanel(summary, search) {
  const browsing = summary.notes.length === 0;
  const filter = scale => (state.scaleRoot === "all" || scale.root === Number(state.scaleRoot)) && (state.scaleFamily === "all" || scale.pattern.family === state.scaleFamily);
  let exact = search.matches.filter(filter);
  let results = exact;
  if (browsing && (state.scaleRoot !== "all" || state.scaleFamily !== "all")) {
    results = ScaleAnalyzer.scales.filter(filter).map(scale => ({...scale, outside:[], extra:[...scale.pitchClasses]}));
    exact = results;
  } else if (!browsing && !results.length) {
    results = search.nearby.filter(filter).slice(0, 6);
  }
  // An explicitly chosen practice mode stays on the board as notes change.
  // Recompute its outside pitches; never present an incompatible mode as a fit.
  const pinned = ScaleAnalyzer.scales.find(scale => scale.id === state.pinnedScale);
  if (pinned && !results.some(scale => scale.id === pinned.id)) {
    results = [{ ...pinned,
      outside: search.pitchClasses.filter(pitch => !pinned.pitchClasses.includes(pitch)),
      extra: pinned.pitchClasses.filter(pitch => !search.pitchClasses.includes(pitch))
    }, ...results];
  }
  elements.scaleCount.textContent = t(browsing ? "scaleBrowseCount" : "scaleCount", browsing ? results.length : exact.length);
  elements.scaleEmpty.hidden = results.length > 0;
  elements.scaleWorkspace.hidden = results.length === 0;
  elements.scaleStatus.hidden = results.length === 0 || (!browsing && exact.length > 0);
  elements.scaleStatus.textContent = browsing ? t("scaleBrowsing") : exact.length ? "" : t("scaleNear");
  elements.scaleResults.setAttribute("aria-label", t("scaleResultsLabel"));
  if (!results.length) {
    state.activeScale = null;
    state.scaleChoice = null;
    elements.scaleResults.replaceChildren();
    elements.scaleNotes.replaceChildren();
    elements.scaleName.textContent = "";
    elements.scaleParent.textContent = "";
    elements.scaleOutside.textContent = "";
    elements.scaleOutside.hidden = true;
    elements.scaleMore.hidden = true;
    return;
  }
  const chosen = results.find(scale => scale.id === state.pinnedScale) ?? results.find(scale => scale.id === state.scaleChoice) ?? results[0];
  state.scaleChoice = chosen.id;
  state.activeScale = chosen;
  const visible = state.showAllScales ? results : results.slice(0, 6);
  // Keep the active interpretation visible after a display preference change.
  if (!visible.some(scale => scale.id === chosen.id)) {
    visible.unshift(chosen);
    visible.pop();
  }
  const fragment = document.createDocumentFragment();
  visible.forEach(scale => {
    const button = makeElement("button", "scale-result");
    button.type = "button";
    button.dataset.scale = scale.id;
    button.setAttribute("aria-pressed", String(scale.id === chosen.id));
    button.append(makeElement("span", "scale-result-name", scaleName(scale)));
    button.append(makeElement("span", "scale-result-meta", browsing ? ScaleAnalyzer.families[scale.pattern.family][state.language] : scale.outside.length ? t("scaleOutsideCount", scale.outside.length) : t("scaleFits", search.pitchClasses.length)));
    button.classList.toggle("is-nearby", scale.outside.length > 0);
    fragment.append(button);
  });
  elements.scaleResults.replaceChildren(fragment);
  elements.scaleMore.hidden = results.length <= 6;
  elements.scaleMore.textContent = state.showAllScales ? t("lessScales") : t("moreScales", results.length - visible.length);
  elements.scaleName.textContent = scaleName(chosen);
  elements.scaleParent.textContent = chosen.pattern.modeIndex === null ? ScaleAnalyzer.families[chosen.pattern.family][state.language] : t("parentScale", ChordAnalyzer.getPitchName(chosen.parentRoot, state.accidental), t("parentNames")[chosen.pattern.family], chosen.pattern.modeIndex + 1);
  const notes = document.createDocumentFragment();
  const rootName = ChordAnalyzer.getPitchName(chosen.root, state.accidental);
  chosen.pattern.tones.forEach((tone, index) => {
    const pitchClass = chosen.pitchClasses[index];
    const noteName = ChordAnalyzer.spellTone(rootName, tone.degree, pitchClass);
    const item = makeElement("li", "scale-note");
    item.classList.toggle("is-selected", search.pitchClasses.includes(pitchClass));
    item.append(makeElement("span", "tone-note", noteName), makeElement("span", "tone-degree", tone.symbol));
    item.setAttribute("aria-label", `${noteName}, ${t("scaleDegree", tone.symbol)}`);
    notes.append(item);
  });
  elements.scaleNotes.replaceChildren(notes);
  elements.scaleOutside.hidden = chosen.outside.length === 0;
  elements.scaleOutside.textContent = chosen.outside.length ? t("outsidePitches", chosen.outside.map(pitch => ChordAnalyzer.getPitchName(pitch, state.accidental)).join(" · ")) : "";
}

function updateScaleControls() {
  const rootOptions = document.createDocumentFragment();
  const anyRoot = makeElement("option", "", t("allRoots"));
  anyRoot.value = "all";
  rootOptions.append(anyRoot);
  for (let root = 0; root < 12; root++) {
    const option = makeElement("option", "", ChordAnalyzer.getPitchName(root, state.accidental));
    option.value = String(root);
    rootOptions.append(option);
  }
  elements.scaleRoot.replaceChildren(rootOptions);
  elements.scaleRoot.value = state.scaleRoot;
  const familyOptions = document.createDocumentFragment();
  const anyFamily = makeElement("option", "", t("allFamilies"));
  anyFamily.value = "all";
  familyOptions.append(anyFamily);
  Object.entries(ScaleAnalyzer.families).forEach(([key, names]) => {
    const option = makeElement("option", "", names[state.language]);
    option.value = key;
    familyOptions.append(option);
  });
  elements.scaleFamily.replaceChildren(familyOptions);
  elements.scaleFamily.value = state.scaleFamily;
  elements.scaleSearch.placeholder = t("searchModesPlaceholder");
  elements.scaleMenu.setAttribute("aria-label", t("searchModesDialog"));
  elements.scaleOptions.setAttribute("aria-label", t("scaleResultsLabel"));
  renderScaleMenu();
  updateBoardScaleControls();
}

function updateBoardScaleControls() {
  elements.boardScale.value = state.pinnedScale ?? "";
  const pinned = ScaleAnalyzer.scales.find(scale => scale.id === state.pinnedScale);
  elements.boardScaleValue.textContent = pinned ? scaleName(pinned) : t("automaticScale");
  [elements.showScale, elements.boardShowScale].forEach(input => {
    input.checked = state.showScale;
    input.disabled = !state.activeScale;
  });
  elements.modeRingLegend.hidden = !state.showScale || !state.activeScale;
  elements.boardScaleStatus.textContent = !state.activeScale ? t("noBoardScale") : state.pinnedScale ? t("pinnedMode") : t("automaticMode", scaleName(state.activeScale));
  elements.selectSuggestedScale.hidden = !state.activeScale;
  elements.selectSuggestedScale.disabled = Boolean(state.pinnedScale);
  elements.selectSuggestedScale.textContent = t(state.pinnedScale ? "scaleSelected" : "selectSuggestedScale");
  if (state.scaleMenuOpen) positionScaleMenu();
}

function renderScaleMenu() {
  const matches = ScaleAnalyzer.filterByName(state.scaleQuery).sort((a, b) => a.root - b.root);
  const options = matches.map(scale => ({ id: scale.id, name: scaleName(scale) }));
  if (!state.scaleQuery.trim()) options.unshift({ id: "", name: t("automaticScale") });
  state.scaleMenuIds = options.map(option => option.id);
  state.scaleMenuCursor = Math.min(Math.max(0, state.scaleMenuCursor), options.length - 1);
  const fragment = document.createDocumentFragment();
  options.forEach((option, index) => {
    const button = makeElement("button", "scale-picker-option", option.name);
    button.type = "button";
    button.id = `scale-picker-option-${index}`;
    button.dataset.scaleOption = option.id;
    button.tabIndex = -1;
    button.setAttribute("role", "option");
    button.setAttribute("aria-selected", String(option.id === (state.pinnedScale ?? "")));
    fragment.append(button);
  });
  elements.scaleOptions.replaceChildren(fragment);
  elements.scaleSearchStatus.textContent = matches.length ? t("searchModeCount", matches.length) : t("noModeResults");
  if (state.scaleMenuOpen) positionScaleMenu();
  updateScaleMenuCursor();
}

function positionScaleMenu() {
  const bounds = elements.scalePicker.getBoundingClientRect();
  const height = window.visualViewport?.height ?? window.innerHeight;
  const below = Math.max(0, height - bounds.bottom - 18);
  const above = Math.max(0, bounds.top - 18);
  const opensUp = below < 260 && above > below;
  elements.scaleMenu.classList.toggle("opens-up", opensUp);
  const controlsHeight = elements.scaleSearch.offsetHeight + elements.scaleSearchStatus.offsetHeight + 22;
  elements.scaleOptions.style.maxHeight = `${Math.max(80, Math.min(290, (opensUp ? above : below) - controlsHeight))}px`;
}

function updateScaleMenuCursor(scroll = false) {
  const options = elements.scaleOptions.querySelectorAll("[data-scale-option]");
  options.forEach((option, index) => option.classList.toggle("is-active", index === state.scaleMenuCursor));
  const active = options[state.scaleMenuCursor];
  if (active && state.scaleMenuOpen) {
    elements.scaleSearch.setAttribute("aria-activedescendant", active.id);
    if (scroll) active.scrollIntoView({ block: "nearest" });
  } else {
    elements.scaleSearch.removeAttribute("aria-activedescendant");
  }
}

function setScaleMenuOpen(open, restoreFocus = false) {
  state.scaleMenuOpen = open;
  elements.scaleMenu.hidden = !open;
  elements.boardScale.setAttribute("aria-expanded", String(open));
  elements.scaleSearch.setAttribute("aria-expanded", String(open));
  if (open) {
    state.scaleQuery = "";
    elements.scaleSearch.value = "";
    renderScaleMenu();
    state.scaleMenuCursor = Math.max(0, state.scaleMenuIds.indexOf(state.pinnedScale ?? ""));
    updateScaleMenuCursor(true);
    elements.scaleSearch.focus({ preventScroll: true });
  } else {
    elements.scaleSearch.removeAttribute("aria-activedescendant");
    if (restoreFocus) elements.boardScale.focus({ preventScroll: true });
  }
}

function selectMenuScale(id) {
  if (id) {
    chooseScale(id);
  } else {
    state.pinnedScale = null;
    state.scaleChoice = null;
    state.analysisChoice = null;
    updateSummary();
    announce(t("updated"));
  }
  setScaleMenuOpen(false, true);
}

function chooseScale(id) {
  if (!ScaleAnalyzer.scales.some(scale => scale.id === id)) return;
  state.pinnedScale = id;
  state.scaleChoice = id;
  state.analysisChoice = null;
  state.showScale = true;
  savePreferences();
  updateSummary();
  announce(t("updated"));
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
  updateScaleControls();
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
  state.scaleChoice = null;
  state.showAllScales = false;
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
  state.scaleChoice = null;
  state.showAllScales = false;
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
elements.scaleResults.addEventListener("click", event => {
  const button = event.target.closest("button[data-scale]");
  if (!button) return;
  chooseScale(button.dataset.scale);
  elements.scaleResults.querySelector(`[data-scale="${state.scaleChoice}"]`).focus({preventScroll:true});
});
elements.selectSuggestedScale.addEventListener("click", () => {
  if (state.activeScale && !state.pinnedScale) chooseScale(state.activeScale.id);
});
elements.boardScale.addEventListener("click", () => setScaleMenuOpen(!state.scaleMenuOpen));
elements.boardScale.addEventListener("keydown", event => {
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    setScaleMenuOpen(true);
  }
});
elements.scaleSearch.addEventListener("input", () => {
  state.scaleQuery = elements.scaleSearch.value;
  state.scaleMenuCursor = 0;
  renderScaleMenu();
});
elements.scaleMenu.addEventListener("keydown", event => {
  if (event.key === "Escape") {
    event.preventDefault();
    setScaleMenuOpen(false, true);
  } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    state.scaleMenuCursor = Math.max(0, Math.min(state.scaleMenuIds.length - 1, state.scaleMenuCursor + (event.key === "ArrowDown" ? 1 : -1)));
    updateScaleMenuCursor(true);
  } else if (event.key === "Enter" && event.target === elements.scaleSearch) {
    event.preventDefault();
    const id = state.scaleMenuIds[state.scaleMenuCursor];
    if (id !== undefined) selectMenuScale(id);
  }
});
elements.scaleOptions.addEventListener("click", event => {
  const option = event.target.closest("[data-scale-option]");
  if (option) selectMenuScale(option.dataset.scaleOption);
});
document.addEventListener("pointerdown", event => {
  if (state.scaleMenuOpen && !elements.scalePicker.contains(event.target)) setScaleMenuOpen(false);
});
elements.scalePicker.addEventListener("focusout", event => {
  if (state.scaleMenuOpen && event.relatedTarget && !elements.scalePicker.contains(event.relatedTarget)) setScaleMenuOpen(false);
});
[elements.scaleRoot, elements.scaleFamily].forEach(select => {
  select.addEventListener("change", () => {
    state.scaleRoot = elements.scaleRoot.value;
    state.scaleFamily = elements.scaleFamily.value;
    state.scaleChoice = null;
    state.pinnedScale = null;
    state.analysisChoice = null;
    state.showAllScales = false;
    updateSummary(); updateBoard(); announce(t("updated"));
  });
});
[elements.showScale, elements.boardShowScale].forEach(input => {
  input.addEventListener("change", () => {
    state.showScale = input.checked;
    savePreferences(); updateBoard();
  });
});
elements.scaleMore.addEventListener("click", () => {
  state.showAllScales = !state.showAllScales;
  updateSummary();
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
window.visualViewport?.addEventListener("resize", () => {
  if (state.scaleMenuOpen) positionScaleMenu();
});

buildFretboard();
render();
