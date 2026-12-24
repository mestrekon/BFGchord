"use strict";

// MUSIC DOMAIN — pure functions; no DOM or application state is needed here.
// Strings are stored from the highest (1) to the lowest (6), as shown on screen.
// Tuning profiles use the same order; the header displays them low to high.
const Tunings = Object.freeze([
  { id: "standard", names: { tr: "Standart", en: "Standard" }, midi: [64, 59, 55, 50, 45, 40] },
  { id: "dropD", names: { tr: "Drop D", en: "Drop D" }, midi: [64, 59, 55, 50, 45, 38] },
  { id: "doubleDropD", names: { tr: "Double Drop D", en: "Double Drop D" }, midi: [62, 59, 55, 50, 45, 38] },
  { id: "dadgad", names: { tr: "DADGAD", en: "DADGAD" }, midi: [62, 57, 55, 50, 45, 38] },
  { id: "openD", names: { tr: "Open D", en: "Open D" }, midi: [62, 57, 54, 50, 45, 38] },
  { id: "openG", names: { tr: "Open G", en: "Open G" }, midi: [62, 59, 55, 50, 43, 38] },
  { id: "halfStepDown", names: { tr: "Yarım ses pes", en: "Half step down" }, midi: [63, 58, 54, 49, 44, 39] },
  { id: "wholeStepDown", names: { tr: "Tam ses pes", en: "Whole step down" }, midi: [62, 57, 53, 48, 43, 38] }
].map(tuning => Object.freeze({ ...tuning, names: Object.freeze(tuning.names), midi: Object.freeze(tuning.midi) })));

function getTuning(id = "standard") {
  const tuning = Tunings.find(item => item.id === id);
  if (!tuning) throw new RangeError("Unknown tuning.");
  return tuning;
}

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

