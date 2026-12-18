// Run with: node tests/validation.test.js
// The validation harness is only worth anything if its numbers are the app's
// numbers and if it refuses to invent agreement it does not have. Both are
// pinned here, plus the statistics themselves against hand-computed values.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const stats = require(path.join(root, 'validation', 'lib', 'stats.js'));
const { loadApp } = require(path.join(root, 'validation', 'lib', 'load-app.js'));

let passed = 0, failed = 0;
function ok(name, fn) {
  try { fn(); passed++; }
  catch (e) { failed++; process.exitCode = 1; console.error('FAIL ' + name + '\n  ' + e.message); }
}

// ---------- the statistics ----------

ok('pearson on a perfect straight line is 1', () => {
  assert.equal(stats.pearson([1, 2, 3, 4], [2, 4, 6, 8]), 1);
});

ok('pearson on an inverted line is -1', () => {
  assert.equal(stats.pearson([1, 2, 3, 4], [8, 6, 4, 2]), -1);
});

ok('pearson is null when a column never moves', () => {
  assert.equal(stats.pearson([5, 5, 5], [1, 2, 3]), null);
});

ok('spearman handles ties by average rank', () => {
  // ranks of [10, 20, 20, 30] are [1, 2.5, 2.5, 4]
  assert.deepEqual(Array.from(stats.ranks([10, 20, 20, 30])), [1, 2.5, 2.5, 4]);
  assert.equal(stats.spearman([10, 20, 20, 30], [1, 2, 2, 3]), 1);
});

ok('bland-altman reports the bias and its limits', () => {
  const ba = stats.blandAltman([10, 20, 30], [8, 18, 28]);
  assert.equal(ba.bias, 2);
  assert.equal(ba.sd, 0);
  assert.equal(ba.lower, 2);
  assert.equal(ba.upper, 2);
});

ok('cohen kappa is 1 for perfect agreement and 0 for chance-level agreement', () => {
  assert.equal(stats.cohenKappa(['a', 'b', 'a', 'b'], ['a', 'b', 'a', 'b']), 1);
  // two raters, each split half and half, agreeing exactly half the time
  const r = stats.cohenKappa([1, 1, 2, 2], [1, 2, 1, 2]);
  assert.equal(Math.round(r * 1000) / 1000, 0);
});

ok('quadratic weighted kappa penalises distance, not just disagreement', () => {
  const levels = stats.LEVELS;
  assert.equal(stats.quadraticWeightedKappa(levels, levels), 1);
  // one step out on every row costs less than three steps out
  const near = ['letter', 'word', 'para', 'story'];
  const far = ['story', 'story', 'beginner', 'beginner'];
  const base = ['beginner', 'letter', 'word', 'para'];
  const nearK = stats.quadraticWeightedKappa(near, base);
  const farK = stats.quadraticWeightedKappa(far, base);
  assert.ok(nearK > farK, 'a one-level miss should score higher than a three-level miss');
});

ok('the confusion matrix counts rows as teacher and columns as app', () => {
  const m = stats.confusion(['para', 'word'], ['word', 'word']);
  const wordRow = stats.LEVELS.indexOf('word');
  const paraCol = stats.LEVELS.indexOf('para');
  const wordCol = stats.LEVELS.indexOf('word');
  assert.equal(m[wordRow][paraCol], 1, 'teacher said word, app said para');
  assert.equal(m[wordRow][wordCol], 1);
});

ok('group agreement uses the three teaching groups', () => {
  // letter/beginner are both group 1, word/para both group 2, story is 3
  const ga = stats.groupAgreement(['letter', 'story', 'word'], ['beginner', 'story', 'para']);
  assert.deepEqual({ agree: ga.agree, total: ga.total }, { agree: 3, total: 3 });
  const gb = stats.groupAgreement(['letter'], ['word']);
  assert.deepEqual({ agree: gb.agree, total: gb.total }, { agree: 0, total: 1 });
});

// ---------- the harness scores with the app's own code ----------

const app = loadApp();

