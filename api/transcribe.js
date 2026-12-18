// Server route for speech-to-text. The provider key stays here, on the server.
// POST /api/transcribe
//   body: { audioBase64: string, seconds: number, language?: "hi" | "en" }   (Content-Type: application/json)
//   200:  { text: string, provider: "kalpna", language: "hi" | "en" }
//   4xx/5xx: { error: string, code: string }
//
// The browser never talks to the provider. It posts a short WAV clip here, this
// route adds the key and forwards it, and only the transcript comes back.
//
// This route spends a metered provider quota, so it is closed by default:
//   - only POST, only same-origin, only application/json
//   - a hard cap on the request body and on the decoded clip
//   - the clip must actually be a WAV, not just any base64 string
//   - a per-client request throttle, which fails closed with 429
//   - the client's mime type and filename are ignored, never forwarded

const PROVIDER_URL = "https://api.kalpna.ai/v1/speech/transcribe";
// The provider takes the clip in a field called "audio" and selects the model
// itself, so no model field is sent. Language is explicit: this app scores a
// Hindi or English passage read aloud, and the model does not detect language.
const AUDIO_FIELD = "audio";
const MAX_SECONDS = 45;
const MAX_BODY_BYTES = 3 * 1024 * 1024;
const MAX_AUDIO_BYTES = 2 * 1024 * 1024;
const UPSTREAM_TIMEOUT_MS = 45000;
const WINDOW_MS = 10 * 60 * 1000;
// A whole class of 27 scored serially at 5-7 seconds a clip is about three
// minutes, so the window has to hold a full class plus margin. This is a guard
// against abuse, not a ration on a teacher doing the obvious thing.
const WINDOW_LIMIT = 60;
const HOUR_MS = 60 * 60 * 1000;
const HOUR_LIMIT = 200;
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

// Per-instance memory only. It stops a script that hammers one warm instance;
// it is not a billing control across instances. The hard limits below are.
const hits = new Map();

function fail(res, status, code, message) {
  res.status(status).json({ error: message, code: code });
}

// A provider message often ends in a full stop of its own; do not add a second.
function withStop(message) {
  return /[.!?]$/.test(message) ? message : message + ".";
}

function hostOf(value) {
  try { return new URL(String(value)).host.toLowerCase(); } catch (e) { return ""; }
}

// A browser on another site can post here without reading the reply, so the
// request itself has to be refused, not just the response.
function sameOrigin(req) {
  const host = String(req.headers.host || "").toLowerCase();
  if (!host) return false;
  const origin = req.headers.origin;
  if (origin) return hostOf(origin) === host;
  const site = req.headers["sec-fetch-site"];
  if (site) return site === "same-origin" || site === "none";
  const referer = req.headers.referer;
  if (referer) return hostOf(referer) === host;
  return true; // a non-browser client: no Origin, no Sec-Fetch-Site, still capped and throttled
}

function clientIp(req) {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded) return forwarded.split(",")[0].trim();
  return (req.socket && req.socket.remoteAddress) || "unknown";
}

function tooMany(req, now) {
  const ip = clientIp(req);
  const seen = (hits.get(ip) || []).filter(function (t) { return now - t < HOUR_MS; });
  const inWindow = seen.filter(function (t) { return now - t < WINDOW_MS; }).length;
  if (inWindow >= WINDOW_LIMIT || seen.length >= HOUR_LIMIT) {
    hits.set(ip, seen);
    return Math.ceil((inWindow >= WINDOW_LIMIT ? WINDOW_MS : HOUR_MS) / 60000);
  }
  seen.push(now);
  hits.set(ip, seen);
  if (hits.size > 5000) {
    hits.forEach(function (list, key) {
      if (!list.some(function (t) { return now - t < HOUR_MS; })) hits.delete(key);
    });
  }
  return 0;
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === "object" && !Buffer.isBuffer(req.body)) return req.body;
  if (typeof req.body === "string" && req.body) {
    if (Buffer.byteLength(req.body, "utf8") > MAX_BODY_BYTES) {
      const e = new Error("too_large"); e.code = "too_large"; throw e;
    }
    return JSON.parse(req.body);
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) {
      const e = new Error("too_large"); e.code = "too_large"; throw e;
    }
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString("utf8");
  if (!raw) return {};
  return JSON.parse(raw);
}

