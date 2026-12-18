// Run with: node tests/api.test.js
// The transcribe route spends a metered provider quota, so every way in is
// pinned here: method, origin, content type, body size, clip shape, throttle.
const assert = require('node:assert/strict');
const path = require('node:path');

const handler = require(path.join(__dirname, '..', 'api', 'transcribe.js'));

const WAV = Buffer.concat([
  Buffer.from('RIFF', 'ascii'),
  Buffer.from([0x24, 0x00, 0x00, 0x00]),
  Buffer.from('WAVEfmt ', 'ascii'),
  Buffer.alloc(28, 0),
  Buffer.from('data', 'ascii'),
  Buffer.alloc(16, 7)
]);

function req(opts) {
  const chunks = opts.raw != null ? [Buffer.from(opts.raw)] : [];
  const r = {
    method: opts.method || 'POST',
    headers: Object.assign({ host: 'padho.example', 'content-type': 'application/json' }, opts.headers || {}),
    socket: { remoteAddress: opts.ip || '203.0.113.1' },
    body: opts.body,
    [Symbol.asyncIterator]() {
      let i = 0;
      return { next: async () => (i < chunks.length ? { value: chunks[i++], done: false } : { value: undefined, done: true }) };
    }
  };
  if (opts.body !== undefined) {
    delete r[Symbol.asyncIterator];
  }
  return r;
}

function res() {
  const out = { status: 0, headers: {}, body: null };
  out.setHeader = (k, v) => { out.headers[k.toLowerCase()] = v; };
  out.status = (n) => { out.status = n; return out; };
  out.json = (b) => { out.body = b; return out; };
  out.end = () => out;
  return out;
}

let calls = [];
let upstreamReply = { ok: true, status: 200, text: async () => JSON.stringify({ text: 'नमस्ते' }) };
let sentForm = null;
global.fetch = async (url, init) => { calls.push(url); sentForm = init && init.body; return upstreamReply; };

const audio = { audioBase64: WAV.toString('base64'), seconds: 12 };
process.env.KALPNA_API_KEY = 'test-key';

let passed = 0, failed = 0;
async function ok(name, fn) {
  try { calls = []; sentForm = null; await fn(); passed++; }
  catch (e) { failed++; process.exitCode = 1; console.error('FAIL ' + name + '\n  ' + e.message); }
}

