# Disclosure

Everything this project borrows, and what is generated rather than written by hand.
Judges ask for this by name, so read it before the demo.

## Code and libraries
- No framework and no build step. index.html, app.js, content.js and styles.css are plain HTML, CSS and JavaScript, written for this project.
- No third-party JavaScript libraries, no CDN scripts, no analytics, no trackers.
- Fonts are served by Google Fonts (Noto Sans Devanagari, IBM Plex Sans). They are the only third-party requests the page makes.

## AI services
- Browser speech recognition uses the browser's own Web Speech API. In Chrome this sends the microphone audio to Google's speech service. The app states this on the microphone panel. Nothing is recorded or stored by the app.
- No other AI service is called at runtime. The app works with the network off: typed and tap modes are fully local, and the bundled demo clips run from fixed transcripts.

## AI-generated content
- The three demo reading clips are synthetic Hindi audio, generated with a text-to-speech voice. They are not recordings of a child. The voice is disclosed on screen during the demo.
- All student names in the sample class are invented (बच्चा 1, बच्चा 2, and so on). No real child's name, voice, photo or reading sample appears anywhere in the project or in its data.

## Data
- Everything stays in the browser's own storage on the teacher's phone. There is no server, no account, no upload and no database.
- The app asks for no personal data. A teacher can clear the whole class with one button.

## Text
- The sample passages are written for this project. The ASER 2024 figure, the 55.2% figure and the 30:1 pupil-teacher ratio on the home page are quoted from ASER 2024 and RTE 2009 / NEP 2020 and are labelled on screen.

## What is incomplete
- Speech recognition depends on the browser and on a network connection; it is not the default path.
- The ASER level is an estimate from one reading. It is shown as an estimate and the teacher confirms it.

## How the level is decided
- Words per minute and accuracy set the level, and the level is capped by how much of the passage the child actually read: under a quarter cannot be above letter level, under half cannot be above word level, and story level needs 85% of the passage read. The cap exists so a child who reads four words perfectly is never called a fluent reader, and a child who skips a sentence is never called fluent.

- **Accuracy is of the words the child attempted**, not of the whole passage: a word never read is not counted as an error. How much of the passage that was is reported separately as coverage, and the coverage caps above stop a short read from reaching a fluent level.
