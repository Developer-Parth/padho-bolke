# पढ़ो बोलके (Padho Bolke)

Padhega India, Tabhi to badhega India

A Hindi and English reading check for a teacher's single phone. A child reads a paragraph out loud for one minute; the app scores words per minute, marks the words they stumbled on, estimates an ASER reading level, sorts the whole class into three teaching groups, and turns each group's own missed words into the next lesson.

**Offline:** open `index.html` in Chrome for Type heard or Tap words. No server, build step or network is needed for those modes. Batch scoring requires the online server.

The deployed site is offline-capable too. `sw.js` caches the seven files the page needs under a cache name that carries the build version, serves them network-first with a short timeout, and deletes the previous build's cache on activate. So a cold open with the wifi off still loads, and a deploy can never be masked by a cached build for more than one slow load. It never touches `/api/transcribe`. The footer shows the build it is running, which is the quickest way to tell on stage whether a browser is on the current build.

---

## The problem

- ASER 2024: only **48.8%** of rural Std V children can read a Std II level text (42.8% in 2022).
- In rural **government schools** it is **44.8%**, so **55.2% cannot**.
- Primary classrooms run near the RTE 2009 / NEP 2020 norm of **30:1**. One teacher cannot listen to thirty children read, one by one, every week.
- This is SDG 4.1, indicator 4.1.1: children reaching minimum proficiency in reading.

The app assumes **up to ~30 students on one shared teacher device**. No student accounts, no student devices, no Google Workspace.

## What it does

1. **Pick the passage.** Paste a Hindi or English passage or choose one of the seven samples in that language: three Class 2 paragraphs, two Class 1 easy passages, and two Class 2 stories.

![Setup: paste or pick a reading passage, or add student audio clips](screenshots/setup.png)
2. **Check a reading.** Use Live Mic, type what you heard, tap correctly read words, or add a batch of recorded clips that all use that passage. Enter the actual reading time in the manual modes. For batch scoring, enter a local name or ID per clip and choose Score clips. Clips are trimmed to the first 45 seconds; the score uses the duration transcribed. Clips are scored one at a time, each taking up to about a minute, and the row shows how long it has been running. A clip that fails with a gateway error (502, 503 or 504) is retried once; any other failure is reported with its own message and not repeated. Open each finished row to see its result.
3. **See the result.** The result shows words per minute, reading marks, stumbled words and an estimated ASER level.

![A result with word review open: the word, its verdict and the Hear pronunciation button](screenshots/result-word-review.png)
4. **Plan the next lesson.** The roster shows three groups based on each student's latest check. Review the remediation guide, export a CSV or print the group sheet.