(async () => {
  await ok('GET is refused with 405 and an Allow header', async () => {
    const r = res();
    await handler(req({ method: 'GET' }), r);
    assert.equal(r.status, 405);
    assert.equal(r.headers.allow, 'POST');
  });

  await ok('OPTIONS answers 204 and sets no CORS headers', async () => {
    const r = res();
    await handler(req({ method: 'OPTIONS' }), r);
    assert.equal(r.status, 204);
    assert.equal(r.headers['access-control-allow-origin'], undefined);
  });

  await ok('another site cannot drive the route', async () => {
    const r = res();
    await handler(req({ headers: { origin: 'https://evil.example' }, body: audio }), r);
    assert.equal(r.status, 403);
    assert.equal(calls.length, 0);
  });

  await ok('a same-origin browser request passes the origin check', async () => {
    const r = res();
    await handler(req({ headers: { origin: 'https://padho.example' }, body: audio, ip: '198.51.100.1' }), r);
    assert.equal(r.status, 200);
  });

  await ok('a cross-site form post is refused', async () => {
    const r = res();
    await handler(req({ headers: { 'sec-fetch-site': 'cross-site' }, body: audio }), r);
    assert.equal(r.status, 403);
  });

  await ok('text/plain is refused, so no preflight-free cross-site post', async () => {
    const r = res();
    await handler(req({ headers: { 'content-type': 'text/plain' }, body: audio }), r);
    assert.equal(r.status, 415);
  });

  await ok('a missing key fails closed', async () => {
    const saved = process.env.KALPNA_API_KEY;
    delete process.env.KALPNA_API_KEY;
    const r = res();
    await handler(req({ body: audio }), r);
    assert.equal(r.status, 503);
    assert.equal(calls.length, 0);
    process.env.KALPNA_API_KEY = saved;
  });

  await ok('a body over the cap is refused before parsing', async () => {
    const r = res();
    const big = 'x'.repeat(3 * 1024 * 1024 + 10);
    await handler(req({ raw: big, headers: { 'content-length': String(big.length) }, ip: '198.51.100.2' }), r);
    assert.equal(r.status, 413);
    assert.equal(calls.length, 0);
  });

  await ok('malformed base64 is refused', async () => {
    const r = res();
    await handler(req({ body: { audioBase64: 'not base64!!', seconds: 5 }, ip: '198.51.100.3' }), r);
    assert.equal(r.status, 400);
    assert.equal(r.body.code, 'bad_audio');
    assert.equal(calls.length, 0);
  });

  await ok('base64 that is not a WAV is refused', async () => {
    const r = res();
    await handler(req({ body: { audioBase64: Buffer.from('hello world, not audio').toString('base64'), seconds: 5 }, ip: '198.51.100.4' }), r);
    assert.equal(r.status, 400);
    assert.equal(r.body.code, 'bad_audio');
    assert.equal(calls.length, 0);
  });

  await ok('a clip over the decoded cap is refused', async () => {
    const r = res();
    const huge = Buffer.concat([WAV, Buffer.alloc(2 * 1024 * 1024 + 1)]);
    await handler(req({ body: { audioBase64: huge.toString('base64'), seconds: 5 }, ip: '198.51.100.5' }), r);
    assert.equal(r.status, 413);
    assert.equal(calls.length, 0);
  });

  await ok('a claimed duration over 45 seconds is refused', async () => {
    const r = res();
    await handler(req({ body: { audioBase64: WAV.toString('base64'), seconds: 900 }, ip: '198.51.100.6' }), r);
    assert.equal(r.status, 422);
    assert.equal(calls.length, 0);
  });

  await ok('missing audio is refused', async () => {
    const r = res();
    await handler(req({ body: { seconds: 5 }, ip: '198.51.100.7' }), r);
    assert.equal(r.status, 400);
  });

  await ok('a valid clip reaches the provider once and returns the text', async () => {
    const r = res();
    await handler(req({ body: audio, ip: '198.51.100.8' }), r);
    assert.equal(r.status, 200);
    assert.equal(r.body.text, 'नमस्ते');
    assert.equal(calls.length, 1);
    assert.equal(r.headers['cache-control'], 'no-store');
    assert.equal(r.headers['x-content-type-options'], 'nosniff');
  });

  await ok('the client cannot choose the filename or the mime type sent upstream', async () => {
    const r = res();
    await handler(req({
      body: { audioBase64: WAV.toString('base64'), seconds: 5, mimeType: 'text/html', filename: '../../etc/passwd' },
      ip: '198.51.100.9'
    }), r);
    assert.equal(r.status, 200);
    const file = sentForm.get('file');
    assert.equal(file.name, 'clip.wav');
    assert.equal(file.type, 'audio/wav');
  });

  await ok('a provider error comes back as 502 without leaking the key', async () => {
    upstreamReply = { ok: false, status: 401, text: async () => JSON.stringify({ error: { message: 'bad key' } }) };
    const r = res();
    await handler(req({ body: audio, ip: '198.51.100.10' }), r);
    assert.equal(r.status, 502);
    assert.ok(!JSON.stringify(r.body).includes('test-key'));
    upstreamReply = { ok: true, status: 200, text: async () => JSON.stringify({ text: 'नमस्ते' }) };
  });

  await ok('an empty transcript is an error, not an empty success', async () => {
    upstreamReply = { ok: true, status: 200, text: async () => JSON.stringify({ text: '' }) };
    const r = res();
    await handler(req({ body: audio, ip: '198.51.100.11' }), r);
    assert.equal(r.status, 502);
    upstreamReply = { ok: true, status: 200, text: async () => JSON.stringify({ text: 'नमस्ते' }) };
  });

  await ok('the 21st clip in ten minutes from one address is refused', async () => {
    let last = null;
    for (let i = 0; i < 21; i++) {
      const r = res();
      await handler(req({ body: audio, ip: '198.51.100.20' }), r);
      last = r;
    }
    assert.equal(last.status, 429);
    assert.ok(last.headers['retry-after']);
    assert.equal(calls.length, 20);
  });

  console.log('\n' + passed + ' passed, ' + failed + ' failed');
})();