function isWav(buffer) {
  if (buffer.length < 44) return false;
  return buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WAVE";
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");

  if (req.method === "OPTIONS") {
    res.setHeader("Allow", "POST");
    return res.status(204).end();
  }
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return fail(res, 405, "method_not_allowed", "Use POST.");
  }
  if (!sameOrigin(req)) {
    return fail(res, 403, "cross_origin", "This route only accepts requests from the app itself.");
  }
  const type = String(req.headers["content-type"] || "").split(";")[0].trim().toLowerCase();
  if (type !== "application/json") {
    return fail(res, 415, "bad_content_type", "Send the clip as application/json.");
  }

  const key = process.env.KALPNA_API_KEY;
  if (!key) {
    return fail(res, 503, "not_configured",
      "Speech-to-text is not configured on this deployment. Add KALPNA_API_KEY to the server environment.");
  }

  const wait = tooMany(req, Date.now());
  if (wait) {
    res.setHeader("Retry-After", String(wait * 60));
    return fail(res, 429, "rate_limited", "Too many clips from this connection. Try again in a few minutes.");
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch (e) {
    if (e && e.code === "too_large") {
      return fail(res, 413, "too_large", "That request is too large. Send one clip of 45 seconds or less.");
    }
    return fail(res, 400, "bad_json", "The request body was not valid JSON.");
  }
  if (!body || typeof body !== "object") {
    return fail(res, 400, "bad_json", "The request body was not a JSON object.");
  }

  const b64 = body.audioBase64;
  if (!b64 || typeof b64 !== "string") {
    return fail(res, 400, "no_audio", "No audio was sent.");
  }
  if (b64.length > Math.ceil(MAX_AUDIO_BYTES * 4 / 3) + 4) {
    return fail(res, 413, "too_large", "That clip is larger than this route accepts. Send 45 seconds or less.");
  }
  if (b64.length % 4 !== 0 || !BASE64.test(b64)) {
    return fail(res, 400, "bad_audio", "The audio was not valid base64.");
  }

  const buffer = Buffer.from(b64, "base64");
  if (!buffer.length) {
    return fail(res, 400, "no_audio", "The audio was empty.");
  }
  if (buffer.length > MAX_AUDIO_BYTES) {
    return fail(res, 413, "too_large", "That clip is larger than this route accepts. Send 45 seconds or less.");
  }
  if (!isWav(buffer)) {
    return fail(res, 400, "bad_audio", "The clip was not a WAV file.");
  }

  const seconds = Number(body.seconds);
  if (body.seconds != null && (!isFinite(seconds) || seconds < 0 || seconds > MAX_SECONDS + 0.5)) {
    return fail(res, 422, "too_long",
      "The provider transcribes up to 45 seconds per file. Send a clip of 45 seconds or less.");
  }

  const language = body.language === "en" ? "en" : "hi";
  const form = new FormData();
  form.append(AUDIO_FIELD, new Blob([buffer], { type: "audio/wav" }), "clip.wav");
  form.append("language", language);

  const controller = new AbortController();
  const timer = setTimeout(function () { controller.abort(); }, UPSTREAM_TIMEOUT_MS);

  let upstream;
  try {
    upstream = await fetch(PROVIDER_URL, {
      method: "POST",
      headers: { Authorization: "Bearer " + key },
      body: form,
      signal: controller.signal
    });
  } catch (e) {
    clearTimeout(timer);
    const aborted = e && e.name === "AbortError";
    return fail(res, aborted ? 504 : 502, aborted ? "upstream_timeout" : "upstream_unreachable",
      aborted
        ? "The speech service did not answer in time. Try a shorter clip."
        : "The speech service could not be reached from the server.");
  }
  clearTimeout(timer);

  const raw = await upstream.text();
  let payload = null;
  try { payload = raw ? JSON.parse(raw) : null; } catch (e) { payload = null; }

  if (!upstream.ok) {
    const providerCode = payload && payload.error && payload.error.code;
    if (upstream.status === 422 && providerCode === "unsupported_language") {
      return fail(res, 422, "unsupported_language", "The speech service did not accept this assessment language.");
    }
    if (upstream.status === 429 && providerCode === "quota_exceeded") {
      return fail(res, 429, "quota_exceeded", "The speech service's audio quota has been used up.");
    }
    if (upstream.status === 429 && providerCode === "rate_limited") {
      return fail(res, 429, "rate_limited", "The speech service is receiving too many clips. Try again later.");
    }
    const detail = (payload && (payload.error && (payload.error.message || payload.error) || payload.message)) || "";
    return fail(res, 502, "upstream_error",
      withStop("The speech service refused the request" + (detail ? ": " + String(detail).replace(/[\u0000-\u001f]+/g, " ").slice(0, 240) : " (HTTP " + upstream.status + ")")));
  }

  if (language === "en" && payload && payload.language && payload.language !== "en") {
    return fail(res, 502, "language_mismatch", "The speech service returned a transcript for a different language.");
  }

  const text = (payload && (payload.text || payload.transcript)) ||
    (payload && payload.data && (payload.data.text || payload.data.transcript)) || "";

  if (!text) {
    return fail(res, 502, "empty_transcript",
      "The speech service answered but returned no transcript for this clip.");
  }

  res.status(200).json({ text: String(text), provider: "kalpna", language: language });
};
