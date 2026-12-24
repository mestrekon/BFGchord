# BFGchord

**An interactive guitar workspace for exploring notes, shapes, and music theory.**

**Website:** [mestrekon.github.io/BFGchord](https://mestrekon.github.io/BFGchord/)

BFGchord is a personal learning and portfolio project built with HTML, CSS, and vanilla JavaScript. It brings together an interest in music and a background in Data Science and Analytics. The long-term goal is an integrated music analysis tool; this release connects explainable chord recognition, scale and mode exploration, and ordered chord progressions.

**Current release: v0.6U — Local recording analysis.** The music-note icon beside the brand opens a separate song-analysis page. Choose an audio file, inspect experimental time-stamped chord estimates, correct them, and save individual chords or selected sections to the existing library. Spotify/YouTube Music/YouTube URLs are optional reference metadata; audio is never fetched from them.

## Features

- A separate recording-analysis page with a header navigation icon, Turkish/English interface, and shared saved library.
- Local file decoding and worker-based FFT/chroma analysis for ten basic chord types in all 12 roots, with approximate segment times and explicit silence/uncertain states.
- Editable roots and chord types, paginated results, single-chord saving, and selected progressions of up to 16 steps.
- Optional canonical Spotify/YouTube references and filenames stored with saved entries; no audio files, PCM, service credentials, or remote-song downloads.
- Ordered progression playback with tempo, current-card highlighting, shared mute/volume, and independent sequence Stop.
- Optional loop playback, live on/off switching, keyboard-accessible pressed state, and a remembered browser preference.
- Saved mixed-tuning sequences play their actual fretted pitches without replacing the working fretboard.
- Note playback for all 24 frets and open strings across all eight tunings, using the actual selected MIDI pitches.
- **Play all** strums selected strings low to high, including doublings and sparse shapes; analysis never adds unplayed chord tones to playback.
- Mute, Stop, collapsible keyboard-accessible volume controls, and persisted sound preferences.
- Browser-generated guitar-like plucks with no audio-file downloads, external audio libraries, or microphone access.
- A named browser-local library for up to 100 chords and progressions, available from the header.
- Load saved chords, append saved progressions, rename entries, and undo the last deletion during the current session.
- Saved mixed-tuning sequences preserve their order, individual interpretations, and inspected progression key.
- Four/six-card chord interpretation view at the top of the chord panel, sorted by concise names within known and composed groups.
- Root/interval-role deduplication, visible omitted tones, and full symbols in accessible labels and tooltips; interpretation counts are never padded.

- Eight selectable tunings in the top-right header: Standard, Drop D, Double Drop D, DADGAD, Open D, Open G, half step down, and whole step down.
- An ordered progression of up to 16 chords, preserving each selected chord interpretation, six-string fingering, and tuning.
- Add, reorder, remove, clear, and recall progression steps without changing saved cards when editing the fretboard.
- Major/minor key comparisons, simplified Roman numerals, outside pitches, and dominant–tonic / ii–V–I evidence.
- Automatic key ranking, six visible alternatives, and a selector for inspecting any of the 24 keys.
- Appendable example progressions: C–G–Am–F, Dm7–G7–Cmaj7, and Am–Dm–E–Am.

- Six strings and all 24 frets in every supported tuning; standard E2–A2–D3–G3–B3–E4 is the default.
- One selected note per string, including open and muted strings.
- Live note names, octave numbers, unique pitch classes, and the lowest selected pitch.
- Recognition across 40 chord templates: major, minor, diminished, augmented, suspended, added-tone, sixth, seventh, ninth, eleventh, thirteenth, and selected altered dominant chords.
- A second interpretation stage for unsupported combinations, with the comparison chord, matched base tones, added intervals, omissions, and supporting mode shown explicitly.
- 28 scale/mode patterns in all 12 tonics: 336 rooted collections, with tonic/family filters, parent-scale relationships, interval formulas, and fretboard highlighting.
- Bright green mode rings on the interactive fretboard, with thicker tonic rings, a board-level mode selector, and pinned modes that stay visible while building chords.
- Separate exact-containment and nearby-scale results; outside pitches are identified explicitly.
- Scale browsing without a note selection, plus a regression preset for `Em(add9,♯11)`.
- Selectable alternative interpretations with root-relative notes and intervals.
- Inversions and slash chords, including a separate non-chord bass.
- Explicit omitted-tone labels for supported guitar voicings.
- Chord-aware spelling, including E♯ in C♯ major and B♭♭ in Cdim7.
- Sharp / flat display, with note-name visibility controls.
- Example shapes for Em, C, Am7, Cmaj7, C/E, C13, C/F♯, Cdim7, and Em(add9,♯11); open-all and clear actions.
- Turkish and English interfaces, including accessible control labels.
- Responsive dark interface with a horizontally scrollable fretboard and sticky string controls.
- Keyboard navigation, visible focus indicators, screen-reader announcements, and reduced-motion support.
- No frameworks, runtime dependencies, build step, backend, or database.

All music processing takes place in the browser. Display preferences (language, accidentals, note-name visibility, scale-overlay visibility), tuning, mute/volume settings, and explicitly saved library entries use local storage. The working fretboard, unsaved sequence, and scale filters reset when the page reloads; saved entries remain available from the header. The musical workspace continues working when storage is unavailable, and saving reports a failure instead of claiming success.

## Run locally

Open `index.html` directly in a modern browser. Alternatively, open this folder in VS Code and use its Live Server extension, or serve the folder with Python:

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Then visit `http://127.0.0.1:8000`. Python is only an optional development server; it is not used by the application.

The recording page is `songs.html`. Use an HTTP preview for worker-based analysis; browsers that block local-file workers fall back to chunked analysis on the main thread. Decoding support depends on the browser's audio codecs.

## Analyze a recording (v0.6U)

1. Click the music-note icon between the brand and Saved library. The separate page includes a guitar icon to return.
2. Optionally paste a Spotify track, YouTube Music watch, YouTube watch, or `youtu.be` URL. The app canonicalizes supported HTTPS references without fetching their audio or metadata. A URL alone cannot produce an analysis.
3. Choose a local audio file of up to 25 MiB and 8 minutes (mono or stereo), then press **Analyze file**. The browser must support its codec; WAV and MP3 are practical starting points. Analysis can be cancelled during metadata checking, decoding, or processing. Leaving or reloading clears the working analysis.
4. Review likely chords and approximate time ranges. Silence and uncertain regions remain separate. Change a root or one of the ten supported chord types when needed; manual corrections are marked and do not retain a numerical match score.
5. Select up to 16 chord sections in timeline order. Save a single selection as a chord, or save selected sections as a named progression. Longer songs can be saved in multiple sections. Audio data and full analysis results are not persisted.
6. Open **Saved library**. The same browser-local library now includes the new entry, its filename, and optional reference link. Load a saved chord or append a saved sequence to use the existing playback/loop controls.

Saved shapes are playable **standard-tuning, root-position guitar voicings** using exactly the chosen chord's pitch classes. Octaves are adapted for guitar; original instrument voicings, inversions, timing, silence, and rhythm are not reconstructed. Saved sequences use the existing four-beat-per-step timing. Check the estimates before saving.

### Method and practical limits

`song-analyzer.js` implements an original small baseline around a standard [chroma/template recognition approach](https://www.audiolabs-erlangen.de/resources/MIR/FMP/C5/C5S2_ChordRec_Templates.html). The browser [decodes and resamples the selected file](https://developer.mozilla.org/en-US/docs/Web/API/BaseAudioContext/decodeAudioData) to 22,050 Hz with an [offline audio context](https://developer.mozilla.org/en-US/docs/Web/API/OfflineAudioContext). This does not play the recording or request a microphone.

The analyzer uses 8,192-sample Hann windows, an approximately 250 ms hop, radix-2 FFT, interpolated spectral peaks, simple harmonic attenuation, and 12-bin pitch-class features. Cosine-style template matching compares major, minor, diminished, augmented, sus2, sus4, dominant seventh, major seventh, minor seventh, and half-diminished seventh chords. Weak, ambiguous, or silent regions are not guessed from adjacent labels. Contiguous matching frames merge; short/ambiguous detections are flagged for review. A worker keeps the UI responsive, and cancellation invalidates pending decode results and terminates processing.

This is an **experimental baseline**, not a validated general-purpose commercial-song transcriber. Match scores are similarity measures, not calibrated correctness probabilities. Percussion, vocals, distortion, detuning, dense mixes, chord extensions, and changing bass notes can cause incorrect or missing labels. Timing is approximate because analysis windows overlap. Tests establish behavior on controlled isolated chords and invariants; no accuracy claim is made for arbitrary songs. No unsupported regions or missing parts are reconstructed.

`song-tools.js` validates reference links and constructs compact guitar fingerings with a coverage-mask search, preserving the chosen root in the bass. `library.js` accepts optional bounded source metadata without migrating or changing existing entries. Storage failures never silently overwrite a library, and filenames/user titles are rendered as plain text.

## How to use

1. Select any fret to activate that note. A new selection replaces the previous note on the same string.
2. Select the same fret again to mute the string, or use its **×** button.
3. Select a string's note-name button to include and hear its open string. Labels and playback follow the selected tuning. Turning sound off keeps the fretboard fully interactive.
4. Use **Try a shape** to load an E-minor example, or explore the examples below the analysis panel. In standard tuning, the E-minor shape is `0 2 2 0 0 0` (string 6 to string 1). Examples adapt their frets to preserve those same MIDI pitches in other tunings; the analyzer computes the name from the resulting pitches.
5. Read the selected notes below the board, ordered from string 6 to string 1. The lowest note is computed by pitch, not by string position.
6. Inspect the chord analysis. Select an alternative name to see how the same pitches take different roles. This changes the interpretation, not the selected frets. A new selection restores the highest-ranked interpretation.
7. Choose a collection from **Fretboard scale / mode** above the board or from **Scale & mode finder** below. This pins the mode and enables green rings around its notes on all 24 frets and open strings; tonic rings are thicker. Every fret remains clickable for chord selection, including notes outside the mode. The **Mode rings** switch hides or shows the rings without clearing notes. Rings remain visible when note labels are hidden.
8. Filter by tonic or family. If no exact collection fits those filters, nearby collections list their outside pitches. Clear the notes and choose a tonic/family to browse scales independently.

Click **Select this mode** beside the suggestion above the fretboard to pin that exact collection and enable its green rings without changing any selected frets. The button reads **Selected** while a mode is pinned; it is hidden when there is no suggestion.

At the top of **Chord analysis**, choose **4** or **6** to set the number of visible chord cards. Select a card to inspect that interpretation and capture it in a progression. Known template names appear first; names within each group sort by displayed length, then full-symbol length and the recognition score. Compact card names keep omissions on a separate visible line; the tooltip and accessible label include the full symbol. If fewer distinct interpretations exist, the actual count is shown. For example, a tight C–C♯–D cluster has only one admitted composed name, and an ordinary dyad retains the interval view.

Open **Fretboard scale / mode** to search inside the menu. Names are matched in both Turkish and English regardless of interface language, ignoring case and Turkish accents. A leading note filters the exact tonic: `A harmonik`, `F# minor`, and `B♭ Dorian` are supported. Arrow keys navigate results, Enter selects, and Escape closes without changing the mode. Clearing the search restores all 336 collections and the automatic-suggestion option. Searching alone never changes selected notes or the pinned mode.

A pinned mode stays in place while selecting, muting, or clearing notes. Its outside pitches are reported in the scale panel and selected outside notes appear peach on the board. Choose **Automatic · based on selected notes** above the board to return to changing suggestions. Changing the lower tonic/family filters also returns to automatic suggestions.

The board shows string 1 at the top and string 6 at the bottom. On narrow screens, scroll horizontally to reach the higher frets. String controls stay visible.

### Choose a tuning

Use **Guitar tuning** in the top-right header. The summary lists open-string notes from string 6 to string 1; the fretboard itself runs in the opposite vertical order. Changing tuning keeps fret positions, including open and muted strings, and recalculates all actual pitches. For example, changing an open sixth string from Standard to Drop D changes E2 to D2. A pinned mode stays pinned and its circles move to the new pitch positions.

| Profile | Open strings, string 6 to string 1 |
| --- | --- |
| Standard | E2 A2 D3 G3 B3 E4 |
| Drop D | D2 A2 D3 G3 B3 E4 |
| Double Drop D | D2 A2 D3 G3 B3 D4 |
| DADGAD | D2 A2 D3 G3 A3 D4 |
| Open D | D2 A2 D3 F♯3 A3 D4 |
| Open G | D2 G2 D3 G3 B3 D4 |
| Half step down | E♭2 A♭2 D♭3 G♭3 B♭3 E♭4 |
| Whole step down | D2 G2 C3 F3 A3 D4 |

The sharp/flat control changes the displayed enharmonic names, not the tuning's MIDI pitches. Tuning choice is restored on reload when local storage is available. This version supports preset tunings; per-string custom tuning and audio tuning are future work. The common alternate-tuning patterns were checked against [Fender's alternate tuning guide](https://www.fender.com/articles/setup/alternate-guitar-tuning) and [TrueFire's tuning explorer](https://truefire.com/learn/alternate-guitar-tunings).

### Build and analyze a progression

1. Create a chord on the fretboard and choose the intended alternative name in the chord panel, if needed.
2. In **Chord progression**, press **Add to sequence**. The card captures that interpretation and fingering. Repeated chords can be added intentionally; each card counts as one equal-duration event.
3. Build the next chord and add it. Use **Move earlier**, **Move later**, and **Remove** on cards to edit their order. Examples append their chords to the existing sequence and never replace it.
4. Select **Load on fretboard** to restore a card's exact tuning, fingering, and interpretation. Its tuning is shown on the card. Editing that fingering or changing the current tuning does not alter the saved card; add a new card to keep the edit.
5. Compare **Possible keys**, select an alternative, or inspect any major/minor key from the selector. **Automatic** returns to the strongest current candidate.

Key choices apply to the progression only; they do not change fretboard modes, note selections, or the individual chord recognizer. One chord displays degrees but is not enough to establish a key. Save a sequence to keep it across visits; unsaved edits reset on reload. Use **Play sequence** to hear the ordered progression, or load a step onto the board and use **Play all** to hear it alone. Export, per-chord durations, and modulation analysis are future additions.

### Play a progression

1. Add chords or an example progression. To play a saved progression, open **Saved library** and append it to the working sequence first.
2. Set **Tempo (BPM)** from 40 to 200, then press **Play sequence**. Every chord occupies four beats; at 120 BPM each chord lasts two seconds. Tempo is a shared browser preference, not a per-library-item setting.
3. The status names the current chord and its position, and the corresponding card has a green outline and `aria-current="step"`. Every step uses its own tuning and six-string fingering, including doublings and muted strings. Playback does not change the fretboard selection or its tuning.
4. Use **Stop sequence**, the upper **Stop**, or **Mute** to end playback. Volume is shared with the guitar controls. Setting volume to zero also stops the sequence. Starting again always begins with the first chord. Loop is off by default.
5. Press **Loop off** to enable **Loop on**, then play. After the last chord's four beats, playback returns to the first chord at the same tempo and continues until stopped. The button also works during a pass. Turning it off completes the current pass; **Stop sequence** stops immediately. The loop choice persists in the same browser without automatically playing anything on reload and is shared across saved/working progressions.

Changing tempo, editing/clearing/reordering the sequence, loading another shape, retuning, playing a fretboard note, or leaving/hiding the page cancels the sequence and its future chords. Muting then unmuting never restarts it. Choosing another analysis key or interface language leaves playback running. Named library entries retain their previous data format; no migration or extra audio download is required.

`sequencer.js` snapshots the note data, invokes the existing instrument, and coordinates four-beat slots against absolute monotonic deadlines rather than accumulating the previous chord's preparation time. Tokens invalidate stale activation promises and timer callbacks on stop/restart. A timer delayed by a full chord slot stops with an interruption message rather than rapidly replaying missed chords. This browser-timer coordinator is not a sample-accurate DAW sequencer; rendering and browser scheduling can introduce small timing variations.

### Listen to notes and chords

Use the audio row inside the scale/mode controls above the fretboard. With sound on, clicking a fret or open string plays that note. Clicking a selected fret again or using **×** mutes that string and stops its voice. Keyboard Enter/Space also plays a newly selected note; merely moving focus does not.

**Play all** strums the currently selected strings, from the lowest actual pitch upward, with 28 ms between strings. It works with a single note or an unrecognized shape, and plays only selected pitches rather than completing an inferred chord. **Stop** cancels pending and active notes without changing the shape. **Mute** silences playback; unmuting does not replay old notes. Open **Volume** to adjust 0–100% with the slider or keyboard; Escape closes the panel. Zero volume stops playback. Mute and volume persist when local storage is available.

Loading examples or saved shapes does not automatically play them. Use **Play all** after loading. Retuning, replacing/clearing the shape, leaving the page, or hiding its tab stops the old audio. Returning to the page never starts playback automatically. If the browser blocks audio or lacks Web Audio, the controls explain the issue while the rest of the application remains usable.

**Download size: 0 MB of additional audio data.** There are no recorded samples, audio URLs, or audio network requests. The small `audio.js` module is part of the normal page scripts. The first play creates the audio context and synthesizes the required pitches in memory; the app does not generate all frets at startup. This release therefore needs no sample-download consent dialog. Any future recorded sample pack should disclose its transfer size and request consent before fetching it.

### How the guitar-like sound is generated

`audio.js` uses equal temperament, with A4 = 440 Hz: `f = 440 × 2^((midi − 69) / 12)`. A pluck combines up to 24 integer harmonics below the output's Nyquist limit. Pluck-position weights shape their amplitudes, broad resonances color the body, and higher harmonics decay faster than the fundamental. A short attack and release prevent sharp buffer boundaries. This is a synthesized approximation of a plucked guitar, not a recording of a particular instrument.

The renderer uses the actual output sample rate and normalizes each buffer to a bounded peak. Playback uses reusable [AudioBuffer data and one-shot source nodes](https://developer.mozilla.org/en-US/docs/Web/API/AudioBufferSourceNode), per-string gain envelopes, a master volume, and a compressor. Up to six string voices can play; replacing a string stops its previous voice. A 24-pitch LRU cache bounds in-memory buffers and is cleared when the page is left. Pending resume requests are invalidated on Stop/Mute so delayed activation cannot unexpectedly play old notes. The context is created/resumed from the user's playback gesture, following the [Web Audio API](https://www.w3.org/TR/webaudio/) and its [resume lifecycle](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/resume).

### Save chords and progressions

1. Choose a chord interpretation and press **Save chord** in the analysis panel. Or build a sequence and press **Save sequence** in the progression toolbar.
2. Enter a name (up to 80 characters) and save. Names must be unique within the same item type; an existing item is never silently overwritten.
3. Open **Saved library** in the header. Filter by chords or progressions, load a chord on the fretboard, or append a progression to the current working sequence.
4. Appending preserves existing steps and their inspected key. When the working sequence is empty, the saved key choice is restored. The combined sequence must fit the 16-step limit.
5. Use **Rename** or **Delete** on saved cards. **Undo deletion** restores the last deleted entry during the current session. Deleting a saved entry does not remove an already loaded working copy.

The library survives closing and reopening the site in the same browser profile on the same device and origin. It does not sync to GitHub or another device. Clearing site data removes it; private-browsing storage may disappear when the private session ends. A localhost preview and the published GitHub Pages site have separate libraries.

`library.js` validates a versioned `bfgchord.library.v1` document before writing. It stores small data snapshots: six fret positions, tuning ID, interpretation ID, supporting context ID, accidental style, and a display label. Progressions also retain their explicit key choice. On load, the production music engines reconstruct the exact selected interpretation; unavailable readings report an error without silently substituting a chord or partially appending a sequence. User titles render as text, never HTML. Writes re-read current data to preserve changes observed from another tab; simultaneous writes are not transactional across tabs. Unsupported or malformed stored documents are left untouched. Writes are bounded to 100 entries, 16 steps per sequence, and 1.5 million serialized characters, with errors for unavailable or full storage.

**Keyboard:** Tab into the board, then use arrow keys to move between strings and frets. The mute control is immediately left of the open-string control. Home moves to the open string; End moves to fret 24. Enter or Space activates the focused button. Moving focus alone does not change the selection.

The note-name switch hides unselected fret labels. Selected notes remain visible. The ♯ / ♭ switch changes enharmonic display (for example, C♯ and D♭); it does not change the pitch. Fretboard labels use the chosen chromatic spelling. The analysis panel preserves the letter required by each chord interval: a major third above C♯ is E♯, even though the same pitch is labeled F on the fretboard.

## Project structure

```text
BFGchord/
├── index.html     # Semantic layout and initial Turkish content
├── style.css      # Design tokens, fretboard, responsive layout
├── chords.js      # Pure recognition engine, chord templates, note spelling
├── scales.js      # Scale families, rotations, pitch-set containment search
├── progressions.js # Pure key ranking, Roman degrees, ordered harmonic evidence
├── library.js     # Versioned local storage, validation, library mutations
├── audio.js       # Pure plucked-string renderer and lazy Web Audio player
├── sequencer.js   # Ordered playback, absolute deadlines, cancellation, tempo
├── songs.html     # Local recording analysis page
├── songs.js       # File lifecycle, review/correction UI, shared-library saving
├── song-analyzer.js # Pure FFT, chroma, templates, and segmentation
├── song-worker.js # Background PCM analysis, progress messages
├── song-tools.js  # Reference validation and guitar snapshot construction
├── script.js      # Music domain, translations, state, rendering, events
├── README.md
├── .gitignore
└── tests/
    ├── music.test.cjs  # Fretboard and preference regression tests
    ├── chords.test.cjs # Recognition, spelling, omissions, exhaustive invariants
    ├── scales.test.cjs # Modes, parent scales, exhaustive containment checks
    ├── context.test.cjs # Composed chord names and screenshot regression
    ├── progressions.test.cjs # Key ranking, minor variants, coverage, transpositions
    ├── interpretations.test.cjs # Distinct short names and all guitar-sized pitch sets
    ├── library.test.cjs # Persistence, exact recall, bounds, and storage failures
    ├── audio.test.cjs # Pitch/rendering, lazy resources, voices, cancellation, cache
    ├── sequencer.test.cjs # Order, timing, cancellation, failures, mixed tunings
    └── songs.test.cjs # DSP fixtures, voicings, safe references, source persistence
```

`chords.js`, `scales.js`, and `progressions.js` separate the music engines from the interface and export the same implementations to Node tests. `scales.js` is independent of the chord engine; compatible collections are passed as data into contextual chord analysis. `progressions.js` accepts plain root, declared chord-tone, and sounded pitch-class data; it does not read the DOM or reinterpret the selected chord. Browser files use classic scripts so no bundler or server is required. `script.js` retains sections for the smaller fretboard domain and UI.

## How the note calculation works

Standard tuning is represented by open-string MIDI numbers:

| String | Open note | MIDI |
| --- | --- | --- |
| 1 (highest) | E4 | 64 |
| 2 | B3 | 59 |
| 3 | G3 | 55 |
| 4 | D3 | 50 |
| 5 | A2 | 45 |
| 6 (lowest) | E2 | 40 |

Each fret raises a pitch by one semitone:

```js
midi = openStringMidi + fret;
pitchClass = midi % 12;            // C = 0, C♯/D♭ = 1, …, B = 11
octave = Math.floor(midi / 12) - 1;
```

For example, string 6 at fret 3 is `40 + 3 = 43`: pitch class 7 (G), octave 2, so **G2**. At frets 12 and 24, an open-string note repeats one and two octaves higher.

The selection array follows the on-screen order (string 1 through string 6):

```js
[0, 0, 0, 2, 2, 0] // fixed E-minor example, high E to low E
// null = muted; 0 = open; 1…24 = fret
```

`getNote(stringIndex, fret, accidental, tuningId)` calculates an individual note using the selected profile's open-string MIDI value; omitting `tuningId` preserves the standard-tuning API. Profiles are immutable and unknown IDs are rejected. `withStringFret()` returns a new selection array without mutating the old one. `getSelectedNotes()` keeps all selected notes, including duplicate pitches. `getSelectionSummary()` sorts a copy by MIDI pitch to find the bass and deduplicates pitch classes for analysis. These functions do not depend on the DOM.

`adaptStandardShape()` preserves the actual MIDI pitches of a named example using `newFret = standardOpenMidi + originalFret - selectedOpenMidi`. Muted strings stay muted; out-of-range results are rejected instead of silently clamped. The built-in examples remain within 24 frets in all eight profiles. Changing tuning directly preserves positions, while loading a named example preserves pitches: these are distinct user actions. Progression snapshots store `tuningId` and their original pitch classes so subsequent retuning cannot silently reinterpret a saved sequence.

## How exact chord recognition works

1. **Normalize pitches.** `ChordAnalyzer.analyze()` accepts MIDI numbers or objects with a `midi` property. It validates input, finds the actual lowest MIDI pitch, and deduplicates pitch classes. Doublings remain available in the fretboard summary but do not change the chord's pitch-class set.
2. **Try sounded roots.** Each selected pitch class is considered as a root. For each one, relative intervals are computed as `(pitchClass - root + 12) % 12`. For C–E–G and a C root, the result is `[0, 4, 7]`, matching the major template. For E–G–C with E in the bass, C is still a valid root: the name becomes **C/E**.
3. **Match explicit templates.** Every selected pitch must be explained. A candidate must contain its root, defining third or suspension, any seventh in its template, and its named extension. Major/minor/diminished/augmented triads are complete; an ordinary third dyad is not guessed as a triad. A root-and-fifth dyad can be recognized as a power chord.
4. **Allow documented omissions.** Selected seventh/ninth templates allow an omitted natural fifth. Elevenths additionally allow the ninth to be omitted; thirteenths additionally allow the ninth and eleventh. Altered fifths remain required. Missing degrees are listed in the panel and included in full alternative names, for example **C13(no5,no9,no11)** for C–E–B♭–A. A ninth without a seventh is handled by an `add9` template rather than inventing the seventh.
5. **Check a separate slash bass.** The engine also tests the upper notes without the lowest pitch class. This is allowed only when that class occurs exclusively at the lowest MIDI pitch and a rooted upper chord remains. C–E–G over F♯ can therefore produce **C/F♯**. An out-of-chord F♯ repeated higher in the voicing cannot be silently discarded.
6. **Rank and retain alternatives.** Candidates use `1000 - 40 × omittedCount - 200 × separateBass + 20 × rootInBass - templateToneCount`. Ties are resolved deterministically by root and template ID. This favors interpretations covering the whole set as chord tones, fewer omissions, a root in the bass, and simpler templates. It is an ordering heuristic, not a confidence percentage. C–E–G–A can describe **C6** or **Am7/C**; the bass and later musical context affect which is useful.
7. **Spell and render.** The engine returns data, not HTML. Chord spelling preserves diatonic letter distance for each interval. The UI translates descriptions and lets the user inspect alternative roots without changing their selection.

The interval and slash conventions were checked against *Music Theory for the 21st-Century Classroom*: [chord-symbol specifics](https://musictheory.pugetsound.edu/mt21c/ChordSymbolSpecifics.html), [inverted triads and slash chords](https://musictheory.pugetsound.edu/mt21c/InvertedTriads.html), and [jazz chord voicings](https://musictheory.pugetsound.edu/mt21c/JazzChordVoicings.html). The matching and ranking algorithm is our own implementation.

### Supported families

| Family | Examples of supported suffixes |
| --- | --- |
| Triads / suspended / power | major, `m`, `dim`, `aug`, `sus2`, `sus4`, `5` |
| Sixth / added tones | `6`, `m6`, `add9`, `m(add9)`, `add11`, `m(add11)`, `6/9`, `m6/9` |
| Seventh | `7`, `maj7`, `m7`, `m(maj7)`, `m7♭5`, `dim7`, `7♯5`, `maj7♯5`, `7sus2`, `7sus4` |
| Ninth | `9`, `maj9`, `m9`, `m(maj9)`, `9sus4` |
| Eleventh / thirteenth | `11`, `maj11`, `m11`, `13`, `maj13`, `m13` |
| Other altered dominants | `7♭5`, `7♭9`, `7♯9`, `7♯11` |

### Current limits

- Results use pitches and the bass, not key, melody, or chord progression. Several interpretations may be equally valid; the first name is a suggestion.
- The root must be played. Rootless jazz voicings and polychords are outside this release. The 40 templates cover specific combinations; the contextual stage can compose additional names, which are labeled as interpretations.
- Pitch-class normalization ignores octave spacing for chord quality: an added second/ninth uses the conventional `add9` spelling, and `sus2` is distinguished by its missing third. Octaves still determine the actual bass.
- Full thirteenth stacks contain seven pitch classes; a six-string guitar uses supported omissions. The engine itself can analyze more than six MIDI notes.
- First/second/third inversion labels describe a third/fifth/seventh in the bass. A suspension, sixth, or extension in the bass is identified by its degree instead.
- Some collections have no admissible comparison base. Single-pitch, interval, and unmatched states remain explicit. A derived name describes the selected intervals; it is not proof that a musician would prefer that name in a progression.

## How contextual chord interpretation works

`ChordAnalyzer.analyze()` retains strict template recognition. `analyzeWithContext()` returns that result unchanged whenever it is matched, empty, single-pitch, or an ordinary dyad. Only an unmatched collection enters the second stage:

1. Compare each sounded root against the existing chord templates. Keep its root and defining tones; only a natural fifth may be missing from a comparison base. Reject suspension/power bases when a third is present and diminished/augmented bases when a natural fifth contradicts that quality.
2. Account for every extra selected pitch with an explicit interval. A tritone over a chord with a natural fifth is a ♯11. A compatible mode rooted on the candidate can help identify an altered fifth when the natural fifth is absent. Added-sixth/thirteenth roles depend on the presence of a seventh.
3. Compose a name from the base and additions, retaining any omitted fifth in the full label. An `add9` base plus ♯11 is combined into `m(add9,♯11)` rather than nested duplicate additions.
4. Rank by shared base tones, fewer additions/omissions, bass-root agreement, and compatible rooted context. The score is `12 × shared - 12 × added - 24 × omitted + 30 × rootInBass + contextBonus - baseToneCount`, where contextBonus is 6 for a compatible same-root collection, 2 for another containing collection, plus 8 when the explicitly chosen compatible scale has that root. Deduplicate names and retain up to eight alternatives.
5. Render derived results with a distinct badge and show their evidence. A chosen incompatible scale is excluded from chord support. When no supported scale contains all notes, any compositional result is labeled as interval-derived with no modal support.

For example, the fingering `0 2 4 3 0 3` (low E to high E) selects **E–B–F♯–A♯–B–G**. The distinct pitches are E–G–B–F♯–A♯. The nearby **Em(add9)** base explains E–G–B–F♯; A♯ is **♯11** above E, so the composed interpretation is **Em(add9,♯11)**. It does not contain a seventh and must not be mislabeled **Em(maj9)**, which would require D♯ instead of A♯.

All those pitches occur in **E Dorian ♯4** (E–F♯–G–A♯–B–C♯–D), the fourth mode of B harmonic minor. The mode supplies compatible context; it does not add its unplayed C♯ or D to the chord. See the [E Dorian ♯4 notes and parent-scale relationship](https://www.fachords.com/guitar-scale/dorian-sharp-4/e/).

### Expanded chord-card search

`getInterpretations()` is the presentation API used by the chord panel. The original `analyze()` and `analyzeWithContext()` keep their recognition contracts. The card search combines strict matches with interval-based alternatives even for a known chord, rather than stopping after its first supported interpretation. It retains the recognizer's primary reading while allowing selection of shorter alternatives.

The expanded search also considers an upper chord over a separate bass. A rooted upper major/minor/suspended dyad may be described with an explicit omitted natural fifth, such as **Em(no5)/C** for a low C with E–G above. This is labelled composed, not a complete E-minor triad. The separate-bass pitch cannot occur higher in that voicing, cannot silently supply a missing chord tone, and must be included in sounded-pitch coverage. Every admitted interpretation explains all selected pitch classes and retains a sounded root.

Candidates with the same root, sounded interval roles (normalizing 2/9, 4/11, and 6/13), and separate-bass treatment are deduplicated. This removes equivalent spellings and template aliases instead of treating them as extra results. Up to 12 candidates are retained, with four or six shown. Empty, single-pitch, and ordinary two-pitch selections retain their explicit sparse states. No fabricated roots, sevenths, or unused tones are introduced to meet a display quota.

## How scale and mode search works

Three seven-note parent interval collections generate their modes by rotation: major `[0,2,4,5,7,9,11]`, ascending/jazz melodic minor `[0,2,3,5,7,9,11]`, and harmonic minor `[0,2,3,5,7,8,11]`. For mode index `i`, subtract the parent's `i`th interval and wrap modulo 12. The parent tonic is `(modeRoot - parentOffset + 12) % 12`.

| Family | Patterns |
| --- | --- |
| Major | Ionian, Dorian, Phrygian, Lydian, Mixolydian, Aeolian, Locrian |
| Melodic minor | Melodic minor, Dorian ♭2, Lydian augmented, Lydian dominant, Mixolydian ♭6, Locrian ♮2, Altered |
| Harmonic minor | Harmonic minor, Locrian ♮6, Ionian ♯5, Dorian ♯4, Phrygian dominant, Lydian ♯2, Ultralocrian |
| Pentatonic | Major and minor pentatonic |
| Blues | Major and minor blues |
| Symmetrical | Whole tone, diminished half–whole, diminished whole–half |

Each of the 336 rooted collections has a 12-bit pitch-class mask. If `(scaleMask & selectionMask) === selectionMask`, every selected pitch belongs to that scale. Results prefer the current chord root or bass tonic, then sounded tonics and fewer unused scale notes; this is presentation order, not key detection. All containing collections remain available. A failed containment check lists the exact outside pitches among nearby results.

Seven-note modal formulas preserve diatonic letter distance for note spelling. The scale panel distinguishes selected pitches from the collection's unplayed notes. In automatic mode, a new fret selection ranks collections afresh. Explicitly choosing a mode pins it until automatic suggestions or a new filter is selected; outside pitches are recomputed after each note change and do not count as compatible matches. Language and spelling changes preserve the chosen interpretation. The melodic-minor family uses the fixed ascending/jazz collection, not the classical descending natural-minor variant.

## How progression analysis works

The new pure engine evaluates the 12 major and 12 minor tonics against an ordered sequence. Each input retains the chosen chord root, its declared interval degrees, and every sounded pitch class, including a non-chord slash bass. An inversion changes the bass, not the Roman root degree. Seventh and extension degrees remain distinct, so a minor chord with an added sharp eleventh is not mistaken for a diminished triad.

For a major candidate, each event is compared with the major collection. A minor candidate compares each event separately with natural and harmonic minor and uses the variant with fewer outside pitches, preferring natural minor in a tie. This lets A minor contain Am, Dm, and an E-major dominant. It never merges natural and raised sevenths into a single permissive collection; a chord containing both must report outside pitches.

Candidates sort first by the number of fully contained chords, then by an explicit ordering score, then by outside-pitch count and a deterministic tonic/mode tie-break. Each fully contained event adds 12; another event subtracts `8 + 2 × outsidePitchCount`. A correctly qualified tonic adds 3, a starting tonic adds 4, and an ending tonic adds 6. A contained major dominant moving to the correct tonic adds 9. A preceding contained minor/diminished supertonic adds 4 for a ii–V–I-type sequence. Every event has equal weight, including repetitions. Scores order candidates; they are not confidence percentages.

The interface displays coverage, outside pitches, and the actual sequence evidence. Roman numerals summarize the root degree, major/minor/diminished/augmented quality, suspension or power chord, and seventh. Higher extensions and slash basses remain in the full chord name on the card; no figured-bass notation is inferred. Chromatic root labels use a pitch-based preference for a flattened upper degree, not a complete spelling-aware harmonic analysis.

This is a first tonal comparison model, not a universal key detector. It has no rhythm, melody, phrase-boundary, modulation, borrowed-chord, secondary-dominant, or modal-key inference. V–I is reported as an ordered movement, not proof of a phrase-ending cadence. Relative keys and tied results remain alternatives. The Roman-symbol conventions follow [Roman numeral chord symbols](https://musictheory.pugetsound.edu/mt21c/RomanNumeralChordSymbols.html), and the movement cues were informed by [harmonic function](https://musictheory.pugetsound.edu/mt21c/HarmonicFunction.html); the ranking is our own heuristic.

## Validation

With Node.js installed, run the automated regression suite from the project folder:

```sh
node --test tests/*.test.cjs
```

The 112 tests retain the original 150-position and 40-template regressions, and cover scale families, parent relationships, all 336 rooted collections, known-chord precedence, contextual naming, the exact screenshot fingering, and bilingual name search with exact and enharmonic tonics. Tuning tests cover 1,200 playable positions across eight profiles, independent open-note fixtures, Drop D isolation, open-tuning recognition, pitch-preserving example adaptation, invalid inputs, and saved tuning preferences. Progression tests cover all 12 transpositions of ii–V–I, natural/harmonic minor, relative-key alternatives, ordering, slash basses, chromatic roots, and every chord template in all 24 key comparisons. Exhaustive sweeps over all 4,096 pitch-class sets check strict-candidate coverage, complete scale containment/outside reporting, and that every derived candidate explains all selected pitches without silently inventing tones. This verifies consistency of the supported model, not universal correctness of every musical interpretation.

Library tests cover named chord/mixed-tuning progression round trips, exact alternative and composed interpretation recall across all eight tunings and both spellings, duplicate names, rename/delete/undo, stale-tab mutations, malformed/future schema preservation, blocked reads, failed writes, input bounds, and the 100-item / 16-step limits.

Audio tests render every used pitch (MIDI 38–88) and check finite bounded samples, decay, and fundamental-frequency energy. They also cover 44.1/48 kHz output, lazy context creation, low-to-high timing, six-voice limits, string replacement, Stop/Mute/zero-volume cancellation during delayed resume, stale failures, cache eviction, disposal, blocked/unsupported output, invalid inputs, and persisted sound preferences. Graph lifecycle tests use a small Web Audio fake; they do not establish physical speaker output or subjective tone quality.

Sequencer tests use a controllable monotonic clock and instrument to verify ordering, four-beat durations, bounded input, repeated chords, snapshot isolation, absolute deadlines, cancellation during activation and between chords, stale callbacks/failures, completion, and interrupted timers. Production-domain checks cover mixed-tuning pitch mapping across all eight profiles and valid/invalid saved tempo preferences.

Loop regressions cover repeated full passes at absolute deadlines, a single-chord loop, live enable/disable with end-of-pass completion, Stop and stale-callback cancellation, delayed activation, interrupted loop timers, and strict boolean preferences. Loops keep one pending timer rather than accumulating a new timer list for each pass.

The interpretation suite additionally checks all 2,431 sets with three to six distinct pitch classes. Every tested set receives at least one explicit name with exact sounded-pitch coverage, unique interval-role signatures, and no duplicate compact names. The audit establishes coverage for the supported naming model; it does not prove that every generated name is the most useful musical interpretation. Short-name ordering, retained primary readings, sparse states, and repeated-bass constraints are tested separately.

The tests use Node's built-in runner; the application itself does not require Node. The recognition suite loads the production engine directly. The fretboard suite evaluates its production domain code before the DOM layer.

Browser regression checks cover the screenshot example, known-chord precedence, mode selection without changing notes, scale filters, nearby/outside reporting, browsing without notes, fretboard overlays, result expansion, TR / EN switching, preferences, keyboard navigation, and responsive layouts at 1440, 390, and 320 pixels. Mode-ring checks also cover pinned modes during note changes and clearing, click-through selection, synchronized visibility switches, rings with hidden note labels, and returning to automatic suggestions. These checks use a local HTTP preview. Direct `file://` navigation cannot be automated because the browser tool permits only HTTP(S) URLs; direct-file launch remains a manual verification step. No browser automation framework is installed in the project.

Useful regression checks when editing the project:

- Open strings resolve to E4, B3, G3, D3, A2, E2 in on-screen order.
- Every string at fret 12 and 24 preserves its pitch class and increases its octave by one and two.
- An open string (`0`) is not mistaken for a muted string (`null`).
- Selecting a second fret replaces the first selection on that string; selecting it again mutes it.
- The preset has six selected strings, unique notes E / G / B, and E2 as the lowest pitch.
- Bass detection uses the actual pitch even when a lower-numbered string is the lowest note.
- Language and accidental changes preserve selections and work after reload; invalid or blocked storage falls back safely.
- All six strings and fret 24 remain reachable on mobile and with the keyboard.
- Em is recognized from the original example; C/E reports the first inversion, and C/F♯ reports a non-chord bass.
- C13 explicitly lists missing 5, 9, and 11; Cdim7 shows B♭♭ as its diminished seventh.
- Choosing C6/A as an alternative to Am7 changes interval roles while preserving the selected frets.
- Emptying a selection clears the previous analysis; sparse or unsupported sets do not retain a stale chord name.
- The screenshot preset returns Em(add9,♯11), with Em(add9) as the base and E Dorian ♯4 as compatible context; its unplayed sixth and seventh are not added to the chord.
- Filtering that example to major modes shows no exact collection and identifies outside notes in nearby results.
- Selecting a mode or enabling its overlay preserves the selected frets; browsing without notes does not fabricate a chord.

Search-menu browser checks cover live filtering, no results, clearing, mouse and keyboard selection, Escape and outside dismissal, automatic suggestions, quick selection, TR / EN labels, unchanged frets while searching, and menu bounds at 320 and 1440 pixels.

Progression browser checks cover all three appendable examples, exact alternative/derived interpretation recall, reordering, removal, empty/single states, the 16-card limit, manual/automatic keys, outside pitches, unchanged fretboard selections, both languages, accidentals, and layouts at 1440, 390, and 320 pixels.

Tuning browser checks cover the header selector, retained frets during retuning, updated string labels and octaves, open-tuning chord recognition, mode rings and outside notes after retuning, adapted examples, progression tuning capture/recall, reload preferences, TR/EN, sharp/flat spelling, keyboard selection at fret 24, and 1440/390/320-pixel layouts.

Chord-card browser checks cover four/six limits, unique visible names, explicit omitted-tone labels, interpretation changes without changing frets, storing and recalling a selected alternative in a progression, sparse/clustered sets, both languages, alternate tuning, and desktop/mobile layouts.

Library browser checks cover save dialogs, persistence after reload, mixed-tuning sequence order and manual key restoration, exact chord interpretation recall, append without replacing existing steps, the combined 16-step limit, duplicate-name feedback, filters, rename/delete/undo, both languages, and 1440/390/320-pixel layouts.

Audio browser checks cover visible playing/completion states, single/open-string and keyboard fret-24 playback, all-selected-string playback, Stop, Mute, zero volume, retuning during playback, persisted non-default volume and mute settings, Escape dismissal, TR/EN, and 1440/390/320-pixel layouts. The session's system-audio capture tool was unavailable, so physical output and listening quality were not automatically verified. Other browser engines and mobile hardware remain manual checks.

Sequence browser checks cover C–G–Am–F in order, loading/playing a saved six-step mixed-tuning progression, current-card markers, natural completion, replay after reordering, shared mute and zero volume, both Stop controls (including silent gaps), fretboard interruption, clearing during playback, tempo changes/validation/persistence, preserved fretboard selection, TR/EN, and 1440/390/320-pixel layouts. System-audio listening remains outside the automated checks.

Loop browser checks verify last-to-first transitions over multiple passes, immediate Stop, enabling/disabling while playing, end-of-pass completion after disabling, mute/unmute without automatic restart, persistence without autoplay, keyboard operation, English/Turkish labels, and 320-pixel layout bounds.

Recording tests cover known FFT bins, all ten template/root combinations, isolated major/minor/seventh recordings, decaying plucks, explicit silence, single tones, broadband noise, invalid PCM, reference validation, 120 exact root-position guitar snapshots, and source metadata through save/rename/delete/undo. Browser QA uses a short isolated C-major test recording with silence, a longer cancellation fixture, and a corrupt file. Checks cover native file selection, metadata/decode/worker completion, cancellation, invalid references/files, manual correction, duplicate names, shared-library save/recall/playback, optional source URLs, both languages, and 1440/390/320-pixel layouts. These fixtures are development-only and are not shipped with the site.

## Publish with GitHub Pages

1. Create a public GitHub repository named `BFGchord`. If pushing this existing local repository, leave GitHub's initial README, license, and `.gitignore` options empty.
2. Push the project files to its `main` branch. `index.html` must be at the repository root.
3. In **Settings → Pages**, choose **Deploy from a branch**, then **main** and **/ (root)**, and save.
4. After deployment, this project's site will be at `https://mestrekon.github.io/BFGchord/`.

All asset paths are relative, so the repository subpath works without configuration. See GitHub's official guides for [creating a Pages site](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site) and [configuring a publishing source](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

For the existing repository, push the new commits to `https://github.com/mestrekon/BFGchord.git`. A configured Pages source can then publish the updated static files. The local development workflow does not push changes automatically.

When changing CSS or JavaScript, bump the shared `?v=` value across `index.html`, `songs.html`, the worker URL in `songs.js`, and its import in `song-worker.js`. This prevents cached scripts or styles from being combined with a newer page. Keep visible release labels and this README's current release in sync.

### Search visibility

The page includes a descriptive title, description, canonical URL, social metadata, and WebApplication structured data. `sitemap.xml` lists the public application URL, and `.nojekyll` keeps this buildless application as plain static files.

Public availability and search indexing are separate steps. Google can discover a public site without Search Console; inclusion and timing are not guaranteed. To request discovery and monitor indexing, add the URL-prefix property `https://mestrekon.github.io/BFGchord/` to Google Search Console, verify ownership using its supplied HTML file or tag, submit `sitemap.xml`, and inspect the homepage URL. See [Google's Search Console guide](https://developers.google.com/search/docs/monitor-debug/search-console-start).

The site map lives under this project URL. No project-level `robots.txt` is provided because crawlers read that file at the origin root (`https://mestrekon.github.io/robots.txt`), not from `/BFGchord/robots.txt`.

## Roadmap

| Version | Milestone | Status |
| --- | --- | --- |
| v0.1 | Interactive guitar fretboard | Implemented |
| v0.2 | Custom chord recognition, alternate names, intervals, inversions | Implemented |
| v0.3 | Scale/mode finder and contextual chord interpretations | Implemented |
| v0.4 | Editable chord sequences, possible keys, Roman degrees | First version implemented |
| v0.5 | Eight alternate/standard tuning profiles and tuning-aware snapshots | Implemented |
| v0.6 | Synthesized note/chord and sequence playback, tempo, mute, volume | Implemented |
| v0.6U | Local recording analysis, review, and shared-library saving | Experimental baseline implemented |
| v0.7 | Microphone / connected guitar input | Research |
| v0.8 | Audio-to-MIDI conversion | Research |
| v1.0 | Integrated music analysis platform | Long-term goal |

Future audio work may evaluate Python, NumPy, Librosa, Sounddevice, Basic Pitch, and Music21. This is exploratory: polyphonic pitch detection and transcription require separate evaluation and may need a different architecture. GitHub Pages does not run a Python backend.

## Development approach and AI transparency

Before making your own commits, set your identity for this repository:

```sh
git config user.name "YOUR_NAME"
git config user.email "YOUR_GITHUB_NOREPLY_EMAIL"
```

Use your own GitHub-provided no-reply address if you prefer not to publish a personal email. The initial implementation commits were created by the assistant using the local identity `Codex <codex@localhost>` because no Git identity was configured.

This project is developed with AI assistance for scaffolding, implementation, explanations, and review. The project owner is responsible for reading and understanding the code, validating musical behavior, and deciding what to ship. AI assistance is part of the workflow, not a claim that the project was written entirely unaided.

The focus is incremental learning, readable algorithms, small meaningful commits, and honest documentation of implemented and planned features. The idea is inspired by guitar-theory tools such as Oolimo; this implementation and visual design are independently developed.
