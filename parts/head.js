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
    "ष": "श", "स": "श", "व": "ब", "ण": "न",
    "ि": "ी", "ु": "ू", "ॆ": "े", "ॊ": "ो",
    "ँ": "ं", "ॅ": "", "ॉ": "ो", "ऱ": "र", "ऩ": "न", "ऴ": "ळ"
  };

  function phoneticKey(word) {
    var s = word.normalize("NFC");
    s = Array.from(s).map(function (c) { return NUKTA_MAP[c] || c; }).join("");
    s = Array.from(s).map(function (c) { return PHON_FOLD[c] !== undefined ? PHON_FOLD[c] : c; }).join("");
    s = s.replace(/्/g, "").replace(/़/g, "");
    s = s.replace(/ा/g, "");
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
  var STRONG_THRESHOLD = 0.9;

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
      var bad = status[i] === "skip" || (status[i] === "sub" && sims[i] < 0.82);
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

