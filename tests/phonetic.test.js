// Run with: node tests/phonetic.test.js
// Reads app.js, pulls out the matching functions, and checks that Devanagari
// spelling variants that a real reader or a speech engine produces still score
// as correct, while genuinely different words do not.

const fs = require("fs");
const path = require("path");

const src = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
const content = fs.readFileSync(path.join(__dirname, "..", "content.js"), "utf8");
eval(content.replace(/^const /gm, "var ").replace(/^export /gm, ""));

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

const pieces = [
  src.match(/var NUKTA_MAP = \{[^}]*\};/)[0],
  src.match(/var PHON_FOLD = \{[\s\S]*?\};/)[0],
  "var PUNCT = /[\u0964\u0965,;:!?\"'\u2019\u201c\u201d()\\[\\]{}<>…—–\\-\\.\\/\\\\|*_~`^%$#@+=]/g;",
  "var MATCH_THRESHOLD = 0.78, STUMBLE_MIN = 0.45, STRONG_THRESHOLD = 0.82, WPM_CEILING = 180;"
];
["normalizeToken", "levenshtein", "phoneticKey", "similarity", "align", "tokenize", "displayTokens", "inferLevel", "fluencyGuard", "stuckFromStatus", "scoreRun"].forEach(function (n) {
  pieces.push(grab(n));
});
eval(pieces.join("\n"));

let pass = 0, fail = 0;
function check(label, got, want) {
  if (got === want) { pass++; return; }
  fail++;
  console.log("FAIL  " + label + "  got " + got + " want " + want);
}
function checkTrue(label, cond, extra) {
  if (cond) { pass++; return; }
  fail++;
  console.log("FAIL  " + label + (extra ? "  " + extra : ""));
}

const same = [
  ["गांव", "गाँव", "anusvara against candrabindu"],
  ["साफ़", "साफ", "nukta dropped"],
  ["ज़रूर", "जरूर", "nukta written as the base letter"],
  ["पानी", "पानि", "long and short i"],
  ["स्कूल", "सकूल", "halant dropped"],
  ["कसम", "कशम", "s and sh inside a word"],
  ["बच्चे", "वच्चे", "b and v"]
];

const different = [
  ["नदी", "पहाड़", "river and mountain"],
  ["सूरज", "स्कूल", "sun and school"],
  ["पानी", "पत्थर", "water and stone"],
  ["बहुत", "भाई", "very and brother"],
  ["खेलते", "कपड़े", "play and clothes"],
  ["शाम", "साम", "sh and s at the start of a word"],
  ["साल", "शाल", "year and shawl"],
  ["मान", "मन", "respect and mind"],
  ["काम", "कम", "work and less"]
];

for (const [a, b, why] of same) {
  checkTrue("same word accepted: " + a + " / " + b + " (" + why + ")", similarity(a, b) >= 0.78, "score " + similarity(a, b).toFixed(2));
}
for (const [a, b, why] of different) {
  checkTrue("different word rejected: " + a + " / " + b + " (" + why + ")", similarity(a, b) < 0.78, "score " + similarity(a, b).toFixed(2));
}

const rescued = same.filter(function (p) {
  const naive = 1 - levenshtein(p[0], p[1]) / Math.max(p[0].length, p[1].length);
  return naive < 0.78 && similarity(p[0], p[1]) >= 0.78;
});
checkTrue("at least four pairs are rescued that plain string comparison misses", rescued.length >= 4, "rescued " + rescued.length);

const passage = "हमारे गाँव के पास एक नदी बहती है। नदी का पानी ठंडा और साफ़ है।";
const noisy = "हमारे गांव के पास एक नदी बहती है नदी का पानि ठंडा और साफ है";
const clean = scoreRun(passage, noisy, 20);
check("a spelling-variant reading keeps every word", clean.matched, 15);
check("no false stumbles from spelling variants", clean.stuck.length, 0);
check("accuracy is full on a correct reading", Math.round(clean.acc * 100), 100);

const short = scoreRun(passage, "हमारे गाँव", 20);
check("a partial reading is not scored as the whole passage", short.matched, 2);
checkTrue("a partial reading still names what was missed", short.stuck.length > 0, "stuck " + short.stuck.length);

console.log("\n" + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