![The class view: three groups, with each student's words per minute and level](screenshots/class-groups.png)

![The printed group sheet on one A4 page](screenshots/printed-sheet.png)

### Motion

Screens cross-fade in over 200 ms, roster cards arrive together a beat apart, the words-per-minute figure counts up on the result screen, the group bar fills from the left, and buttons press in. All of it is CSS animation plus a few lines of the Web Animations API in `motion.js`: no library, no CDN, no build step, nothing to load over the network, and every effect is skipped when the device asks for reduced motion. `motion.js` is a separate file, so if it ever fails to load the app is complete without it.

Every student card has a **History** button: each saved check in order, newest first, with its date, words per minute, accuracy, level, passage and mode, plus one line saying what changed since the first check. No chart library, just the numbers and a bar per run.

### Class list

**Import class list** takes a CSV or a plain text file with one name per line. A header row (`Name`, `Student Name`, `नाम`, `छात्र`) is recognised and skipped, and a roll number column is fine; the name column is found by its header. Comma, semicolon and tab files all read, quoted names keep their commas, and CRLF or a BOM from Excel does no harm.

The preview before importing shows what will be added, what is already in the class, and which rows were skipped and why, with the line number. Names already in the class are left alone rather than duplicated. The fictional sample class is removed by the import, real checks are kept, and **Undo import** puts everything back until the tab is reloaded. Imported names show under **Not yet assessed**; tapping one opens Setup with the name already filled in, and the name field suggests everyone on the list.

An empty roster loads 27 fictional learners when the app opens. Clear class asks for confirmation and removes the local checks; Undo clear can restore them until the tab is reloaded or closed. You can restore the fictional sample roster immediately without reloading. Deleting one student asks for confirmation and removes only that student's checks.

## Scoring, in full

- Text and transcript are normalised, then aligned word by word with a Levenshtein dynamic-programming alignment.
- **Devanagari phonetic matching:** before comparing, both words are folded — nukta letters to their base, ष and स to श (स only inside a word, never as its first letter), ब/व, ण/न, anusvara and candrabindu, halant dropped, long and short i and u merged. Long ā is not deleted. The better of plain and folded comparison is used, so रोज़/रोज, स्कूल/स्कुल and कसम/कशम match, while नदी and पहाड़ do not, and neither do मान/मन, काम/कम or साल/शाल, which are different words a child has genuinely misread.
- **Thresholds:** similarity **0.78 or above** counts as read, **0.45 to 0.77** is a stumble, below that is a skip.
- **WPM** = correctly read words ÷ minutes. **Accuracy** = correctly read ÷ the words the child actually attempted, so a word never read is not counted as an error; **coverage** carries how much of the passage that was.
- **Level** comes from WPM and accuracy together: story at 50 wpm and 85%, paragraph at 35 wpm or 70%, word at 20 or 45%, letter at 10 or 25%, otherwise beginner. The rate then caps it: a story needs 30 wpm, a paragraph 18 and a word 8, so accuracy alone cannot make a slow reading fluent.
- **Coverage caps**, so a short clean read is never called fluent: under **25%** read cannot be above letter, under **50%** cannot be above word, and **story needs 85%** of the passage read.
- **Groups:** बुनियादी = beginner + letter · विकासशील = word + paragraph · धाराप्रवाह = story.
- A child who stops early has the unread tail reported as stumbles instead of "nothing missed".

## Evidence

Node test scripts, no dependencies:

```bash
node tests/phonetic.test.js   # 22 cases: spelling variants accepted, different words rejected
node tests/accuracy.js        # 9 hand-labelled readings, level and stumble accuracy
node tests/edge.test.js       # 12 cases: empty inputs and other edge cases
node tests/batch.test.js      # WAV trim, runtime scoring parity and percentages
node tests/import.test.js     # CSV parsing, merge rules, history summary
node tests/seed.test.js       # a version bump never shrinks a class with real checks
node tests/api.test.js        # the transcribe route: method, origin, size, clip shape, throttle
node tests/safety.test.js     # hostile stored rows, cold start, CSV formula cells
node tests/sw.test.js         # offline shell: what it caches, deletes and refuses
node tests/validation.test.js # the validation harness and its statistics
```

The harness in `validation/` answers a different question from these tests: does the app's words per minute and level agree with a teacher scoring the same recordings by hand? It loads the real `app.js`, scores a folder of transcripts, and reports Pearson, Spearman, Bland-Altman, a level confusion matrix, group agreement and kappas against a hand-scored CSV. With no teacher CSV it prints the per-recording table and refuses to compute agreement. See `validation/README.md`.

Current numbers from `tests/accuracy.js`:

- Stumble detection on the six cases where every word is comparable: **precision 1.00, recall 1.00**.
- **Level agreement 9 of 9** with the teacher's label, after the coverage caps.
- `tests/phonetic.test.js`: **22 passed, 0 failed**.
- `tests/edge.test.js`: **14 passed, 0 failed** — nothing throws, no NaN, a long passage read a twelfth of the way reports full accuracy for what was read but stays at letter level through the coverage cap, and a 5 wpm run at full accuracy is not labelled a paragraph.
- `tests/api.test.js`: **18 passed, 0 failed** — every way into the route: wrong method, another site's origin, a cross-site form post, `text/plain`, a missing key, an oversized body, malformed base64, base64 that is not a WAV, an oversized clip, a claimed duration over 45 seconds, a provider error that must not leak the key, an empty transcript, and the 21st clip from one address.
- `tests/validation.test.js`: **19 passed, 0 failed** — the statistics against hand-computed values, the harness agreeing with an independent extraction of app.js on eight inputs, and the command line refusing to print a correlation, kappa or weighted kappa when there is no teacher data, when the teacher file is empty, and when its ids match no recording.
- `tests/sw.test.js`: **8 passed, 0 failed** — the cache name carries the build, install caches exactly the shell, `/api/transcribe` is never intercepted even on GET, other origins and methods are left alone, a shell request comes from the network when there is one, falls back to the cache when there is not, fails honestly when neither exists, and activate deletes the old build's cache while leaving another app's alone.
- `tests/safety.test.js`: **17 passed, 0 failed** — rows edited by hand in localStorage are rebuilt field by field: markup stays text, numbers are clamped, an unknown level is recomputed, `__proto__` does not pollute, a cold start keeps a saved class, and a name Excel would run as a formula is exported as text.
- `tests/seed.test.js`: **7 passed, 0 failed** — a sample-class update replaces a class of sample rows only, and leaves a class holding any real check exactly as it was.
- `tests/import.test.js`: **17 passed, 0 failed** — header detection, roll-number columns, quoted commas, escaped quotes, BOM and CRLF, semicolon and tab files, in-file repeats, names already in the class, over-long names, forty names in one file, and a corrupt file that must not throw.

What the accuracy set does **not** cover: it is one passage, transcripts written by hand, and the labels are ours. It says nothing about real children's voices, regional accents, or a noisy room.

## Accessibility

Hindi and English `lang`, a skip link to main, one `main`, one `nav`, one `footer`, a single `h1` per page with clean heading order, an accessible name on every input and button, one `aria-live` status region, visible `:focus` styling, body text at 17px, and a print stylesheet for the class sheet. Not yet verified with a screen reader.

## Run it

```bash
python3 -m http.server 8000     # then open http://localhost:8000
```

Or open `index.html` directly. There is no build step and no dependencies; the Devanagari and Latin faces are self-hosted as base64 inside the page, so it looks identical offline.

### What the transcribe route refuses

`/api/transcribe` spends a metered provider quota, so it is closed by default. It answers only `POST`, only from its own origin, and only with `Content-Type: application/json` (which also means a browser on another site cannot post here without a preflight this route never grants). The request body is capped at 3 MB and the decoded clip at 2 MB, and the clip has to actually be a WAV rather than any base64 string. The client's own file name and mime type are ignored, never forwarded. Each client address gets 60 clips per ten minutes and 200 an hour, so a whole class scored serially fits with room to spare, and the clip after that is refused with `429` and `Retry-After`. A missing `KALPNA_API_KEY` fails closed with `503`. The throttle lives in the instance's memory, so it is a speed bump against one warm instance, not a billing control across all of them; the body cap and the provider's own limits are the hard stops.

Batch scoring needs the existing `/api/transcribe` route and a server-side `KALPNA_API_KEY`. Never put this key in the browser bundle. Serving these files with Python or opening `index.html` directly does not run the route. See [Disclosure](DISCLOSURE.md) for the audio flow.

## Files

| File | What it is |
| --- | --- |
| `index.html` | Screens: home, setup, reading, result, class |
| `styles.css` | Design system, layout, print rules |
| `app.js` | Normalisation, phonetic matching, alignment, scoring, levels, sessions, class list import, per-student history, CSV |
| `motion.js` | Screen, card, number and bar motion; optional, and off under reduced motion |
| `sw.js` | Offline shell: caches the build, network-first with a timeout, never caches the API |
| `validation/` | Agreement harness: scores recordings with the real app.js and compares them to a teacher's hand scores |
| `build.js` | The build version and the shell file list, shared by the page and the worker |
| `content.js` | Hindi and English passages, ladder items, sample roster |
| `fonts-a/b/c.css` | Self-hosted Mukta, Yatra One and Tiro Devanagari Hindi |
| `api/transcribe.js` | Server-side connection to Kalpna |
| `tests/` | Scoring, WAV and rounding test scripts |
| `DISCLOSURE.md` | Audio and class data handling |

## Honest limits

- The app scores Hindi and English readings. Live readings are capped at one minute; batch scoring transcribes and scores at most the first 45 seconds per clip. Uploads depend on the network, browser audio decoding and the speech provider.
- Live Mic sends audio to your browser's speech service. A playback copy may stay in this tab until you start another check or close the tab.
- Scoring clips sends up to the first 45 seconds of each clip through the Padho Bolke server to Kalpna for transcription. Padho Bolke does not save clips on its server. Only upload audio you have permission to share.
- Padho Bolke saves names and scores in this browser. Exports and prints can include class data. A CSV export escapes any cell that Excel would otherwise run as a formula.
- The ASER level is an estimate. Tests using written transcripts do not establish accuracy for real children's voices, regional accents or noisy classrooms.

## Run it locally

    cd D:\PadhoBolke
    node dev-server.mjs

Then open http://127.0.0.1:8000/ for the landing page and http://127.0.0.1:8000/app/ for the app. Scoring needs KALPNA_API_KEY; the server reads .env.local first, then .env, so `npx vercel env pull .env.local` puts the key there without pasting it anywhere.
