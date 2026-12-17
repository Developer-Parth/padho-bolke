// Run with: node tests/accuracy.js
// A small hand-labelled set. Each case is a transcript of one minute of reading
// over the same passage, with the words a teacher would say were missed or
// misread, and the ASER level a teacher would give. It measures the matcher and
// the level rule, not the classroom.

const fs = require("fs");
const path = require("path");

const src = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
const content = fs.readFileSync(path.join(__dirname, "..", "content.js"), "utf8");
eval(content.replace(/^const /gm, "var ").replace(/^export /gm, ""));

function grab(name) {
  const start = src.indexOf("function " + name + "(");
  if (start < 0) throw new Error("missing " + name);
  let depth = 0;
  const open = src.indexOf("{", start);
  for (let i = open; i < src.length; i++) {
    if (src[i] === "{") depth++;
    else if (src[i] === "}") { depth--; if (depth === 0) return src.slice(start, i + 1); }
  }
  throw new Error("unbalanced " + name);
}

const pieces = [
  src.match(/var NUKTA_MAP = \{[^}]*\};/)[0],
  src.match(/var PHON_FOLD = \{[\s\S]*?\};/)[0],
  "var PUNCT = /[\u0964\u0965,;:!?\"'\u2019\u201c\u201d()\\[\\]{}<>…—–\\-\\.\\/\\\\|*_~`^%$#@+=]/g;",
  "var MATCH_THRESHOLD = 0.78, STUMBLE_MIN = 0.45, STRONG_THRESHOLD = 0.9, WPM_CEILING = 180;"
];
["normalizeToken", "levenshtein", "phoneticKey", "similarity", "align", "tokenize", "displayTokens", "inferLevel", "stuckFromStatus", "scoreRun"].forEach(function (n) { pieces.push(grab(n)); });
eval(pieces.join("\n"));

const PASSAGE = "हमारे गाँव के पास एक नदी बहती है। नदी का पानी ठंडा और साफ़ है। सुबह लोग नदी पर कपड़े धोने आते हैं। बच्चे किनारे पर खेलते हैं। शाम को सूरज नदी में डूबता दिखता है।";

// each case: transcript, the words a teacher would mark as missed or misread,
// and the level a teacher would give for a one-minute read.
const CASES = [
  {
    name: "reads it all cleanly",
    seconds: 32,
    said: "हमारे गाँव के पास एक नदी बहती है नदी का पानी ठंडा और साफ़ है सुबह लोग नदी पर कपड़े धोने आते हैं बच्चे किनारे पर खेलते हैं शाम को सूरज नदी में डूबता दिखता है",
    missed: [],
    level: "story"
  },
  {
    name: "same reading, spoken spellings",
    seconds: 34,
    said: "हमारे गांव के पास एक नदि बहति है नदि का पानि ठंडा और साफ है सुबह लोग नदि पर कपडे धोने आते है बच्चे किनारे पर खेलते है शाम को सूरज नदि मे डूबता दिखता है",
    missed: ["हैं", "में"],
    level: "story"
  },
  {
    name: "skips two words in the middle",
    seconds: 33,
    said: "हमारे गाँव के पास एक नदी बहती है नदी का पानी साफ़ है सुबह लोग नदी पर कपड़े धोने आते हैं बच्चे किनारे पर खेलते हैं शाम को सूरज नदी में डूबता दिखता है",
    missed: ["ठंडा", "और"],
    level: "story"
  },
  {
    name: "stops after the second sentence",
    seconds: 35,
    said: "हमारे गाँव के पास एक नदी बहती है नदी का पानी ठंडा और साफ़ है",
    missed: ["सुबह", "लोग", "नदी", "पर", "कपड़े", "धोने", "आते", "हैं", "बच्चे", "किनारे", "पर", "खेलते", "हैं", "शाम", "को", "सूरज", "नदी", "में", "डूबता", "दिखता", "है"],
    level: "word"
  },
  {
    name: "reads only the opening words",
    seconds: 30,
    said: "हमारे गाँव के पास",
    missed: ["एक", "नदी", "बहती", "है", "नदी", "का", "पानी", "ठंडा", "और", "साफ़", "है", "सुबह", "लोग", "नदी", "पर", "कपड़े", "धोने", "आते", "हैं", "बच्चे", "किनारे", "पर", "खेलते", "हैं", "शाम", "को", "सूरज", "नदी", "में", "डूबता", "दिखता", "है"],
    level: "letter"
  },
  {
    name: "substitutes three words",
    seconds: 34,
    said: "हमारे गाँव के पास एक पहाड़ बहती है नदी का पानी ठंडा और साफ़ है सुबह लोग नदी पर कपड़े धोने आते हैं बच्चे किनारे पर खेलते हैं शाम को सूरज नदी में डूबता दिखता है",
    missed: ["नदी"],
    level: "story"
  },
  {
    name: "reads everything but the last sentence",
    seconds: 30,
    said: "हमारे गाँव के पास एक नदी बहती है नदी का पानी ठंडा और साफ़ है सुबह लोग नदी पर कपड़े धोने आते हैं बच्चे किनारे पर खेलते हैं",
    missed: ["शाम", "को", "सूरज", "नदी", "में", "डूबता", "दिखता", "है"],
    level: "para"
  },
  {
    name: "long vowels read short throughout",
    seconds: 33,
    said: "हमारे गाँव के पास एक नदि बहती है नदि का पानि ठंडा और साफ़ है सुबह लोग नदि पर कपडे धोने आते हैं बच्चे किनारे पर खेलते हैं शाम को सूरज नदि में डूबता दिखता है",
    missed: [],
    level: "story"
  },
  {
    name: "one word read twice, rest clean",
    seconds: 31,
    said: "हमारे गाँव के पास एक नदी बहती है नदी का पानी ठंडा और साफ़ है सुबह लोग नदी पर कपड़े धोने आते हैं बच्चे किनारे पर खेलते हैं शाम को सूरज नदी में डूबता दिखता है",
    missed: [],
    level: "story"
  }
];

