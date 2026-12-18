// Loads the app's real app.js in Node so the harness scores with the same code
// the browser runs. Nothing is copied: app.js is read from disk, given a small
// document/window shim so its boot section can run, and instrumented with one
// inserted line that hands back the scoring functions before boot.
//
// If a number here could differ from what the app shows, the harness would be
// worthless, so tests/validation.test.js checks it against a second, independent
// extraction of the same file.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..', '..');
const APP = path.join(ROOT, 'app.js');
const CONTENT = path.join(ROOT, 'content.js');
const BOOT_MARKER = '  /* ---------- boot ---------- */';

const EXPORT_LINE =
  '  globalThis.__PB_EXPORTS = { scoreRun, inferLevel, fluencyGuard, PB_LEVELS, PB_GROUPS, ' +
  'similarity, phoneticKey, normalizeToken, tokenize, align, stuckFromStatus, groupPercentages, ' +
  'cleanText, sanitizeRow, WPM_CEILING, TARGET_WPM };\n';

function stubElement(tag) {
  const node = {
    tagName: String(tag || 'div').toUpperCase(),
    className: '',
    id: '',
    lang: '',
    title: '',
    textContent: '',
    innerHTML: '',
    value: '',
    placeholder: '',
    type: '',
    maxLength: 0,
    hidden: false,
    disabled: false,
    checked: false,
    children: [],
    childNodes: [],
    dataset: {},
    style: { setProperty() {}, removeProperty() {}, flex: '' },
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    appendChild(child) { node.children.push(child); return child; },
    insertBefore(child) { node.children.push(child); return child; },
    removeChild() {},
    remove() {},
    focus() {},
    blur() {},
    click() {},
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() { return true; },
    setAttribute() {},
    getAttribute() { return null; },
    removeAttribute() {},
    hasAttribute() { return false; },
    querySelector() { return stubElement('div'); },
    querySelectorAll() { return []; },
    closest() { return null; },
    getBoundingClientRect() { return { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 }; },
    scrollIntoView() {},
    animate() { return { finished: Promise.resolve(), cancel() {} }; }
  };
  return node;
}

function makeStorage() {
  const store = Object.create(null);
  return {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; },
    clear: () => { Object.keys(store).forEach((k) => delete store[k]); }
  };
}

function makeSandbox() {
  const document = {
    documentElement: stubElement('html'),
    body: stubElement('body'),
    activeElement: null,
    fonts: { check: () => true, ready: Promise.resolve() },
    createElement: (tag) => stubElement(tag),
    createTextNode: (text) => ({ nodeValue: text, textContent: text }),
    querySelector: () => stubElement('div'),
    querySelectorAll: () => [],
    getElementById: () => stubElement('div'),
    addEventListener() {},
    removeEventListener() {}
  };
  const window = {
    document,
    localStorage: makeStorage(),
    sessionStorage: makeStorage(),
    navigator: { language: 'en' },
    location: { protocol: 'http:', href: 'http://validation.local/', origin: 'http://validation.local' },
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    confirm: () => false,
    print() {},
    scrollTo() {},
    addEventListener() {},
    removeEventListener() {},
    requestAnimationFrame: (fn) => setTimeout(fn, 0),
    cancelAnimationFrame: (id) => clearTimeout(id),
    performance: { now: () => Date.now() },
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    console
  };
  const sandbox = Object.assign({}, window, {
    window,
    document,
    globalThis: null,
    console,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    performance: window.performance,
    requestAnimationFrame: window.requestAnimationFrame,
    URL,
    Blob: class Blob { constructor(parts, opts) { this.parts = parts; this.type = opts && opts.type; } },
    FormData: class FormData { constructor() { this.entries = []; } append(k, v) { this.entries.push([k, v]); } },
    FileReader: class FileReader { readAsText() {} },
    AbortController: typeof AbortController === 'function' ? AbortController : class { constructor() { this.signal = {}; } abort() {} },
    fetch: async () => { throw new Error('the validation harness never touches the network'); }
  });
  sandbox.globalThis = sandbox;
  sandbox.self = sandbox;
  return sandbox;
}

function loadApp(options) {
  const opts = options || {};
  const source = fs.readFileSync(opts.appPath || APP, 'utf8');
  const content = fs.readFileSync(opts.contentPath || CONTENT, 'utf8');

  const at = source.indexOf(BOOT_MARKER);
  if (at < 0) throw new Error('app.js: boot marker not found, the harness cannot instrument it');
  const instrumented = source.slice(0, at) + EXPORT_LINE + source.slice(at);

  const sandbox = makeSandbox();
  vm.createContext(sandbox);
  vm.runInContext(content, sandbox, { filename: 'content.js' });
  vm.runInContext(instrumented, sandbox, { filename: 'app.js' });

  const api = sandbox.__PB_EXPORTS;
  if (!api || typeof api.scoreRun !== 'function') {
    throw new Error('app.js did not expose scoreRun; the harness will not guess at scores');
  }
  api.APP_SHA256 = crypto.createHash('sha256').update(source).digest('hex');
  api.APP_PATH = path.relative(ROOT, opts.appPath || APP);
  api.appSource = source;
  return api;
}

module.exports = { loadApp, BOOT_MARKER, EXPORT_LINE, ROOT, APP };
