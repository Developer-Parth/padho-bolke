# Validation harness

One question: **does our words per minute and our level agree with a teacher who scored the same recordings by hand?**

Everything else here exists to answer that honestly.

```bash
node validation/validate.js                                   # the sample recordings
node validation/validate.js --teacher validation/teacher.csv   # with hand scores
node validation/validate.js --data path/to/recordings --teacher path/to/teacher.csv --top 10
node validation/validate.js --json                             # the same numbers, machine readable
```

No dependencies. Node 18 or newer. Nothing is uploaded anywhere.

## It scores with the app's real code

`lib/load-app.js` reads the actual `app.js` from the repository root, gives it a small `document` and `window` shim so its boot section can run in Node, and takes `scoreRun`, `inferLevel`, `fluencyGuard` and the level tables out of the same closure the browser uses. No copy of the scorer lives in this folder, so the harness cannot drift from the app.

`tests/validation.test.js` guards that in two ways: it scores the same inputs through this loader and through an independent extraction of the same file, and it fails if the two disagree on words per minute, accuracy, level or stumbled words. The report header prints the sha256 of the `app.js` that produced the numbers, so a result can always be tied to a build.

## What a recording is

One JSON file per recording in the data folder:

```json
{
  "id": "r01",
  "passage": "मेरा बस्ता नीला है। इसमें किताब, कॉपी और पेन रहते हैं। …",
  "transcript": "मेरा बस्ता नीला है इसमें किताब कॉपी और पेन रहते हैं",
  "seconds": 40,
  "audio": "r01.wav",
  "note": "clean read"
}
```

- `passage` is the text the child was given, exactly as the app would show it.
- `transcript` is what the child actually read, word for word, as a teacher or a transcription would write it. Use `""` for a recording where nothing was heard.
- `seconds` is how long the child read, the same number the app is given in Type heard mode.
- `audio` and `note` are optional and only for the reader's benefit; the harness does not open the audio.

The harness scores the transcript, which is exactly what the app scores in Type heard mode, and the same alignment the app uses for a microphone run.

## The teacher CSV

Four columns, one row per recording:

```csv
id,wcpm,attempted,level
r01,38,28,para
r02,31,34,para
```

- `id` matches the recording's `id`.
- `wcpm` is the teacher's words correct per minute, as the teacher counted them.
- `attempted` is how many words the child attempted, which the harness turns into the teacher's accuracy using the recording length.
- `level` is one of `beginner`, `letter`, `word`, `para`, `story`. The Hindi names (शुरुआती, अक्षर, शब्द, अनुच्छेद, कहानी) and `paragraph` are accepted too.

Lines starting with `#` are ignored, so a sheet can carry notes. A row whose `wcpm` is not a number is skipped and reported. `validation/teacher.example.csv` is a filled example for the eight sample recordings: copy it to `validation/teacher.csv` to see a full report.

## What it prints

Per recording: the app's words per minute, level, coverage and accuracy. With teacher scores, also the teacher's numbers beside them and the difference.

Then the agreement statistics:

| Number | What it means |
| --- | --- |
| Pearson r (wpm) | how closely the two rates move together on a straight line |
| Spearman rho (wpm) | the same, on ranks, so one wild recording cannot carry it |
| Bland-Altman bias | the average of app minus teacher, in words per minute, with 95% limits of agreement. A bias of +3 means the app reads a little faster than the teacher, consistently |
| Level exact agreement | rows where the app and the teacher gave the same ASER level |
| Group agreement | rows where they landed in the same teaching group, which is what changes a lesson plan |
| Cohen's kappa (group) | group agreement corrected for what chance alone would produce |
| Quadratic weighted kappa | level agreement, where being one level out costs less than being three out |
| Confusion matrix | rows are the teacher, columns are the app, so a column that is too high is the app over-rating children |
| Worst disagreements | the rows that disagree most, with the near-miss words that caused them |

A near-miss word is a substitution just under the match cut. That is the shape of a fold that did not cover a real misreading, so it is the first thing to look at when a row disagrees.

## With no teacher data it refuses

If there is no teacher CSV, the harness prints the per-recording table and says plainly that agreement cannot be computed, and why. It does not print a zero, a placeholder, or an estimate. `tests/validation.test.js` checks that refusal, because a harness that invents a number when it has no data is worse than no harness.

## Running it on a real class

1. Record 30 children reading one passage, one file each, and note how long each read.
2. Have the teacher listen and write down, per child, the words correct per minute, the words attempted, and their level from the five ASER levels. Do this without seeing the app's scores.
3. For each recording, write the transcript and one JSON file as above. The transcripts can come from the app's own transcription or from the teacher typing what was heard.
4. Put the 30 JSON files in one folder and the 30 rows in one CSV, then:

```bash
node validation/validate.js --data path/to/recordings --teacher path/to/teacher.csv
```

Thirty recordings is the smallest number worth reading. Below about twenty, one disagreement moves the correlation a long way, and the limits of agreement are too wide to mean much.

## The sample data is not evidence

The eight recordings in `data/` are written transcripts on the app's own sample passages, made to exercise the harness, including one recording with no transcript at all. They are not real children, and the agreement numbers you get from `teacher.example.csv` say nothing about how the app performs in a classroom. They exist so the harness can be run, read and tested before real recordings exist.
