// Run with: node tests/retry.test.js
// A clip that dies with a gateway error is retried once, and only then. Every
// other failure keeps its own message and is not repeated, because it would
// fail again and the message is the useful part.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const content = fs.readFileSync(path.join(root, 'content.js'), 'utf8');
const boot = source.indexOf('  /* ---------- boot ---------- */');
assert.ok(boot > 0, 'boot marker missing');

const replies = [];
let calls = 0;
// A browser network failure is a TypeError from the page's own realm, so the
// stub has to throw that realm's constructor, not this file's. It is filled in
// once the sandbox exists.
let PageTypeError = TypeError;

const sandbox = {
  localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
  document: undefined,
  AbortController,
  setTimeout,
  clearTimeout,
  fetch: async () => {
    calls++;
    const next = replies.shift() || { status: 200, body: { text: 'नमस्ते' } };
    if (next.throw) throw new PageTypeError('network down');
    return {
      ok: next.status >= 200 && next.status < 300,
      status: next.status,
      json: async () => next.body
    };
  }
};
vm.createContext(sandbox);
PageTypeError = vm.runInContext('TypeError', sandbox);
vm.runInContext(
  content + '\n' + source.slice(0, boot) +
  'globalThis.test = { transcribeWithRetry, transcribeClip, isGatewayError, RETRY_PAUSE_MS };\n})();',
  sandbox
);

const t = sandbox.test;
const audio = { audioBase64: 'AAAA', seconds: 10 };

let passed = 0, failed = 0;
async function ok(name, fn) {
  try { calls = 0; replies.length = 0; await fn(); passed++; }
  catch (e) { failed++; process.exitCode = 1; console.error('FAIL ' + name + '\n  ' + e.message); }
}

(async () => {
  await ok('a 502 is retried once and the retry succeeds', async () => {
    replies.push({ status: 502, body: null }, { status: 200, body: { text: 'नमस्ते' } });
    const text = await t.transcribeWithRetry(audio);
    assert.equal(text, 'नमस्ते');
    assert.equal(calls, 2);
  });

  await ok('a 503 and a 504 are retried too', async () => {
    for (const code of [503, 504]) {
      calls = 0; replies.length = 0;
      replies.push({ status: code, body: null }, { status: 200, body: { text: 'ठीक' } });
      assert.equal(await t.transcribeWithRetry(audio), 'ठीक');
      assert.equal(calls, 2, code + ' was not retried');
    }
  });

  await ok('the retry is announced before the second attempt', async () => {
    replies.push({ status: 502, body: null }, { status: 200, body: { text: 'x' } });
    let announced = 0;
    await t.transcribeWithRetry(audio, function () { announced++; });
    assert.equal(announced, 1);
  });

  await ok('the row goes back to a normal attempt before the retry is sent', async () => {
    replies.push({ status: 503, body: null }, { status: 200, body: { text: 'x' } });
    const order = [];
    await t.transcribeWithRetry(audio, function () { order.push('retrying'); }, function () { order.push('attempt'); });
    assert.deepEqual(order, ['retrying', 'attempt']);
  });

  await ok('a second gateway failure is final and keeps the same message', async () => {
    replies.push({ status: 502, body: null }, { status: 504, body: null });
    let message = '';
    try { await t.transcribeWithRetry(audio); } catch (e) { message = e.message; }
    assert.equal(calls, 2, 'should try exactly twice');
    assert.equal(message, 'Transcription failed (HTTP 504).');
  });

  await ok('a 429 is not retried', async () => {
    replies.push({ status: 429, body: { error: 'Too many clips from this connection. Try again in a few minutes.' } });
    let message = '';
    try { await t.transcribeWithRetry(audio); } catch (e) { message = e.message; }
    assert.equal(calls, 1);
    assert.match(message, /Too many clips/);
  });

  await ok('a 400 is not retried and keeps the server message', async () => {
    replies.push({ status: 400, body: { error: 'The clip was not a WAV file.' } });
    let message = '';
    try { await t.transcribeWithRetry(audio); } catch (e) { message = e.message; }
    assert.equal(calls, 1);
    assert.equal(message, 'The clip was not a WAV file.');
  });

  await ok('a 413 is not retried', async () => {
    replies.push({ status: 413, body: { error: 'That clip is larger than this route accepts. Send 45 seconds or less.' } });
    let message = '';
    try { await t.transcribeWithRetry(audio); } catch (e) { message = e.message; }
    assert.equal(calls, 1);
    assert.match(message, /larger than this route accepts/);
  });

  await ok('a network failure is not retried', async () => {
    replies.push({ throw: true });
    let message = '';
    try { await t.transcribeWithRetry(audio); } catch (e) { message = e.message; }
    assert.equal(calls, 1);
    assert.match(message, /Could not reach the transcription server/);
  });

  await ok('a 200 with no transcript is not retried', async () => {
    replies.push({ status: 200, body: { text: '   ' } });
    let message = '';
    try { await t.transcribeWithRetry(audio); } catch (e) { message = e.message; }
    assert.equal(calls, 1);
    assert.match(message, /no transcript/);
  });

  await ok('only 502, 503 and 504 count as gateway errors', async () => {
    assert.equal(t.isGatewayError({ status: 502 }), true);
    assert.equal(t.isGatewayError({ status: 503 }), true);
    assert.equal(t.isGatewayError({ status: 504 }), true);
    for (const code of [400, 401, 403, 404, 413, 422, 429, 500, 501]) {
      assert.equal(t.isGatewayError({ status: code }), false, code + ' should not retry');
    }
    assert.equal(t.isGatewayError(new TypeError('x')), false);
    assert.equal(t.isGatewayError(null), false);
  });

  await ok('the pause between attempts is short enough to be a pause', async () => {
    assert.ok(t.RETRY_PAUSE_MS > 0 && t.RETRY_PAUSE_MS <= 3000, String(t.RETRY_PAUSE_MS));
  });

  console.log('\n' + passed + ' passed, ' + failed + ' failed');
})();