function naiveScore(passage, heard, seconds) {
  // An independent extraction of the same file, the way tests/accuracy.js does
  // it: pull the function sources out by name and evaluate them separately.
  const vm = require('node:vm');
  const source = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  const content = fs.readFileSync(path.join(root, 'content.js'), 'utf8');
  function grab(name) {
    const start = source.indexOf('function ' + name + '(');
    if (start < 0) throw new Error('missing ' + name);
    let depth = 0;
    const open = source.indexOf('{', start);
    for (let i = open; i < source.length; i++) {
      if (source[i] === '{') depth++;
      else if (source[i] === '}') { depth--; if (depth === 0) return source.slice(start, i + 1); }
    }
    throw new Error('unbalanced ' + name);
  }
  const pieces = [
    source.match(/var NUKTA_MAP = \{[^}]*\};/)[0],
    source.match(/var PHON_FOLD = \{[\s\S]*?\};/)[0],
    'var PUNCT = /[\\u0964\\u0965,;:!?"\'\\u2019\\u201c\\u201d()\\[\\]{}<>…—–\\-\\.\\/\\\\|*_~`^%$#@+=]/g;',
    'var MATCH_THRESHOLD = 0.78, STUMBLE_MIN = 0.45, STRONG_THRESHOLD = 0.82, WPM_CEILING = 180;'
  ];
  ['normalizeToken', 'levenshtein', 'phoneticKey', 'similarity', 'align', 'tokenize', 'displayTokens',
    'inferLevel', 'fluencyGuard', 'stuckFromStatus', 'scoreRun'].forEach((n) => pieces.push(grab(n)));
  const sandbox = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} }, document: undefined };
  vm.createContext(sandbox);
  vm.runInContext(content + '\n' + pieces.join('\n') + '\nglobalThis.__score = scoreRun;', sandbox);
  return sandbox.__score(passage, heard, seconds);
}

ok('the harness and an independent extraction of app.js agree on every input', () => {
  const cases = [
    ['मेरा बस्ता नीला है। इसमें किताब, कॉपी और पेन रहते हैं।', 'मेरा बस्ता नीला है इसमें किताब कॉपी और पेन रहते हैं', 60],
    ['हमारे गाँव के पास एक नदी बहती है। नदी का पानी ठंडा और साफ़ है।', 'हमारे गांव के पास एक नदी बहती है नदी का पानि ठंडा और साफ है', 20],
    ['एक कौआ प्यासा था। उसने एक घड़ा देखा।', 'एक कौआ प्यासा था', 60],
    ['मेरा घर बहुत बड़ा है', 'मेरा घर बहुत बड़ा है', 60],
    ['घर', '', 60],
    ['घर', 'घर', 5],
    ['साल भर बाद वह लौटा', 'शाल भर बाद वह लौटा', 30],
    ['मान और काम', 'मन और कम', 30]
  ];
  cases.forEach(([passage, heard, seconds]) => {
    const a = app.scoreRun(passage, heard, seconds);
    const b = naiveScore(passage, heard, seconds);
    assert.equal(a.wpm, b.wpm, 'wpm differs for ' + passage);
    assert.equal(a.level, b.level, 'level differs for ' + passage);
    assert.equal(a.acc, b.acc, 'accuracy differs for ' + passage);
    assert.deepEqual(Array.from(a.stuck), Array.from(b.stuck), 'stumbled words differ for ' + passage);
  });
});

ok('the harness reports the sha256 of the app.js it scored with', () => {
  assert.match(app.APP_SHA256, /^[0-9a-f]{64}$/);
});

ok('the level tables come from the app, not from the harness', () => {
  assert.deepEqual(Object.keys(app.PB_LEVELS).sort(), ['beginner', 'letter', 'para', 'story', 'word']);
  assert.equal(app.PB_LEVELS.para.group, 2);
  assert.equal(app.PB_GROUPS[3].name, 'धाराप्रवाह');
});

// ---------- the command line ----------

function runHarness(args) {
  return execFileSync(process.execPath, [path.join(root, 'validation', 'validate.js')].concat(args), {
    encoding: 'utf8',
    cwd: root
  });
}

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'pb-validation-'));
}

