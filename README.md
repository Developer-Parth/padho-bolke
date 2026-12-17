# पढ़ो बोलके (Padho Bolke)

A Hindi reading check for a teacher's single phone. A child reads a paragraph out loud for one minute; the app scores words per minute, marks the words they stumbled on, estimates an ASER reading level, sorts the whole class into three teaching groups, and turns each group's own missed words into the next lesson.

**Live:** https://padho-bolke-5xnh.vercel.app/
**Offline:** open `index.html` from this repo in Chrome. No server, no build step, no network needed for the typed and tap paths.

---

## The problem

- ASER 2024: only **48.8%** of rural Std V children can read a Std II level text (42.8% in 2022).
- In rural **government schools** it is **44.8%**, so **55.2% cannot**.
- Primary classrooms run near the RTE 2009 / NEP 2020 norm of **30:1**. One teacher cannot listen to thirty children read, one by one, every week.
- This is SDG 4.1, indicator 4.1.1: children reaching minimum proficiency in reading.

The app assumes **up to ~30 students on one shared teacher device**. No student accounts, no student devices, no Google Workspace.

## What it does

1. **Pick the text** — paste any textbook paragraph, choose a sample, or climb the ASER ladder (letters → words → paragraph → story).
2. **Score one child in a minute**, three ways:
   - **आवाज़ (voice)** — the browser's own speech recognition, Hindi.
   - **शब्द दबाएँ (tap)** — the teacher taps each word read correctly. Fully offline.
   - **टाइप (typed)** — the teacher types what they heard. Fully offline, and the default.
3. **Result card** — words per minute, accuracy, coverage, the stumbled words, the suggested ASER level, the group, and the teacher's confirm-or-override control.
4. **Class board** — three groups, one card per child, each child's trend since their first check, tap a card for every past check, each group's own stumbled words with a task built from them, CSV export and print.

The class board starts seeded with **27 anonymised students (छात्र 04–30)** spread across all five levels, so the board, the counts, the stumble words and the remediation are populated on first open. Three demo slots (छात्र 01–03) start empty and fill when a demo clip is played.

## Scoring, in full

- Text and transcript are normalised, then aligned word by word with a Levenshtein dynamic-programming alignment.
- **Devanagari phonetic matching:** before comparing, both words are folded — nukta letters to their base, श/ष/स, ब/व, ण/न, anusvara and candrabindu, halant dropped, long and short i and u merged. The better of plain and folded comparison is used, so रोज़/रोज and स्कूल/स्कुल match while नदी and पहाड़ do not.
- **Thresholds:** similarity **0.78 or above** counts as read, **0.45 to 0.77** is a stumble, below that is a skip.
- **WPM** = correctly read words ÷ minutes. **Accuracy** = correctly read ÷ the words the child actually attempted, so a word never read is not counted as an error; **coverage** carries how much of the passage that was.
- **Level** comes from WPM and accuracy together: story at 50 wpm and 85%, paragraph at 35 wpm or 70%, word at 20 or 45%, letter at 10 or 25%, otherwise beginner.
- **Coverage caps**, so a short clean read is never called fluent: under **25%** read cannot be above letter, under **50%** cannot be above word, and **story needs 85%** of the passage read.
- **Groups:** बुनियादी = beginner + letter · विकासशील = word + paragraph · धाराप्रवाह = story.
- A child who stops early has the unread tail reported as stumbles instead of "nothing missed".

## Evidence

Two node scripts, no dependencies:

```bash
node tests/phonetic.test.js   # 18 cases: spelling variants accepted, different words rejected
node tests/accuracy.js        # 9 hand-labelled readings, level and stumble accuracy
node tests/edge.test.js       # 12 cases: empty input, one word, zero seconds, junk, a long passage read partly
```

Current numbers from `tests/accuracy.js`:

- Stumble detection on the six cases where every word is comparable: **precision 1.00, recall 1.00**.
- **Level agreement 9 of 9** with the teacher's label, after the coverage caps.
- `tests/phonetic.test.js`: **18 passed, 0 failed**.
- `tests/edge.test.js`: **12 passed, 0 failed** — nothing throws, no NaN, and a long passage read a twelfth of the way reports full accuracy for what was read but stays at letter level through the coverage cap.

What the accuracy set does **not** cover: it is one passage, transcripts written by hand, and the labels are ours. It says nothing about real children's voices, regional accents, or a noisy room.

## Accessibility

Hindi `lang`, a skip link to main, one `main`, one `nav`, one `footer`, a single `h1` per page with clean heading order, an accessible name on every input and button, one `aria-live` status region, visible `:focus` styling, body text at 17px, and a print stylesheet for the class sheet. Not yet verified with a screen reader.

## Run it

```bash
python3 -m http.server 8000     # then open http://localhost:8000
```

Or open `index.html` directly. There is no build step and no dependencies; the three Devanagari faces are self-hosted as base64 inside `fonts-a.css`, `fonts-b.css` and `fonts-c.css`, so the page looks identical offline.

Deploy: import the repo in Vercel as a static site, no configuration.

## Files

| File | What it is |
| --- | --- |
| `index.html` | Screens: home, setup, reading, result, class |
| `styles.css` | Design system, layout, print rules |
| `app.js` | Normalisation, phonetic matching, alignment, scoring, levels, sessions, history, CSV |
| `content.js` | Hindi passages, ladder items, sample roster |
| `fonts-a/b/c.css` | Self-hosted Mukta, Yatra One and Tiro Devanagari Hindi |
| `tests/` | Phonetic and accuracy test scripts |
| `DISCLOSURE.md` | Every borrowed library, API and AI-generated asset |

## Honest limits

- **Hindi only**, one-minute clips, no pause-and-resume inside a clip.
- Voice mode needs Chrome and a network; audio goes to Google's speech service and this app stores none of it. Typed and tap modes are the reliable path.
- **Real children's voices, accents and noisy classrooms are untested.** The level is an estimate; the teacher confirms it.
- The passages are ours, written to match each rung's difficulty. This is not the official ASER tool.
- Data lives in `localStorage` on one device. Clearing the browser clears the class.
- **Unverified so far:** that the demo clips are audible on the demo laptop, that live microphone transcription works end to end, that a printed page looks right, and that the offline copy opens from `file://` with the network off. Each is a five-second check on the machine that will run the demo.
