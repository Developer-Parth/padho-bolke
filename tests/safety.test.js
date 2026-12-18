// Run with: node tests/safety.test.js
// Class data lives in localStorage, which anyone holding the device can edit,
// and the class CSV is opened in Excel, where a leading = is a formula. These
// cases pin what the app does with hostile input it did not write itself.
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
  'globalThis.test = { sanitizeRow, cleanText, q, loadClass, loadRoster, normalizeNameKey, STORE_KEY, ROSTER_KEY };\n})();',
  sandbox
);

const t = sandbox.test;
let passed = 0, failed = 0;
function ok(name, fn) {
  try { fn(); passed++; }
  catch (e) { failed++; process.exitCode = 1; console.error('FAIL ' + name + '\n  ' + e.message); }
}

const good = { name: 'आरती', wpm: 41, acc: 0.9, level: 'para', group: 2, stuck: ['पहुँच'], coverage: 0.86, mode: 'tap', passage: 'नदी और गाँव', seconds: 60, ts: 1766000000000 };

ok('a normal row survives the round trip', () => {
  const r = t.sanitizeRow(good);
  assert.equal(r.name, 'आरती');
  assert.equal(r.wpm, 41);
  assert.equal(r.level, 'para');
  assert.equal(r.group, 2);
  assert.deepEqual(Array.from(r.stuck), ['पहुँच']);
});

ok('a row with no usable name is dropped, not rendered', () => {
  assert.equal(t.sanitizeRow({ wpm: 10 }), null);
  assert.equal(t.sanitizeRow({ name: '   ' }), null);
  assert.equal(t.sanitizeRow(null), null);
  assert.equal(t.sanitizeRow('a string'), null);
});

ok('markup in a name is stored as plain text', () => {
  const r = t.sanitizeRow(Object.assign({}, good, { name: '<img src=x onerror="window.__xss=1">' }));
  assert.equal(r.name, '<img src=x onerror="window.__xss=1">');
  assert.equal(typeof r.name, 'string');
});

ok('control characters and newlines are stripped from names', () => {
  const r = t.sanitizeRow(Object.assign({}, good, { name: 'आर\u0000ती\nकुमारी' }));
  assert.equal(r.name, 'आर ती कुमारी');
});

ok('a very long name is capped at 80 characters', () => {
  const r = t.sanitizeRow(Object.assign({}, good, { name: 'क'.repeat(500) }));
  assert.equal(r.name.length, 80);
});

ok('numbers are clamped into range', () => {
  const r = t.sanitizeRow(Object.assign({}, good, { wpm: 9999, acc: 7, coverage: -3, seconds: 1e9 }));
  assert.equal(r.wpm, 400);
  assert.equal(r.acc, 1);
  assert.equal(r.coverage, 0);
  assert.equal(r.seconds, 600);
});

ok('a level the app does not know is recomputed, not trusted', () => {
  const r = t.sanitizeRow(Object.assign({}, good, { level: 'constructor', wpm: 60, acc: 0.9 }));
  assert.equal(r.level, 'story');
  const r2 = t.sanitizeRow(Object.assign({}, good, { level: '__proto__', wpm: 0, acc: 0 }));
  assert.equal(r2.level, 'beginner');
  assert.equal(r2.group, 1);
});

ok('the group always matches the level', () => {
  const r = t.sanitizeRow(Object.assign({}, good, { level: 'story', group: 1 }));
  assert.equal(r.group, 3);
});

ok('stumbled words are cleaned, capped and must be strings', () => {
  const r = t.sanitizeRow(Object.assign({}, good, {
    stuck: ['पहुँच', 42, null, { a: 1 }, '[object Object]', '   ', 'क'.repeat(200)]
  }));
  // a stored literal "[object Object]" is left alone here and filtered at render
  assert.deepEqual(Array.from(r.stuck), ['पहुँच', '[object Object]', 'क'.repeat(40)]);
  const many = t.sanitizeRow(Object.assign({}, good, { stuck: new Array(200).fill('शब्द') }));
  assert.equal(many.stuck.length, 24);
});