ok('with no teacher data it prints the table and refuses to compute agreement', () => {
  const out = runHarness(['--data', path.join(root, 'validation', 'data'), '--teacher', path.join(tempDir(), 'missing.csv')]);
  assert.match(out, /app\.js sha256 [0-9a-f]{64}/);
  assert.match(out, /r01/);
  assert.match(out, /NO TEACHER SCORES/);
  assert.match(out, /NOT computed/);
  assert.ok(!/Pearson r/.test(out), 'it must not print a correlation it cannot compute');
  assert.ok(!/Cohen's kappa \(group\)\s+\S/.test(out), 'it must not print a kappa it cannot compute');
  assert.ok(!/Quadratic weighted kappa\s+\S/.test(out), 'it must not print a weighted kappa either');
});

ok('an empty teacher file is refused the same way', () => {
  const dir = tempDir();
  const csv = path.join(dir, 'teacher.csv');
  fs.writeFileSync(csv, 'id,wcpm,attempted,level\n');
  const out = runHarness(['--data', path.join(root, 'validation', 'data'), '--teacher', csv]);
  assert.match(out, /NO TEACHER SCORES/);
  assert.ok(!/Pearson r/.test(out));
});

ok('teacher rows that match no recording are refused, not paired up', () => {
  const dir = tempDir();
  const csv = path.join(dir, 'teacher.csv');
  fs.writeFileSync(csv, 'id,wcpm,attempted,level\nzz1,30,30,para\nzz2,40,40,story\n');
  const out = runHarness(['--data', path.join(root, 'validation', 'data'), '--teacher', csv]);
  assert.match(out, /NO MATCHING ROWS/);
  assert.ok(!/Pearson r/.test(out));
});

ok('with teacher data it prints the agreement statistics', () => {
  const dir = tempDir();
  const csv = path.join(dir, 'teacher.csv');
  fs.writeFileSync(csv, [
    'id,wcpm,attempted,level',
    'r01,38,28,para',
    'r02,31,34,para',
    'r03,22,18,word',
    'r04,46,41,para',
    'r05,28,35,word',
    'r06,26,30,word',
    'r07,45,37,para',
    'r08,0,0,beginner'
  ].join('\n') + '\n');
  const out = runHarness(['--data', path.join(root, 'validation', 'data'), '--teacher', csv]);
  assert.match(out, /TEACHER COMPARISON \(n = 8\)/);
  assert.match(out, /Pearson r \(wpm\)/);
  assert.match(out, /Spearman rho \(wpm\)/);
  assert.match(out, /Bland-Altman bias/);
  assert.match(out, /limits of agreement/);
  assert.match(out, /Level exact agreement\s+6\/8/);
  assert.match(out, /Group agreement\s+8\/8/);
  assert.match(out, /Cohen's kappa \(group\)\s+1/);
  assert.match(out, /Quadratic weighted kappa/);
  assert.match(out, /LEVEL CONFUSION/);
  assert.match(out, /WORST DISAGREEMENTS/);
  assert.match(out, /r05/);
});

ok('perfect teacher agreement gives a kappa of 1 and a bias of 0', () => {
  const dir = tempDir();
  const dataDir = path.join(dir, 'data');
  fs.mkdirSync(dataDir);
  const shortPassage = 'मेरा बस्ता नीला है। इसमें किताब, कॉपी और पेन रहते हैं।';
  const storyPassage = 'एक कौआ प्यासा था। उसने एक घड़ा देखा। घड़े में पानी कम था। कौआ सोचने लगा कि पानी कैसे पिए। उसने पास के पत्थर उठाए और घड़े में डालने लगा। पानी ऊपर आ गया।';
  fs.writeFileSync(path.join(dataDir, 'a.json'), JSON.stringify({ id: 'a', passage: shortPassage, transcript: shortPassage, seconds: 60 }));
  fs.writeFileSync(path.join(dataDir, 'b.json'), JSON.stringify({ id: 'b', passage: shortPassage, transcript: shortPassage, seconds: 60 }));
  fs.writeFileSync(path.join(dataDir, 'c.json'), JSON.stringify({ id: 'c', passage: storyPassage, transcript: storyPassage, seconds: 30 }));

  // take the app's own numbers as the teacher's, so agreement must be perfect
  const base = JSON.parse(runHarness(['--data', dataDir, '--teacher', path.join(dir, 'none.csv'), '--json']));
  const rows = ['id,wcpm,attempted,level'].concat(base.recordings.map((r) =>
    [r.id, r.wpm, Math.round(r.wpm * (r.seconds / 60)), r.level].join(',')));
  const csv = path.join(dir, 'teacher.csv');
  fs.writeFileSync(csv, rows.join('\n') + '\n');

  const out = runHarness(['--data', dataDir, '--teacher', csv]);
  assert.match(out, /Bland-Altman bias\s+0 wpm/);
  assert.match(out, /Level exact agreement\s+3\/3/);
  assert.match(out, /Quadratic weighted kappa\s+1/);
  assert.match(out, /Cohen's kappa \(group\)\s+1/);
  assert.match(out, /Pearson r \(wpm\)\s+1/);
});

ok('--json emits the same numbers in a machine readable shape', () => {
  const dir = tempDir();
  const csv = path.join(dir, 'teacher.csv');
  fs.writeFileSync(csv, 'id,wcpm,attempted,level\nr01,38,28,para\nr04,46,41,para\n');
  const out = runHarness(['--data', path.join(root, 'validation', 'data'), '--teacher', csv, '--json']);
  const parsed = JSON.parse(out);
  assert.equal(parsed.paired, 2);
  assert.match(parsed.app.sha256, /^[0-9a-f]{64}$/);
  assert.equal(typeof parsed.agreement.pearsonWpm, 'number');
  assert.ok(Array.isArray(parsed.recordings));
  assert.equal(parsed.recordings.length, 8);
});

ok('a broken recording is named, not scored as zero', () => {
  const dir = tempDir();
  const dataDir = path.join(dir, 'data');
  fs.mkdirSync(dataDir);
  fs.writeFileSync(path.join(dataDir, 'bad.json'), JSON.stringify({ id: 'bad', transcript: 'x', seconds: 60 }));
  let message = '';
  try {
    runHarness(['--data', dataDir, '--teacher', path.join(dir, 'none.csv')]);
  } catch (e) {
    message = String(e.stderr || e.message);
  }
  assert.match(message, /bad: no passage/);
});

console.log('\n' + passed + ' passed, ' + failed + ' failed');
