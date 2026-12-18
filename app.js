(function () {
  "use strict";

  var STORE_KEY = "padho-bolke-class-v3";
  var PASSAGE_KEY = "padho-bolke-passage-v2";
  var SEED_VERSION_KEY = "padho-bolke-seed-version";
  var SEED_VERSION = 4;
  var META_KEY = "padho-bolke-class-meta";
  var ROSTER_KEY = "padho-bolke-roster-v1";
  var TARGET_WPM = 45;
  var MAX_CLIPS = 30;
  var MAX_CLIP_BYTES = 25 * 1024 * 1024;
  var READING_RATE = 105;
  var CLIP_SECONDS = 45;
  var CLIP_SAMPLE_RATE = 16000;
  var MIC_PRIVACY = "Live Mic sends audio to your browser's speech service. A playback copy may stay in this tab until you start another check or close the tab.";
  var CLIP_PRIVACY = "Scoring clips sends up to the first 45 seconds of each clip through the Padho Bolke server to Kalpna for transcription. Padho Bolke does not save clips on its server. Only upload audio you have permission to share.";
  var CLASS_PRIVACY = "Padho Bolke saves names and scores in this browser. Exports and prints can include class data.";
  // Read back from storage before the rest of the file runs, so it is declared
  // here rather than beside the labels that use it.
  var KNOWN_MODES = { voice: 1, typed: 1, tap: 1, batch: 1, seed: 1, demo: 1 };

  var state = {
    view: "setup",
    passage: null,
    result: null,
    classRows: loadClass(),
    roster: loadRoster(),
    importUndo: null,
    importPlan: null,
    session: null,
    mode: "voice",
    clips: [],
    batchRunning: false,
    clearUndo: null,
    studentName: "",
    anonymized: true,
    sort: "wpm-desc",
    search: "",
    className: "Class 5A",
    language: "Hindi",
    demo: false,
    recorder: null,
    recordUrl: null,
    recordPeaks: null,
    audioEl: null,
    playing: false
  };

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  // Motion is optional: motion.js is a separate file and the app is complete
  // without it, so every call here is guarded.
  function motion() { return window.PBMotion || null; }

  function toast(msg) {
    var t = $("#toast");
    t.textContent = msg;
    t.classList.add("is-on");
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.remove("is-on"); }, 2600);
  }

  // Everything below is read back from localStorage, which anyone with the
  // device can edit. Rows are rebuilt field by field: unknown keys are dropped,
  // text is stripped of control characters and capped, numbers are clamped,
  // and a level that is not one of ours is recomputed instead of trusted.
  function hasOwn(obj, key) {
    return typeof key === "string" && Object.prototype.hasOwnProperty.call(obj, key);
  }
  function cleanText(value, max) {
    var text = String(value == null ? "" : value)
      .replace(/[\u0000-\u001f\u007f]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    return text.length > max ? text.slice(0, max) : text;
  }
  function clampNumber(value, min, max, fallback) {
    var n = Number(value);
    if (!isFinite(n)) return fallback;
    return n < min ? min : n > max ? max : n;
  }
  function sanitizeRow(row) {
    if (!row || typeof row !== "object") return null;
    var name = cleanText(row.name, 80);
    if (!name) return null;
    var wpm = clampNumber(row.wpm, 0, 400, 0);
    var acc = clampNumber(row.acc, 0, 1, 0);
    var level = hasOwn(PB_LEVELS, row.level) ? row.level : inferLevel(acc, wpm, 99);
    var stuck = Array.isArray(row.stuck)
      ? row.stuck.filter(function (w) { return typeof w === "string"; })
        .map(function (w) { return cleanText(w, 40); }).filter(Boolean).slice(0, 24)
      : [];
    return {
      name: name,
      wpm: Math.round(wpm * 100) / 100,
      acc: acc,
      level: level,
      group: PB_LEVELS[level].group,
      stuck: stuck,
      coverage: clampNumber(row.coverage, 0, 1, 0),
      mode: hasOwn(KNOWN_MODES, row.mode) ? row.mode : "",
      passage: cleanText(row.passage, 120),
      seconds: clampNumber(row.seconds, 0, 600, 60),
      ts: clampNumber(row.ts, 1, 4102444800000, Date.now()),
      seeded: row.seeded === true,
      demo: row.demo === true
    };
  }
  function loadClass() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      var rows = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(rows)) return [];
      return rows.map(sanitizeRow).filter(function (r) { return r !== null; });
    } catch (e) { return []; }
  }
  function saveClass() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state.classRows)); } catch (e) {}
  }
  function savePassage() {
    try {
      if (state.passage) localStorage.setItem(PASSAGE_KEY, JSON.stringify(state.passage));
    } catch (e) {}
  }
  function restorePassage() {
    try {
      var raw = localStorage.getItem(PASSAGE_KEY);
      if (raw) state.passage = JSON.parse(raw);
    } catch (e) {}
    if (!state.passage && PB_PASSAGES && PB_PASSAGES.length) {
      var p = PB_PASSAGES[0];
      state.passage = { id: p.id, label: p.label, tag: p.tag, text: p.text };
      savePassage();
    }
  }
  function saveMeta() {
    try {
      localStorage.setItem(META_KEY, JSON.stringify({ className: state.className, language: state.language }));
    } catch (e) {}
  }
  function restoreMeta() {
    try {
      var raw = localStorage.getItem(META_KEY);
      if (!raw) return;
      var m = JSON.parse(raw);
      if (m && m.className) state.className = m.className;
      if (m && m.language) state.language = m.language;
    } catch (e) {}
  }

  function loadRoster() {
    try {
      var raw = localStorage.getItem(ROSTER_KEY);
      var list = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(list)) return [];
      var seen = Object.create(null);
      return list.filter(function (n) {
        if (typeof n !== "string") return false;
        var key = normalizeNameKey(n);
        if (!key || seen[key]) return false;
        seen[key] = true;
        return true;
      }).map(function (n) { return cleanText(n, 80); });
    } catch (e) { return []; }
  }
  function saveRoster() {
    try { localStorage.setItem(ROSTER_KEY, JSON.stringify(state.roster)); } catch (e) {}
  }
  function normalizeNameKey(name) {
    return String(name == null ? "" : name).replace(/[\u200b-\u200f\u2060\ufeff]/g, "")
      .replace(/\s+/g, " ").trim().toLowerCase();
  }
  // The class list and the saved checks are stored apart, so a name can be on
  // the list before the child has been assessed. Display order: list first.
  function rosterNames() {
    var seen = Object.create(null);
    var out = [];
    state.roster.forEach(function (n) {
      var key = normalizeNameKey(n);
      if (!key || seen[key]) return;
      seen[key] = true;
      out.push(String(n).replace(/\s+/g, " ").trim());
    });
    state.classRows.forEach(function (r) {
      if (!r || !r.name) return;
      var key = normalizeNameKey(r.name);
      if (!key || seen[key]) return;
      seen[key] = true;
      out.push(r.name);
    });
    return out;
  }

  function countWords(text) {
    var t = String(text || "").trim();
    if (!t) return 0;
    return t.split(/\s+/).filter(function (w) { return w.length; }).length;
  }
  function readingClock(words) {
    var sec = Math.round(words / READING_RATE * 60);
    var m = Math.floor(sec / 60), r = sec % 60;
    return m + ":" + (r < 10 ? "0" : "") + r;
  }
  function formatClock(sec) {
    var s = Math.max(0, Math.round(sec));
    var m = Math.floor(s / 60), r = s % 60;
    return m + ":" + (r < 10 ? "0" : "") + r;
  }

  /* ---------- navigation ---------- */
  function go(view) {
    if (state.view === "read" && view !== "read" && state.session && state.session.running) {
      var run = state.session;
      run.running = false;
      clearInterval(run.timer);
      clearTimeout(run.voiceStopTimer);
      if (run.recognition) { try { run.recognition.stop(); } catch (e) {} }
      stopRecording();
    }
    state.view = view;
    $$(".view").forEach(function (v) { v.classList.toggle("is-on", v.id === "view-" + view); });
    var navFor = { setup: "nav-assessments", read: "nav-assessments", result: "nav-assessments", roster: "nav-roster", remediation: "nav-insights" };
    $$(".navlink").forEach(function (b) { b.classList.toggle("is-on", b.id === navFor[view]); });
    if (view === "setup") renderSetup();
    if (view === "read") renderRead();
    if (view === "result") renderResult();
    if (view === "roster") renderRoster();
    if (view === "remediation") renderRemediation();
    var m = motion();
    if (m) {
      if (view === "roster") { m.stagger($("#kanban"), ".student-card"); m.growStack($("#roster-stack")); }
      if (view === "result") m.growStack($("#rail-stack"));
    }
    window.scrollTo(0, 0);
  }

  /* ---------- chrome ---------- */
  function displayClassName() {
    return String(state.className).replace(/^कक्षा(?=\s|[०-९0-9]|$)\s*/u, "Class ").replace(/[०-९]/g, function (digit) {
      return String(digit.charCodeAt(0) - 2406);
    }).trim();
  }

  function displayLanguage() {
    return /^(हिंदी|हिन्दी)$/u.test(String(state.language).trim()) ? "Hindi" : state.language;
  }

  function renderChrome() {
    $("#class-chip").textContent = displayClassName() + " · " + displayLanguage();
    $("#rem-class").textContent = displayClassName() + " · " + displayLanguage();
    $("#roster-sub").textContent = displayClassName() + " · " + displayLanguage() + (state.passage ? " · " + state.passage.label : "");
    var demo = state.classRows.some(function (r) { return r && r.demo; });
    $("#demo-badge").hidden = !demo;
    var checked = studentsFromRows(state.classRows).length;
    $("#foot-meta").textContent = checked + " students checked. " + CLASS_PRIVACY;
  }

  /* ---------- setup screen ---------- */
  function renderSetup() {
    renderChrome();
    var ta = $("#passage-text");
    if (state.passage && ta.value !== state.passage.text) ta.value = state.passage.text;
    updatePassageMeta();
    renderChapterChips();
    renderClipList();
    renderNameSuggestions();
    if (!$("#student-name").value) $("#student-name").value = state.studentName || nextDefaultName();
  }

  function renderNameSuggestions() {
    var list = $("#student-names");
    if (!list) return;
    list.innerHTML = "";
    rosterNames().forEach(function (name) {
      var opt = document.createElement("option");
      opt.value = name;
      list.appendChild(opt);
    });
  }

  function updatePassageMeta() {
    var text = $("#passage-text").value;
    var words = countWords(text);
    $("#passage-count").textContent = words + (words === 1 ? " word" : " words");
    $("#passage-time").textContent = "Reading time ~" + readingClock(words);
    $("#btn-start").disabled = !words;
    updateBatchButton();
  }

  function renderChapterChips() {
    var host = $("#chapter-chips");
    host.innerHTML = "";
    (PB_PASSAGES || []).forEach(function (p) {
      var b = el("button", "chip", p.label);
      b.type = "button";
      b.lang = "hi";
      b.title = ({ "p-nadi": "Class 2 · Paragraph", "p-mela": "Class 2 · Paragraph",
        "p-bag": "Class 1 · Easy", "p-story": "Class 2 · Story",
        "p-billi": "Class 1 · Easy", "p-barsaat": "Class 2 · Paragraph",
        "p-lakad": "Class 2 · Story" })[p.id] || "Sample passage";
      if (state.passage && state.passage.text === p.text) b.classList.add("is-on");
      b.addEventListener("click", function () {
        $("#passage-text").value = p.text;
        state.passage = { id: p.id, label: p.label, tag: p.tag, text: p.text };
        savePassage();
        updatePassageMeta();
        renderChapterChips();
        renderChrome();
        toast("Passage selected: " + p.label);
      });
      host.appendChild(b);
    });
  }

  function renderClipList() {
    var host = $("#clip-list");
    host.innerHTML = "";
    state.clips.forEach(function (c) {
      var li = el("li", "clip-row");
      var top = el("div", "clip-top");
      var fileName = el("span", "clip-name", c.name);
      fileName.title = c.name;
      top.appendChild(fileName);
      c.durationNode = el("span", "clip-dur", c.dur ? formatClock(c.dur) : "");
      top.appendChild(c.durationNode);
      var statuses = {
        queued: ["Queued", "grey"], transcribing: ["Transcribing", "amber"],
        retrying: ["Retrying", "amber"], done: ["Done", "green"], failed: ["Failed", "red"]
      };
      var status = statuses[c.status] || statuses.queued;
      var chip = el("span", "status status-" + status[1], status[0]);
      chip.title = status[0];
      top.appendChild(chip);
      var elapsed = el("span", "clip-elapsed", clipElapsedText(c));
      c.elapsedNode = elapsed;
      top.appendChild(elapsed);
      li.appendChild(top);

      var controls = el("div", "clip-controls");
      if (c.status === "done") {
        controls.appendChild(el("span", "clip-student", c.result.name));
        var result = el("button", "btn clip-result", "View result");
        result.type = "button";
        result.addEventListener("click", function () {
          state.result = c.result;
          go("result");
        });
        controls.appendChild(result);
      } else {
        var input = el("input", "text-input clip-input");
        input.type = "text";
        input.placeholder = "Student name or ID";
        input.setAttribute("aria-label", "Student name or ID for " + c.name);
        input.autocomplete = "off";
        input.maxLength = 80;
        input.value = c.student;
        input.disabled = state.batchRunning;
        input.addEventListener("input", function () {
          c.student = input.value;
          input.removeAttribute("aria-invalid");
        });
        c.studentInput = input;
        controls.appendChild(input);
      }
      var play = el("button", "clip-x", "▶");
      play.type = "button";
      play.setAttribute("aria-label", "Play " + c.name);
      play.addEventListener("click", function () { playClip(c); });
      controls.appendChild(play);
      var remove = el("button", "clip-x", "×");
      remove.type = "button";
      remove.setAttribute("aria-label", "Remove " + c.name + " from this list");
      remove.disabled = state.batchRunning;
      remove.addEventListener("click", function () {
        if (state.audioEl && state.audioEl.src === c.url) {
          state.audioEl.pause();
          state.audioEl = null;
        }
        URL.revokeObjectURL(c.url);
        state.clips.splice(state.clips.indexOf(c), 1);
        renderClipList();
      });
      controls.appendChild(remove);
      li.appendChild(controls);
      if (c.error) li.appendChild(el("p", "clip-error", c.error));
      host.appendChild(li);
    });
    updateBatchButton();
  }

  function clipElapsedText(clip) {
    if (!clip || !clip.startedAt) return "";
    var secs = Math.max(0, Math.round((Date.now() - clip.startedAt) / 1000));
    return secs + "s";
  }

  function updateBatchButton() {
    var pending = state.clips.filter(function (c) { return c.status === "queued" || c.status === "failed"; });
    var button = $("#btn-score-clips");
    $("#batch-actions").hidden = !state.clips.length;
    button.disabled = state.batchRunning || !pending.length || !countWords($("#passage-text").value);
    button.textContent = state.batchRunning ? "Scoring clips…" : pending.length ? "Score " + pending.length + (pending.length === 1 ? " clip" : " clips") : "Score clips";
  }

  function playClip(c) {
    try {
      if (state.audioEl) { state.audioEl.pause(); }
      var a = new Audio(c.url);
      state.audioEl = a;
      a.play().catch(function () { toast("This audio file could not be played."); });
    } catch (e) { toast("This audio file could not be played."); }
  }

  function addFiles(files) {
    if (state.batchRunning) { toast("Wait for the current batch to finish."); return; }
    var list = Array.prototype.slice.call(files || []);
    var added = 0, skipped = 0;
    list.forEach(function (f) {
      if (state.clips.length >= MAX_CLIPS) { skipped++; return; }
      if (!/^audio\//.test(f.type) && !/\.(mp3|wav|m4a|ogg|webm)$/i.test(f.name)) { skipped++; return; }
      if (f.size > MAX_CLIP_BYTES) { skipped++; return; }
      var clip = { name: f.name, url: URL.createObjectURL(f), dur: 0, file: f, student: "", status: "queued" };
      state.clips.push(clip);
      added++;
      var probe = new Audio(clip.url);
      probe.addEventListener("loadedmetadata", function () {
        clip.dur = isFinite(probe.duration) ? probe.duration : 0;
        if (clip.durationNode && clip.dur) clip.durationNode.textContent = formatClock(clip.dur);
      }, { once: true });
    });
    renderClipList();
    if (skipped) toast(skipped + " file(s) skipped: not audio, over 25 MB, or over 30 files");
    else if (added) toast(added + " file(s) added");
  }

  // 16 kHz mono PCM keeps even the base64 JSON version of a 45-second WAV below 2 MB.
  async function prepareClip(file) {
    var AudioContext = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!AudioContext) throw new Error("This browser cannot prepare audio clips. Try Chrome or Edge.");
    var audio;
    try {
      var context = new AudioContext(1, 1, CLIP_SAMPLE_RATE);
      audio = await context.decodeAudioData(await file.arrayBuffer());
    } catch (e) {
      throw new Error("This file could not be decoded. Try an MP3 or PCM WAV file.");
    }
    if (!audio.length) throw new Error("This clip has no audio samples.");
    var frames = Math.min(audio.length, CLIP_SECONDS * audio.sampleRate);
    var bytes = monoWav(audio, frames);
    var chars = [];
    for (var i = 0; i < bytes.length; i += 8192) {
      chars.push(String.fromCharCode.apply(null, bytes.subarray(i, i + 8192)));
    }
    return { audioBase64: btoa(chars.join("")), seconds: frames / audio.sampleRate, trimmed: audio.length > frames };
  }

  function monoWav(audio, frames) {
    var bytes = new Uint8Array(44 + frames * 2);
    var header = new DataView(bytes.buffer);
    function ascii(start, text) {
      for (var i = 0; i < text.length; i++) bytes[start + i] = text.charCodeAt(i);
    }
    ascii(0, "RIFF"); header.setUint32(4, bytes.length - 8, true);
    ascii(8, "WAVEfmt "); header.setUint32(16, 16, true);
    header.setUint16(20, 1, true); // PCM
    header.setUint16(22, 1, true); // mono
    header.setUint32(24, audio.sampleRate, true);
    header.setUint32(28, audio.sampleRate * 2, true);
    header.setUint16(32, 2, true);
    header.setUint16(34, 16, true);
    ascii(36, "data"); header.setUint32(40, frames * 2, true);
    var channels = [];
    for (var ch = 0; ch < audio.numberOfChannels; ch++) channels.push(audio.getChannelData(ch));
    for (var i = 0; i < frames; i++) {
      var sum = 0;
      for (var c = 0; c < channels.length; c++) sum += channels[c][i];
      var sample = Math.max(-1, Math.min(1, sum / channels.length));
      header.setInt16(44 + i * 2, sample * (sample < 0 ? 32768 : 32767), true);
    }
    return bytes;
  }

  // A gateway error is the platform or the provider outliving the request, not
  // a bad clip. It is the one failure worth repeating once; everything else
  // would fail again and its message is the useful part.
  var GATEWAY_STATUS = [502, 503, 504];
  var RETRY_PAUSE_MS = 1500;

  function isGatewayError(err) {
    return !!err && GATEWAY_STATUS.indexOf(err.status) >= 0;
  }

  function pause(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  async function transcribeWithRetry(audio, onRetry, onAttempt) {
    try {
      return await transcribeClip(audio);
    } catch (e) {
      if (!isGatewayError(e)) throw e;
      if (onRetry) onRetry(e);
      await pause(RETRY_PAUSE_MS);
      // The second attempt is a normal attempt: the row goes back to
      // Transcribing so a slow retry never looks stuck on Retrying.
      if (onAttempt) onAttempt();
      return await transcribeClip(audio);
    }
  }

  async function transcribeClip(audio) {
    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, 65000);
    try {
      var response = await fetch("/api/transcribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ audioBase64: audio.audioBase64, mimeType: "audio/wav", filename: "clip.wav", seconds: audio.seconds }),
        signal: controller.signal
      });
      var data = await response.json().catch(function () { return null; });
      if (!response.ok) {
        var reason = data && typeof data.error === "string" && data.error;
        var failure = new Error(reason || (response.status === 404 || response.status === 405 || response.status === 501
          ? "Clip scoring needs the online Padho Bolke server. Use the online app or try Type heard or Tap words."
          : "Transcription failed (HTTP " + response.status + ")."));
        failure.status = response.status;
        throw failure;
      }
      if (!data || typeof data.text !== "string" || !data.text.trim()) throw new Error("The speech service returned no transcript.");
      return data.text;
    } catch (e) {
      if (controller.signal.aborted) throw new Error("The transcription request timed out. Try again.");
      if (e instanceof TypeError) throw new Error("Could not reach the transcription server. Check your connection and try again.");
      throw e;
    } finally {
      clearTimeout(timer);
    }
  }

  async function scoreBatch() {
    if (state.batchRunning) return;
    var clips = state.clips.filter(function (c) { return c.status === "queued" || c.status === "failed"; });
    if (!clips.length) return;
    var passage = state.passage;
    if (!passage || !countWords(passage.text)) { toast("Paste or pick a passage first."); return; }
    var unnamed = clips.find(function (c) { return !c.student.trim(); });
    if (unnamed) {
      toast("Add a student name or ID for each clip before scoring.");
      unnamed.studentInput.setAttribute("aria-invalid", "true");
      unnamed.studentInput.focus();
      return;
    }
    if (location.protocol === "file:") {
      toast("Clip scoring needs the online Padho Bolke server. Type heard and Tap words work offline.");
      return;
    }
    state.batchRunning = true;
    clips.forEach(function (c) { c.status = "queued"; c.error = ""; });
    var succeeded = 0;
    try {
      for (var i = 0; i < clips.length; i++) {
        var clip = clips[i];
        clip.status = "transcribing";
        clip.startedAt = Date.now();
        clip.error = "";
        $("#batch-progress").textContent = "Scoring clip " + (i + 1) + " of " + clips.length + "…";
        renderClipList();
        var ticker = setInterval(function () {
          if (clip.elapsedNode) clip.elapsedNode.textContent = clipElapsedText(clip);
          if (state.batchRunning) {
            $("#batch-progress").textContent = "Scoring clip " + (i + 1) + " of " + clips.length + " · " + clipElapsedText(clip);
          }
        }, 1000);
        try {
          var audio = await prepareClip(clip.file);
          var transcript = await transcribeWithRetry(audio, function () {
            clip.status = "retrying";
            renderClipList();
          }, function () {
            clip.status = "transcribing";
            renderClipList();
          });
          clip.result = assessmentResult(clip.student.trim(), "batch", passage, transcript, audio.seconds);
          clip.result.trimmed = audio.trimmed;
          saveAssessment(clip.result);
          clip.status = "done";
          succeeded++;
        } catch (e) {
          clip.status = "failed";
          clip.error = e && e.message ? e.message : "This clip could not be scored.";
        } finally {
          clearInterval(ticker);
          clip.startedAt = 0;
        }
        renderClipList();
        if (clip.status === "done") {
          if (state.view === "roster") renderRoster();
          else if (state.view === "remediation") renderRemediation();
          else if (state.view === "result") renderResultRail();
          renderChrome();
        }
      }
    } finally {
      state.batchRunning = false;
      $("#batch-progress").textContent = succeeded + " scored, " + (clips.length - succeeded) + " failed.";
      renderClipList();
    }
  }

  /* ---------- seeds ---------- */
  var SEED_STUDENTS = [
    { name: "आरव", wpm: 7, acc: 0.19, level: "beginner", group: 1, stuck: ["क", "ख", "ग"], coverage: 0.16, mode: "seed", passage: PB_PASSAGES[0].label, seconds: 60, ts: Date.now() - 2332800000, seeded: true },
    { name: "मीरा", wpm: 13, acc: 0.38, level: "letter", group: 1, stuck: ["घर", "पानी", "स्कूल"], coverage: 0.42, mode: "seed", passage: PB_PASSAGES[1].label, seconds: 60, ts: Date.now() - 2253600000, seeded: true },
    { name: "रोहित", wpm: 11, acc: 0.29, level: "letter", group: 1, stuck: ["ब", "म", "स"], coverage: 0.31, mode: "seed", passage: PB_PASSAGES[2].label, seconds: 60, ts: Date.now() - 2174400000, seeded: true },
    { name: "सना", wpm: 6, acc: 0.22, level: "beginner", group: 1, stuck: ["ख", "च", "ज"], coverage: 0.14, mode: "seed", passage: PB_PASSAGES[3].label, seconds: 60, ts: Date.now() - 2077200000, seeded: true },
    { name: "कबीर", wpm: 16, acc: 0.44, level: "letter", group: 1, stuck: ["पानी", "घर", "बच्चे"], coverage: 0.46, mode: "seed", passage: PB_PASSAGES[0].label, seconds: 60, ts: Date.now() - 1998000000, seeded: true },
    { name: "ज़ोया", wpm: 9, acc: 0.21, level: "beginner", group: 1, stuck: ["क", "ट", "न"], coverage: 0.2, mode: "seed", passage: PB_PASSAGES[1].label, seconds: 60, ts: Date.now() - 1900800000, seeded: true },
    { name: "इशान", wpm: 18, acc: 0.41, level: "letter", group: 1, stuck: ["किताब", "स्कूल", "घर"], coverage: 0.49, mode: "seed", passage: PB_PASSAGES[2].label, seconds: 60, ts: Date.now() - 1821600000, seeded: true },
    { name: "नैना", wpm: 5, acc: 0.24, level: "beginner", group: 1, stuck: ["ग", "द", "ब"], coverage: 0.12, mode: "seed", passage: PB_PASSAGES[3].label, seconds: 60, ts: Date.now() - 1742400000, seeded: true },
    { name: "वेद", wpm: 23, acc: 0.52, level: "word", group: 2, stuck: ["मदद", "क्यों"], coverage: 0.62, mode: "seed", passage: PB_PASSAGES[0].label, seconds: 60, ts: Date.now() - 1645200000, seeded: true },
    { name: "तारा", wpm: 27, acc: 0.47, level: "word", group: 2, stuck: ["पर", "फिर"], coverage: 0.68, mode: "seed", passage: PB_PASSAGES[1].label, seconds: 60, ts: Date.now() - 1566000000, seeded: true },
    { name: "अयान", wpm: 21, acc: 0.61, level: "word", group: 2, stuck: ["मुश्किल"], coverage: 0.58, mode: "seed", passage: PB_PASSAGES[2].label, seconds: 60, ts: Date.now() - 1468800000, seeded: true },
    { name: "रिया", wpm: 31, acc: 0.58, level: "word", group: 2, stuck: ["जल्दी"], coverage: 0.72, mode: "seed", passage: PB_PASSAGES[3].label, seconds: 60, ts: Date.now() - 1389600000, seeded: true },
    { name: "देव", wpm: 24, acc: 0.49, level: "word", group: 2, stuck: ["क्यों", "मदद"], coverage: 0.64, mode: "seed", passage: PB_PASSAGES[0].label, seconds: 60, ts: Date.now() - 1310400000, seeded: true },
    { name: "सिया", wpm: 19, acc: 0.55, level: "word", group: 2, stuck: ["फिर"], coverage: 0.57, mode: "seed", passage: PB_PASSAGES[1].label, seconds: 60, ts: Date.now() - 1213200000, seeded: true },
    { name: "अमन", wpm: 33, acc: 0.63, level: "word", group: 2, stuck: ["तुरंत"], coverage: 0.75, mode: "seed", passage: PB_PASSAGES[2].label, seconds: 60, ts: Date.now() - 1134000000, seeded: true },
    { name: "काव्या", wpm: 39, acc: 0.68, level: "para", group: 2, stuck: ["पहुँच"], coverage: 0.83, mode: "seed", passage: PB_PASSAGES[3].label, seconds: 60, ts: Date.now() - 1036800000, seeded: true },
    { name: "नील", wpm: 36, acc: 0.74, level: "para", group: 2, stuck: [], coverage: 0.8, mode: "seed", passage: PB_PASSAGES[0].label, seconds: 60, ts: Date.now() - 957600000, seeded: true },
    { name: "जान्हवी", wpm: 44, acc: 0.71, level: "para", group: 2, stuck: ["चिड़िया"], coverage: 0.9, mode: "seed", passage: PB_PASSAGES[1].label, seconds: 60, ts: Date.now() - 878400000, seeded: true },
    { name: "ओम", wpm: 29, acc: 0.76, level: "para", group: 2, stuck: [], coverage: 0.78, mode: "seed", passage: PB_PASSAGES[2].label, seconds: 60, ts: Date.now() - 781200000, seeded: true },
    { name: "मानव", wpm: 41, acc: 0.66, level: "para", group: 2, stuck: ["पत्थर"], coverage: 0.86, mode: "seed", passage: PB_PASSAGES[3].label, seconds: 60, ts: Date.now() - 702000000, seeded: true },
    { name: "दीया", wpm: 37, acc: 0.79, level: "para", group: 2, stuck: [], coverage: 0.84, mode: "seed", passage: PB_PASSAGES[0].label, seconds: 60, ts: Date.now() - 604800000, seeded: true },
    { name: "रुद्र", wpm: 47, acc: 0.72, level: "para", group: 2, stuck: ["घड़ा"], coverage: 0.92, mode: "seed", passage: PB_PASSAGES[1].label, seconds: 60, ts: Date.now() - 525600000, seeded: true },
    { name: "अनया", wpm: 54, acc: 0.88, level: "story", group: 3, stuck: [], coverage: 1, mode: "seed", passage: PB_PASSAGES[2].label, seconds: 60, ts: Date.now() - 446400000, seeded: true },
    { name: "वीर", wpm: 61, acc: 0.91, level: "story", group: 3, stuck: [], coverage: 1, mode: "seed", passage: PB_PASSAGES[3].label, seconds: 60, ts: Date.now() - 349200000, seeded: true },
    { name: "मायरा", wpm: 58, acc: 0.86, level: "story", group: 3, stuck: [], coverage: 1, mode: "seed", passage: PB_PASSAGES[0].label, seconds: 60, ts: Date.now() - 270000000, seeded: true },
    { name: "जय", wpm: 72, acc: 0.93, level: "story", group: 3, stuck: [], coverage: 1, mode: "seed", passage: PB_PASSAGES[1].label, seconds: 60, ts: Date.now() - 172800000, seeded: true },
    { name: "सोहन", wpm: 51, acc: 0.85, level: "story", group: 3, stuck: [], coverage: 1, mode: "seed", passage: PB_PASSAGES[2].label, seconds: 60, ts: Date.now() - 93600000, seeded: true }
  ];

  // Earlier runs for a few of the sample students, so History has a trend to
  // show without anyone having to sit an assessment first. Every one of them
  // is older than that student's latest row, so groups, counts and the printed
  // group sheet are exactly what they were before.
  var SEED_HISTORY = [
    { name: "आरव", wpm: 4, acc: 0.12, level: "beginner", stuck: ["क", "ख"], coverage: 0.1, passage: PB_PASSAGES[0].label, seconds: 60, ts: Date.now() - 2505600000 },
    { name: "आरव", wpm: 6, acc: 0.16, level: "beginner", stuck: ["क", "ख", "ग"], coverage: 0.13, passage: PB_PASSAGES[0].label, seconds: 60, ts: Date.now() - 2419200000 },
    { name: "मीरा", wpm: 9, acc: 0.31, level: "beginner", stuck: ["घर", "पानी"], coverage: 0.33, passage: PB_PASSAGES[1].label, seconds: 60, ts: Date.now() - 2505600000 },
    { name: "मीरा", wpm: 11, acc: 0.35, level: "letter", stuck: ["घर", "पानी", "स्कूल"], coverage: 0.38, passage: PB_PASSAGES[1].label, seconds: 60, ts: Date.now() - 2419200000 },
    { name: "वेद", wpm: 17, acc: 0.44, level: "letter", stuck: ["मदद", "क्यों"], coverage: 0.52, passage: PB_PASSAGES[0].label, seconds: 60, ts: Date.now() - 1814400000 },
    { name: "वेद", wpm: 20, acc: 0.48, level: "word", stuck: ["मदद"], coverage: 0.57, passage: PB_PASSAGES[0].label, seconds: 60, ts: Date.now() - 1728000000 },
    { name: "काव्या", wpm: 31, acc: 0.61, level: "word", stuck: ["पहुँच"], coverage: 0.74, passage: PB_PASSAGES[3].label, seconds: 60, ts: Date.now() - 1210000000 },
    { name: "काव्या", wpm: 35, acc: 0.65, level: "para", stuck: ["पहुँच"], coverage: 0.79, passage: PB_PASSAGES[3].label, seconds: 60, ts: Date.now() - 1123200000 },
    { name: "अनया", wpm: 46, acc: 0.82, level: "para", stuck: ["चिड़िया"], coverage: 0.94, passage: PB_PASSAGES[2].label, seconds: 60, ts: Date.now() - 561600000 },
    { name: "अनया", wpm: 51, acc: 0.86, level: "story", stuck: [], coverage: 1, passage: PB_PASSAGES[2].label, seconds: 60, ts: Date.now() - 518400000 },
    { name: "जय", wpm: 65, acc: 0.9, level: "story", stuck: [], coverage: 1, passage: PB_PASSAGES[1].label, seconds: 60, ts: Date.now() - 345600000 },
    { name: "जय", wpm: 69, acc: 0.92, level: "story", stuck: [], coverage: 1, passage: PB_PASSAGES[1].label, seconds: 60, ts: Date.now() - 259200000 }
  ];
  SEED_HISTORY.forEach(function (r) {
    r.group = PB_LEVELS[r.level].group;
    r.mode = "seed";
    r.seeded = true;
  });
  var SEED_ALL = SEED_STUDENTS.concat(SEED_HISTORY);

  function copySeed() {
    return SEED_ALL.map(function (r) {
      var copy = {};
      Object.keys(r).forEach(function (k) { copy[k] = r[k]; });
      return copy;
    });
  }
  function isSeedRow(r) {
    return !!(r && (r.seeded === true || r.mode === "seed" || r.demo === true));
  }
  function seedClassIfEmpty() {
    // A teacher who imported a class list has a class, even before the first
    // check. Only a browser with neither checks nor a list gets the samples.
    if (!state.classRows.length && !state.roster.length) {
      state.classRows = copySeed();
      saveClass();
    }
    migrateSeed();
  }
  function migrateSeed() {
    var stored = null;
    try { stored = localStorage.getItem(SEED_VERSION_KEY); } catch (e) {}
    if (stored === String(SEED_VERSION)) return;
    var real = state.classRows.filter(function (r) { return !isSeedRow(r); });
    // A version bump may only replace a class that holds nothing but sample
    // rows. If even one real check is saved, the class is left exactly as it
    // is: a migration must never shrink a class a teacher is working with.
    if (!real.length && !state.roster.length) {
      state.classRows = copySeed();
      saveClass();
    }
    try { localStorage.setItem(SEED_VERSION_KEY, String(SEED_VERSION)); } catch (e) {}
  }
  function fillDemoClass() {
    state.classRows = PB_DEMO_ROWS.map(function (r) {
      return {
        name: r.name, wpm: r.wpm, acc: r.acc, level: r.level, coverage: r.coverage || 0,
        group: PB_LEVELS[r.level].group, stuck: r.stuck, mode: "demo",
        passage: PB_PASSAGES[0].label, seconds: 60, demo: true, ts: Date.now()
      };
    });
    saveClass();
    renderChrome();
    toast("Demo class loaded: synthetic audio, not real children");
  }
  function removeCachedAssessments(matches) {
    state.clips = state.clips.filter(function (clip) {
      if (!clip.result || !matches(clip.result)) return true;
      if (state.audioEl && state.audioEl.src === clip.url) {
        state.audioEl.pause();
        state.audioEl = null;
      }
      URL.revokeObjectURL(clip.url);
      return false;
    });
    if (state.result && matches(state.result)) {
      state.result = null;
      resetRecording();
    }
  }

  function clearClass() {
    if (!state.classRows.length) {
      go("roster");
      return;
    }
    if (!window.confirm("Clear all student checks saved in this browser? You can undo in this tab until you leave or reload the page. Reloading an empty roster brings back only sample students.")) return;
    state.clearUndo = state.classRows.slice();
    state.classRows = [];
    removeCachedAssessments(function () { return true; });
    state.search = "";
    $("#roster-search").value = "";
    saveClass();
    go("roster");
    $("#btn-undo-clear").focus();
  }

  function undoClear() {
    if (state.batchRunning) { toast("Wait for the current batch to finish."); return; }
    if (!state.clearUndo) return;
    state.classRows = state.clearUndo.concat(state.classRows.filter(function (r) { return !r.seeded; }));
    state.clearUndo = null;
    saveClass();
    renderRoster();
    $("#btn-privacy").focus();
    toast("Class restored.");
  }

  function restoreSamples() {
    if (state.batchRunning) { toast("Wait for the current batch to finish."); return; }
    if (state.classRows.length || rosterNames().length) return;
    seedClassIfEmpty();
    renderRoster();
    focusRosterRecovery();
    toast("27 sample students restored.");
  }

  function focusRosterRecovery() {
    (state.clearUndo ? $("#btn-undo-clear") : $("#btn-privacy")).focus();
  }

  function deleteStudent(student, label) {
    if (state.batchRunning) { toast("Wait for the current batch to finish."); return; }
    if (!window.confirm("Delete all saved checks for " + label + " in this browser? This cannot be undone.")) return;
    state.classRows = state.classRows.filter(function (row) { return row.name !== student.name; });
    // Deleting after an earlier clear must not let Undo bring this student back.
    if (state.clearUndo) state.clearUndo = state.clearUndo.filter(function (row) { return row.name !== student.name; });
    removeCachedAssessments(function (result) { return result.name === student.name; });
    saveClass();
    renderRoster();
    $("#roster-search").focus();
    toast("Saved checks deleted for " + label + ".");
  }

  function studentsFromRows(rows) {
    var byName = Object.create(null);
    var order = [];
    (rows || []).forEach(function (r) {
      if (!r || !r.name) return;
      if (!byName[r.name]) {
        byName[r.name] = { name: r.name, history: [], demo: !!r.demo };
        order.push(r.name);
      }
      byName[r.name].history.push(r);
    });
    return order.map(function (n) {
      var s = byName[n];
      s.history.sort(function (a, b) { return (a.ts || 0) - (b.ts || 0); });
      s.first = s.history[0];
      s.latest = s.history[s.history.length - 1];
      return s;
    });
  }

  function nextDefaultName() {
    return "";
  }

  function exportCsv() {
    var rows = state.classRows;
    if (!rows.length) { toast("Class is empty"); return; }
    var head = ["name", "wpm", "accuracy", "aser_level", "group", "stumbled_words", "mode", "passage", "seconds", "checked_on"];
    var lines = [head.join(",")];
    rows.forEach(function (r) {
      lines.push([
        q(r.name), r.wpm, Math.round(r.acc * 100), PB_LEVELS[r.level].title,
        PB_GROUPS[r.group].name, q(validStumbles(r.stuck).join(" ")), q(r.mode), q(r.passage), r.seconds,
        isoDate(r.ts)
      ].join(","));
    });
    var blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "padho-bolke-class.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    toast("CSV downloaded");
  }
  function q(s) {
    var text = String(s == null ? "" : s);
    // Excel treats a cell starting with =, +, - or @ as a formula, so a name
    // typed as =HYPERLINK(...) would run on the teacher's machine. Prefix it.
    if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;
    return '"' + text.replace(/"/g, '""') + '"';
  }

  /* ---------- class list import ---------- */
  // A CSV a teacher actually has: one name per line, usually with a header,
  // sometimes with a roll number column, saved from Excel on a phone or a PC.
  var NAME_HEADER = /^(name|student|student name|full name|child name|नाम|छात्र|छात्र का नाम|विद्यार्थी)$/i;
  var MAX_IMPORT_ROWS = 1000;

  function detectDelimiter(text) {
    var firstLine = String(text).split(/\r?\n/).filter(function (l) { return l.trim(); })[0] || "";
    var counts = [",", ";", "\t"].map(function (d) {
      return { d: d, n: firstLine.split(d).length - 1 };
    });
    counts.sort(function (a, b) { return b.n - a.n; });
    return counts[0].n > 0 ? counts[0].d : ",";
  }

  function splitDelimited(text, delim) {
    var rows = [], row = [], cell = "", inQuotes = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      if (inQuotes) {
        if (ch === '"') {
          if (text.charAt(i + 1) === '"') { cell += '"'; i++; }
          else inQuotes = false;
        } else cell += ch;
        continue;
      }
      if (ch === '"' && !cell) { inQuotes = true; continue; }
      if (ch === delim) { row.push(cell); cell = ""; continue; }
      if (ch === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; continue; }
      if (ch === "\r") continue;
      cell += ch;
    }
    row.push(cell);
    rows.push(row);
    return rows;
  }

  function parseClassList(text) {
    var raw = String(text == null ? "" : text).replace(/^\ufeff/, "");
    var delim = detectDelimiter(raw);
    var rows = splitDelimited(raw, delim);
    var entries = [];
    rows.forEach(function (cells, i) {
      var trimmed = cells.map(function (c) { return String(c == null ? "" : c).trim(); });
      var blank = trimmed.every(function (c) { return !c; });
      if (blank) return;
      entries.push({ line: i + 1, cells: trimmed });
    });
    var header = false, nameCol = 0;
    if (entries.length) {
      var idx = -1;
      entries[0].cells.forEach(function (c, i) { if (idx < 0 && NAME_HEADER.test(c)) idx = i; });
      if (idx >= 0) { header = true; nameCol = idx; entries = entries.slice(1); }
    }
    var names = entries.map(function (e) {
      return { line: e.line, text: e.cells[nameCol] || "", name: String(e.cells[nameCol] || "").replace(/\s+/g, " ").trim() };
    });
    return { names: names, header: header, delimiter: delim };
  }

  function planImport(parsed, existingNames) {
    var existing = Object.create(null);
    (existingNames || []).forEach(function (n) { existing[normalizeNameKey(n)] = true; });
    var inFile = Object.create(null);
    var add = [], skipped = [], problems = [];
    parsed.names.forEach(function (r) {
      if (!r.name) {
        problems.push({ line: r.line, text: "(blank)", reason: "no name in this row" });
        return;
      }
      if (r.name.length > 80) {
        problems.push({ line: r.line, text: r.name.slice(0, 24) + "…", reason: "longer than 80 characters" });
        return;
      }
      var key = normalizeNameKey(r.name);
      if (existing[key]) {
        skipped.push({ line: r.line, name: r.name, reason: "already in the class" });
        return;
      }
      if (inFile[key]) {
        skipped.push({ line: r.line, name: r.name, reason: "same name as line " + inFile[key] });
        return;
      }
      inFile[key] = r.line;
      add.push(r.name);
    });
    return {
      add: add, skipped: skipped, problems: problems,
      total: parsed.names.length, header: parsed.header,
      overflow: Math.max(0, parsed.names.length - MAX_IMPORT_ROWS)
    };
  }

  /* ---------- per-student history ---------- */
  var RUN_MODE_LABEL = { voice: "Live Mic", typed: "Type heard", tap: "Tap words", batch: "Batch clip", seed: "Sample data", demo: "Demo data" };

  function modeLabel(mode) {
    return hasOwn(RUN_MODE_LABEL, mode) ? RUN_MODE_LABEL[mode] : "Check";
  }

  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

  function longDate(ts) {
    var d = new Date(ts == null ? Date.now() : ts);
    if (isNaN(d.getTime())) return "";
    return d.getDate() + " " + MONTHS_LONG[d.getMonth()] + " " + d.getFullYear();
  }

  // A judge opening this cold should know the class is a sample without being
  // shouted at. One line, dismissed for good with the x.
  var SAMPLE_NOTE_KEY = "padho-bolke-sample-note";
  function sampleNoteDismissed() {
    try { return localStorage.getItem(SAMPLE_NOTE_KEY) === "off"; } catch (e) { return true; }
  }
  function dismissSampleNote() {
    try { localStorage.setItem(SAMPLE_NOTE_KEY, "off"); } catch (e) {}
    $("#sample-note").hidden = true;
  }

  function formatRunDate(ts) {
    var d = new Date(ts == null ? Date.now() : ts);
    if (isNaN(d.getTime())) return "—";
    var stamp = d.getDate() + " " + MONTHS[d.getMonth()];
    return d.getFullYear() === new Date().getFullYear() ? stamp : stamp + " " + d.getFullYear();
  }

  function historyTrend(runs) {
    if (!runs || runs.length < 2) return "";
    var first = runs[0], last = runs[runs.length - 1];
    var dw = Math.round(last.wpm) - Math.round(first.wpm);
    var da = Math.round((last.acc || 0) * 100) - Math.round((first.acc || 0) * 100);
    var parts = [];
    if (dw) parts.push((dw > 0 ? "+" : "") + dw + " WPM");
    if (da) parts.push((da > 0 ? "+" : "") + da + "% accuracy");
    var span = formatRunDate(first.ts) + " to " + formatRunDate(last.ts);
    if (!parts.length) return "Same words per minute and accuracy since " + formatRunDate(first.ts) + ".";
    return parts.join(", ") + " since " + span + ".";
  }

  function isoDate(ts) {
    var d = new Date(ts == null ? Date.now() : ts);
    if (isNaN(d.getTime())) return "";
    var m = d.getMonth() + 1, day = d.getDate();
    return d.getFullYear() + "-" + (m < 10 ? "0" : "") + m + "-" + (day < 10 ? "0" : "") + day;
  }
  function shortDate(ts) {
    var d = new Date(ts || Date.now());
    return d.getDate() + "/" + (d.getMonth() + 1);
  }
  function lastReadLabel(ts) {
    var days = Math.floor((Date.now() - (ts || Date.now())) / 86400000);
    if (days <= 0) return "today";
    if (days === 1) return "1d ago";
    return days + "d ago";
  }

  var PUNCT = /[।॥,;:!?"'’“”()\[\]{}<>…—–\-\.\/\\|*_~`^%$#@+=]/g;

  function normalizeToken(w) {
    var s = String(w || "")
      .replace(/[\u200b-\u200f\u2060\ufeff]/g, "")
      .replace(/[०-९]/g, function (d) { return String(d.charCodeAt(0) - 2406); })
      .replace(PUNCT, "")
      .trim();
    return s.normalize ? s.normalize("NFC") : s;
  }

  function displayTokens(text) {
    return String(text || "")
      .replace(/[\u200b-\u200f\u2060\ufeff]/g, " ")
      .trim()
      .split(/\s+/)
      .filter(Boolean);
  }

  function tokenize(text) {
    return displayTokens(text).map(normalizeToken).filter(Boolean);
  }

  function levenshtein(a, b) {
    if (a === b) return 0;
    if (!a.length) return b.length;
    if (!b.length) return a.length;
    var prev = new Array(b.length + 1), cur = new Array(b.length + 1), i, j;
    for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) {
      cur[0] = i;
      for (j = 1; j <= b.length; j++) {
        var cost = a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1;
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      }
      var tmp = prev; prev = cur; cur = tmp;
    }
    return prev[b.length];
  }

  var NUKTA_MAP = { "\u0958": "क", "\u0959": "ख", "\u095A": "ग", "\u095B": "ज", "\u095C": "ड", "\u095D": "ढ", "\u095E": "फ", "\u095F": "य" };
  var PHON_FOLD = {
    "ज़": "ज", "ड़": "ड", "ढ़": "ढ", "फ़": "फ", "क़": "क", "ख़": "ख", "ग़": "ग", "य़": "य",
    "ष": "श", "व": "ब", "ण": "न",
    "ि": "ी", "ु": "ू", "ॆ": "े", "ॊ": "ो",
    "ँ": "ं", "ॅ": "", "ॉ": "ो", "ऱ": "र", "ऩ": "न", "ऴ": "ळ"
  };

  function phoneticKey(word) {
    var s = word.normalize("NFC");
    s = Array.from(s).map(function (c) { return NUKTA_MAP[c] || c; }).join("");
    // स and श blur together inside a word but not at its start: साल and शाल are
    // different words, and a child reading one for the other has misread it.
    s = Array.from(s).map(function (c, i) {
      if (c === "स" && i > 0) return "श";
      return PHON_FOLD[c] !== undefined ? PHON_FOLD[c] : c;
    }).join("");
    s = s.replace(/्/g, "").replace(/़/g, "");
    // Long ā is not deleted: मान and मन, काम and कम are different words.
    s = s.replace(/ी+/g, "ी").replace(/ू+/g, "ू");
    return s;
  }

  function similarity(a, b) {
    if (!a || !b) return 0;
    var direct = 1 - levenshtein(a, b) / Math.max(a.length, b.length);
    var ka = phoneticKey(a), kb = phoneticKey(b);
    var folded = ka && kb ? 1 - levenshtein(ka, kb) / Math.max(ka.length, kb.length) : 0;
    return Math.max(direct, folded * 0.97);
  }

  var MATCH_THRESHOLD = 0.78;
  var STUMBLE_MIN = 0.45;
  // A substitution at or above this is close enough not to be worth listing as
  // a stumble. It was hard-coded as 0.82 in stuckFromStatus; this is the one
  // place it lives now, at the value the accuracy set was calibrated against.
  var STRONG_THRESHOLD = 0.82;

  function align(expected, heard) {
    var n = expected.length, m = heard.length;
    var i, j;
    var score = [], back = [];
    for (i = 0; i <= n; i++) { score.push(new Array(m + 1).fill(0)); back.push(new Array(m + 1).fill("")); }
    for (i = 1; i <= n; i++) { score[i][0] = score[i - 1][0] - 0.6; back[i][0] = "skip"; }
    for (j = 1; j <= m; j++) { score[0][j] = score[0][j - 1] - 0.5; back[0][j] = "extra"; }
    for (i = 1; i <= n; i++) {
      for (j = 1; j <= m; j++) {
        var s = similarity(expected[i - 1], heard[j - 1]);
        var diag = score[i - 1][j - 1] + (s >= MATCH_THRESHOLD ? s : s - 0.8);
        var up = score[i - 1][j] - 0.6;
        var left = score[i][j - 1] - 0.5;
        if (diag >= up && diag >= left) { score[i][j] = diag; back[i][j] = "diag"; }
        else if (up >= left) { score[i][j] = up; back[i][j] = "skip"; }
        else { score[i][j] = left; back[i][j] = "extra"; }
      }
    }
    var status = new Array(n).fill("skip");
    var sims = new Array(n).fill(0);
    i = n; j = m;
    while (i > 0) {
      var step = back[i][j] || "skip";
      if (step === "diag") {
        var sc = similarity(expected[i - 1], heard[j - 1]);
        status[i - 1] = sc >= MATCH_THRESHOLD ? "match" : (sc >= STUMBLE_MIN ? "sub" : "skip");
        sims[i - 1] = sc;
        i--; j--;
      } else if (step === "skip") {
        status[i - 1] = "skip"; i--;
      } else {
        j--;
        if (j <= 0) { status[i - 1] = "skip"; i--; j = 0; }
      }
    }
    return { status: status, sims: sims };
  }

  function inferLevel(acc, wpm, matched) {
    if (matched < 3) return "beginner";
    if (wpm >= 50 && acc >= 0.85) return "story";
    if (wpm >= 35 || acc >= 0.70) return "para";
    if (wpm >= 20 || acc >= 0.45) return "word";
    if (wpm >= 10 || acc >= 0.25) return "letter";
    return "beginner";
  }

  function fluencyGuard(level, wpm) {
    var l = level;
    if (l === "story" && wpm < 30) l = "para";
    if (l === "para" && wpm < 18) l = "word";
    if (l === "word" && wpm < 8) l = "letter";
    return l;
  }

  function scoreRun(expected, heard, seconds) {
    var tokens = tokenize(expected);
    var spoken = tokenize(heard);
    var res = align(tokens, spoken);
    var matched = 0, sub = 0, skipped = 0;
    res.status.forEach(function (s) {
      if (s === "match") matched++;
      else if (s === "sub") sub++;
      else skipped++;
    });
    var lastMatched = -1;
    res.status.forEach(function (st, idx) { if (st === "match") lastMatched = idx; });
    var attempted = matched + sub;
    var mins = Math.max(seconds, 5) / 60;
    var wpm = Math.min(WPM_CEILING, Math.round(matched / mins));
    var acc = attempted ? matched / attempted : 0;
    var level = inferLevel(acc, wpm, matched);
    var readShare = tokens.length ? matched / tokens.length : 0;
    if (readShare < 0.25 && level !== "beginner") level = "letter";
    if (readShare < 0.5 && (level === "para" || level === "story")) level = "word";
    if (readShare < 0.85 && level === "story") level = "para";
    // Accuracy alone cannot make a slow reading fluent: a level may not exceed
    // what the rate supports.
    level = fluencyGuard(level, wpm);
    return {
      tokens: tokens,
      status: res.status,
      sims: res.sims,
      matched: matched,
      attempted: attempted,
      skipped: skipped,
      wpm: wpm,
      acc: acc,
      level: level,
      group: PB_LEVELS[level].group,
      stuck: stuckFromStatus(tokens, res.status, res.sims),
      coverage: tokens.length ? matched / tokens.length : 0,
      seconds: seconds
    };
  }

  function stuckFromStatus(tokens, status, sims) {
    var lastMatched = -1;
    for (var k = 0; k < status.length; k++) if (status[k] === "match") lastMatched = k;
    if (lastMatched < 1) return [];
    var out = [], run = [];
    function flush() {
      if (!run.length) return;
      var phrase = run.length > 3 ? run.slice(0, 3).join(" ") + "…" : run.join(" ");
      if (out.length < 6 && out.indexOf(phrase) === -1) out.push(phrase);
      run = [];
    }
    for (var i = 0; i < lastMatched; i++) {
      var bad = status[i] === "skip" || (status[i] === "sub" && sims[i] < STRONG_THRESHOLD);
      if (bad) run.push(tokens[i]);
      else flush();
    }
    flush();
    var tail = tokens.slice(lastMatched + 1).filter(function (t) { return t && t.length; });
    if (tail.length && out.length < 6) {
      var rest = tail.length > 3 ? tail.slice(0, 3).join(" ") + "…" : tail.join(" ");
      if (out.indexOf(rest) === -1) out.push(rest);
    }
    return out.slice(0, 6);
  }

  function adviceFor(level, wpm, acc) {
    var map = {
      beginner: "अक्षर पहचान से शुरू करें — रोज़ 5 अक्षर, चित्र के साथ। पढ़ने से पहले बोलकर सुनाएँ।",
      letter: "अक्षर जोड़कर दो-अक्षर शब्द बनाइए (का, मा, नी)। हफ़्ते में एक बार दोबारा जाँचें।",
      word: "शब्द पढ़ने का अभ्यास, फिर छोटे वाक्य। गति से पहले शुद्धता पर काम करें।",
      para: "अनुच्छेद रोज़ पढ़वाएँ और 60 सेकंड का समय नापें। लक्ष्य: " + Math.max(wpm + 10, 30) + " शब्द/मिनट।",
      story: "कहानी पढ़ने के बाद दो सवाल पूछें — समझ जाँचिए। यह बच्चा बाकी समूह को पढ़ा सकता है।"
    };
    var base = map[level] || map.word;
    if (acc < 0.7) base += " शुद्धता कम है (" + Math.round(acc * 100) + "%) — रफ़्तार छोड़कर शब्द साफ़ कराएँ।";
    return base;
  }

  /* ---------- reading session ---------- */

  /* ---------- reading screen ---------- */
  var SESSION_SECONDS = 60;
  var WPM_CEILING = 180;

  function currentPassageText() {
    return state.passage ? state.passage.text : "";
  }

  function renderRead() {
    var text = currentPassageText();
    var name = $("#student-name").value.trim() || state.studentName || "Student";
    state.studentName = name;
    var modeLabel = state.mode === "voice" ? "Live Mic" : state.mode === "typed" ? "Type heard" : "Tap words";
    $("#read-name").textContent = state.passage ? state.passage.label : "Reading passage";
    $("#read-sub").textContent = modeLabel + " · Student: " + name;
    $("#read-crumb").textContent = "Reading";
    $("#passage-title").textContent = displayClassName() + " · " + displayLanguage();
    $("#mode-hint").textContent = hintForMode(state.mode);

    var host = $("#passage");
    host.innerHTML = "";
    var tokens = displayPassageTokens(text);
    tokens.forEach(function (t, i) {
      var span = el("span", "w", t.word);
      span.setAttribute("data-i", t.index);
      if (t.space) span.appendChild(document.createTextNode(" "));
      host.appendChild(span);
    });
    host.classList.toggle("is-tappable", state.mode === "tap");

    $$(".mode-tab").forEach(function (b) {
      var on = b.getAttribute("data-mode") === state.mode;
      b.classList.toggle("is-on", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
      b.setAttribute("tabindex", on ? "0" : "-1");
    });
    $("#block-voice").hidden = state.mode !== "voice";
    $("#seconds-wrap").hidden = state.mode === "voice";
    $("#clock").hidden = state.mode !== "voice";
    $("#btn-stop").textContent = state.mode === "voice" ? "Stop & score" : "Score reading";
    $("#block-typed").hidden = state.mode !== "typed";
    $("#block-tap").hidden = state.mode !== "tap";
    $("#mic-state").textContent = "Mic off";
    $("#mic-state").classList.remove("is-live");
    $("#mic-error").hidden = true;
    $("#typed-input").value = "";
    $("#typed-count").textContent = "0 words typed";
    $("#tap-count").textContent = "0 words tapped";
    $("#clock").textContent = "1:00";
    $("#clock").classList.remove("is-low");
    $("#live-stat").textContent = "0 wpm";
    $("#live-stat").classList.add("is-hidden");
    $("#live-taps").classList.add("is-hidden");
    $("#btn-run").hidden = false;
    $("#btn-run").textContent = state.mode === "voice" ? "Start reading" : "Start check";
    $("#btn-stop").hidden = true;
    $("#btn-run").disabled = false;
    state.session = null;
    resetRecording();
  }

  function hintForMode(mode) {
    if (mode === "voice") return "Have the student read aloud for up to one minute.";
    if (mode === "typed") return "Enter the words heard and the reading time.";
    return "Tap each word read correctly.";
  }

  function displayPassageTokens(text) {
    var out = [], index = 0;
    displayTokens(text).forEach(function (raw) {
      out.push({ word: raw, index: normalizeToken(raw) ? index++ : -1 });
    });
    out.forEach(function (token, i) { token.space = i < out.length - 1; });
    return out;
  }

  function clearHighlight() {
    $$("#passage .w").forEach(function (w) { w.classList.remove("read", "tapped"); });
  }

  /* ---------- session ---------- */
  function startSession() {
    var text = currentPassageText();
    if (!countWords(text)) { toast("Pick a passage first"); return; }
    state.session = {
      startedAt: performance.now(),
      running: true,
      heard: "",
      interim: "",
      tapped: {},
      recognition: null,
      timer: null
    };
    $("#btn-run").hidden = true;
    $("#btn-stop").hidden = false;
    $("#btn-stop").disabled = false;
    $$(".mode-tab").forEach(function (b) { b.disabled = true; });
    clearHighlight();
    if (state.mode === "voice") {
      $("#mic-error").hidden = true;
      $("#clock").textContent = "1:00";
      $("#clock").classList.remove("is-low");
      startVoice(state.session);
      if (state.session.running) state.session.timer = setInterval(tick, 120);
    }
    $("#live-taps").classList.toggle("is-hidden", state.mode !== "tap");
    if (state.mode !== "tap") $("#live-taps").classList.add("is-hidden");
  }

  function tick() {
    var s = state.session;
    if (!s || !s.running) return;
    var elapsed = (performance.now() - s.startedAt) / 1000;
    var left = Math.max(0, SESSION_SECONDS - elapsed);
    $("#clock").textContent = formatClock(left);
    $("#clock").classList.toggle("is-low", left <= 10);
    updateLive(elapsed);
    if (left <= 0) stopSession(true);
  }

  function updateLive(elapsed) {
    var s = state.session;
    if (!s) return;
    var matched = state.mode === "tap"
      ? Object.keys(s.tapped).filter(function (k) { return s.tapped[k]; }).length
      : countMatchedLive(s);
    if (state.mode === "tap") {
      var el2 = $("#live-taps");
      el2.textContent = matched + " tapped";
      el2.classList.remove("is-hidden");
    }
    if (state.mode === "voice" && s.voiceConfirmed && elapsed >= 2) {
      var mins = Math.max(elapsed, 5) / 60;
      $("#live-stat").textContent = Math.round(matched / mins) + " wpm";
      $("#live-stat").classList.remove("is-hidden");
    }
  }

  function countMatchedLive(s) {
    var spoken = tokenize(s.heard + " " + s.interim);
    if (!spoken.length) return 0;
    var res = align(tokenize(currentPassageText()), spoken);
    var n = 0;
    res.status.forEach(function (st) { if (st === "match") n++; });
    return n;
  }

  function voiceRunIsActive(run) {
    return state.session === run && run.running;
  }

  function failVoiceRun(run) {
    if (!voiceRunIsActive(run)) return;
    run.running = false;
    clearInterval(run.timer);
    clearTimeout(run.voiceStopTimer);
    if (run.recognition) { try { run.recognition.abort(); } catch (e) {} }
    stopRecording();
    clearHighlight();
    $("#mic-state").textContent = "Mic off";
    $("#mic-state").classList.remove("is-live");
    $("#mic-error").hidden = false;
    $("#clock").textContent = "1:00";
    $("#clock").classList.remove("is-low");
    $("#live-stat").classList.add("is-hidden");
    $("#btn-stop").hidden = true;
    $("#btn-run").hidden = false;
    $("#btn-run").textContent = "Try Live Mic again";
    $$(".mode-tab").forEach(function (b) { b.disabled = false; });
  }

  function startVoice(run) {
    var Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition || navigator.onLine === false) { failVoiceRun(run); return; }
    try {
      var rec = new Recognition();
      run.recognition = rec;
      rec.lang = "hi-IN";
      rec.continuous = true;
      rec.interimResults = true;
      rec.onstart = function () {
        if (!voiceRunIsActive(run) || run.voiceStopping) return;
        $("#mic-state").textContent = "Listening";
        $("#mic-state").classList.add("is-live");
      };
      rec.onresult = function (event) {
        if (!voiceRunIsActive(run)) return;
        var finalText = "", interim = "";
        for (var i = event.resultIndex; i < event.results.length; i++) {
          var chunk = event.results[i][0].transcript;
          if (event.results[i].isFinal) finalText += chunk + " ";
          else interim += chunk + " ";
        }
        if ((finalText + interim).trim()) run.voiceConfirmed = true;
        if (finalText) run.heard += finalText;
        run.interim = interim;
        paintLive();
      };
      // A reported no-match or no-speech is evidence the recognizer evaluated the
      // audio. An empty end event (even after onstart) is not evidence of silence.
      rec.onnomatch = function () {
        if (voiceRunIsActive(run)) run.voiceConfirmed = true;
      };
      rec.onerror = function (event) {
        if (!voiceRunIsActive(run)) return;
        if (event && event.error === "no-speech") run.voiceConfirmed = true;
        else failVoiceRun(run);
      };
      rec.onend = function () {
        if (!voiceRunIsActive(run)) return;
        if (run.voiceStopping) { finishVoiceStop(run); return; }
        if (!run.voiceConfirmed) { failVoiceRun(run); return; }
        try { rec.start(); } catch (e) { failVoiceRun(run); }
      };
      $("#mic-state").textContent = "Starting mic…";
      rec.start();
      if (voiceRunIsActive(run)) startRecording();
    } catch (e) { failVoiceRun(run); }
  }

  function finishVoiceStop(run) {
    if (!voiceRunIsActive(run)) return;
    if (!run.voiceConfirmed) { failVoiceRun(run); return; }
    clearTimeout(run.voiceStopTimer);
    finishSession(run, run.voiceSeconds);
  }

  function paintLive() {
    var s = state.session;
    if (!s) return;
    var tokens = tokenize(currentPassageText());
    var res = align(tokens, tokenize(s.heard + " " + s.interim));
    $$("#passage .w").forEach(function (w, i) {
      w.classList.toggle("read", res.status[Number(w.getAttribute("data-i"))] === "match");
    });
  }

  /* ---------- recording (for the result player) ---------- */
  function startRecording() {
    if (!navigator.mediaDevices || !window.MediaRecorder) return;
    var run = state.session;
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      if (state.session !== run || !run.running) {
        stream.getTracks().forEach(function (t) { t.stop(); });
        return;
      }
      try {
        var rec = new MediaRecorder(stream);
        var chunks = [];
        rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
        rec.onstop = function () {
          stream.getTracks().forEach(function (t) { t.stop(); });
          if (!run.result || state.session !== run || !chunks.length) return;
          var blob = new Blob(chunks, { type: chunks[0].type });
          var url = URL.createObjectURL(blob);
          state.recordUrl = url;
          run.result.hasAudio = true;
          if (state.view === "result" && state.result === run.result) renderPlayer(run.result);
          peaksFromBlob(blob).then(function (peaks) {
            if (state.recordUrl === url) state.recordPeaks = peaks;
          });
        };
        rec.start();
        state.recorder = rec;
      } catch (e) { stream.getTracks().forEach(function (t) { t.stop(); }); }
    }).catch(function () {});
  }

  function resetRecording() {
    if (state.recordUrl) {
      if (state.audioEl && state.audioEl.src === state.recordUrl) { state.audioEl.pause(); state.audioEl = null; }
      URL.revokeObjectURL(state.recordUrl);
    }
    state.recordUrl = null;
    state.recordPeaks = null;
    state.recorder = null;
  }

  function stopRecording() {
    var rec = state.recorder;
    state.recorder = null;
    if (rec && rec.state !== "inactive") { try { rec.stop(); } catch (e) {} }
  }

  function peaksFromBlob(blob) {
    return new Promise(function (resolve) {
      var AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) { resolve(null); return; }
      blob.arrayBuffer().then(function (buf) {
        var ctx = new AudioCtx();
        ctx.decodeAudioData(buf.slice(0), function (audio) {
          var data = audio.getChannelData(0);
          var buckets = 90, step = Math.floor(data.length / buckets) || 1, peaks = [];
          for (var i = 0; i < buckets; i++) {
            var max = 0;
            for (var j = 0; j < step; j++) {
              var v = Math.abs(data[i * step + j] || 0);
              if (v > max) max = v;
            }
            peaks.push(max);
          }
          ctx.close();
          resolve(peaks);
        }, function () { ctx.close(); resolve(null); });
      }).catch(function () { resolve(null); });
    });
  }

  /* ---------- stop and score ---------- */
  function stopSession(auto) {
    var s = state.session;
    if (!s || !s.running || s.voiceStopping) return;
    if (state.mode === "voice") {
      s.voiceSeconds = auto ? SESSION_SECONDS : Math.min(SESSION_SECONDS, (performance.now() - s.startedAt) / 1000);
      s.voiceSeconds = Math.max(1, s.voiceSeconds);
      s.voiceStopping = true;
      clearInterval(s.timer);
      $("#btn-stop").disabled = true;
      // Give Chrome a moment to deliver any last transcript before judging an empty run.
      s.voiceStopTimer = setTimeout(function () { finishVoiceStop(s); }, 1500);
      try { s.recognition.stop(); } catch (e) { failVoiceRun(s); }
      return;
    }
    var stated = Number($("#read-seconds").value);
    if (!isFinite(stated) || stated <= 0) stated = SESSION_SECONDS;
    finishSession(s, Math.min(SESSION_SECONDS, Math.max(5, stated)));
  }

  function finishSession(s, elapsed) {
    s.running = false;
    clearInterval(s.timer);
    $("#mic-state").textContent = "Mic off";
    $("#mic-state").classList.remove("is-live");
    $$(".mode-tab").forEach(function (b) { b.disabled = false; });

    var heard = "";
    if (state.mode === "voice") heard = s.heard + " " + s.interim;
    else if (state.mode === "typed") heard = $("#typed-input").value;
    else {
      var tokens = displayPassageTokens(currentPassageText());
      var picked = [];
      tokens.forEach(function (t, i) { if (s.tapped[t.index]) picked.push(t.word); });
      heard = picked.join(" ");
    }

    state.result = assessmentResult(state.studentName || "Student", state.mode, state.passage, heard, elapsed);
    s.result = state.result;
    stopRecording();
    saveAssessment(state.result);
    go("result");
  }

  function assessmentResult(name, mode, passage, heard, seconds) {
    return {
      name: name, mode: mode, passage: passage, seconds: seconds,
      score: scoreRun(passage ? passage.text : "", heard, seconds), hasAudio: false, ts: Date.now()
    };
  }

  function saveAssessment(result) {
    var res = result.score;
    state.classRows.push({
      name: result.name, wpm: res.wpm, acc: res.acc, level: res.level, group: res.group,
      stuck: res.stuck, coverage: res.coverage, mode: result.mode,
      passage: result.passage ? result.passage.label : "",
      seconds: Math.round(result.seconds * 100) / 100, ts: result.ts
    });
    saveClass();
  }

  /* ---------- result screen ---------- */
  function renderResult() {
    renderChrome();
    var r = state.result;
    if (!r) {
      $("#result-passage-body").textContent = "No result yet. Start an assessment.";
      return;
    }
    $("#result-crumb").textContent = "Reading result: " + r.name;
    $("#result-passage").textContent = r.passage ? r.passage.label : "Passage";
    $("#result-title").textContent = r.passage ? r.passage.label : "Passage";
    $("#result-meta").textContent = displayClassName() + " · " + Math.round(r.seconds) + " s read";

    var tokens = displayPassageTokens(r.passage ? r.passage.text : "");
    var lastMatch = -1;
    r.score.status.forEach(function (st, i) { if (st === "match") lastMatch = i; });
    var host = $("#result-passage-body");
    host.innerHTML = "";
    tokens.forEach(function (t, i) {
      var st = r.score.status[t.index];
      var cls = st === "match" ? "w ok" : ((st === "sub" || (st === "skip" && t.index < lastMatch)) ? "w miss" : "w");
      var span = el("span", cls, t.word);
      if (t.space) span.appendChild(document.createTextNode(" "));
      host.appendChild(span);
    });

    var m = motion();
    if (m) m.countUp($("#fig-wpm"), r.score.wpm);
    else $("#fig-wpm").textContent = r.score.wpm;
    $("#fig-target").textContent = r.score.wpm >= TARGET_WPM ? "Target: " + TARGET_WPM + " wpm · met" : "Target: " + TARGET_WPM + " wpm · " + (TARGET_WPM - r.score.wpm) + " short";
    $("#fig-level").textContent = PB_LEVELS[r.score.level].title.split(" (")[0];
    $("#fig-level-sub").textContent = "ASER · " + groupName(r.score.group);
    var stumbles = 0;
    r.score.status.forEach(function (st, i) {
      if (st === "sub") stumbles++;
      else if (st === "skip" && i < lastMatch) stumbles++;
    });
    $("#fig-stumble").textContent = stumbles;
    var secs = Math.round(r.seconds);
    var secLabel = secs + (secs === 1 ? " second" : " seconds");
    $("#result-note").textContent = r.mode === "voice"
      ? "Scored live from the microphone over " + secLabel + "."
      : r.mode === "typed"
        ? "Scored from the typed transcript over " + secLabel + "."
        : r.mode === "batch"
          ? r.trimmed ? "Only the first 45 seconds of this clip were transcribed and scored." : "Scored from the uploaded clip over " + secLabel + "."
          : "Scored from tapped words over " + secLabel + ".";
    $("#btn-back-setup").textContent = r.mode === "batch" ? "Back to clips" : "New assessment";
    $("#btn-save-next").hidden = r.mode === "batch";

    renderPlayer(r);
    renderResultRail();
  }

  function renderPlayer(r) {
    var host = $("#audio-host");
    host.innerHTML = "";
    if (!r.hasAudio || !state.recordUrl) {
      var note = el("p", "player-note", r.mode === "voice"
        ? "No audio to play: this run was scored live, and the recording was not kept."
        : r.mode === "batch"
          ? "You can play the original clip on the setup screen."
          : "No audio to play: this run was scored from typing or tapping.");
      host.appendChild(note);
      return;
    }
    var wrap = el("div", "player");
    var btn = el("button", "play-btn", "▶");
    btn.type = "button";
    btn.setAttribute("aria-label", "Play recording");
    var canvas = document.createElement("canvas");
    canvas.className = "wave";
    canvas.width = 640; canvas.height = 34;
    var time = el("span", "player-time", "0:00 / " + formatClock(r.seconds));
    wrap.appendChild(btn);
    wrap.appendChild(canvas);
    wrap.appendChild(time);
    host.appendChild(wrap);
    drawWave(canvas, state.recordPeaks);
    var audio = new Audio(state.recordUrl);
    btn.addEventListener("click", function () {
      if (audio.paused) {
        if (state.audioEl && state.audioEl !== audio) state.audioEl.pause();
        state.audioEl = audio;
        audio.play().then(function () { btn.textContent = "❚❚"; }).catch(function () { toast("Recording playback is unavailable."); });
      }
      else { audio.pause(); btn.textContent = "▶"; }
    });
    audio.addEventListener("timeupdate", function () {
      time.textContent = formatClock(audio.currentTime) + " / " + formatClock(audio.duration || r.seconds);
      drawWave(canvas, state.recordPeaks, audio.duration ? audio.currentTime / audio.duration : 0);
    });
    audio.addEventListener("pause", function () { btn.textContent = "▶"; });
    audio.addEventListener("ended", function () { btn.textContent = "▶"; });
  }

  function drawWave(canvas, peaks, progress) {
    var ctx = canvas.getContext("2d");
    if (!ctx) return;
    var w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    if (!peaks || !peaks.length) {
      ctx.strokeStyle = "#E5E7EB";
      ctx.beginPath();
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();
      return;
    }
    var n = peaks.length, bw = w / n;
    for (var i = 0; i < n; i++) {
      var bh = Math.max(2, peaks[i] * (h - 4));
      var x = i * bw;
      ctx.fillStyle = (progress != null && i / n <= progress) ? "#1F2937" : "#CBD5E1";
      ctx.fillRect(x, (h - bh) / 2, Math.max(1, bw - 1.2), bh);
    }
  }

  function renderResultRail() {
    var students = studentsFromRows(state.classRows);
    var counts = { 1: 0, 2: 0, 3: 0 };
    students.forEach(function (s) { counts[PB_LEVELS[s.latest.level].group]++; });
    $("#rail-count").textContent = students.length + " in class";
    renderGroupStack($("#rail-stack"), counts);

    var groups = $("#rail-groups");
    groups.innerHTML = "";
    [1, 2, 3].forEach(function (g) {
      var card = el("div", "group-card");
      var top = el("div", "g-top");
      top.appendChild(el("span", "status status-" + (g === 1 ? "red" : g === 2 ? "amber" : "green"), groupChip(g)));
      top.appendChild(el("span", "g-count", counts[g] + " students"));
      card.appendChild(top);
      card.appendChild(el("div", "g-sub", groupBlurb(g)));
      card.appendChild(el("span", "g-view", "View →"));
      card.addEventListener("click", function () { go("roster"); });
      groups.appendChild(card);
    });

    var words = topStumbleWords(students.map(function (s) { return s.latest; }), 5);
    var chips = $("#rail-words");
    chips.innerHTML = "";
    if (!words.length) chips.appendChild(el("span", "muted", "No stumbled words yet."));
    words.forEach(function (w) {
      var chip = el("span", "word-chip");
      chip.appendChild(el("b", null, w.word));
      chip.appendChild(el("span", null, String(w.students)));
      chips.appendChild(chip);
    });

    var biggest = counts[3] >= counts[2] && counts[3] >= counts[1] ? 3 : (counts[2] >= counts[1] ? 2 : 1);
    var advice = planForGroup(biggest, words);
    $("#rail-tag").textContent = "Recommended intervention";
    $("#rail-advice-title").textContent = advice.title;
    $("#rail-advice-body").textContent = advice.duration + " · " + advice.summary;
  }

  function groupName(g) {
    return g === 1 ? "Foundational" : g === 2 ? "Developing" : "Fluent";
  }

  function groupChip(g) {
    if (g === 1) return "Foundational (Beginner–Letter)";
    if (g === 2) return "Developing (Word–Paragraph)";
    return "Fluent (Story)";
  }

  function groupBlurb(g) {
    if (g === 1) return "Needs intensive letter and matra recognition";
    if (g === 2) return "Reads familiar words, struggling with sentence flow";
    return "Reads stories with natural rhythm and comprehension";
  }

  function groupTitle(g) {
    if (g === 1) return "Foundational · Beginner–Letter";
    if (g === 2) return "Developing · Word–Paragraph";
    return "Fluent · Story";
  }

  function validStumbles(words) {
    // A previous UI build accidentally stored object placeholders instead of words.
    return (words || []).filter(function (word) { return typeof word === "string" && !word.includes("[object Object]"); });
  }

  function topStumbleWords(rows, limit) {
    var byWord = Object.create(null);
    (rows || []).forEach(function (r) {
      var seen = Object.create(null);
      validStumbles(r.stuck).forEach(function (phrase) {
        String(phrase).split(/\s+/).forEach(function (w) {
          var clean = normalizeToken(w);
          if (!clean || clean.length < 1) return;
          if (seen[clean]) return;
          seen[clean] = true;
          if (!byWord[clean]) byWord[clean] = { word: clean, students: 0 };
          byWord[clean].students++;
        });
      });
    });
    return Object.keys(byWord).map(function (k) { return byWord[k]; })
      .sort(function (a, b) { return b.students - a.students || a.word.localeCompare(b.word); })
      .slice(0, limit);
  }

  function planForGroup(g, words) {
    var top = words.length ? words[0].word : "";
    if (g === 1) {
      return {
        title: top ? "Letter & matra drill: " + top : "Letter & matra recognition drill",
        duration: "15 min",
        summary: "Flashcards for letters and two-letter words, choral reading of the target word, then individual tracing and reading."
      };
    }
    if (g === 2) {
      return {
        title: top ? "Word chaining with " + top : "Word chaining & paired reading",
        duration: "15 min",
        summary: "Build word chains from the target word, paired echo reading of the passage, then a check on phrase-level pauses."
      };
    }
    return {
      title: "Story comprehension & peer helpers",
      duration: "15 min",
      summary: "Partnered expressive reading with character voices, retelling in three sentences, then these readers coach the developing group."
    };
  }

  function groupPercentages(counts) {
    var groups = [1, 2, 3];
    var total = groups.reduce(function (sum, g) { return sum + counts[g]; }, 0);
    if (!total) return { 1: 0, 2: 0, 3: 0 };
    var pct = {}, remaining = 100;
    groups.forEach(function (g) {
      pct[g] = Math.floor(100 * counts[g] / total);
      remaining -= pct[g];
    });
    groups.sort(function (a, b) {
      return (100 * counts[b] % total) - (100 * counts[a] % total) || a - b;
    });
    for (var i = 0; i < remaining; i++) pct[groups[i]]++;
    return pct;
  }

  function renderGroupStack(stack, counts) {
    var pct = groupPercentages(counts);
    stack.innerHTML = "";
    [1, 2, 3].forEach(function (g) {
      if (!pct[g]) return;
      var seg = el("span", "stack-g" + g, pct[g] + "%");
      seg.style.flex = pct[g];
      seg.title = groupChip(g) + ": " + counts[g] + " students (" + pct[g] + "%)";
      stack.appendChild(seg);
    });
    if (!stack.children.length) stack.appendChild(el("span", "stack-empty", "No data"));
  }

  /* ---------- roster ---------- */
  function renderRoster() {
    renderChrome();
    var students = studentsFromRows(state.classRows);
    var counts = { 1: 0, 2: 0, 3: 0 };
    students.forEach(function (s) { counts[PB_LEVELS[s.latest.level].group]++; });
    renderGroupStack($("#roster-stack"), counts);
    var pending = unassessedNames();
    $("#roster-view-label").textContent = students.length
      ? "View: Group kanban (" + students.length + (students.length === 1 ? " student)" : " students)")
      : pending.length
        ? "View: class list (" + pending.length + " students, none checked yet)"
        : "View: Group kanban (0 students)";
    var hasClear = !!state.clearUndo, hasImport = !!state.importUndo;
    $("#roster-recovery").hidden = !(hasClear || hasImport || (students.length === 0 && pending.length === 0));
    $("#btn-undo-clear").hidden = !hasClear;
    $("#btn-undo-import").hidden = !hasImport;
    $("#btn-restore-samples").hidden = !(students.length === 0 && pending.length === 0);
    $("#roster-recovery-note").textContent = hasClear
      ? "Class cleared. Undo is available in this tab until you reload or close it."
      : hasImport
        ? state.importUndo.added + " names imported. Undo is available in this tab until you reload or close it."
        : "The roster is empty. You can restore the 27 fictional sample students.";
    $("#privacy-label").textContent = state.anonymized ? "Privacy Mode: Anonymized IDs" : "Privacy Mode: Real names";
    $("#print-date").textContent = "Printed " + longDate(Date.now()) + " · " + students.length + (students.length === 1 ? " student" : " students");
    var allSample = state.classRows.length > 0 && state.classRows.every(isSeedRow);
    var showNote = allSample && !state.roster.length && !sampleNoteDismissed();
    $("#sample-note").hidden = !showNote;
    if (showNote) {
      $("#sample-note-text").textContent = "These " + students.length + " students are a sample class, not real children. " +
        "A new class starts empty: use Clear class data in the menu, or import your class list.";
    }

    $("#kanban").hidden = students.length === 0 && pending.length > 0;
    var sorted = students.slice().sort(sortStudents);
    var q = state.search.trim().toLowerCase();
    if (q) sorted = sorted.filter(function (s) { return displayName(s).toLowerCase().indexOf(q) >= 0; });

    var kanban = $("#kanban");
    kanban.innerHTML = "";
    [1, 2, 3].forEach(function (g) {
      var col = el("div", "column");
      var head = el("div", "col-head");
      var titleNode = el("span", "col-title", groupTitle(g));
      titleNode.lang = "hi";
      head.appendChild(titleNode);
      head.appendChild(el("span", "col-count", "(" + counts[g] + ")"));
      col.appendChild(head);
      col.appendChild(el("p", "col-sub", PB_GROUPS[g].hint));
      var list = el("div", "col-list");
      var items = sorted.filter(function (s) { return PB_LEVELS[s.latest.level].group === g; });
      if (!items.length) list.appendChild(el("div", "col-empty", q ? "No match in this group" : "No students yet"));
      items.forEach(function (s) { list.appendChild(studentCard(s, g)); });
      col.appendChild(list);
      kanban.appendChild(col);
    });
    renderPending(pending);
  }

  function unassessedNames() {
    var checked = Object.create(null);
    studentsFromRows(state.classRows).forEach(function (s) { checked[normalizeNameKey(s.name)] = true; });
    var term = state.search.trim().toLowerCase();
    return rosterNames().filter(function (n) {
      if (checked[normalizeNameKey(n)]) return false;
      return !term || n.toLowerCase().indexOf(term) >= 0;
    });
  }

  function renderPending(pending) {
    var host = $("#roster-pending");
    host.hidden = !pending.length;
    if (!pending.length) { $("#roster-pending-list").innerHTML = ""; return; }
    $("#roster-pending-count").textContent = pending.length + (pending.length === 1 ? " student" : " students");
    var list = $("#roster-pending-list");
    list.innerHTML = "";
    pending.forEach(function (name) {
      var wrap = el("span", "pending-chip");
      var b = el("button", "pending-name", name);
      b.type = "button";
      b.title = "Start a check for " + name;
      b.addEventListener("click", function () {
        state.studentName = name;
        go("setup");
        $("#student-name").value = name;
        $("#student-name").focus();
        toast("Ready for " + name);
      });
      wrap.appendChild(b);
      var x = el("button", "pending-x", "×");
      x.type = "button";
      x.setAttribute("aria-label", "Remove " + name + " from the class list");
      x.title = "Remove from the class list";
      x.addEventListener("click", function () { removeFromRoster(name); });
      wrap.appendChild(x);
      list.appendChild(wrap);
    });
  }

  function displayName(s) {
    if (!state.anonymized) return s.name;
    var students = studentsFromRows(state.classRows);
    var idx = students.map(function (x) { return x.name; }).indexOf(s.name) + 1;
    return "Student #" + (idx < 10 ? "0" + idx : idx);
  }

  function sortStudents(a, b) {
    if (state.sort === "wpm-asc") return a.latest.wpm - b.latest.wpm;
    if (state.sort === "name") return displayName(a).localeCompare(displayName(b));
    if (state.sort === "last") return (b.latest.ts || 0) - (a.latest.ts || 0);
    return b.latest.wpm - a.latest.wpm;
  }

  function studentCard(s, g) {
    var card = el("div", "student-card");
    var top = el("div", "student-top");
    var label = displayName(s);
    var nameNode = el("span", "student-name", label);
    nameNode.lang = "hi";
    top.appendChild(nameNode);
    var wpmClass = g === 1 ? "wpm-red" : g === 2 ? "wpm-amber" : "wpm-green";
    top.appendChild(el("span", "wpm-chip " + wpmClass, s.latest.wpm + " WPM"));
    top.appendChild(el("span", "student-level", PB_LEVELS[s.latest.level].short));
    var remove = el("button", "student-delete", "Delete");
    remove.type = "button";
    remove.setAttribute("aria-label", "Delete checks for " + label);
    remove.addEventListener("click", function () { deleteStudent(s, label); });
    top.appendChild(remove);
    card.appendChild(top);

    var st = el("div", "student-stumble");
    st.lang = "hi";
    var stuck = validStumbles(s.latest.stuck).slice(0, 3);
    if (stuck.length) {
      st.appendChild(el("span", "muted", "Stumbled:"));
      stuck.forEach(function (w) { st.appendChild(el("span", "stumble-chip", w)); });
    } else {
      st.appendChild(el("span", "stumble-none", "No stumbles"));
    }
    card.appendChild(st);
    var foot = el("div", "student-foot");
    foot.appendChild(el("div", "student-meta",
      "Last read: " + lastReadLabel(s.latest.ts) + " · Accuracy: " + Math.round(s.latest.acc * 100) + "%"));
    var hist = el("button", "student-history", "History (" + s.history.length + ")");
    hist.type = "button";
    hist.setAttribute("aria-label", "View check history for " + label);
    hist.addEventListener("click", function () { openHistory(s); });
    foot.appendChild(hist);
    card.appendChild(foot);
    return card;
  }

  /* ---------- per-student history ---------- */
  function openHistory(student) {
    var label = displayName(student);
    var runs = student.history.slice().reverse();
    $("#hist-title").textContent = label;
    var level = PB_LEVELS[student.latest.level] || PB_LEVELS.beginner;
    $("#hist-sub").textContent = runs.length + (runs.length === 1 ? " saved check" : " saved checks") +
      " · " + level.title + " · " + groupName(level.group);
    var body = $("#hist-body");
    body.innerHTML = "";

    var trend = historyTrend(student.history);
    if (trend) body.appendChild(el("p", "hist-trend", trend));
    var list = el("ul", "hist-list");
    list.setAttribute("aria-label", "Saved checks, newest first");
    body.appendChild(list);

    var maxWpm = runs.reduce(function (m, r) { return Math.max(m, Number(r.wpm) || 0); }, 1);
    runs.forEach(function (r, i) {
      var lv = PB_LEVELS[r.level] || PB_LEVELS.beginner;
      var row = el("li", "hist-row");
      var top = el("div", "hist-top");
      top.appendChild(el("span", "hist-date", formatRunDate(r.ts)));
      top.appendChild(el("span", "wpm-chip " + (lv.group === 1 ? "wpm-red" : lv.group === 2 ? "wpm-amber" : "wpm-green"),
        Math.round(Number(r.wpm) || 0) + " WPM"));
      top.appendChild(el("span", "hist-acc", Math.round((Number(r.acc) || 0) * 100) + "% accuracy"));
      if (i === 0) top.appendChild(el("span", "hist-tag", "latest"));
      row.appendChild(top);
      var bar = el("div", "hist-bar");
      var fill = el("span", "hist-fill hist-g" + lv.group);
      fill.style.width = Math.max(6, Math.round((Number(r.wpm) || 0) / maxWpm * 100)) + "%";
      bar.appendChild(fill);
      row.appendChild(bar);
      var meta = lv.short + " · " + (r.passage || "Passage") + " · " + modeLabel(r.mode);
      if (r.seconds) meta += " · " + Math.round(r.seconds) + "s";
      var metaNode = el("div", "hist-meta", meta);
      metaNode.lang = "hi";
      row.appendChild(metaNode);
      list.appendChild(row);
    });
    openSheet("#dlg-history");
  }

  /* ---------- class list import ---------- */
  function openSheet(sel) {
    var d = $(sel);
    if (!d) return;
    if (typeof d.showModal === "function") { if (!d.open) d.showModal(); }
    else d.setAttribute("open", "");
  }
  function closeSheet(sel) {
    var d = $(sel);
    if (!d) return;
    if (typeof d.close === "function" && d.open) d.close();
    else d.removeAttribute("open");
  }

  function readClassListFile(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () { previewImport(String(reader.result || ""), file.name); };
    reader.onerror = function () { toast("Could not read that file."); };
    reader.readAsText(file, "utf-8");
  }

  function previewImport(text, fileName) {
    var parsed = parseClassList(text);
    var readAll = parsed.names.length;
    if (readAll > MAX_IMPORT_ROWS) parsed.names = parsed.names.slice(0, MAX_IMPORT_ROWS);
    // The sample class is fictional. Importing a real list removes it, but
    // keeps any check a teacher has actually recorded.
    var seedRows = state.classRows.filter(isSeedRow);
    var existing = state.roster.slice();
    state.classRows.forEach(function (r) { if (r && r.name && !isSeedRow(r)) existing.push(r.name); });
    var plan = planImport(parsed, existing);
    plan.dropSeed = seedRows.length > 0;
    plan.seedCount = studentsFromRows(seedRows).length;
    plan.fileName = fileName || "Pasted list";
    plan.truncatedFrom = readAll > MAX_IMPORT_ROWS ? readAll : 0;
    plan.skippedDuplicates = plan.skipped.filter(function (r) { return r.reason.indexOf("same name") === 0; }).length;
    plan.skippedExisting = plan.skipped.length - plan.skippedDuplicates;
    state.importPlan = plan;
    renderImportPreview(plan);
    openSheet("#dlg-import");
  }

  function renderImportPreview(plan) {
    var body = $("#imp-body");
    body.innerHTML = "";
    body.appendChild(el("p", "sheet-lead", plan.fileName + " · " + plan.total + (plan.total === 1 ? " name read" : " names read")));

    var summary = el("div", "imp-summary");
    summary.appendChild(el("span", "imp-stat imp-add", plan.add.length + " to add"));
    if (plan.skippedExisting) summary.appendChild(el("span", "imp-stat imp-skip", plan.skippedExisting + " already in class"));
    if (plan.skippedDuplicates) summary.appendChild(el("span", "imp-stat imp-skip", plan.skippedDuplicates + " repeated in the file"));
    if (plan.problems.length) summary.appendChild(el("span", "imp-stat imp-bad", plan.problems.length + " skipped"));
    body.appendChild(summary);

    if (plan.truncatedFrom) {
      body.appendChild(el("p", "notice", "That file has " + plan.truncatedFrom + " rows. Only the first " + MAX_IMPORT_ROWS + " were read."));
    }

    if (plan.dropSeed) {
      body.appendChild(el("p", "notice", "The " + plan.seedCount + " fictional sample students in this class will be removed. Importing keeps any real checks already saved. Undo puts everything back."));
    }

    if (plan.add.length) {
      body.appendChild(el("p", "label", "Will be added"));
      var chips = el("div", "imp-chips");
      plan.add.forEach(function (name) { chips.appendChild(el("span", "imp-name", name)); });
      body.appendChild(chips);
    }

    if (plan.skipped.length) {
      body.appendChild(el("p", "label", "Left unchanged"));
      var skipList = el("ul", "imp-list");
      plan.skipped.forEach(function (r) {
        skipList.appendChild(el("li", "", "Line " + r.line + ": " + r.name + " (" + r.reason + ")"));
      });
      body.appendChild(skipList);
    }

    if (plan.problems.length) {
      body.appendChild(el("p", "label", "Skipped, fix these in the file"));
      var badList = el("ul", "imp-list imp-list-bad");
      plan.problems.forEach(function (r) {
        badList.appendChild(el("li", "", "Line " + r.line + ": " + r.text + " (" + r.reason + ")"));
      });
      body.appendChild(badList);
    }

    if (!plan.add.length) {
      body.appendChild(el("p", "card-sub", "Nothing new to add. Fix the flagged rows in the file and import it again."));
    }

    var btn = $("#imp-confirm");
    btn.disabled = !plan.add.length;
    btn.textContent = plan.add.length ? "Import " + plan.add.length + (plan.add.length === 1 ? " name" : " names") : "Nothing to import";
  }

  function applyImport() {
    var plan = state.importPlan;
    if (!plan || !plan.add.length) return;
    state.importUndo = { roster: state.roster.slice(), rows: state.classRows.slice(), added: plan.add.length };
    if (plan.dropSeed) state.classRows = state.classRows.filter(function (r) { return !isSeedRow(r); });
    var known = Object.create(null);
    rosterNames().forEach(function (n) { known[normalizeNameKey(n)] = true; });
    plan.add.slice(0, MAX_IMPORT_ROWS).forEach(function (name) {
      var key = normalizeNameKey(name);
      if (known[key]) return;
      known[key] = true;
      state.roster.push(name);
    });
    state.importPlan = null;
    state.search = "";
    var box = $("#roster-search");
    if (box) box.value = "";
    saveRoster();
    saveClass();
    closeSheet("#dlg-import");
    renderRoster();
    toast(plan.add.length + (plan.add.length === 1 ? " name added to the class list." : " names added to the class list."));
  }

  function undoImport() {
    if (!state.importUndo) return;
    state.roster = state.importUndo.roster.slice();
    state.classRows = state.importUndo.rows.slice();
    state.importUndo = null;
    saveRoster();
    saveClass();
    renderRoster();
    toast("Import undone.");
  }

  function removeFromRoster(name) {
    var key = normalizeNameKey(name);
    state.roster = state.roster.filter(function (n) { return normalizeNameKey(n) !== key; });
    saveRoster();
    renderRoster();
    toast("Removed from the class list.");
  }

  /* ---------- remediation ---------- */
  function renderRemediation() {
    renderChrome();
    var rows = studentsFromRows(state.classRows).map(function (s) { return s.latest; });
    var words = topStumbleWords(rows, 5);
    $("#rem-sub").textContent = "Targeted classroom interventions from the latest assessment · " +
      rows.length + " students assessed";

    var host = $("#rem-words");
    host.innerHTML = "";
    if (!words.length) {
      host.appendChild(el("div", "empty-card", "No stumbled words recorded yet. Run an assessment first."));
    }
    words.forEach(function (w) {
      var card = el("div", "word-card");
      var top = el("div", "word-card-top");
      top.appendChild(el("span", "word-big", w.word));
      top.appendChild(el("span", "word-count", w.students + " students"));
      card.appendChild(top);
      var brk = breakWord(w.word);
      card.appendChild(el("div", "word-break", brk.parts));
      card.appendChild(el("div", "word-note", brk.note));
      host.appendChild(card);
    });

    var plans = $("#rem-plans");
    plans.innerHTML = "";
    var counts = { 1: 0, 2: 0, 3: 0 };
    rows.forEach(function (r) { counts[PB_LEVELS[r.level].group]++; });
    [1, 2, 3].forEach(function (g) {
      var groupWords = topStumbleWords(rows.filter(function (r) { return PB_LEVELS[r.level].group === g; }), 3);
      var plan = planForGroup(g, groupWords);
      var card = el("div", "plan-card");
      card.appendChild(el("span", "status status-" + (g === 1 ? "red" : g === 2 ? "amber" : "green"), groupName(g) + " · " + counts[g] + " students"));
      card.appendChild(el("h3", "plan-title", plan.title));
      card.appendChild(el("p", "plan-dur", plan.duration + " · focus: " + PB_GROUPS[g].hint));
      var ul = el("ul", "plan-list");
      planBullets(g, groupWords).forEach(function (b) { ul.appendChild(el("li", null, b)); });
      card.appendChild(ul);
      var btn = el("button", "btn", "View activity guide →");
      btn.type = "button";
      btn.addEventListener("click", function () {
        go("roster");
        toast("Showing the " + groupName(g) + " group in the roster");
      });
      card.appendChild(btn);
      plans.appendChild(card);
    });

    var chips = $("#rem-ai-chips");
    chips.innerHTML = "";
    ["Browser speech recognition", "Kalpna clip transcription", "Typed and tap scoring: offline"].forEach(function (t) {
      chips.appendChild(el("span", "tag-chip", t));
    });
    $("#rem-ai-note").textContent = MIC_PRIVACY + " " + CLIP_PRIVACY + " " + CLASS_PRIVACY;
  }

  function planBullets(g, words) {
    var w1 = words[0] ? words[0].word : "";
    var w2 = words[1] ? words[1].word : "";
    var w3 = words[2] ? words[2].word : "";
    if (g === 1) {
      return [
        "Flashcard drill on the letters inside " + (w1 || "the target word") + ", then two-letter blends",
        "Choral reading of " + (w1 || "the word") + (w2 ? " and " + w2 : "") + ", teacher leading, class echoing",
        "Individual tracing and reading aloud, one line each, with the teacher listening"
      ];
    }
    if (g === 2) {
      return [
        "Word chain from " + (w1 || "the target word") + (w2 ? " to " + w2 : "") + ", reading each link aloud",
        "Paired echo reading of the passage, one sentence at a time",
        "Teacher check on phrase pauses and breath, not on speed"
      ];
    }
    return [
      "Partnered expressive reading with character voices" + (w3 ? ", starting from " + w3 : ""),
      "Retell the passage in three sentences, then in one",
      "These readers coach the developing group for the last five minutes"
    ];
  }

  var MATRA_NAMES = {
    "ा": "aa", "ि": "i", "ी": "ii", "ु": "u", "ू": "uu", "ृ": "ri",
    "े": "e", "ै": "ai", "ो": "o", "ौ": "au", "ं": "anusvara", "ँ": "chandrabindu", "ः": "visarga", "्": "halant"
  };

  function breakWord(word) {
    var chars = String(word || "").split("");
    var parts = [], current = "", matras = {}, conjunct = false;
    for (var i = 0; i < chars.length; i++) {
      var c = chars[i];
      if (MATRA_NAMES[c]) {
        if (c !== "्" && c !== "ं" && c !== "ँ") matras[MATRA_NAMES[c]] = true;
        if (c === "्") conjunct = true;
        current += c;
        continue;
      }
      if (current) parts.push(current);
      current = c;
    }
    if (current) parts.push(current);
    var noteBits = Object.keys(matras);
    var note = noteBits.length ? "Matra: " + noteBits.join(", ") : "No matra";
    if (conjunct) note += " · conjunct";
    return { parts: parts.join(" + "), note: note };
  }

  /* ---------- wiring ---------- */
  function wire() {
    $("#clip-privacy").textContent = CLIP_PRIVACY;
    $("#mic-note").textContent = MIC_PRIVACY;
    $("#btn-score-clips").addEventListener("click", scoreBatch);
    $("#btn-undo-clear").addEventListener("click", undoClear);
    $("#btn-undo-import").addEventListener("click", undoImport);
    $("#sample-note-x").addEventListener("click", dismissSampleNote);
    $("#btn-import").addEventListener("click", function () { $("#file-import").click(); });
    $("#file-import").addEventListener("change", function (e) {
      readClassListFile(e.target.files && e.target.files[0]);
      e.target.value = "";
    });
    $("#imp-confirm").addEventListener("click", applyImport);
    $("#imp-close").addEventListener("click", function () { closeSheet("#dlg-import"); });
    $("#imp-cancel").addEventListener("click", function () { closeSheet("#dlg-import"); });
    $("#hist-close").addEventListener("click", function () { closeSheet("#dlg-history"); });
    ["#dlg-import", "#dlg-history"].forEach(function (sel) {
      $(sel).addEventListener("click", function (e) {
        if (e.target === e.currentTarget) closeSheet(sel);
      });
    });
    $("#btn-restore-samples").addEventListener("click", restoreSamples);
    $("#brand").addEventListener("click", function () { go("setup"); });
    $$(".navlink").forEach(function (b) {
      b.addEventListener("click", function () { go(b.getAttribute("data-go")); });
    });
    $("#btn-search").addEventListener("click", function () {
      go("roster");
      var box = $("#roster-search");
      box.focus();
      box.select();
    });
    $("#btn-teacher").addEventListener("click", function () {
      var menu = $("#teacher-menu");
      menu.hidden = !menu.hidden;
      $("#btn-teacher").setAttribute("aria-expanded", String(!menu.hidden));
    });
    document.addEventListener("click", function (e) {
      var menu = $("#teacher-menu");
      if (menu.hidden) return;
      if (e.target.closest("#teacher-menu") || e.target.closest("#btn-teacher")) return;
      menu.hidden = true;
      $("#btn-teacher").setAttribute("aria-expanded", "false");
    });
    $("#menu-csv").addEventListener("click", function () { $("#teacher-menu").hidden = true; exportCsv(); });
    $("#menu-import").addEventListener("click", function () { $("#teacher-menu").hidden = true; $("#file-import").click(); });
    $("#menu-print").addEventListener("click", function () { $("#teacher-menu").hidden = true; doPrint(); });
    $("#menu-demo").addEventListener("click", function () {
      $("#teacher-menu").hidden = true;
      if (state.batchRunning) { toast("Wait for the current batch to finish."); return; }
      if (!window.confirm("Replace the class in this browser with " + PB_DEMO_ROWS.length + " sample students? This replaces the saved roster.")) return;
      fillDemoClass();
      go(state.view);
    });
    $("#menu-clear").addEventListener("click", function () {
      $("#teacher-menu").hidden = true;
      if (state.batchRunning) { toast("Wait for the current batch to finish."); return; }
      clearClass();
    });

    var ta = $("#passage-text");
    ta.addEventListener("input", function () {
      updatePassageMeta();
      state.passage = { id: "custom", label: "Custom passage", tag: "typed", text: ta.value };
      savePassage();
    });

    $("#drop").addEventListener("click", function () { $("#file-input").click(); });
    $("#drop").addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") $("#file-input").click(); });
    $("#file-input").addEventListener("change", function (e) { addFiles(e.target.files); e.target.value = ""; });
    ["dragenter", "dragover"].forEach(function (ev) {
      $("#drop").addEventListener(ev, function (e) { e.preventDefault(); $("#drop").classList.add("is-over"); });
    });
    ["dragleave", "drop"].forEach(function (ev) {
      $("#drop").addEventListener(ev, function (e) { e.preventDefault(); $("#drop").classList.remove("is-over"); });
    });
    $("#drop").addEventListener("drop", function (e) {
      if (e.dataTransfer && e.dataTransfer.files) addFiles(e.dataTransfer.files);
    });

    $("#btn-live-mic").addEventListener("click", function () {
      state.mode = "voice";
      beginAssessment();
    });
    $("#btn-start").addEventListener("click", function () { beginAssessment(); });

    $$(".mode-tab").forEach(function (b) {
      b.addEventListener("click", function () {
        state.mode = b.getAttribute("data-mode");
        renderRead();
      });
    });
    $("#btn-run").addEventListener("click", startSession);
    $("#btn-stop").addEventListener("click", function () { stopSession(false); });
    $("#btn-abandon").addEventListener("click", function () {
      if (state.session) stopSession(false);
      else go("setup");
    });
    $("#typed-input").addEventListener("input", function () {
      var n = countWords($("#typed-input").value);
      $("#typed-count").textContent = n + (n === 1 ? " word typed" : " words typed");
    });
    $("#passage").addEventListener("click", function (e) {
      var w = e.target.closest(".w");
      if (!w || state.mode !== "tap") return;
      if (!state.session || !state.session.running) { toast("Press Start reading first"); return; }
      var i = Number(w.getAttribute("data-i"));
      if (i < 0) return;
      var on = !state.session.tapped[i];
      state.session.tapped[i] = on;
      w.classList.toggle("tapped", on);
      var n = Object.keys(state.session.tapped).filter(function (k) { return state.session.tapped[k]; }).length;
      $("#tap-count").textContent = n + (n === 1 ? " word tapped" : " words tapped");
      updateLive((performance.now() - state.session.startedAt) / 1000);
    });

    $("#btn-back-setup").addEventListener("click", function () { go("setup"); });
    $("#btn-save-next").addEventListener("click", function () {
      $("#student-name").value = "";
      state.studentName = "";
      go("setup");
      toast("Saved. Ready for the next student.");
    });
    $("#rail-guide").addEventListener("click", function () { go("remediation"); });

    $("#btn-privacy").addEventListener("click", function () {
      state.anonymized = !state.anonymized;
      renderRoster();
    });
    $("#btn-print").addEventListener("click", doPrint);
    $("#roster-search").addEventListener("input", function (e) {
      state.search = e.target.value;
      renderRoster();
      $("#roster-search").focus();
    });
    $("#roster-sort").addEventListener("change", function (e) {
      state.sort = e.target.value;
      renderRoster();
    });
  }

  function beginAssessment() {
    var text = $("#passage-text").value;
    if (!countWords(text)) { toast("Paste or pick a passage first"); return; }
    state.passage = state.passage && state.passage.text === text
      ? state.passage
      : { id: "custom", label: "Custom passage", tag: "typed", text: text };
    savePassage();
    state.studentName = $("#student-name").value.trim();
    if (!state.studentName) { toast("Add the student's name"); $("#student-name").focus(); return; }
    resetRecording();
    go("read");
  }

  function doPrint() {
    go("roster");
    setTimeout(function () { window.print(); }, 60);
  }

  /* ---------- boot ---------- */
  var buildNode = $("#build-marker");
  if (buildNode) buildNode.textContent = "Build " + (window.PB_BUILD || "dev");
  // Offline shell. Registration is best effort: if it fails, or the page is
  // opened from a file, the app behaves exactly as it did without it.
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    try { navigator.serviceWorker.register("sw.js").catch(function () {}); } catch (e) {}
  }
  restoreMeta();
  restorePassage();
  seedClassIfEmpty();
  wire();
  renderRoster();
  go("setup");
})();
