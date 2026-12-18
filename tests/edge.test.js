// Run with: node tests/edge.test.js
// Odd inputs a judge can produce in a live demo: nothing typed, one word,
// zero seconds, a wall of text, and a long passage read only partly.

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
  "var MATCH_THRESHOLD = 0.78, STUMBLE_MIN = 0.45, STRONG_THRESHOLD = 0.82, WPM_CEILING = 180;"
];
["normalizeToken", "levenshtein", "phoneticKey", "similarity", "align", "tokenize", "displayTokens", "inferLevel", "fluencyGuard", "stuckFromStatus", "scoreRun"].forEach(function (n) { pieces.push(grab(n)); });
eval(pieces.join("\n"));

let pass = 0, fail = 0;
function check(label, cond, extra) {
  if (cond) { pass++; return; }
  fail++;
  console.log("FAIL  " + label + (extra ? "  " + extra : ""));
}
function sane(o) {
  return [o.wpm, o.acc, o.coverage].every(function (v) { return typeof v === "number" && isFinite(v); });
}

const passage = "हमारे गाँव के पास एक नदी बहती है। नदी का पानी ठंडा और साफ़ है।";

const empty = scoreRun(passage, "", 60);
check("empty transcript does not throw", sane(empty));
check("empty transcript reads zero", empty.wpm === 0 && empty.matched === 0);
check("empty transcript is beginner", empty.level === "beginner");

const oneWord = scoreRun("नदी", "नदी", 20);
check("single word passage scores cleanly", sane(oneWord) && oneWord.acc === 1);

const zeroSeconds = scoreRun(passage, "हमारे गाँव", 0);
check("zero seconds does not divide by zero", sane(zeroSeconds) && zeroSeconds.wpm < 200);
const negative = scoreRun(passage, "हमारे गाँव", -30);
check("negative seconds does not throw", sane(negative));

const wall = scoreRun(passage, Array(500).fill("नदी").join(" "), 60);
check("a wall of repeated words does not throw", sane(wall));

const junk = scoreRun(passage, "abc def 😀 ।।।", 60);
check("latin, emoji and punctuation only reads nothing", sane(junk) && junk.matched === 0);

const sentence = "सुबह सूरज निकलता है और पक्षी गाते हैं। बच्चे स्कूल जाते हैं और पढ़ाई करते हैं। माँ खाना बनाती है। पिता खेत में काम करते हैं।";
const longPassage = Array(10).fill(sentence).join(" ");
const words = longPassage.split(/\s+/).filter(Boolean);
const firstThirty = words.slice(0, 30).join(" ");

const partial = scoreRun(longPassage, firstThirty, 30);
check("a long passage read partly still reports full accuracy for what was read", partial.acc > 0.95, "acc " + partial.acc.toFixed(2));
check("a long passage read partly has low coverage", partial.coverage < 0.2, "coverage " + partial.coverage.toFixed(2));
check("a long passage read partly cannot be a fluent level", partial.level === "letter" || partial.level === "beginner", "level " + partial.level);

const full = scoreRun(longPassage, longPassage, 60);
check("reading the whole long passage is story level", full.level === "story", "level " + full.level);

// The rate guard: accuracy alone must not make a slow reading fluent.
const slowPassage = "मेरा घर बहुत बड़ा है";
const slowHeard = "मेरा घर बहुत बड़ा है जल कम";
const slow = scoreRun(slowPassage, slowHeard, 60);
check("a 5 wpm run at full accuracy is not labelled para",
  slow.level !== "para", "level " + slow.level + " at " + slow.wpm + " wpm, acc " + Math.round(slow.acc * 100) + "%");
check("the rate guard steps it down to letter", slow.level, "letter");

console.log("\n" + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
