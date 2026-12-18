// Run with: node tests/word-review.test.js
// The result page reviews words one at a time, so the scorer has to say which
// recorded word sits behind each passage word. These checks pin that evidence
// down and prove the numbers the app already showed did not move.

const fs = require("fs");
const path = require("path");

function appPath() {
  const candidates = [
    path.join(__dirname, "..", "app", "app.js"),
    path.join(__dirname, "..", "app.js")
  ];
  for (const p of candidates) if (fs.existsSync(p)) return p;
  throw new Error("app.js not found");
}

const file = appPath();
const src = fs.readFileSync(file, "utf8");
const content = fs.readFileSync(path.join(path.dirname(file), "content.js"), "utf8");

function grab(name) {
  const start = src.indexOf("function " + name + "(");
  if (start < 0) throw new Error("missing function: " + name);
  let depth = 0;
  const open = src.indexOf("{", start);
  for (let i = open; i < src.length; i++) {
    if (src[i] === "{") depth++;
    else if (src[i] === "}") {
      depth--;
      if (depth === 0) return src.slice(start, i + 1);
    }
  }
  throw new Error("unbalanced: " + name);
}

const PB_LEVELS = new Function(content.replace(/^const /gm, "var ").replace(/^export /gm, "") + "; return PB_LEVELS;")();
const pieces = [
  src.match(/var NUKTA_MAP = \{[^}]*\};/)[0],
  src.match(/var PHON_FOLD = \{[\s\S]*?\};/)[0],
  "var PUNCT = /[\u0964\u0965,;:!?\"'\u2019\u201c\u201d()\\[\\]{}<>…—–\\-\\.\\/\\\\|*_~`^%$#@+=]/g;",
  "var MATCH_THRESHOLD = 0.78, STUMBLE_MIN = 0.45, STRONG_THRESHOLD = 0.82, WPM_CEILING = 180;"
];
["normalizeToken", "levenshtein", "phoneticKey", "similarity", "align", "tokenize", "displayTokens", "inferLevel", "fluencyGuard", "stuckFromStatus", "scoreRun"].forEach(function (n) {
  pieces.push(grab(n));
});
const api = new Function("PB_LEVELS", pieces.join("\n") + "\nreturn { align: align, scoreRun: scoreRun, tokenize: tokenize };");
const { align, scoreRun, tokenize } = api(PB_LEVELS);

let pass = 0, fail = 0;
function check(label, got, want) {
  const a = JSON.stringify(got), b = JSON.stringify(want);
  if (a === b) { pass++; return; }
  fail++;
  console.log("FAIL  " + label + "  got " + a + " want " + b);
}

// A word that was read differently: the passage word points at the recorded word.
{
  const r = scoreRun("the cat sat on the mat", "the cat sat the mat", 12);
  check("skipped word keeps no recorded word", r.heardAt, [0, 1, 2, -1, 3, 4]);
  check("the skipped word is still skipped", r.status, ["match", "match", "match", "skip", "match", "match"]);
  check("the last recorded word is known", r.lastHeardIndex, 5);
  check("nothing repeats here", r.repeatAt, [false, false, false, false, false, false]);
}

// A substitution that the old scorer already called a stumble: the review may
// name the recorded word, and nothing else changes.
{
  const r = scoreRun("a pond by the road", "upon by the road", 12);
  check("the recorded word behind a substitution", r.heardAt, [-1, 0, 1, 2, 3]);
  check("the substitution status is untouched", r.status, ["skip", "sub", "match", "match", "match"]);
  check("the substituted word keeps its old status", r.status[1], "sub");
}

// A doubled word in the transcript: reported as a repeat, never as an extra stumble.
{
  const r = scoreRun("the cat sat on the mat", "the cat cat sat on the mat", 12);
  check("every passage word still matches", r.status, ["match", "match", "match", "match", "match", "match"]);
  check("the repeated word is flagged once", r.repeatAt, [false, true, false, false, false, false]);
  check("a repeat does not count as a stumble", r.stuck, []);
}

// Hindi keeps its spelling tolerance and gains the same evidence.
{
  const text = "सूरज पहाड़ों के पीछे से निकला और गाँव जाग उठा";
  const exact = scoreRun(text, text, 20);
  check("an exact Hindi read matches every word", exact.status.every(function (s) { return s === "match"; }), true);
  check("an exact Hindi read repeats nothing", exact.repeatAt.every(function (v) { return v === false; }), true);
  const dropped = text.split(" ");
  dropped.splice(3, 1);
  const r = scoreRun(text, dropped.join(" "), 20);
  check("a dropped Hindi word keeps no recorded word", r.heardAt[3], -1);
  check("a dropped Hindi word is skipped", r.status[3], "skip");
  check("the word after it is still matched", r.status[4], "match");
}

// The numbers the result screen shows are the same ones as before this change.
{
  const p = "The sun rose over the hills and the village woke to the sound of birds.";
  const h = "the sun rose over the hill and the village woke to the sound of bird";
  const r = scoreRun(p, h, 30);
  check("counts are unchanged", [r.matched, r.attempted, r.skipped], [13, 15, 0]);
  check("rate and accuracy are unchanged", [r.wpm, Math.round(r.acc * 100)], [26, 87]);
  check("level and group are unchanged", [r.level, r.group], ["para", 2]);
  check("stumbles are unchanged", r.stuck, ["hills", "birds"]);
  check("coverage is unchanged", Math.round(r.coverage * 100), 87);
}

// The evidence fields are the only additions.
{
  const r = scoreRun("one two three", "one two three", 10);
  check("scorer keys", Object.keys(r).sort(), ["acc", "attempted", "coverage", "group", "heardAt", "lastHeardIndex", "level", "matched", "repeatAt", "seconds", "sims", "skipped", "spokenTokens", "status", "stuck", "tokens", "wpm"]);
  check("spoken tokens are the recorded words", r.spokenTokens, ["one", "two", "three"]);
}

// align is still the same shape for callers that only read status and sims.
{
  const a = align(tokenize("one two"), tokenize("one too"));
  check("align returns status and sims", [Array.isArray(a.status), Array.isArray(a.sims)], [true, true]);
  check("align status length", a.status.length, 2);
}

console.log("word review: " + pass + " passed, " + fail + " failed");
if (fail) process.exit(1);