function getNote(stringIndex, fret, accidental = "sharp", tuningId = "standard") {
  validatePosition(stringIndex, fret);
  const tuning = getTuning(tuningId);
  if (fret === null) return null;
  if (!Object.hasOwn(Guitar.noteNames, accidental)) throw new RangeError("Unknown accidental style.");
  // One fret raises the open string by one semitone. C4 is MIDI note 60.
  const midi = tuning.midi[stringIndex] + fret;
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

function getSelectedNotes(selection, accidental = "sharp", tuningId = "standard") {
  return selection.flatMap((fret, index) => {
    const note = getNote(index, fret, accidental, tuningId);
    return note === null ? [] : [note];
  });
}

function getSelectionSummary(selection, accidental = "sharp", tuningId = "standard") {
  const notes = getSelectedNotes(selection, accidental, tuningId);
  const ascending = [...notes].sort((a, b) => a.midi - b.midi);
  return {
    notes,
    bass: ascending[0] ?? null,
    // Keep repeated strings in notes, but deduplicate pitch classes for analysis.
    pitchClasses: [...new Set(ascending.map(note => note.pitchClass))]
  };
}

function adaptStandardShape(selection, tuningId = "standard") {
  const tuning = getTuning(tuningId);
  if (!Array.isArray(selection) || selection.length !== Guitar.strings.length) throw new RangeError("Expected six string positions.");
  return selection.map((fret, index) => {
    validatePosition(index, fret);
    if (fret === null) return null;
    const adapted = fret + Guitar.strings[index].midi - tuning.midi[index];
    validatePosition(index, adapted);
    return adapted;
  });
}

// Persist the fingering and a stable interpretation reference, rather than a
// serialized analyzer object. Rebuild the exact interpretation before loading.
function captureChordSnapshot(selection, chord, tuningId, accidental) {
  return { selection: [...selection], tuningId, chordId: chord.id,
    contextId: chord.contextId ?? null, accidental, label: ChordAnalyzer.formatName(chord, accidental) };
}

function restoreChordSnapshot(snapshot) {
  getTuning(snapshot.tuningId);
  const notes = getSelectedNotes(snapshot.selection, snapshot.accidental, snapshot.tuningId);
  const modes = ScaleAnalyzer.search(notes).matches;
  let chord = ChordAnalyzer.getInterpretations(notes, modes, snapshot.contextId, snapshot.accidental).candidates.find(candidate => candidate.id === snapshot.chordId);
  // An older saved reading may no longer be in the shortened display list.
  if (!chord) chord = ChordAnalyzer.analyze(notes).candidates.find(candidate => candidate.id === snapshot.chordId);
  if (!chord) chord = ChordAnalyzer.analyzeWithContext(notes, modes, snapshot.contextId).candidates.find(candidate => candidate.id === snapshot.chordId);
  if (!chord) throw new RangeError("Saved interpretation is unavailable.");
  return { selection: [...snapshot.selection], tuningId: snapshot.tuningId, chord,
    pitchClasses: getSelectionSummary(snapshot.selection, snapshot.accidental, snapshot.tuningId).pitchClasses };
}

function getProgressionPlaybackSteps(entries, accidental = "sharp") {
  return entries.map(entry => ({ id: entry.id, notes: getSelectedNotes(entry.selection, accidental, entry.tuningId) }));
}

// TRANSLATIONS — visible text, dynamic summaries, and accessible names live here.
const translations = {
  tr: {
    pageTitle: "BFGchord | Akor, Gam ve Progresyon Analizi", skip: "Klavyeye geç", version: "Şarkı analizi", songPage: "Şarkı analizi", sourceLink: "Kaynak bağlantısı",
    progressionLoopOn: "Döngü açık", progressionLoopOff: "Döngü kapalı", progressionLoopHint: "Açıkken son akordan sonra başa döner. Kapatırsan mevcut tur bitince durur.",
    progressionPlayback: "Dizi çalma", playProgression: "Diziyi çal", stopProgression: "Diziyi durdur", progressionTempo: "Tempo (BPM)",
    progressionPlaybackHint: "Her akor 4 vuruş. Döngü açıksa tekrarlar. Ses düzeyi, yukarıdaki gitar sesi ayarıyla ortaktır.",
    progressionPlaybackReady: "Akorları sırayla dinlemek için Diziyi çal düğmesine bas.", progressionPlaybackEmpty: "Çalmak için diziye en az bir akor ekle.",
    progressionPlaybackPreparing: "Dizi hazırlanıyor…", progressionPlaybackStopped: "Dizi durduruldu. Yeniden çalınca ilk akordan başlar.", progressionPlaybackComplete: "Dizi tamamlandı.",
    progressionPlaybackCurrent: (index, total, name) => `Çalınıyor: ${index} / ${total} · ${name}`, progressionPlayingCard: "Çalınıyor",
    progressionPlaybackTiming: "Dizi çalma kesintiye uğradı. Yeniden başlatabilirsin.", progressionTempoInvalid: "Tempo 40–200 arasında bir tam sayı olmalı.",
    audioControls: "Gitar sesi", playAll: "Hepsini çal", audioStop: "Durdur", audioMute: "Sesi kapat", audioUnmute: "Sesi aç", audioVolume: "Ses düzeyi",
    audioVolumeValue: value => `%${value}`, audioVolumeSummary: value => `Ses düzeyi · %${value}`,
    audioHint: "Ses açıkken perde seçerek notayı dinle. Hepsini çal, seçili telleri birlikte çalar.",
    audioMutedHint: "Ses kapalı. Dinlemek için Sesi aç düğmesine bas.", audioZeroHint: "Ses düzeyi 0. Dinlemek için ses düzeyini artır.",
    audioPreparing: "Ses hazırlanıyor…", audioPlaying: count => `${count} tel çalınıyor.`,
    audioErrors: { unsupported: "Bu tarayıcı ses çalmayı desteklemiyor. Güncel bir tarayıcıyla deneyebilirsin.", blocked: "Ses başlatılamadı. Hepsini çal düğmesine tekrar bas; tarayıcının bu sekme için ses iznini kontrol et." },
    savedLibrary: "Kaydedilenler", libraryEyebrow: "MÜZİK DEFTERİN", libraryTitle: "Kaydedilen akorlar ve progresyonlar", closeLibrary: "Kapat",
    libraryLocal: "Kayıtlar bu cihaz ve tarayıcıda saklanır. Tarayıcı verilerini temizlemek kayıtları siler; cihazlar arasında eşitlenmez.",
    libraryAll: "Tümü", libraryChords: "Akorlar", libraryProgressions: "Progresyonlar", libraryFilters: "Kayıt türü",
    libraryEmpty: "Henüz kayıt yok. Akor analizi bölümünden bir akoru veya progresyon bölümünden dizini kaydet.", libraryFilterEmpty: "Bu türde henüz kayıt yok.",
    libraryCapacity: (count, limit) => `${count} / ${limit} kayıt`, librarySteps: count => `${count} akor`, libraryChord: "Akor", libraryProgression: "Progresyon",
    saveChord: "Akoru kaydet", saveProgression: "Diziyi kaydet", libraryName: "Kayıt adı", libraryCancel: "Vazgeç", librarySave: "Kaydet",
    libraryRename: "Adını değiştir", libraryDelete: "Sil", undoLibraryDelete: "Silme işlemini geri al", libraryLoad: "Klavyeye yükle", libraryAppend: "Diziye ekle",
    librarySaveChord: "Akoru kaydet", librarySaveProgression: "Progresyonu kaydet", libraryRenameTitle: "Kayıt adını değiştir",
    librarySaved: name => `“${name}” kaydedildi. Üst menüdeki Kaydedilenler bölümünden açabilirsin.`, libraryRenamed: name => `Kayıt adı “${name}” oldu.`,
    libraryDeleted: name => `“${name}” silindi. Bu oturumda son silme işlemini geri alabilirsin.`, libraryRestored: "Silinen kayıt geri alındı.",
    libraryAppended: name => `“${name}” mevcut dizinin sonuna eklendi.`, libraryAction: (name, action) => `${name}: ${action}`,
    libraryErrors: { read: "Tarayıcı kayıt alanına erişilemiyor. Kayıt için bu siteye depolama izni ver.", format: "Mevcut kayıt verisi okunamıyor. Verinin üzerine yazılmadı.", write: "Kayıt saklanamadı. Tarayıcının depolama iznini ve boş alanını kontrol et.", space: "Kayıt alanı sınırına ulaşıldı. Eski bir kaydı silerek tekrar dene.", limit: "En fazla 100 kayıt saklayabilirsin. Önce bir kaydı sil.", duplicate: "Bu türde aynı adla bir kayıt var. Farklı bir ad yaz.", title: "1–80 karakterlik bir kayıt adı yaz.", missing: "Bu kayıt başka bir sekmede kaldırılmış olabilir. Liste güncellendi.", unavailable: "Bu kaydın akort veya akor yorumu yüklenemedi. Kayıt değiştirilmedi.", full: "Bu progresyon 16 akor sınırını aşıyor. Mevcut diziden birkaç akor kaldırıp tekrar dene." },
    tuningLabel: "GİTAR AKORDU", tuningOrder: "6. telden 1. tele", tuningHint: "Akort değişince seçili perdeler korunur; sesler yeniden hesaplanır.",
    tuningChanged: name => `Akort: ${name}. Seçili perde konumları korundu.`,
    exampleTuningHint: "Örnek şekiller ve diziler, aynı sesleri verecek şekilde seçilen akort için uyarlanır.",
    progressionEyebrow: "AKORLARI BİR ARAYA GETİR", progressionTitle: "Akor progresyonu", progressionIntro: "Klavyede bir akor oluştur, diziye ekle ve akorlar arasındaki ilişkileri keşfet.",
    currentChord: "KLAVYEDEKİ AKOR", addProgression: "Diziye ekle", clearProgression: "Diziyi temizle", progressionExamples: "Örnek dizi ekle:",
    progressionEmpty: "Henüz akor yok. Klavyeden ekle veya bir örnek diziyle başla.", possibleKeys: "Olası tonaliteler", inspectKey: "İncelenen tonalite", degreeSequence: "DERECE DİZİSİ",
    progressionContext: "Bu, majör ve minör tonaliteler arasında bir karşılaştırmadır. Ritim ve melodi olmadan tonalite kesinleşmez. Romen rakamları kök, akor niteliği ve yediliyi özetler; tam akor adı kartta kalır.",
    progressionSession: "Tekrar açmak için dizini kaydet. Kaydedilenler üst menüde bulunur; kaydedilmemiş çalışma sayfa yenilenince sıfırlanır.", progressionNeedChord: "Eklemek için klavyede bir akor oluştur. Alternatif akor adlarından seçtiğin yorum kaydedilir.",
    progressionReady: "Bu akorun adı ve perde konumları kaydedilir. Karttan klavyeye geri yükleyebilirsin.", progressionFull: "En fazla 16 akor ekleyebilirsin. Devam etmek için bir kartı kaldır.",
    progressionList: "Sıralı akorlar", keyResults: "Tonalite adayları", keyModes: {major:"majör", minor:"minör"}, keyAutomatic: "Otomatik · en güçlü aday",
    loadStep: "Klavyeye yükle", earlierStep: "Öne al", laterStep: "Sona al", removeStep: "Kaldır",
    stepAction: (number, name, action) => `${number}. akor, ${name}: ${action}`, progressionAdded: name => `${name} diziye eklendi.`, progressionLoaded: name => `${name} klavyeye yüklendi.`,
    progressionChanged: "Akor dizisi güncellendi.", progressionCleared: "Akor dizisi temizlendi.", progressionSingle: "Dereceleri görebilirsin; karşılaştırma için en az iki akor ekle.",
    keyCoverage: (name, fits, total) => `${name} · ${fits}/${total} akor uyumlu`, keyPartial: "Hiçbir aday bütün akorları açıklamıyor; dışarıdaki sesler kartlarda belirtiliyor.",
    keyAmbiguous: "Birden fazla aday aynı sırada. Tonal merkezi duyarak değerlendir.", keyFits: "Sesler tonalite içinde", harmonicFit: "Harmonik minör ile uyumlu", stepOutside: notes => `Tonalite dışında: ${notes}`,
    startsTonic: "Dizi tonik akoruyla başlıyor.", endsTonic: "Son akor tonik.", dominantTonic: (from, to) => `${from}–${to}. akor: dominant–tonik hareketi (V–I / V–i).`,
    twoFiveOne: (from, to) => `${from}–${to}. akor: ii–V–I tipi hareket.`, noKeyEvidence: "Belirgin bir tonik kapanışı yok. Sıralama, ses uyumuna ve akor köklerine dayanıyor.",
    eyebrow: "GİTAR ÇALIŞMA ALANI", title: "Her perde, yeni bir fikir.", intro: "24 perdeli gitar klavyesinde akorları bul; gamları, modları ve nota aralıklarını keşfet.",
    tuning: "STANDART AKORT", fretboard: "Gitar klavyesi", fretCount: "24 perde", showNotes: "Nota adları",
    accidentalLabel: "Nota yazımı", sharp: "Diyez", flat: "Bemol", boardRegion: "Gitar klavyesi, yatay kaydırılabilir",
    boardHint: "Bir perdeye tıkla. Açık tel için tel adına, susturmak için × işaretine dokun.",
    selected: "Seçili nota", open: "Açık tel", muted: "Susturulmuş", scrollHint: "24 perde için yatay kaydır",
    example: "Örnek şekil", openAll: "Telleri aç", clear: "Temizle", yourNotes: "Seçtiğin notalar",
    emptyTitle: "İlk notayla başla.", emptyCopy: "Klavyeden bir perde seç veya örnek şekli yükle.",
    pitchClasses: "BENZERSİZ NOTALAR", lowestNote: "EN PES NOTA",
    analysisTitle: "Akor analizi", intervalTitle: "KÖKE GÖRE NOTALAR VE ARALIKLAR", alternativesTitle: "OLASI ADLAR · İNCELEMEK İÇİN SEÇ", alternativesLabel: "Olası akor adları",
    chordViews: "Gösterilen yorum sayısı", chordOptionCount: (visible, total) => `${visible} / ${total} farklı yorum · kısa adlar önce`,
    chordOptionHint: "Bilinen akorlar önce, ardından ek seslerle açıklanan yorumlar. Her nota kümesi 4–6 farklı yorum vermeyebilir.",
    chordOmissions: degrees => `Eksik: ${degrees}`, chordKnown: "Bilinen", chordComposed: "Türetilen", chordFullName: name => `Tam ad: ${name}`,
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
    helpStrings: "Üstte 1. tel, altta 6. tel bulunur. Sağ üstten akort seç; tel adları ve perdeler güncellenir. Her telde aynı anda tek nota seçilir. Seçili perdeye tekrar tıklamak teli susturur.",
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
    pageTitle: "BFGchord | Chord, Scale & Progression Analysis", skip: "Skip to fretboard", version: "Song analysis", songPage: "Song analysis", sourceLink: "Source link",
    progressionLoopOn: "Loop on", progressionLoopOff: "Loop off", progressionLoopHint: "When on, the last chord returns to the first. Turning it off finishes the current pass.",
    progressionPlayback: "Sequence playback", playProgression: "Play sequence", stopProgression: "Stop sequence", progressionTempo: "Tempo (BPM)",
    progressionPlaybackHint: "Each chord lasts 4 beats. Loop repeats the sequence. Volume is shared with the guitar audio controls above.",
    progressionPlaybackReady: "Press Play sequence to hear the chords in order.", progressionPlaybackEmpty: "Add at least one chord to play a sequence.",
    progressionPlaybackPreparing: "Preparing sequence…", progressionPlaybackStopped: "Sequence stopped. Playing again starts from the first chord.", progressionPlaybackComplete: "Sequence complete.",
    progressionPlaybackCurrent: (index, total, name) => `Playing: ${index} / ${total} · ${name}`, progressionPlayingCard: "Playing",
    progressionPlaybackTiming: "Sequence playback was interrupted. You can start it again.", progressionTempoInvalid: "Tempo must be a whole number from 40 to 200.",
    audioControls: "Guitar audio", playAll: "Play all", audioStop: "Stop", audioMute: "Mute", audioUnmute: "Unmute", audioVolume: "Volume",
    audioVolumeValue: value => `${value}%`, audioVolumeSummary: value => `Volume · ${value}%`,
    audioHint: "Pick a fret to hear its note while sound is on. Play all sounds the selected strings together.",
    audioMutedHint: "Sound is muted. Press Unmute to listen.", audioZeroHint: "Volume is 0. Increase the volume to listen.",
    audioPreparing: "Preparing audio…", audioPlaying: count => `Playing ${count} ${count === 1 ? "string" : "strings"}.`,
    audioErrors: { unsupported: "Audio playback is unavailable in this browser. Try a current browser.", blocked: "Could not start audio. Press Play all again and check this tab’s browser sound permission." },
    savedLibrary: "Saved library", libraryEyebrow: "YOUR MUSIC NOTEBOOK", libraryTitle: "Saved chords and progressions", closeLibrary: "Close",
    libraryLocal: "Saved in this browser on this device. Clearing browser data removes your library; it does not sync between devices.",
    libraryAll: "All", libraryChords: "Chords", libraryProgressions: "Progressions", libraryFilters: "Saved item type",
    libraryEmpty: "Nothing saved yet. Save a chord from Chord analysis or a sequence from Chord progression.", libraryFilterEmpty: "No saved items of this type yet.",
    libraryCapacity: (count, limit) => `${count} / ${limit} saved`, librarySteps: count => `${count} chords`, libraryChord: "Chord", libraryProgression: "Progression",
    saveChord: "Save chord", saveProgression: "Save sequence", libraryName: "Name", libraryCancel: "Cancel", librarySave: "Save",
    libraryRename: "Rename", libraryDelete: "Delete", undoLibraryDelete: "Undo deletion", libraryLoad: "Load on fretboard", libraryAppend: "Add to sequence",
    librarySaveChord: "Save chord", librarySaveProgression: "Save progression", libraryRenameTitle: "Rename saved item",
    librarySaved: name => `“${name}” saved. Open it from Saved library in the header.`, libraryRenamed: name => `Renamed to “${name}”.`,
    libraryDeleted: name => `“${name}” deleted. You can undo the last deletion during this session.`, libraryRestored: "Deleted item restored.",
    libraryAppended: name => `“${name}” appended to the current sequence.`, libraryAction: (name, action) => `${name}: ${action}`,
    libraryErrors: { read: "Browser storage is unavailable. Allow storage for this site to save items.", format: "Existing saved data could not be read. It has not been overwritten.", write: "Could not save. Check browser storage permissions and available space.", space: "Storage limit reached. Delete an old item and try again.", limit: "You can keep up to 100 saved items. Delete one first.", duplicate: "An item of this type already has that name. Choose a different name.", title: "Enter a name with 1–80 characters.", missing: "This item may have been removed in another tab. The list has been refreshed.", unavailable: "The saved tuning or chord interpretation could not be restored. The item has not been changed.", full: "Adding this progression would exceed 16 chords. Remove some current steps and try again." },
    tuningLabel: "GUITAR TUNING", tuningOrder: "String 6 to string 1", tuningHint: "Changing tuning keeps the selected frets and recalculates their pitches.",
    tuningChanged: name => `Tuning: ${name}. Selected fret positions preserved.`,
    exampleTuningHint: "Example shapes and sequences adapt to the selected tuning while retaining the same pitches.",
    progressionEyebrow: "CONNECT YOUR CHORDS", progressionTitle: "Chord progression", progressionIntro: "Build a chord on the fretboard, add it to a sequence, and explore how the chords relate.",
    currentChord: "CURRENT FRETBOARD CHORD", addProgression: "Add to sequence", clearProgression: "Clear sequence", progressionExamples: "Append an example:",
    progressionEmpty: "No chords yet. Add one from the fretboard or start with an example.", possibleKeys: "Possible keys", inspectKey: "Inspected key", degreeSequence: "DEGREE SEQUENCE",
    progressionContext: "This compares major and minor keys. Rhythm and melody are needed to establish a key. Roman numerals summarize root, quality, and seventh; cards retain the full chord symbol.",
    progressionSession: "Save your sequence to reopen it from Saved library in the header. Unsaved work resets when the page reloads.", progressionNeedChord: "Build a chord on the fretboard to add it. Your selected alternative interpretation is saved.",
    progressionReady: "The chord interpretation and fret positions are saved together. Load them back from the card.", progressionFull: "You can add up to 16 chords. Remove a card to continue.",
    progressionList: "Ordered chords", keyResults: "Key candidates", keyModes: {major:"major", minor:"minor"}, keyAutomatic: "Automatic · strongest candidate",
    loadStep: "Load on fretboard", earlierStep: "Move earlier", laterStep: "Move later", removeStep: "Remove",
    stepAction: (number, name, action) => `Chord ${number}, ${name}: ${action}`, progressionAdded: name => `${name} added to the sequence.`, progressionLoaded: name => `${name} loaded on the fretboard.`,
    progressionChanged: "Chord sequence updated.", progressionCleared: "Chord sequence cleared.", progressionSingle: "Degrees are available; add at least two chords to compare keys.",
    keyCoverage: (name, fits, total) => `${name} · ${fits}/${total} chords fit`, keyPartial: "No candidate explains every chord; outside pitches are shown on each card.",
    keyAmbiguous: "Multiple candidates share the same rank. Assess the tonal centre by listening.", keyFits: "Pitches within key", harmonicFit: "Fits harmonic minor", stepOutside: notes => `Outside key: ${notes}`,
    startsTonic: "The sequence starts on the tonic chord.", endsTonic: "The last chord is the tonic.", dominantTonic: (from, to) => `Chords ${from}–${to}: dominant–tonic motion (V–I / V–i).`,
    twoFiveOne: (from, to) => `Chords ${from}–${to}: ii–V–I type motion.`, noKeyEvidence: "No clear tonic arrival. Ranking uses pitch fit and chord roots.",
    eyebrow: "GUITAR WORKSPACE", title: "Every fret, a new idea.", intro: "Find guitar chords on a 24-fret interactive fretboard. Explore scales, modes, notes, and intervals.",
    tuning: "STANDARD TUNING", fretboard: "Guitar fretboard", fretCount: "24 frets", showNotes: "Note names",
    accidentalLabel: "Note spelling", sharp: "Sharps", flat: "Flats", boardRegion: "Guitar fretboard, scroll horizontally",
    boardHint: "Pick a fret. Tap the string name for an open string, or × to mute it.",
    selected: "Selected note", open: "Open string", muted: "Muted", scrollHint: "Scroll horizontally for all 24 frets",
    example: "Try a shape", openAll: "Open all strings", clear: "Clear", yourNotes: "Your selected notes",
    emptyTitle: "Start with a single note.", emptyCopy: "Pick a fret on the board or try the example shape.",
    pitchClasses: "UNIQUE NOTES", lowestNote: "LOWEST NOTE",
    analysisTitle: "Chord analysis", intervalTitle: "NOTES AND INTERVALS FROM THE ROOT", alternativesTitle: "POSSIBLE NAMES · SELECT TO EXPLORE", alternativesLabel: "Possible chord names",
    chordViews: "Number of visible interpretations", chordOptionCount: (visible, total) => `${visible} / ${total} distinct interpretations · short names first`,
    chordOptionHint: "Known chords first, followed by composed interpretations with added tones. Some note sets have fewer than 4–6 distinct readings.",
    chordOmissions: degrees => `Omitted: ${degrees}`, chordKnown: "Known", chordComposed: "Composed", chordFullName: name => `Full name: ${name}`,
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
    helpStrings: "String 1 is at the top, string 6 at the bottom. Choose a tuning at the top right to update string labels and frets. Select one note per string. Pick a selected fret again to mute that string.",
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
  audioMuted: false, audioVolume: .5, audioError: null,
  tuningId: "standard",
  analysisChoice: null,
  currentChord: null, loadedInterpretation: null,
  chordViewLimit: 6,
  progression: [], progressionNextId: 1, progressionKey: null,
  progressionTempo: 90,
  progressionLoop: false,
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
  if (typeof saved?.audioMuted === "boolean") state.audioMuted = saved.audioMuted;
  if (typeof saved?.audioVolume === "number" && Number.isFinite(saved.audioVolume) && saved.audioVolume >= 0 && saved.audioVolume <= 1) state.audioVolume = saved.audioVolume;
  if (Number.isInteger(saved?.progressionTempo) && saved.progressionTempo >= 40 && saved.progressionTempo <= 200) state.progressionTempo = saved.progressionTempo;
  if (typeof saved?.progressionLoop === "boolean") state.progressionLoop = saved.progressionLoop;
  if (Tunings.some(tuning => tuning.id === saved?.tuningId)) state.tuningId = saved.tuningId;
} catch { /* Missing, blocked, or malformed storage: use the defaults. */ }

const elements = {
  progressionPlayback: document.querySelector("#progression-playback"), progressionPlay: document.querySelector("#progression-play"), progressionStop: document.querySelector("#progression-stop"),
  progressionMute: document.querySelector("#progression-mute"), progressionMuteLabel: document.querySelector("#progression-mute-label"), progressionTempo: document.querySelector("#progression-tempo"),
  progressionPlaybackStatus: document.querySelector("#progression-playback-status"),
  progressionLoop: document.querySelector("#progression-loop"),
  audioControls: document.querySelector("#audio-controls"), audioPlay: document.querySelector("#audio-play"), audioStop: document.querySelector("#audio-stop"),
  audioMute: document.querySelector("#audio-mute"), audioMuteLabel: document.querySelector("#audio-mute-label"), audioVolume: document.querySelector("#audio-volume"),
  audioVolumeOutput: document.querySelector("#audio-volume-output"), audioVolumeSummary: document.querySelector("#audio-volume-summary"),
  audioDisclosure: document.querySelector("#audio-volume-disclosure"), audioHint: document.querySelector("#audio-hint"), audioStatus: document.querySelector("#audio-status"),
  libraryToggle: document.querySelector("#library-toggle"), libraryPanel: document.querySelector("#saved-library"), libraryCount: document.querySelector("#library-count"),
  libraryFilters: document.querySelector("#library-filters"), libraryList: document.querySelector("#library-list"), libraryEmpty: document.querySelector("#library-empty"),
  libraryCapacity: document.querySelector("#library-capacity"), libraryNotice: document.querySelector("#library-notice"), libraryUndo: document.querySelector("#library-undo"),
  libraryDialog: document.querySelector("#library-dialog"), libraryForm: document.querySelector("#library-form"), libraryName: document.querySelector("#library-name"),
  libraryDialogTitle: document.querySelector("#library-dialog-title"), libraryPreview: document.querySelector("#library-dialog-preview"), libraryFormError: document.querySelector("#library-form-error"),
  saveChord: document.querySelector("#save-chord"), saveProgression: document.querySelector("#save-progression"),
  tuningSelect: document.querySelector("#tuning-select"), tuningNotes: document.querySelector("#tuning-notes"),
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
  alternativesCount: document.querySelector("#chord-alternatives-count"),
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
  scaleSearchStatus: document.querySelector("#board-scale-search-status"), scaleOptions: document.querySelector("#board-scale-options"),
  progressionCurrent: document.querySelector("#progression-current"), progressionAdd: document.querySelector("#progression-add"),
  progressionClear: document.querySelector("#progression-clear"), progressionHint: document.querySelector("#progression-add-hint"),
  progressionCount: document.querySelector("#progression-count"), progressionEmpty: document.querySelector("#progression-empty"),
  progressionList: document.querySelector("#progression-list"), progressionAnalysis: document.querySelector("#progression-analysis"),
  progressionKey: document.querySelector("#progression-key"), progressionSummary: document.querySelector("#progression-key-summary"),
  progressionKeys: document.querySelector("#progression-key-results"), progressionDegrees: document.querySelector("#progression-degrees"),
  progressionEvidence: document.querySelector("#progression-evidence")
};

// Access storage lazily: even the localStorage getter can throw in a restricted
// browser. A failed write must never be presented as a successful save.
const libraryStorage = { getItem: key => localStorage.getItem(key), setItem: (key, value) => localStorage.setItem(key, value) };
const library = { data: SavedLibrary.read(libraryStorage), open: false, filter: "all", message: null, deleted: null, pending: null };

const audioSupported = typeof (window.AudioContext ?? window.webkitAudioContext) === "function";
let audioState = { playing: false, preparing: false, voices: 0 };
const audioPlayer = GuitarAudio.createPlayer({ volume: state.audioVolume, muted: state.audioMuted, onState(status) {
  audioState = status;
  updateAudioControls();
} });
const sequencePlayer = ProgressionPlayback.createSequencer({ player: audioPlayer, loop: state.progressionLoop, onState() { updateAudioControls(); } });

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
    localStorage.setItem("bfgchord.preferences", JSON.stringify({ language: state.language, accidental: state.accidental, showNotes: state.showNotes, showScale: state.showScale, tuningId: state.tuningId, audioMuted: state.audioMuted, audioVolume: state.audioVolume, progressionTempo: state.progressionTempo, progressionLoop: state.progressionLoop }));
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
    const note = getNote(stringIndex, fret, state.accidental, state.tuningId);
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
    if (fret === 0) button.textContent = note.name;
    button.tabIndex = stringIndex === state.focus.stringIndex && fret === state.focus.fret ? 0 : -1;
  });
  // Only show a scrolling instruction where horizontal overflow actually exists.
  document.querySelector(".scroll-hint").hidden = elements.scroll.scrollWidth <= elements.scroll.clientWidth + 1;
  updateBoardScaleControls();
}

