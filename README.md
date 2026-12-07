# ChordLab

**An interactive guitar workspace for exploring notes, shapes, and music theory.**

ChordLab is a personal learning and portfolio project built with HTML, CSS, and vanilla JavaScript. It brings together an interest in music and a background in Data Science and Analytics. The long-term goal is an integrated music analysis tool; the first release focuses on a reliable, understandable fretboard.

**Current release: v0.1 — Interactive fretboard.** Chord recognition is the next milestone and is not implemented in this release.

## Features

- Six strings and all 24 frets in standard tuning, E2–A2–D3–G3–B3–E4.
- One selected note per string, including open and muted strings.
- Live note names, octave numbers, unique pitch classes, and the lowest selected pitch.
- Sharp / flat display, with note-name visibility controls.
- A fixed example shape, open-all, and clear actions.
- Turkish and English interfaces, including accessible control labels.
- Responsive dark interface with a horizontally scrollable fretboard and sticky string controls.
- Keyboard navigation, visible focus indicators, screen-reader announcements, and reduced-motion support.
- No frameworks, runtime dependencies, build step, backend, or database.

All music processing takes place in the browser. Only display preferences (language, accidentals, note-name visibility) are saved in local storage. Selections reset when the page reloads. The app continues working when storage is unavailable.

## Run locally

Open `index.html` directly in a modern browser. Alternatively, open this folder in VS Code and use its Live Server extension, or serve the folder with Python:

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Then visit `http://127.0.0.1:8000`. Python is only an optional development server; it is not used by the application.

## How to use

1. Select any fret to activate that note. A new selection replaces the previous note on the same string.
2. Select the same fret again to mute the string, or use its **×** button.
3. Select a string's **E / B / G / D / A / E** button to play an open string in the selection. No audio is generated in v0.1.
4. Use **Try a shape** to load the fixed E-minor fingering `0 2 2 0 0 0` (low E to high E). This is a preset, not a recognition result.
5. Read the selected notes below the board, ordered from string 6 to string 1. The lowest note is computed by pitch, not by string position.

The board shows high E at the top and low E at the bottom. On narrow screens, scroll horizontally to reach the higher frets. String controls stay visible.

**Keyboard:** Tab into the board, then use arrow keys to move between strings and frets. The mute control is immediately left of the open-string control. Home moves to the open string; End moves to fret 24. Enter or Space activates the focused button. Moving focus alone does not change the selection.

The note-name switch hides unselected fret labels. Selected notes remain visible. The ♯ / ♭ switch changes enharmonic display (for example, C♯ and D♭); it does not change the pitch. Chord-aware notation such as E♯ or C♭ is outside v0.1.

## Project structure

```text
ChordLab/
├── index.html     # Semantic layout and initial Turkish content
├── style.css      # Design tokens, fretboard, responsive layout
├── script.js      # Music domain, translations, state, rendering, events
├── README.md
├── .gitignore
└── tests/
    └── music.test.cjs  # Dependency-free music-domain regression tests
```

`script.js` has explicit sections rather than separate modules at this stage. This keeps the project easy to inspect and allows `index.html` to work without a server. The music-domain functions can later move into a dedicated module independently of the interface.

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

`getNote()` calculates an individual note. `withStringFret()` returns a new selection array without mutating the old one. `getSelectedNotes()` keeps all selected notes, including duplicate pitches. `getSelectionSummary()` sorts a copy by MIDI pitch to find the bass and deduplicates pitch classes for future chord analysis. These functions do not depend on the DOM.

For v0.2, chord recognition can consume this summary, compare pitch-class intervals against explicit chord templates, evaluate possible roots, and preserve the real bass for inversions and slash notation. It should return candidate names and reasons separately from rendering. No chord names are inferred in v0.1.

## Validation

With Node.js installed, run the automated regression suite from the project folder:

```sh
node --test tests/music.test.cjs
```

The ten tests cover all 150 playable positions (six strings × open plus 24 frets), octave boundaries, enharmonic equivalence, immutable selection updates, pitch-class deduplication, bass detection, invalid positions, and safe preference loading. They use Node's built-in test runner; the application itself does not require Node. The suite evaluates the production domain code before the DOM layer.

Browser checks performed for this release cover selection / replacement / muting, the preset, open-all and clear, TR / EN switching, sharp / flat display, note-label visibility, preference restoration, keyboard navigation, and responsive layouts at 1440, 390, and 320 pixels. No browser automation framework is installed in the project.

Useful regression checks when editing the project:

- Open strings resolve to E4, B3, G3, D3, A2, E2 in on-screen order.
- Every string at fret 12 and 24 preserves its pitch class and increases its octave by one and two.
- An open string (`0`) is not mistaken for a muted string (`null`).
- Selecting a second fret replaces the first selection on that string; selecting it again mutes it.
- The preset has six selected strings, unique notes E / G / B, and E2 as the lowest pitch.
- Bass detection uses the actual pitch even when a lower-numbered string is the lowest note.
- Language and accidental changes preserve selections and work after reload; invalid or blocked storage falls back safely.
- All six strings and fret 24 remain reachable on mobile and with the keyboard.

## Publish with GitHub Pages

1. Create a public GitHub repository named `ChordLab`. If pushing this existing local repository, leave GitHub's initial README, license, and `.gitignore` options empty.
2. Push the project files to its `main` branch. `index.html` must be at the repository root.
3. In **Settings → Pages**, choose **Deploy from a branch**, then **main** and **/ (root)**, and save.
4. After deployment, the project site will be at `https://YOUR_USERNAME.github.io/ChordLab/`.

All asset paths are relative, so the repository subpath works without configuration. See GitHub's official guides for [creating a Pages site](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site) and [configuring a publishing source](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

This release is prepared for publication; no GitHub repository or live deployment is created automatically.

## Roadmap

| Version | Milestone | Status |
| --- | --- | --- |
| v0.1 | Interactive guitar fretboard | Implemented |
| v0.2 | Custom chord recognition, alternate names, intervals, inversions | Next |
| v0.3 | Scale and mode finder | Planned |
| v0.4 | Chord progression analysis | Planned |
| v0.5 | Alternate tunings | Planned |
| v0.6 | Chord playback | Planned |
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