ok('unknown keys are dropped rather than copied through', () => {
  const r = t.sanitizeRow(Object.assign({}, good, { evil: '<script>', onClick: 'x' }));
  assert.deepEqual(Object.keys(r).sort(), ['acc', 'coverage', 'demo', 'group', 'level', 'mode', 'name', 'passage', 'seconds', 'seeded', 'stuck', 'ts', 'wpm'].sort());
});

ok('a __proto__ key does not pollute Object.prototype', () => {
  const row = JSON.parse('{"name":"x","wpm":1,"acc":1,"__proto__":{"polluted":true}}');
  t.sanitizeRow(row);
  assert.equal({}.polluted, undefined);
});

ok('loadClass survives a tampered store', () => {
  store[t.STORE_KEY] = JSON.stringify([
    good,
    { name: '<svg onload=alert(1)>', wpm: 'x', level: 'nope' },
    { wpm: 12 },
    null,
    'nonsense'
  ]);
  const rows = t.loadClass();
  assert.equal(rows.length, 2);
  assert.equal(rows[1].name, '<svg onload=alert(1)>');
  assert.equal(rows[1].wpm, 0);
  assert.equal(rows[1].level, 'beginner');
});

ok('loadClass survives a store that is not an array', () => {
  store[t.STORE_KEY] = '{"not":"an array"}';
  assert.deepEqual(Array.from(t.loadClass()), []);
  store[t.STORE_KEY] = 'not json at all';
  assert.deepEqual(Array.from(t.loadClass()), []);
});

ok('a tampered class list cannot inject or duplicate names', () => {
  store[t.ROSTER_KEY] = JSON.stringify(['आरती', 42, '  ', 'आरती', 'क'.repeat(200), null, 'नेहा']);
  const names = t.loadRoster();
  assert.deepEqual(Array.from(names), ['आरती', 'क'.repeat(80), 'नेहा']);
});

ok('a CSV cell that Excel would run as a formula is prefixed', () => {
  assert.equal(t.q('=HYPERLINK("http://evil.example","click")'), '"\'=HYPERLINK(""http://evil.example"",""click"")"');
  assert.equal(t.q('+91 98765 43210'), '"\'+91 98765 43210"');
  assert.equal(t.q('-2+3'), '"\'-2+3"');
  assert.equal(t.q('@SUM(A1:A9)'), '"\'@SUM(A1:A9)"');
  assert.equal(t.q('\tcmd'), '"\'\tcmd"');
});

ok('ordinary names are untouched by the CSV guard', () => {
  assert.equal(t.q('आरती'), '"आरती"');
  assert.equal(t.q('Sharma, Aarti'), '"Sharma, Aarti"');
  assert.equal(t.q('a "quoted" name'), '"a ""quoted"" name"');
  assert.equal(t.q(null), '""');
});

// The saved class is read back while app.js is still evaluating, so anything
// sanitizeRow touches must already exist at that moment. This boots a fresh
// copy with a store that is already full and checks the rows survive.
ok('a saved class survives a cold start, before the rest of the file has run', () => {
  const coldStore = {
    'padho-bolke-class-v3': JSON.stringify([good, Object.assign({}, good, { name: 'नेहा', mode: 'tap' })]),
    'padho-bolke-roster-v1': JSON.stringify(['आरती', 'नेहा']),
    'padho-bolke-seed-version': '4'
  };
  const cold = {
    localStorage: {
      getItem: (k) => (k in coldStore ? coldStore[k] : null),
      setItem: (k, v) => { coldStore[k] = String(v); },
      removeItem: (k) => { delete coldStore[k]; }
    },
    document: undefined
  };
  vm.createContext(cold);
  vm.runInContext(
    content + '\n' + source.slice(0, boot) + 'globalThis.test = { state };\n})();',
    cold
  );
  assert.equal(cold.test.state.classRows.length, 2, 'saved rows were dropped while the file was still loading');
  assert.equal(cold.test.state.classRows[0].name, 'आरती');
  assert.equal(cold.test.state.classRows[1].mode, 'tap');
  assert.equal(cold.test.state.roster.length, 2);
});

console.log('\n' + passed + ' passed, ' + failed + ' failed');
