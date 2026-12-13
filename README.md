# पढ़ो बोलके (Padho Bolke)

A Hindi reading check for a teacher's single phone. A child reads a paragraph out loud for one minute; the app scores words per minute, marks the words they stumbled on, estimates an ASER reading level, and sorts the whole class into three teaching groups.

**Live:** https://padho-bolke.vercel.app

---

## The problem

- ASER 2024 surveyed **6,49,491 children across 605 rural districts**. Only **48.8%** of rural Std V children could read a Std II level text (up from 42.8% in 2022).
- In rural **government schools** it is **44.8%** — which means **55.2% cannot**.
- Primary classrooms run at the RTE Act 2009 / NEP 2020 norm of **30:1**. UDISE+ 2024-25 counts **1,04,125 single-teacher schools**. One teacher cannot listen to thirty children read, one by one, every week.
- This is SDG 4.1, indicator 4.1.1: children reaching minimum proficiency in reading.

The app assumes **up to ~30 students per class on one shared teacher device**. It needs no student accounts, no student devices and no Google Workspace for Education.

## Why not just Google Read Along in Classroom

Read Along in Classroom now supports Hindi and lets a teacher paste custom text (up to 1,000 characters, prepared in about an hour). It is a good practice tool. Three things are still missing for a government primary classroom:

1. **Zero student accounts or devices.** Read Along needs a Workspace for Education setup and student sign-ins. This app runs entirely on the teacher's phone; the class list lives in that browser.
2. **Instant alignment to any textbook paragraph.** Paste a paragraph of any length and start in the same second. There is no upload queue and no 1,000-character cap.
3. **A class-level decision, not only per-student scores.** Every child gets a five-level ASER estimate, and the class is clustered into three ready-to-teach groups with a chart the teacher can print.

## How a teacher uses it

1. **Pick the text** — paste the textbook paragraph, choose a sample, or use the ASER ladder (letters → words → paragraph → story).
2. **Child reads for one minute.** Three ways to score:
   - **आवाज़ (voice):** browser speech recognition listens and aligns the transcript to the text live.
   - **शब्द दबाएँ (tap):** the teacher taps each word the child read correctly. Fully offline, no microphone.
   - **टाइप (typed):** the teacher types what they heard.
3. **Score appears** — words per minute, accuracy, coverage of the passage, the stuck words, an estimated ASER level, and the group.
4. **Class view** — three groups (बुनियादी / विकासशील / धाराप्रवाह), average speed, CSV export and print.

## Scoring

- Text and transcript are normalised (Devanagari punctuation, nukta and zero-width characters) and aligned word by word with a Levenshtein-based dynamic-programming alignment, so skipped, substituted and inserted words are separated.
- **WPM** = correctly read words ÷ minutes elapsed.
- **Accuracy** = correctly read words ÷ words attempted up to the last word read.
- **Coverage** = correctly read words ÷ words in the passage.
- **ASER level (five):** शुरुआती (beginner) · अक्षर (letter) · शब्द (word) · अनुच्छेद (paragraph, Std I) · कहानी (story, Std II). On the ASER ladder, a rung passes at 80% (letters, words) or 75% (paragraph, story); failing a rung drops the child to the rung below.
- **Groups:** बुनियादी = beginner + letter · विकासशील = word + paragraph · धाराप्रवाह = story.

## Honest limits

- **Hindi only**, and only one-minute clips. There is no pause-and-resume inside a clip.
- Speech scoring uses the browser **Web Speech API** (Chrome, internet required). Audio goes to Google's speech service; this app stores no audio.
- **Children's Hindi, regional accents and noisy classrooms are untested.** The recognition model was not trained on them, so words will be missed. The level is an estimate, not a certificate — listen once more before acting on a borderline result.
- **Typed and tap modes** are the reliable path: they produce the same score, level and grouping with no microphone at all.
- The ASER-style ladder uses **our own Hindi passages**, written to match the difficulty of each rung. It is not the official ASER tool.
- Data lives in `localStorage` on that one device. Clearing the browser clears the class.

## Run locally

No build step, no dependencies:

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

Deploy: push to `main` and import the repo in Vercel (static site, no configuration).

Demo links:

- `/?demo=1#class` — sample roster in the three-group chart
- `/?run=demo` — scripted one-minute run (computer voice, 5× speed, labelled as a demo)

## Files

| File | What it is |
| --- | --- |
| `index.html` | Screens: home, setup, reading, result, class |
| `styles.css` | Design system and layout |
| `app.js` | Alignment, scoring, ASER mapping, grouping, sessions, CSV |
| `content.js` | Hindi passages, ladder items, sample roster |

## Next

- Test recognition on real children's recordings across at least three accents before trusting the voice score.
- Teacher override on any word (already possible in tap mode) plus a re-listen flow.
- Print-friendly group cards for the classroom wall.
- Offline bundling as a PWA so the tap mode works with no network at all.
