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
  restoreMeta();
  restorePassage();
  seedClassIfEmpty();
  wire();
  renderRoster();
  go("setup");
})();
