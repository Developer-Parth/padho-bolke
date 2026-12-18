// Run with: node tests/seed.test.js
// A version bump must never shrink a class a teacher is working with. These
// cases pin what happens when the sample class is updated on a browser that
// already holds real checks.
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
  'globalThis.test = { state, migrateSeed, copySeed, isSeedRow, SEED_VERSION, SEED_VERSION_KEY, saveClass, seedClassIfEmpty, ROSTER_KEY };\n})();',
  sandbox
);

const t = sandbox.test;
let passed = 0, failed = 0;
function ok(name, fn) {
  try { fn(); passed++; }
  catch (e) { failed++; process.exitCode = 1; console.error('FAIL ' + name + '\n  ' + e.message); }
}

function reset(rows, version) {
  t.state.classRows = rows;
  if (version == null) delete store[t.SEED_VERSION_KEY];
  else store[t.SEED_VERSION_KEY] = String(version);
}

const realRow = { name: "Parth", wpm: 41, acc: 0.9, level: "para", group: 2, stuck: [], coverage: 0.9, mode: "tap", passage: "नदी और गाँव", seconds: 60, ts: 1 };

ok('a class of only sample rows is refreshed on a version bump', () => {
  reset(t.copySeed(), t.SEED_VERSION - 1);
  const before = t.state.classRows.length;
  t.migrateSeed();
  assert.ok(t.state.classRows.length >= before, 'sample class should not shrink');
  assert.ok(t.state.classRows.every(t.isSeedRow));
  assert.equal(store[t.SEED_VERSION_KEY], String(t.SEED_VERSION));
});

ok('an empty class gets the sample class', () => {
  reset([], t.SEED_VERSION - 1);
  t.migrateSeed();
  assert.ok(t.state.classRows.length > 0);
});

ok('one real check beside the sample class leaves the class untouched', () => {
  const rows = t.copySeed().concat([realRow]);
  reset(rows, t.SEED_VERSION - 1);
  t.migrateSeed();
  assert.equal(t.state.classRows.length, rows.length, 'class shrank on a version bump');
  assert.ok(t.state.classRows.some((r) => r.name === 'Parth'), 'the real check was dropped');
  assert.equal(t.state.classRows.filter(t.isSeedRow).length, rows.length - 1, 'sample rows were dropped from a working class');
  assert.equal(store[t.SEED_VERSION_KEY], String(t.SEED_VERSION));
});

ok('a class of real checks only is left exactly as it is', () => {
  const rows = [realRow, Object.assign({}, realRow, { name: 'Neha' })];
  reset(rows, t.SEED_VERSION - 1);
  t.migrateSeed();
  assert.deepEqual(Array.from(t.state.classRows, (r) => r.name), ['Parth', 'Neha']);
});

ok('a class already on this version is not touched at all', () => {
  const rows = [realRow];
  reset(rows, t.SEED_VERSION);
  t.migrateSeed();
  assert.equal(t.state.classRows.length, 1);
});

ok('an imported class list with no checks is not replaced by the sample class', () => {
  reset([], t.SEED_VERSION);
  t.state.roster = ['आरती', 'नेहा'];
  t.seedClassIfEmpty();
  assert.equal(t.state.classRows.length, 0, 'samples came back over an imported class list');
  assert.deepEqual(Array.from(t.state.roster), ['आरती', 'नेहा']);
});

ok('a browser with neither checks nor a list still gets the samples', () => {
  reset([], t.SEED_VERSION);
  t.state.roster = [];
  t.seedClassIfEmpty();
  assert.equal(t.state.classRows.length, 39);
  assert.equal(t.state.classRows.filter(t.isSeedRow).length, 39);
});

console.log('\n' + passed + ' passed, ' + failed + ' failed');
