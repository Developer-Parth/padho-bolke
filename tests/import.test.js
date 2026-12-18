// Run with: node tests/import.test.js
// The class list a teacher actually has: exported from Excel, saved from a
// phone, pasted out of a WhatsApp message. These cases pin the parsing, the
// merge rules and the history summary.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const content = fs.readFileSync(path.join(root, 'content.js'), 'utf8');
const boot = source.indexOf('  /* ---------- boot ---------- */');
assert.ok(boot > 0, 'boot marker missing');

const store = {};
const sandbox = {
  localStorage: {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; }
  },
  document: undefined
};
vm.createContext(sandbox);
vm.runInContext(
  content + '\n' + source.slice(0, boot) +
  'globalThis.test = { parseClassList, planImport, normalizeNameKey, formatRunDate, historyTrend, rosterNames, state };\n})();',
  sandbox
);

const { parseClassList, planImport, normalizeNameKey, formatRunDate, historyTrend } = sandbox.test;
const names = (parsed) => Array.from(parsed.names, (n) => n.name);
const added = (plan) => Array.from(plan.add);
let passed = 0;
function ok(name, fn) {
  try { fn(); passed++; }
  catch (e) { console.error('FAIL ' + name + '\n  ' + e.message); process.exitCode = 1; }
}

// A plain header + one name per line.
ok('header row is detected and not imported', () => {
  const parsed = parseClassList('Name\nआरती\nनेहा\n');
  assert.equal(parsed.header, true);
  assert.deepEqual(names(parsed), ['आरती', 'नेहा']);
});

ok('no header, first row is a student', () => {
  const parsed = parseClassList('आरती\nनेहा\n');
  assert.equal(parsed.header, false);
  assert.deepEqual(names(parsed), ['आरती', 'नेहा']);
});

ok('name column is found when a roll number comes first', () => {
  const parsed = parseClassList('Roll,Student Name,Notes\n1,आरती,\n2,नेहा,absent\n');
  assert.equal(parsed.header, true);
  assert.deepEqual(names(parsed), ['आरती', 'नेहा']);
});

ok('CRLF, BOM and blank lines are handled', () => {
  const parsed = parseClassList('\ufeffName\r\nआरती\r\n\r\nनेहा\r\n\r\n');
  assert.deepEqual(names(parsed), ['आरती', 'नेहा']);
});

ok('semicolon and tab files are split correctly', () => {
  assert.deepEqual(names(parseClassList('Name;Class\nआरती;5A\n')), ['आरती']);
  assert.deepEqual(names(parseClassList('Name\tClass\nआरती\t5A\n')), ['आरती']);
});

ok('a quoted name keeps its comma', () => {
  const parsed = parseClassList('name\n"शर्मा, आरती"\n');
  assert.deepEqual(names(parsed), ['शर्मा, आरती']);
});

ok('escaped quotes survive', () => {
  const parsed = parseClassList('name\n"आरती ""बिट्टू"""\n');
  assert.deepEqual(names(parsed), ['आरती "बिट्टू"']);
});

ok('empty cells are reported as problems, not imported', () => {
  const plan = planImport(parseClassList('name\nआरती\n\n'), []);
  assert.deepEqual(added(plan), ['आरती']);
  assert.equal(plan.problems.length, 0);
  const plan2 = planImport(parseClassList('Roll,Name\n1,\n2,नेहा\n'), []);
  assert.deepEqual(added(plan2), ['नेहा']);
  assert.equal(plan2.problems.length, 1);
  assert.match(plan2.problems[0].reason, /no name/);
});

ok('names already in the class are skipped, not duplicated', () => {
  const plan = planImport(parseClassList('name\nआरती\nनेहा\n'), ['आरती']);
  assert.deepEqual(added(plan), ['नेहा']);
  assert.equal(plan.skipped.length, 1);
  assert.match(plan.skipped[0].reason, /already in the class/);
});

ok('a name repeated inside the file is added once', () => {
  const plan = planImport(parseClassList('name\nआरती\nनेहा\nआरती\n'), []);
  assert.deepEqual(added(plan), ['आरती', 'नेहा']);
  assert.equal(plan.skipped.length, 1);
  assert.match(plan.skipped[0].reason, /line 2/);
});

ok('matching ignores case, spacing and zero-width characters', () => {
  assert.equal(normalizeNameKey('  Aarti\u200b  Kumari '), normalizeNameKey('aarti kumari'));
  const plan = planImport(parseClassList('name\nAARTI KUMARI\n'), ['Aarti Kumari']);
  assert.equal(plan.add.length, 0);
});

ok('an over-long name is rejected with a reason', () => {
  const plan = planImport(parseClassList('name\n' + 'क'.repeat(81) + '\n'), []);
  assert.equal(plan.add.length, 0);
  assert.equal(plan.problems.length, 1);
  assert.match(plan.problems[0].reason, /80 characters/);
});

ok('forty names import as forty', () => {
  const rows = ['name'];
  for (let i = 1; i <= 40; i++) rows.push('छात्र ' + i);
  const plan = planImport(parseClassList(rows.join('\n')), []);
  assert.equal(plan.add.length, 40);
  assert.equal(plan.problems.length, 0);
});

ok('a header-only file imports nothing', () => {
  const plan = planImport(parseClassList('name\n'), []);
  assert.equal(plan.add.length, 0);
  assert.equal(plan.problems.length, 0);
});

ok('run dates are stable and readable', () => {
  const stamp = new Date(2026, 11, 18, 10, 0, 0).getTime();
  assert.equal(formatRunDate(stamp), '18 Dec');
  const old = new Date(2025, 0, 5, 10, 0, 0).getTime();
  assert.equal(formatRunDate(old), '5 Jan 2025');
});

ok('the history trend reads first to latest', () => {
  const a = { wpm: 31, acc: 0.61, ts: new Date(2026, 11, 2).getTime() };
  const b = { wpm: 39, acc: 0.7, ts: new Date(2026, 11, 16).getTime() };
  assert.equal(historyTrend([a, b]), '+8 WPM, +9% accuracy since 2 Dec to 16 Dec.');
  assert.equal(historyTrend([a]), '');
  assert.equal(historyTrend([{ wpm: 20, acc: 0.5, ts: a.ts }, { wpm: 20, acc: 0.5, ts: b.ts }]),
    'Same words per minute and accuracy since 2 Dec.');
});

ok('a corrupt class list does not throw', () => {
  assert.doesNotThrow(() => planImport(parseClassList(null), []));
  assert.doesNotThrow(() => parseClassList('"unclosed\nname'));
});

console.log('\n' + passed + ' passed, ' + (process.exitCode ? 1 : 0) + ' failed');