function updateSummary() {
  const summary = getSelectionSummary(state.selection, state.accidental, state.tuningId);
  elements.count.textContent = t("count", summary.notes.length);
  elements.empty.hidden = summary.notes.length > 0;
  elements.selectedNotes.hidden = summary.notes.length === 0;
  elements.clear.disabled = summary.notes.length === 0;
  const fragment = document.createDocumentFragment();
  // Reading a guitar shape conventionally goes from low E to high E.
  for (let index = Guitar.strings.length - 1; index >= 0; index--) {
    const note = getNote(index, state.selection[index], state.accidental, state.tuningId);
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
  updateAudioControls();
}

function updateAudioControls() {
  const percentage = Math.round(state.audioVolume * 100);
  elements.audioControls.setAttribute("aria-label", t("audioControls"));
  elements.audioPlay.disabled = !audioSupported || !state.selection.some(fret => fret !== null) || state.audioMuted || state.audioVolume === 0 || audioState.preparing;
  elements.audioStop.disabled = !audioState.playing && !audioState.preparing && !sequencePlayer.active();
  elements.audioMute.disabled = !audioSupported;
  elements.audioVolume.disabled = !audioSupported;
  elements.audioMute.setAttribute("aria-pressed", String(state.audioMuted));
  elements.audioMuteLabel.textContent = t(state.audioMuted ? "audioUnmute" : "audioMute");
  elements.audioVolume.value = percentage;
  elements.audioVolume.setAttribute("aria-valuetext", t("audioVolumeValue", percentage));
  elements.audioVolumeOutput.textContent = t("audioVolumeValue", percentage);
  elements.audioVolumeSummary.textContent = t("audioVolumeSummary", percentage);
  elements.audioHint.textContent = t(state.audioMuted ? "audioMutedHint" : state.audioVolume === 0 ? "audioZeroHint" : "audioHint");
  elements.audioStatus.textContent = !audioSupported ? t("audioErrors").unsupported : state.audioError ? t("audioErrors")[state.audioError] : audioState.preparing ? t("audioPreparing") : audioState.playing ? t("audioPlaying", audioState.voices) : "";
  updateProgressionPlayback();
}

async function playNotes(notes, replaceAll = false) {
  if (sequencePlayer.active()) sequencePlayer.stop();
  state.audioError = null;
  try { await audioPlayer.play(notes, { replaceAll }); }
  catch (error) { state.audioError = error.code === "unsupported" ? "unsupported" : "blocked"; }
  updateAudioControls();
}

function updateAnalysis(summary, scaleSearch = ScaleAnalyzer.search(summary.notes, {preferredRoot:summary.bass?.pitchClass ?? null})) {
  const analysis = ChordAnalyzer.getInterpretations(summary.notes, scaleSearch.matches, state.scaleChoice, state.accidental);
  // A card restores the exact interpretation saved with this fingering, even
  // when the scale filters have changed since it was captured.
  if (state.loadedInterpretation) analysis.candidates = [state.loadedInterpretation, ...analysis.candidates.filter(candidate => candidate.id !== state.loadedInterpretation.id)];
  const matched = analysis.candidates.length > 0;
  elements.analysisEmpty.hidden = matched;
  elements.analysisContent.hidden = !matched;
  elements.matchBadge.hidden = !matched;
  elements.alternatives.setAttribute("aria-label", t("alternativesLabel"));
  document.querySelector("#chord-view-controls").setAttribute("aria-label", t("chordViews"));
  document.querySelectorAll("[data-chord-limit]").forEach(button => button.setAttribute("aria-pressed", String(Number(button.dataset.chordLimit) === state.chordViewLimit)));
  if (!matched) {
    state.currentChord = null;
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
    updateProgression();
    return;
  }
  const candidate = analysis.candidates.find(chord => chord.id === state.analysisChoice) ?? analysis.candidates.find(chord => chord.id === analysis.primaryId) ?? analysis.candidates[0];
  state.analysisChoice = candidate.id;
  state.currentChord = candidate;
  elements.chordName.textContent = ChordAnalyzer.formatName(candidate, state.accidental, false);
  elements.chordQuality.textContent = candidate.template.names[state.language];
  elements.matchBadge.textContent = t(candidate.method === "derived" ? candidate.contextId ? "modeDerived" : "intervalDerived" : candidate.externalBass ? "slashMatch" : candidate.omitted.length ? "omittedMatch" : "exactMatch");
  elements.matchBadge.classList.toggle("is-derived", candidate.method === "derived");
  elements.derivation.hidden = candidate.method !== "derived";
  if (candidate.method === "derived") {
    elements.comparisonBase.textContent = t("comparisonBase", ChordAnalyzer.formatBaseName(candidate, state.accidental), candidate.comparison.shared, candidate.comparison.total);
    elements.addedTones.textContent = t("additionsLabel", candidate.additions.map(tone => tone.symbol).join(", "));
    elements.addedTones.hidden = candidate.additions.length === 0;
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
  const visible = analysis.candidates.slice(0, state.chordViewLimit);
  if (!visible.some(chord => chord.id === candidate.id)) { visible.pop(); visible.push(candidate); }
  const alternatives = document.createDocumentFragment();
  visible.forEach(chord => {
    const name = ChordAnalyzer.formatName(chord, state.accidental, false);
    const fullName = ChordAnalyzer.formatName(chord, state.accidental);
    const button = makeElement("button", "alternative-button");
    button.type = "button";
    button.dataset.candidate = chord.id;
    button.setAttribute("aria-pressed", String(chord.id === candidate.id));
    button.setAttribute("aria-label", t("chooseChord", fullName));
    button.title = t("chordFullName", fullName);
    button.append(makeElement("span", "alternative-name", name));
    button.append(makeElement("span", "alternative-kind", t(chord.method === "template" ? "chordKnown" : "chordComposed")));
    if (chord.omitted.length) button.append(makeElement("span", "alternative-omissions", t("chordOmissions", chord.omitted.map(tone => tone.symbol).join(", "))));
    alternatives.append(button);
  });
  elements.alternatives.replaceChildren(alternatives);
  elements.alternativesCount.textContent = t("chordOptionCount", visible.length, analysis.candidates.length);
  elements.alternativesSection.hidden = false;
  updateProgression();
}

const progressionLimit = 16;
const progressionExamples = Object.freeze({
  pop: [ [[0,1,0,2,3,null], "major"], [[3,0,0,0,2,3], "major"], [[0,1,2,2,0,null], "minor"], [[1,1,2,3,3,1], "major"] ],
  jazz: [ [[1,1,2,0,null,null], "minor7"], [[1,0,0,0,2,3], "dominant7"], [[0,0,0,2,3,null], "major7"] ],
  minor: [ [[0,1,2,2,0,null], "minor"], [[1,3,2,0,null,null], "minor"], [[0,0,1,2,2,0], "major"], [[0,1,2,2,0,null], "minor"] ]
});

function libraryMessage(key, ...args) {
  library.message = { key, args };
}

function renderSavedLibrary() {
  const { items, error } = library.data;
  elements.libraryCount.textContent = error ? "—" : items.length;
  elements.libraryToggle.setAttribute("aria-expanded", String(library.open));
  elements.libraryPanel.hidden = !library.open;
  if (!library.open) return;
  elements.libraryFilters.setAttribute("aria-label", t("libraryFilters"));
  elements.libraryList.setAttribute("aria-label", t("libraryTitle"));
  elements.libraryFilters.querySelectorAll("[data-library-filter]").forEach(button => button.setAttribute("aria-pressed", String(button.dataset.libraryFilter === library.filter)));
  elements.libraryCapacity.textContent = error ? "" : t("libraryCapacity", items.length, SavedLibrary.limit);
  elements.libraryNotice.textContent = error ? t("libraryErrors")[error] : library.message?.error ? t("libraryErrors")[library.message.error] : library.message ? t(library.message.key, ...library.message.args) : "";
  elements.libraryUndo.hidden = !library.deleted;
  const visible = items.filter(item => library.filter === "all" || item.kind === library.filter).sort((a, b) => b.updatedAt - a.updatedAt);
  elements.libraryEmpty.hidden = !!error || visible.length > 0;
  elements.libraryEmpty.textContent = t(items.length ? "libraryFilterEmpty" : "libraryEmpty");
  const cards = document.createDocumentFragment();
  visible.forEach(item => {
    const card = makeElement("li", "library-card");
    card.dataset.libraryId = item.id;
    const heading = makeElement("div", "library-card-heading");
    heading.append(makeElement("span", "quiet-tag", t(item.kind === "chord" ? "libraryChord" : "libraryProgression")), makeElement("h3", "", item.title));
    const symbols = item.steps.map(step => step.label).join(" → ");
    const tunings = [...new Set(item.steps.map(step => Tunings.find(tuning => tuning.id === step.tuningId)?.names[state.language] ?? step.tuningId))];
    const details = [item.kind === "progression" ? t("librarySteps", item.steps.length) : "", tunings.join(" / ")].filter(Boolean).join(" · ");
    const actions = makeElement("div", "library-card-actions");
    [["load", item.kind === "chord" ? "libraryLoad" : "libraryAppend"], ["rename", "libraryRename"], ["delete", "libraryDelete"]].forEach(([action, label]) => {
      const button = makeElement("button", `button ${action === "load" ? "button-secondary" : "button-quiet"}`, t(label));
      button.type = "button";
      button.dataset.libraryAction = action;
      button.setAttribute("aria-label", t("libraryAction", item.title, t(label)));
      actions.append(button);
    });
    card.append(heading, makeElement("p", "library-symbols", symbols), makeElement("p", "library-details", details));
    if (item.source) {
      card.append(makeElement("p", "library-details", item.source.file));
      if (item.source.url) {
        const link = makeElement("a", "library-source-link", t("sourceLink"));
        link.href = item.source.url; link.target = "_blank"; link.rel = "noopener noreferrer";
        card.append(link);
      }
    }
    card.append(actions);
    cards.append(card);
  });
  elements.libraryList.replaceChildren(cards);
}

function setLibraryOpen(open, focus = false) {
  library.open = open;
  if (open) library.data = SavedLibrary.read(libraryStorage);
  renderSavedLibrary();
  if (focus) {
    const target = open ? document.querySelector("#library-title") : elements.libraryToggle;
    target.focus({ preventScroll: true });
    if (open) elements.libraryPanel.scrollIntoView({ block: "start" });
  }
}

function showLibraryError(error, inDialog = false) {
  const code = Object.hasOwn(t("libraryErrors"), error.code) ? error.code : "unavailable";
  library.data = SavedLibrary.read(libraryStorage);
  // Error text is translated at display time, including after a language switch.
  library.message = { error: code };
  renderSavedLibrary();
  if (inDialog) {
    elements.libraryFormError.textContent = t("libraryErrors")[code];
    elements.libraryName.setAttribute("aria-invalid", "true");
    elements.libraryName.focus();
  } else {
    elements.libraryNotice.textContent = t("libraryErrors")[code];
    elements.status.textContent = t("libraryErrors")[code];
  }
}

function openLibraryDialog(kind, existing = null) {
  let steps;
  if (existing) steps = existing.steps;
  else if (kind === "chord" && state.currentChord) steps = [captureChordSnapshot(state.selection, state.currentChord, state.tuningId, state.accidental)];
  else if (kind === "progression" && state.progression.length) steps = state.progression.map(entry => captureChordSnapshot(entry.selection, entry.chord, entry.tuningId, state.accidental));
  else return;
  library.pending = existing ? { id: existing.id } : { kind, steps, keyId: kind === "progression" ? state.progressionKey : null };
  elements.libraryDialogTitle.textContent = t(existing ? "libraryRenameTitle" : kind === "chord" ? "librarySaveChord" : "librarySaveProgression");
  elements.libraryPreview.textContent = steps.map(step => step.label).join(" → ");
  elements.libraryName.value = existing?.title ?? steps.map(step => step.label).join(" – ").slice(0, 80);
  elements.libraryFormError.textContent = "";
  elements.libraryName.removeAttribute("aria-invalid");
  elements.libraryDialog.showModal();
  elements.libraryName.focus();
  elements.libraryName.select();
}

function loadLibraryItem(item) {
  if (item.kind === "progression" && state.progression.length + item.steps.length > progressionLimit) throw new SavedLibrary.LibraryError("full");
  // Decode every step before changing anything: an unavailable reading must
  // not leave a partially restored sequence or silently become another chord.
  const restored = item.steps.map(restoreChordSnapshot);
  if (item.kind === "chord") {
    const entry = restored[0];
    state.tuningId = entry.tuningId;
    state.accidental = item.steps[0].accidental;
    savePreferences();
    updateLanguage();
    setSelection(entry.selection, t("progressionLoaded", item.steps[0].label), entry.chord);
    setLibraryOpen(false);
    elements.board.querySelector("[tabindex='0']").focus({ preventScroll: true });
    elements.scroll.scrollIntoView({ block: "center" });
  } else {
    sequencePlayer.stop({ reset: true });
    if (!state.progression.length) state.progressionKey = item.keyId;
    state.progression.push(...restored.map(entry => ({ ...entry, id: state.progressionNextId++ })));
    updateProgression();
    setLibraryOpen(false);
    // Follow the restored sequence without requiring a current fretboard chord.
    elements.progressionList.querySelector("button")?.focus({ preventScroll: true });
    document.querySelector("#progression").scrollIntoView({ block: "start" });
    elements.status.textContent = t("libraryAppended", item.title);
  }
}

function progressionEntry(selection, chord) {
  return { id: state.progressionNextId++, selection: [...selection], chord, tuningId: state.tuningId,
    pitchClasses: getSelectionSummary(selection, state.accidental, state.tuningId).pitchClasses };
}

function keyName(key) {
  return `${ChordAnalyzer.getPitchName(key.root, state.accidental)} ${t("keyModes")[key.mode]}`;
}

function updateProgressionPlayback() {
  const playback = sequencePlayer.status();
  const active = sequencePlayer.active();
  elements.progressionPlayback.setAttribute("aria-label", t("progressionPlayback"));
  elements.progressionPlay.disabled = !audioSupported || !state.progression.length || state.audioMuted || state.audioVolume === 0 || active;
  elements.progressionStop.disabled = !active;
  elements.progressionLoop.disabled = !audioSupported;
  elements.progressionLoop.setAttribute("aria-pressed", String(state.progressionLoop));
  elements.progressionLoop.textContent = t(state.progressionLoop ? "progressionLoopOn" : "progressionLoopOff");
  elements.progressionLoop.title = t("progressionLoopHint");
  elements.progressionMute.disabled = !audioSupported;
  elements.progressionMute.setAttribute("aria-pressed", String(state.audioMuted));
  elements.progressionMuteLabel.textContent = t(state.audioMuted ? "audioUnmute" : "audioMute");
  if (document.activeElement !== elements.progressionTempo) elements.progressionTempo.value = state.progressionTempo;
  const entry = state.progression.find(item => item.id === playback.stepId);
  let message = t(state.progression.length ? "progressionPlaybackReady" : "progressionPlaybackEmpty");
  if (!audioSupported) message = t("audioErrors").unsupported;
  else if (state.audioMuted) message = t("audioMutedHint");
  else if (state.audioVolume === 0) message = t("audioZeroHint");
  else if (playback.state === "error") message = playback.error === "timing" ? t("progressionPlaybackTiming") : t("audioErrors")[playback.error] ?? t("audioErrors").blocked;
  else if (playback.state === "preparing") message = t("progressionPlaybackPreparing");
  else if (playback.state === "playing" && entry) message = t("progressionPlaybackCurrent", playback.index + 1, playback.total, ChordAnalyzer.formatName(entry.chord, state.accidental));
  else if (playback.state === "complete") message = t("progressionPlaybackComplete");
  else if (playback.state === "stopped") message = t("progressionPlaybackStopped");
  elements.progressionPlaybackStatus.textContent = message;
  elements.progressionList.querySelectorAll("[data-step]").forEach(card => {
    const playing = playback.state === "playing" && Number(card.dataset.step) === playback.stepId;
    card.classList.toggle("is-playing", playing);
    if (playing) card.setAttribute("aria-current", "step");
    else card.removeAttribute("aria-current");
    card.querySelector(".progression-playing-label").hidden = !playing;
  });
}

function updateProgression() {
  const entries = state.progression;
  elements.saveChord.disabled = !state.currentChord;
  elements.saveProgression.disabled = entries.length === 0;
  const full = entries.length >= progressionLimit;
  elements.progressionCurrent.textContent = state.currentChord ? ChordAnalyzer.formatName(state.currentChord, state.accidental) : "—";
  elements.progressionAdd.disabled = !state.currentChord || full;
  elements.progressionClear.disabled = !entries.length;
  elements.progressionCount.textContent = `${entries.length} / ${progressionLimit}`;
  elements.progressionHint.textContent = t(full ? "progressionFull" : state.currentChord ? "progressionReady" : "progressionNeedChord");
  elements.progressionEmpty.hidden = entries.length > 0;
  elements.progressionAnalysis.hidden = entries.length === 0;
  elements.progressionList.setAttribute("aria-label", t("progressionList"));
  elements.progressionKeys.setAttribute("aria-label", t("keyResults"));
  document.querySelectorAll("[data-progression]").forEach(button => {
    button.disabled = entries.length + progressionExamples[button.dataset.progression].length > progressionLimit;
  });
  const analysis = ProgressionAnalyzer.analyze(entries.map(entry => ({ root: entry.chord.root, tones: entry.chord.template.tones, pitchClasses: entry.pitchClasses })));
  const chosen = analysis.candidates.find(key => key.id === state.progressionKey) ?? analysis.candidates[0];
  const options = document.createDocumentFragment();
  const automatic = makeElement("option", "", t("keyAutomatic"));
  automatic.value = "";
  options.append(automatic);
  ProgressionAnalyzer.keys.forEach(key => {
    const option = makeElement("option", "", keyName(key));
    option.value = key.id;
    options.append(option);
  });
  elements.progressionKey.replaceChildren(options);
  elements.progressionKey.value = state.progressionKey ?? "";
  const cards = document.createDocumentFragment();
  entries.forEach((entry, index) => {
    const name = ChordAnalyzer.formatName(entry.chord, state.accidental);
    const step = chosen.steps[index];
    const card = makeElement("li", "progression-card");
    card.classList.toggle("has-outside", step.outside.length > 0);
    card.dataset.step = entry.id;
    const heading = makeElement("div", "progression-card-heading");
    heading.append(makeElement("span", "progression-index", index + 1), makeElement("strong", "progression-chord", name), makeElement("span", "progression-roman", step.roman));
    const fit = step.outside.length ? t("stepOutside", step.outside.map(pitch => ChordAnalyzer.getPitchName(pitch, state.accidental)).join(" · ")) : t(step.variant === "harmonicMinor" ? "harmonicFit" : "keyFits");
    const actions = makeElement("div", "progression-card-actions");
    [ ["load", "loadStep"], ["earlier", "earlierStep"], ["later", "laterStep"], ["remove", "removeStep"] ].forEach(([action, label]) => {
      const button = makeElement("button", "", t(label));
      button.type = "button";
      button.dataset.stepAction = action;
      button.setAttribute("aria-label", t("stepAction", index + 1, name, t(label)));
      button.disabled = action === "earlier" && index === 0 || action === "later" && index === entries.length - 1;
      actions.append(button);
    });
    const playingLabel = makeElement("span", "progression-playing-label", t("progressionPlayingCard"));
    playingLabel.hidden = true;
    card.append(heading, playingLabel, makeElement("p", "progression-tuning", getTuning(entry.tuningId).names[state.language]), makeElement("p", "progression-fit", fit), actions);
    cards.append(card);
  });
  elements.progressionList.replaceChildren(cards);
  updateProgressionPlayback();
  elements.progressionKeys.replaceChildren();
  elements.progressionEvidence.replaceChildren();
  elements.progressionDegrees.textContent = "";
  elements.progressionSummary.textContent = "";
  if (!chosen) return;
  elements.progressionDegrees.textContent = chosen.steps.map(step => step.roman).join(" · ");
  let summary = t("keyCoverage", keyName(chosen), chosen.fitCount, entries.length);
  if (entries.length < 2) summary += ` · ${t("progressionSingle")}`;
  else if (analysis.candidates[0].fitCount < entries.length) summary += ` · ${t("keyPartial")}`;
  else if (!state.progressionKey && analysis.candidates[0].score === analysis.candidates[1].score && analysis.candidates[0].fitCount === analysis.candidates[1].fitCount) summary += ` · ${t("keyAmbiguous")}`;
  elements.progressionSummary.textContent = summary;
  const visible = analysis.candidates.slice(0, 6);
  if (!visible.some(key => key.id === chosen.id)) visible.splice(5, 1, chosen);
  visible.forEach(key => {
    const button = makeElement("button", "progression-key-result");
    button.type = "button";
    button.dataset.key = key.id;
    button.setAttribute("aria-pressed", String(key.id === chosen.id));
    button.append(makeElement("span", "", keyName(key)), makeElement("small", "", `${key.fitCount} / ${entries.length}`));
    button.setAttribute("aria-label", t("keyCoverage", keyName(key), key.fitCount, entries.length));
    elements.progressionKeys.append(button);
  });
  chosen.evidence.forEach(item => elements.progressionEvidence.append(makeElement("li", "", t(item.type, item.from + 1, item.to + 1))));
  if (!chosen.evidence.length) elements.progressionEvidence.append(makeElement("li", "", t("noKeyEvidence")));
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
    state.loadedInterpretation = null;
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
  state.loadedInterpretation = null;
  state.showScale = true;
  savePreferences();
  updateSummary();
  announce(t("updated"));
}

function updateTuningControls() {
  const options = document.createDocumentFragment();
  Tunings.forEach(tuning => {
    const option = makeElement("option", "", tuning.names[state.language]);
    option.value = tuning.id;
    options.append(option);
  });
  elements.tuningSelect.replaceChildren(options);
  elements.tuningSelect.value = state.tuningId;
  const openNotes = getTuning(state.tuningId).midi.map(midi => Guitar.noteNames[state.accidental][midi % 12]).reverse();
  elements.tuningNotes.textContent = openNotes.join(" · ");
  elements.tuningNotes.setAttribute("aria-label", `${t("tuningOrder")}: ${openNotes.join(", ")}`);
}

function changeTuning(id) {
  getTuning(id);
  if (sequencePlayer.active()) sequencePlayer.stop();
  audioPlayer.stop();
  state.audioError = null;
  state.tuningId = id;
  state.analysisChoice = null;
  state.loadedInterpretation = null;
  state.scaleChoice = null;
  state.showAllScales = false;
  savePreferences();
  render();
  announce(t("tuningChanged", getTuning(id).names[state.language]));
}

function updateLanguage() {
  document.documentElement.lang = state.language;
  document.title = t("pageTitle");
  document.querySelector("#song-page-link").setAttribute("aria-label", t("songPage"));
  document.querySelector("#song-page-link").title = t("songPage");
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
  updateTuningControls();
  updateScaleControls();
  renderSavedLibrary();
  updateAudioControls();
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

function setSelection(selection, message, interpretation = null) {
  if (sequencePlayer.active()) sequencePlayer.stop();
  audioPlayer.stop();
  state.audioError = null;
  state.selection = [...selection];
  state.loadedInterpretation = interpretation;
  state.analysisChoice = interpretation?.id ?? null;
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
  if (sequencePlayer.active()) sequencePlayer.stop();
  const nextFret = fret !== null && state.selection[stringIndex] === fret ? null : fret;
  state.selection = withStringFret(state.selection, stringIndex, nextFret);
  state.loadedInterpretation = null;
  state.analysisChoice = null;
  state.scaleChoice = null;
  state.showAllScales = false;
  state.focus = { stringIndex, fret };
  updateBoard();
  updateSummary();
  announce(t("changed", Guitar.strings[stringIndex].number, getNote(stringIndex, nextFret, state.accidental, state.tuningId)?.label));
  if (nextFret === null) audioPlayer.stopString(stringIndex + 1);
  else playNotes([getNote(stringIndex, nextFret, state.accidental, state.tuningId)]);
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
  setSelection(adaptStandardShape(exampleShapes.em, state.tuningId), t("exampleLoaded"));
});
document.querySelector("#open-strings").addEventListener("click", () => {
  setSelection(Guitar.strings.map(() => 0), t("opened"));
});
elements.clear.addEventListener("click", () => {
  setSelection(createSelection(), t("cleared"));
});
document.querySelectorAll("[data-example]").forEach(button => {
  button.addEventListener("click", () => setSelection(adaptStandardShape(exampleShapes[button.dataset.example], state.tuningId), t("exampleLoaded")));
});
elements.alternatives.addEventListener("click", event => {
  const button = event.target.closest("button[data-candidate]");
  if (!button) return;
  state.analysisChoice = button.dataset.candidate;
  if (state.loadedInterpretation?.id !== state.analysisChoice) state.loadedInterpretation = null;
  updateAnalysis(getSelectionSummary(state.selection, state.accidental, state.tuningId));
  // Re-rendering must keep the selected interpretation reachable by keyboard.
  elements.alternatives.querySelector(`[data-candidate="${state.analysisChoice}"]`).focus({ preventScroll: true });
  announce(t("updated"));
});
document.querySelectorAll("[data-chord-limit]").forEach(button => {
  button.addEventListener("click", () => {
    state.chordViewLimit = Number(button.dataset.chordLimit);
    updateAnalysis(getSelectionSummary(state.selection, state.accidental, state.tuningId));
  });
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
    state.loadedInterpretation = null;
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
elements.tuningSelect.addEventListener("change", () => changeTuning(elements.tuningSelect.value));

elements.audioPlay.addEventListener("click", () => playNotes(getSelectedNotes(state.selection, state.accidental, state.tuningId), true));
elements.audioStop.addEventListener("click", () => {
  state.audioError = null;
  if (sequencePlayer.active()) sequencePlayer.stop();
  audioPlayer.stop();
});
[elements.audioMute, elements.progressionMute].forEach(button => button.addEventListener("click", () => {
  state.audioMuted = !state.audioMuted;
  state.audioError = null;
  if (state.audioMuted && sequencePlayer.active()) sequencePlayer.stop();
  audioPlayer.setMuted(state.audioMuted);
  savePreferences();
}));
elements.audioVolume.addEventListener("input", () => {
  state.audioVolume = Number(elements.audioVolume.value) / 100;
  state.audioError = null;
  if (state.audioVolume === 0 && sequencePlayer.active()) sequencePlayer.stop();
  audioPlayer.setVolume(state.audioVolume);
});
elements.audioVolume.addEventListener("change", savePreferences);
elements.audioDisclosure.addEventListener("keydown", event => {
  if (event.key === "Escape") {
    elements.audioDisclosure.open = false;
    elements.audioVolumeSummary.focus();
  }
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { if (sequencePlayer.active()) sequencePlayer.stop(); audioPlayer.stop(); }
});
window.addEventListener("pagehide", () => { sequencePlayer.stop({ reset: true }); audioPlayer.dispose(); });

elements.progressionPlay.addEventListener("click", () => {
  state.audioError = null;
  sequencePlayer.start(getProgressionPlaybackSteps(state.progression, state.accidental), state.progressionTempo);
});
elements.progressionStop.addEventListener("click", () => sequencePlayer.stop());
elements.progressionLoop.addEventListener("click", () => {
  state.progressionLoop = !state.progressionLoop;
  sequencePlayer.setLoop(state.progressionLoop);
  savePreferences();
});
elements.progressionTempo.addEventListener("change", () => {
  const value = Number(elements.progressionTempo.value);
  if (!Number.isInteger(value) || value < 40 || value > 200) {
    elements.progressionTempo.value = state.progressionTempo;
    elements.status.textContent = t("progressionTempoInvalid");
    return;
  }
  sequencePlayer.stop({ reset: true });
  state.progressionTempo = value;
  savePreferences();
  updateProgressionPlayback();
});

elements.libraryToggle.addEventListener("click", () => setLibraryOpen(!library.open, true));
document.querySelector("#library-close").addEventListener("click", () => setLibraryOpen(false, true));
elements.libraryFilters.addEventListener("click", event => {
  const button = event.target.closest("[data-library-filter]");
  if (!button) return;
  library.filter = button.dataset.libraryFilter;
  renderSavedLibrary();
});
elements.saveChord.addEventListener("click", () => openLibraryDialog("chord"));
elements.saveProgression.addEventListener("click", () => openLibraryDialog("progression"));
document.querySelector("#library-cancel").addEventListener("click", () => elements.libraryDialog.close());
elements.libraryDialog.addEventListener("close", () => { library.pending = null; });
elements.libraryName.addEventListener("input", () => {
  elements.libraryFormError.textContent = "";
  elements.libraryName.removeAttribute("aria-invalid");
});
elements.libraryForm.addEventListener("submit", event => {
  event.preventDefault();
  const pending = library.pending;
  if (!pending) return;
  const title = elements.libraryName.value.trim();
  try {
    if (!title) throw new SavedLibrary.LibraryError("title");
    if (pending.id) library.data = SavedLibrary.rename(libraryStorage, pending.id, title);
    else {
      const now = Date.now();
      const id = `saved-${now.toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
      library.data = SavedLibrary.add(libraryStorage, { ...pending, id, title, createdAt: now, updatedAt: now });
    }
    libraryMessage(pending.id ? "libraryRenamed" : "librarySaved", title);
    library.filter = pending.kind ?? library.filter;
    elements.libraryDialog.close();
    setLibraryOpen(true, true);
    elements.status.textContent = t(library.message.key, ...library.message.args);
  } catch (error) { showLibraryError(error, true); }
});
elements.libraryList.addEventListener("click", event => {
  const button = event.target.closest("[data-library-action]");
  if (!button) return;
  const id = button.closest("[data-library-id]").dataset.libraryId;
  // Another tab may have renamed or removed this item since the list rendered.
  library.data = SavedLibrary.read(libraryStorage);
  const item = library.data.items.find(entry => entry.id === id);
  try {
    if (!item) throw new SavedLibrary.LibraryError(library.data.error ?? "missing");
    if (button.dataset.libraryAction === "load") loadLibraryItem(item);
    else if (button.dataset.libraryAction === "rename") openLibraryDialog(item.kind, item);
    else {
      const result = SavedLibrary.remove(libraryStorage, id);
      library.deleted = result.removed;
      library.data = result;
      libraryMessage("libraryDeleted", item.title);
      renderSavedLibrary();
      elements.libraryUndo.focus({ preventScroll: true });
    }
  } catch (error) { showLibraryError(error); }
});
elements.libraryUndo.addEventListener("click", () => {
  if (!library.deleted) return;
  try {
    library.data = SavedLibrary.add(libraryStorage, library.deleted);
    library.filter = library.deleted.kind;
    library.deleted = null;
    libraryMessage("libraryRestored");
    renderSavedLibrary();
    elements.libraryToggle.focus({ preventScroll: true });
  } catch (error) { showLibraryError(error); }
});
window.addEventListener("storage", event => {
  if (event.key !== SavedLibrary.key && event.key !== null) return;
  library.data = SavedLibrary.read(libraryStorage);
  library.message = null;
  renderSavedLibrary();
});

elements.progressionAdd.addEventListener("click", () => {
  if (!state.currentChord || state.progression.length >= progressionLimit) return;
  const entry = progressionEntry(state.selection, state.currentChord);
  sequencePlayer.stop({ reset: true });
  state.progression.push(entry);
  updateProgression();
  elements.status.textContent = t("progressionAdded", ChordAnalyzer.formatName(entry.chord, state.accidental));
});
elements.progressionClear.addEventListener("click", () => {
  sequencePlayer.stop({ reset: true });
  state.progression = [];
  state.progressionKey = null;
  updateProgression();
  elements.status.textContent = t("progressionCleared");
});
document.querySelectorAll("[data-progression]").forEach(button => {
  button.addEventListener("click", () => {
    const example = progressionExamples[button.dataset.progression];
    if (state.progression.length + example.length > progressionLimit) return;
    const entries = example.map(([standardSelection, templateId]) => {
      const selection = adaptStandardShape(standardSelection, state.tuningId);
      const result = ChordAnalyzer.analyze(getSelectedNotes(selection, state.accidental, state.tuningId));
      const chord = result.candidates.find(candidate => candidate.template.id === templateId);
      return progressionEntry(selection, chord);
    });
    sequencePlayer.stop({ reset: true });
    state.progression.push(...entries);
    updateProgression();
    elements.status.textContent = t("progressionChanged");
  });
});
elements.progressionList.addEventListener("click", event => {
  const button = event.target.closest("[data-step-action]");
  if (!button) return;
  const id = Number(button.closest("[data-step]").dataset.step);
  const index = state.progression.findIndex(entry => entry.id === id);
  if (index < 0) return;
  const entry = state.progression[index];
  const action = button.dataset.stepAction;
  if (action === "load") {
    state.tuningId = entry.tuningId;
    savePreferences();
    updateTuningControls();
    setSelection(entry.selection, t("progressionLoaded", ChordAnalyzer.formatName(entry.chord, state.accidental)), entry.chord);
    elements.board.querySelector(`[data-string="${state.focus.stringIndex}"][data-fret="${state.focus.fret === null ? "mute" : state.focus.fret}"]`).focus({ preventScroll: true });
    elements.scroll.scrollIntoView({ block: "center" });
    return;
  }
  sequencePlayer.stop({ reset: true });
  if (action === "remove") state.progression.splice(index, 1);
  else {
    const next = index + (action === "earlier" ? -1 : 1);
    if (next < 0 || next >= state.progression.length) return;
    [state.progression[index], state.progression[next]] = [state.progression[next], state.progression[index]];
  }
  updateProgression();
  // Rebuilding cards must not drop keyboard users back to the document body.
  const focusEntry = state.progression.find(item => item.id === id) ?? state.progression[Math.min(index, state.progression.length - 1)];
  const nextAction = action === "remove" ? "remove" : "load";
  const focusButton = focusEntry ? elements.progressionList.querySelector(`[data-step="${focusEntry.id}"] [data-step-action="${nextAction}"]`) : elements.progressionAdd.disabled ? document.querySelector("[data-progression]") : elements.progressionAdd;
  focusButton.focus({ preventScroll: true });
  elements.status.textContent = t("progressionChanged");
});
elements.progressionKey.addEventListener("change", () => {
  state.progressionKey = elements.progressionKey.value || null;
  updateProgression();
});
elements.progressionKeys.addEventListener("click", event => {
  const button = event.target.closest("[data-key]");
  if (!button) return;
  state.progressionKey = button.dataset.key;
  updateProgression();
  elements.progressionKeys.querySelector(`[data-key="${state.progressionKey}"]`).focus({ preventScroll: true });
});

window.addEventListener("resize", updateBoard);
window.addEventListener("pageshow", () => { library.data = SavedLibrary.read(libraryStorage); renderSavedLibrary(); });
window.visualViewport?.addEventListener("resize", () => {
  if (state.scaleMenuOpen) positionScaleMenu();
});

buildFretboard();
render();
if (location.hash === "#saved-library") setLibraryOpen(true, false);
