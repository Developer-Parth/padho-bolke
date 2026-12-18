// Run with: node tests/sw.test.js
// The offline shell is the one piece that can quietly serve yesterday's build,
// or worse, cache a transcription. These cases pin its shape: what it caches,
// what it deletes, what it refuses to touch, and what it does with no network.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const ORIGIN = 'https://padho.example';

function makeSandbox(opts) {
  const listeners = {};
  const opened = {};
  const deleted = [];
  const puts = [];
  const fetches = [];

  class Req {
    constructor(url, init) {
      this.url = new URL(url, ORIGIN + '/').href;
      this.method = (init && init.method) || 'GET';
      this.cache = init && init.cache;
    }
  }
  const Res = {
    error: () => ({ ok: false, status: 0, error: true })
  };

  const sandbox = {
    console,
    Promise,
    URL,
    Request: Req,
    Response: Res,
    setTimeout,
    clearTimeout,
    location: { href: ORIGIN + '/sw.js', origin: ORIGIN, pathname: '/sw.js' },
    skipWaiting: () => { sandbox.__skipped = true; return Promise.resolve(); },
    clients: { claim: () => { sandbox.__claimed = true; return Promise.resolve(); } },
    addEventListener: (type, fn) => { (listeners[type] = listeners[type] || []).push(fn); },
    caches: {
      open: async (name) => {
        opened[name] = opened[name] || { entries: new Map(), added: [] };
        const store = opened[name];
        return {
          addAll: async (requests) => {
            if (opts.failInstall) throw new Error('install failed');
            store.added = requests.map((r) => r.url);
            requests.forEach((r) => store.entries.set(r.url, { ok: true, status: 200, body: 'cached:' + r.url }));
          },
          put: async (request, response) => { puts.push(request.url); store.entries.set(request.url, response); },
          match: async (request) => store.entries.get(request.url) || undefined
        };
      },
      keys: async () => Object.keys(opened),
      delete: async (name) => { deleted.push(name); delete opened[name]; return true; }
    },
    fetch: async (request) => {
      fetches.push(request.url);
      if (opts.networkFails) throw new Error('offline');
      const body = 'network:' + request.url;
      return { ok: true, status: 200, body, clone: () => ({ ok: true, status: 200, body }) };
    },
    __listeners: listeners,
    __opened: opened,
    __deleted: deleted,
    __puts: puts,
    __fetches: fetches
  };
  sandbox.self = sandbox;
  sandbox.importScripts = function (name) {
    vm.runInContext(fs.readFileSync(path.join(root, name), 'utf8'), sandbox);
  };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(root, 'sw.js'), 'utf8'), sandbox);
  return sandbox;
}

function fire(sandbox, type, event) {
  const list = sandbox.__listeners[type] || [];
  assert.ok(list.length, 'no listener for ' + type);
  return list[0](event);
}

function fakeFetchEvent(url, method) {
  const request = { url: new URL(url, ORIGIN + '/').href, method: method || 'GET' };
  const event = { request, responded: false };
  event.respondWith = (p) => { event.responded = true; event.response = p; };
  return event;
}

let passed = 0, failed = 0;
async function ok(name, fn) {
  try { await fn(); passed++; }
  catch (e) { failed++; process.exitCode = 1; console.error('FAIL ' + name + '\n  ' + e.message); }
}

(async () => {
  await ok('the cache name carries the build version', async () => {
    const s = makeSandbox({});
    let done;
    fire(s, 'install', { waitUntil: (p) => { done = p; } });
    await done;
    assert.equal(s.PB_BUILD, '2026-12-18.2');
    assert.deepEqual(Object.keys(s.__opened), ['padho-bolke-2026-12-18.2']);
  });

  await ok('install caches the shell and takes over at once', async () => {
    const s = makeSandbox({});
    let done;
    fire(s, 'install', { waitUntil: (p) => { done = p; } });
    await done;
    const added = Array.from(s.__opened['padho-bolke-2026-12-18.2'].added, (u) => u.replace(ORIGIN + '/', ''));
    assert.deepEqual(added.sort(), ['', 'app.js', 'build.js', 'content.js', 'fonts-a.css', 'index.html', 'motion.js', 'styles.css'].sort());
    assert.equal(s.__skipped, true);
  });

  await ok('the transcription route is never cached or intercepted', async () => {
    const s = makeSandbox({});
    const event = fakeFetchEvent('/api/transcribe', 'POST');
    fire(s, 'fetch', event);
    assert.equal(event.responded, false, 'the service worker must not answer for /api/');
    const getEvent = fakeFetchEvent('/api/transcribe', 'GET');
    fire(s, 'fetch', getEvent);
    assert.equal(getEvent.responded, false, 'not even a GET on /api/');
    assert.equal(s.__fetches.length, 0);
  });

  await ok('other origins, other methods and unknown paths are left alone', async () => {
    const s = makeSandbox({});
    const cross = fakeFetchEvent('https://elsewhere.example/index.html');
    fire(s, 'fetch', cross);
    assert.equal(cross.responded, false);
    const post = fakeFetchEvent('/index.html', 'POST');
    fire(s, 'fetch', post);
    assert.equal(post.responded, false);
    const other = fakeFetchEvent('/robots.txt');
    fire(s, 'fetch', other);
    assert.equal(other.responded, false);
  });

  await ok('a shell request is answered from the network when there is one', async () => {
    const s = makeSandbox({});
    const event = fakeFetchEvent('/app.js');
    fire(s, 'fetch', event);
    const res = await event.response;
    assert.equal(res.body, 'network:' + ORIGIN + '/app.js');
    assert.equal(s.__puts.length, 1, 'the fresh copy should be stored');
  });

  await ok('with no network the shell comes out of the cache', async () => {
    const s = makeSandbox({ networkFails: true });
    let done;
    fire(s, 'install', { waitUntil: (p) => { done = p; } });
    await done;
    const event = fakeFetchEvent('/index.html');
    fire(s, 'fetch', event);
    const res = await event.response;
    assert.match(res.body, /^cached:/);
  });

  await ok('with no network and nothing cached it fails honestly', async () => {
    const s = makeSandbox({ networkFails: true });
    const event = fakeFetchEvent('/app.js');
    fire(s, 'fetch', event);
    const res = await event.response;
    assert.equal(res.ok, false);
    assert.equal(res.error, true);
  });

  await ok('activate deletes old caches and keeps only this build', async () => {
    const s = makeSandbox({});
    await s.caches.open('padho-bolke-2026-12-18.1');
    await s.caches.open('padho-bolke-2026-12-18.2');
    await s.caches.open('some-other-app');
    let done;
    fire(s, 'activate', { waitUntil: (p) => { done = p; } });
    await done;
    assert.deepEqual(Array.from(s.__deleted), ['padho-bolke-2026-12-18.1']);
    assert.equal(s.__claimed, true);
    assert.ok(Object.keys(s.__opened).includes('some-other-app'), 'another app\'s cache must be left alone');
  });

  console.log('\n' + passed + ' passed, ' + failed + ' failed');
})();