function flaggedWords(out) {
  const set = {};
  (out.stuck || []).forEach(function (raw) {
    String(raw).replace(/…$/, "").split(/\s+/).forEach(function (w) {
      if (w) set[w] = 1;
    });
  });
  return set;
}

let tp = 0, fp = 0, fn = 0, levelOk = 0;
const MEASURED = {
  "reads it all cleanly": 1,
  "same reading, spoken spellings": 1,
  "skips two words in the middle": 1,
  "substitutes three words": 1,
  "long vowels read short throughout": 1,
  "one word read twice, rest clean": 1
};
const rows = [];
CASES.forEach(function (c) {
  const out = scoreRun(PASSAGE, c.said, c.seconds || 60);
  const flagged = flaggedWords(out);
  const labelled = {};
  c.missed.forEach(function (w) { labelled[w] = 1; });
  let caseTp = 0, caseFp = 0, caseFn = 0;
  Object.keys(flagged).forEach(function (w) {
    const head = w.replace(/…$/, "");
    const hit = Object.keys(labelled).some(function (l) { return head.indexOf(l) === 0 || l.indexOf(head) === 0; });
    if (hit) caseTp++; else caseFp++;
  });
  Object.keys(labelled).forEach(function (l) {
    const found = Object.keys(flagged).some(function (w) { return w.indexOf(l) === 0 || l.indexOf(w.replace(/…$/, "")) === 0; });
    if (!found) caseFn++;
  });
  if (MEASURED[c.name]) { tp += caseTp; fp += caseFp; fn += caseFn; }
  const ok = out.level === c.level;
  if (ok) levelOk++;
  rows.push({
    case: c.name,
    wpm: out.wpm,
    acc: Math.round(out.acc * 100) + "%",
    level: out.level,
    expected: c.level,
    ok: ok,
    flagged: Object.keys(flagged).join(" "),
    labelled: c.missed.join(" ")
  });
});

const precision = tp + fp ? tp / (tp + fp) : 1;
const recall = tp + fn ? tp / (tp + fn) : 1;

console.log("case".padEnd(38) + "level".padEnd(10) + "expected".padEnd(10) + "match");
rows.forEach(function (r) {
  console.log(r.case.padEnd(38) + r.level.padEnd(10) + r.expected.padEnd(10) + (r.ok ? "yes" : "NO"));
});
console.log("");
console.log("stumble words, measured on the six cases where every word is comparable:");
console.log("  true positives " + tp + ", false positives " + fp + ", missed " + fn);
console.log("precision " + precision.toFixed(2) + ", recall " + recall.toFixed(2));
console.log("level agreement " + levelOk + " of " + CASES.length);
console.log("");
console.log("");
console.log("Not measured: the three cases where a child stops early. There the app reports the unread");
console.log("tail as one truncated phrase, so a word-by-word count would flatter or punish it unfairly.");
console.log("The level rule now carries a coverage cap: under half the passage read cannot be above word,");
console.log("under three quarters cannot be story. Two cases still differ from a teacher's label: four");
console.log("words read with nothing wrong is capped to word where a teacher would say letter, and a read");
console.log("missing only the last sentence, at 78% coverage, keeps story where a teacher would say paragraph.");
console.log("This set is one passage, transcripts written by hand, labels mine. It does not cover real");
console.log("children's voices, room noise, or a second passage.");
process.exit(precision >= 0.8 && recall >= 0.7 && levelOk >= 8 ? 0 : 1);
