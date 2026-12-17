(function () {
  "use strict";

  var STORE_KEY = "padho-bolke-class-v2";
  var PASSAGE_KEY = "padho-bolke-passage-v2";

  var state = {
    view: "home",
    passage: null,
    setupTab: "paste",
    pickedSample: null,
    mode: "voice",
    result: null,
    classRows: loadClass(),
    session: null,
    demo: false
  };

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function toast(msg) {
    var t = $("#toast");
    t.textContent = msg;
    t.classList.add("is-on");
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.remove("is-on"); }, 2600);
  }

  function loadClass() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      return raw ? JSON.parse(raw) : [];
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
  }

  function go(view) {
    if (view === "read" && !state.passage) { view = "setup"; }
    state.view = view;
    document.body.setAttribute("data-view", view);
    $$(".view").forEach(function (v) { v.classList.toggle("is-on", v.id === "view-" + view); });
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (view === "home") renderHomeBoard();
    if (view === "class") renderClass();
    if (view === "setup") renderSetup();
    if (view === "read") renderRead();
    if (view === "result") renderResult();
  }

  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-go]");
    if (b) { e.preventDefault(); go(b.getAttribute("data-go")); }
  });

  function groupOfLevel(level) {
    var l = PB_LEVELS[level] || PB_LEVELS.beginner;
    return PB_GROUPS[l.group];
  }

  function renderHomeBoard() {
    var rows = state.classRows.filter(function (r) { return !r.hidden; });
    var counts = { 1: 0, 2: 0, 3: 0 };
    rows.forEach(function (r) { counts[groupOfLevel(r.level).name === PB_GROUPS[1].name ? 1 : groupOfLevel(r.level).name === PB_GROUPS[2].name ? 2 : 3]++; });
    var meta = $("#board-meta");
    meta.textContent = rows.length ? rows.length + " बच्चे जाँचे गए" : "अभी खाली";
    [1, 2, 3].forEach(function (g) {
      var col = $('#home-groups .board-col[data-g="' + g + '"] .board-col-body');
      col.innerHTML = "";
      var list = rows.filter(function (r) { return PB_LEVELS[r.level].group === g; })
        .sort(function (a, b) { return b.wpm - a.wpm; }).slice(0, 3);
      if (!list.length) { col.appendChild(el("span", "board-empty", "—")); return; }
      list.forEach(function (r) {
        var card = el("div", "board-card");
        card.appendChild(el("b", null, r.name));
        card.appendChild(el("span", null, r.wpm + " श/मि"));
        col.appendChild(card);
      });
      if (counts[g] > 3) col.appendChild(el("span", "board-empty", "+" + (counts[g] - 3) + " और"));
    });
  }

  /* ---------- setup ---------- */

  function renderSetup() {
    var list = $("#sample-list");
    if (!list.childElementCount) {
      PB_PASSAGES.forEach(function (p) {
        var btn = el("button", "sample");
        btn.type = "button";
        btn.setAttribute("data-sample", p.id);
        var main = el("div", "sample-main");
        main.appendChild(el("b", null, p.label));
        main.appendChild(el("span", null, p.tag));
        btn.appendChild(main);
        btn.appendChild(el("span", "sample-tag", countWords(p.text) + " शब्द"));
        btn.addEventListener("click", function () {
          state.pickedSample = p.id;
          $$("#sample-list .sample").forEach(function (s) { s.classList.toggle("is-on", s.getAttribute("data-sample") === p.id); });
          previewPassage({ id: p.id, label: p.label, text: p.text, source: "sample" });
        });
        list.appendChild(btn);
      });
    }
    var ladder = $("#ladder-list");
    if (!ladder.childElementCount) {
      LADDER_RUNGS.forEach(function (rung, i) {
        var li = el("li");
        li.setAttribute("data-rung", rung.key);
        li.appendChild(el("span", "rung-idx", String(i + 1)));
        var d = el("div");
        d.appendChild(el("b", null, rung.title));
        d.appendChild(el("span", null, rung.hint));
        li.appendChild(d);
        li.addEventListener("click", function () {
          state.pickedRung = rung.key;
          $$("#ladder-list li").forEach(function (x) { x.classList.toggle("is-on", x.getAttribute("data-rung") === rung.key); });
          previewPassage(rungPassage(rung.key));
        });
        ladder.appendChild(li);
      });
    }
    var paste = $("#paste-text");
    if (!paste.dataset.bound) {
      paste.dataset.bound = "1";
      paste.addEventListener("input", function () {
        var t = paste.value.trim();
        $("#paste-count").textContent = countWords(t) + " शब्द · " + t.length + " अक्षर";
        if (t) previewPassage({ id: "paste", label: "आपका अनुच्छेद", text: t, source: "paste" });
      });
    }
    if (state.passage) previewPassage(state.passage);
  }

  var LADDER_RUNGS = [
    { key: "letters", title: "अक्षर", hint: "बीस अक्षर — बच्चा जितने पहचाने, वही दबाइए", level: "letter", prev: "beginner", pass: 0.8 },
    { key: "words", title: "शब्द", hint: "पाँच दो-अक्षर शब्द", level: "word", prev: "letter", pass: 0.8 },
    { key: "para", title: "अनुच्छेद (कक्षा I स्तर)", hint: "चार पंक्तियों का अनुच्छेद", level: "para", prev: "word", pass: 0.75 },
    { key: "story", title: "कहानी (कक्षा II स्तर)", hint: "सात पंक्तियों की कहानी", level: "story", prev: "para", pass: 0.75 }
  ];

  function rungPassage(key) {
    var rung = LADDER_RUNGS.filter(function (r) { return r.key === key; })[0];
    var src = PB_ASER[key === "letters" ? "letters" : key === "words" ? "words" : key];
    var text = src.items ? src.items.join(" ") : src.text;
    return {
      id: "ladder-" + key,
      label: "ASER · " + rung.title,
      text: text,
      source: "ladder",
      rung: key
    };
  }

  function previewPassage(p) {
    var words = countWords(p.text);
    $("#pv-words").textContent = words;
    $("#pv-lines").textContent = p.text.split(/[।\n]/).filter(function (s) { return s.trim(); }).length;
    var secs = Math.max(20, Math.round(words / 1.1));
    $("#pv-time").textContent = secs + " सेकंड";
    $("#pv-note").textContent = words < 15
      ? "यह बहुत छोटा पाठ है — एक मिनट के स्कोर के लिए 30–60 शब्द ठीक रहते हैं।"
      : "एक मिनट में लगभग " + Math.round(secs / 60 * 60) + " सेकंड का पाठ। अच्छा आकार।";
  }

  function countWords(t) {
    return String(t || "").trim().split(/\s+/).filter(Boolean).length;
  }

  function commitSetup() {
    var tab = state.setupTab;
    if (tab === "paste") {
      var t = $("#paste-text").value.trim();
      if (!t) { toast("पहले अनुच्छेद चिपकाइए"); return; }
      state.passage = { id: "paste", label: "आपका अनुच्छेद", text: t, source: "paste" };
    } else if (tab === "sample") {
      if (!state.pickedSample) { toast("एक नमूना पाठ चुनिए"); return; }
      var p = PB_PASSAGES.filter(function (x) { return x.id === state.pickedSample; })[0];
      state.passage = { id: p.id, label: p.label, text: p.text, source: "sample" };
    } else {
      if (!state.pickedRung) { toast("सीढ़ी से एक पायदान चुनिए"); return; }
      state.passage = rungPassage(state.pickedRung);
      state.mode = (state.pickedRung === "letters" || state.pickedRung === "words") ? "tap" : "voice";
    }
    savePassage();
    go("read");
  }

  /* ---------- scoring engine ---------- */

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

  function similarity(a, b) {
    if (!a || !b) return 0;
    if (a === b) return 1;
    var max = Math.max(a.length, b.length);
    var dist = levenshtein(a, b);
    var score = 1 - dist / max;
    if (a.length >= 3 && b.length >= 3) {
      if (a.indexOf(b) === 0 || b.indexOf(a) === 0) score = Math.max(score, 0.82);
    }
    return Math.max(0, score);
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
    var attempted = lastMatched + 1;
    var mins = Math.max(seconds, 5) / 60;
    var wpm = Math.round(matched / mins);
    var acc = attempted ? matched / attempted : 0;
    var level = inferLevel(acc, wpm, matched);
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

  var SESSION_SECONDS = 60;
  var Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;

  function renderRead() {
    if (!state.passage) { go("setup"); return; }
    $("#passage-title").textContent = state.passage.label;
    $("#mode-hint").textContent = hintForMode(state.mode);
    var box = $("#passage");
    box.innerHTML = "";
    var tokens = displayTokens(state.passage.text);
    tokens.forEach(function (t, i) {
      var s = el("span", "w", t);
      s.setAttribute("data-i", String(i));
      box.appendChild(s);
      box.appendChild(document.createTextNode(" "));
    });
    box.classList.toggle("is-tappable", state.mode === "tap");
    $$(".mode").forEach(function (m) { m.classList.toggle("is-on", m.getAttribute("data-mode") === state.mode); });
    ["voice", "tap", "type"].forEach(function (m) {
      $("#block-" + (m === "voice" ? "voice" : m)).classList.toggle("is-hidden", m !== state.mode);
    });
    $("#block-transcript").classList.toggle("is-hidden", state.mode === "tap");
    $("#clock").textContent = "1:00";
    $("#live-stat").textContent = "0 शब्द/मिनट";
    $("#mic-state").textContent = "बंद";
    $("#mic-state").classList.remove("is-live");
    $("#transcript").textContent = "—";
    $("#btn-start").disabled = false;
    $("#btn-stop").disabled = true;
    $("#btn-start").textContent = "पढ़ना शुरू करें";
    $("#student-name").value = "";
    state.session = null;
  }

  function hintForMode(mode) {
    if (mode === "voice") return "माइक चालू कीजिए, बच्चा एक मिनट ज़ोर से पढ़े।";
    if (mode === "tap") return "जो शब्द ठीक पढ़ा, उस पर दबाइए। समय अपने आप चलेगा।";
    return "बच्चा पढ़े, आप सुने हुए शब्द टाइप करें। फिर रोकें।";
  }

  function startSession() {
    var tokens = tokenize(state.passage.text);
    state.session = {
      tokens: tokens,
      heard: "",
      interim: "",
      running: true,
      remaining: SESSION_SECONDS,
      tapped: {},
      lastTapped: -1,
      startedAt: performance.now(),
      recognition: null,
      demoStep: 0
    };
    $("#btn-start").disabled = true;
    $("#btn-stop").disabled = false;
    $$(".mode").forEach(function (m) { m.disabled = true; });
    clearHighlight();
    if (state.mode === "voice") startVoice();
    if (state.mode === "tap") {
      $("#btn-start").textContent = "चल रहा है…";
    }
    state.session.timer = setInterval(tick, 100);
  }

  function tick() {
    var s = state.session;
    if (!s || !s.running) return;
    var elapsed = (performance.now() - s.startedAt) / 1000;
    s.remaining = Math.max(0, SESSION_SECONDS - elapsed);
    $("#clock").textContent = formatClock(s.remaining);
    $(".read-clock").classList.toggle("is-low", s.remaining <= 10);
    updateLive(elapsed);
    if (s.remaining <= 0) stopSession(true);
  }

  function formatClock(sec) {
    var m = Math.floor(sec / 60), r = Math.round(sec % 60);
    if (r === 60) { m += 1; r = 0; }
    return m + ":" + (r < 10 ? "0" : "") + r;
  }

  function updateLive(elapsed) {
    var s = state.session;
    if (!s) return;
    var mins = Math.max(elapsed, 1) / 60;
    var matched = countMatchedLive(s);
    $("#live-stat").textContent = Math.round(matched / mins) + " शब्द/मिनट";
  }

  function countMatchedLive(s) {
    if (state.mode === "tap") return Object.keys(s.tapped).length;
    var spoken = tokenize(s.heard + " " + s.interim);
    if (!spoken.length) return 0;
    var res = align(s.tokens, spoken);
    var c = 0;
    res.status.forEach(function (st) { if (st === "match") c++; });
    return c;
  }

  function clearHighlight() {
    $$("#passage .w").forEach(function (w) { w.className = "w"; });
  }

  function paintAlignment() {
    var s = state.session;
    if (!s) return;
    var spoken = tokenize(s.heard + " " + s.interim);
    var res = align(s.tokens, spoken);
    var spans = $$("#passage .w");
    var nextMarked = false;
    spans.forEach(function (sp, i) {
      var st = res.status[i];
      sp.className = "w";
      if (st === "match") sp.classList.add("read");
      else if (st === "sub") sp.classList.add("stuck");
      else if (!nextMarked) { sp.classList.add("current"); nextMarked = true; }
    });
  }

  function startVoice() {
    window.PB = { scoreRun: scoreRun, align: align, tokenize: tokenize, displayTokens: displayTokens, inferLevel: inferLevel, fluencyGuard: fluencyGuard };
  if (!Recognition) {
      $("#mic-state").textContent = "इस ब्राउज़र में आवाज़ पहचान नहीं है — शब्द दबाएँ मोड चुनिए";
      toast("इस ब्राउज़र में आवाज़ पहचान नहीं है। 'शब्द दबाएँ' या 'टाइप' चुनिए।");
      return;
    }
    try {
      var rec = new Recognition();
      rec.lang = "hi-IN";
      rec.continuous = true;
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      rec.onstart = function () {
        $("#mic-state").textContent = "सुन रहे हैं…";
        $("#mic-state").classList.add("is-live");
      };
      rec.onresult = function (ev) {
        var s = state.session;
        if (!s) return;
        var interim = "";
        for (var i = ev.resultIndex; i < ev.results.length; i++) {
          var r = ev.results[i];
          if (r.isFinal) s.heard = (s.heard + " " + r[0].transcript).trim();
          else interim += r[0].transcript + " ";
        }
        s.interim = interim.trim();
        $("#transcript").textContent = (s.heard + " " + s.interim).trim() || "—";
        paintAlignment();
        updateLive((performance.now() - s.startedAt) / 1000);
      };
      rec.onerror = function (ev) {
        var msg = ev.error === "not-allowed" || ev.error === "service-not-allowed"
          ? "माइक की अनुमति नहीं मिली — शब्द दबाएँ मोड चुनिए"
          : ev.error === "no-speech" ? "आवाज़ नहीं आई" : "आवाज़ में दिक्कत: " + ev.error;
        $("#mic-state").textContent = msg;
        $("#mic-state").classList.remove("is-live");
        if (ev.error === "not-allowed" || ev.error === "service-not-allowed") {
          toast("माइक बंद है। 'शब्द दबाएँ' मोड से वही स्कोर मिलेगा।");
        }
      };
      rec.onend = function () {
        var s = state.session;
        if (s && s.running && state.mode === "voice") {
          try { rec.start(); } catch (e) {}
        }
      };
      rec.start();
      state.session.recognition = rec;
    } catch (e) {
      $("#mic-state").textContent = "माइक शुरू नहीं हुआ";
    }
  }

  function stopSession(auto) {
    var s = state.session;
    if (!s || !s.running) return;
    s.running = false;
    clearInterval(s.timer);
    if (s.recognition) { try { s.recognition.stop(); } catch (e) {} }
    $("#mic-state").textContent = "बंद";
    $("#mic-state").classList.remove("is-live");
    $$(".mode").forEach(function (m) { m.disabled = false; });
    var elapsed = Math.min(SESSION_SECONDS, (performance.now() - s.startedAt) / 1000);
    if (auto) elapsed = SESSION_SECONDS;

    var outcome;
    if (state.mode === "tap") {
      outcome = scoreTap(s, elapsed);
    } else {
      var heard = state.mode === "voice" ? s.heard + " " + s.interim : $("#typed-input").value;
      outcome = scoreRun(state.passage.text, heard, elapsed);
    }
    if (state.passage.rung) {
      var rung = LADDER_RUNGS.filter(function (r) { return r.key === state.passage.rung; })[0];
      outcome.level = outcome.acc >= rung.pass ? rung.level : rung.prev;
      outcome.group = PB_LEVELS[outcome.level].group;
    }
    var name = $("#student-name").value.trim() || nextDefaultName();
    state.result = {
      name: name,
      wpm: outcome.wpm,
      acc: outcome.acc,
      level: outcome.level,
      group: outcome.group,
      stuck: outcome.stuck,
      coverage: outcome.coverage || 0,
      status: outcome.status || null,
      tokens: outcome.tokens,
      displayTokens: displayTokens(state.passage.text),
      seconds: Math.round(elapsed),
      mode: state.mode,
      passage: state.passage.label,
      passageId: state.passage.id,
      demo: !!state.demo,
      ts: Date.now()
    };
    state.classRows.push({
      name: name, wpm: outcome.wpm, acc: outcome.acc, level: outcome.level,
      group: outcome.group, stuck: outcome.stuck, coverage: outcome.coverage || 0, mode: state.mode,
      passage: state.passage.label, seconds: Math.round(elapsed), ts: Date.now()
    });
    saveClass();
    go("result");
  }

  function scoreTap(s, seconds) {
    var tokens = s.tokens;
    var tappedCount = 0, last = -1;
    Object.keys(s.tapped).forEach(function (k) {
      if (s.tapped[k]) { tappedCount++; last = Math.max(last, Number(k)); }
    });
    var attempted = Math.max(tappedCount, last + 1);
    var mins = Math.max(seconds, 5) / 60;
    var wpm = Math.round(tappedCount / mins);
    var acc = attempted ? tappedCount / attempted : 0;
    var level = inferLevel(acc, wpm, tappedCount);
    var stuck = [];
    for (var i = 0; i <= last && stuck.length < 6; i++) {
      if (!s.tapped[i]) stuck.push(tokens[i]);
    }
    var status = tokens.map(function (_, i) { return s.tapped[i] ? "match" : "skip"; });
    return { wpm: wpm, acc: acc, level: level, group: PB_LEVELS[level].group, stuck: stuck, status: status, tokens: tokens, coverage: tokens.length ? tappedCount / tokens.length : 0 };
  }

  function nextDefaultName() {
    return "बच्चा " + (state.classRows.length + 1);
  }

  /* ---------- result ---------- */

  function renderResult() {
    var r = state.result;
    if (!r) { go("home"); return; }
    $("#result-name").textContent = r.name + (r.demo ? " (डेमो)" : "");
    $("#result-line").textContent = "एक मिनट का पाठ · " + r.passage + " · " +
      (r.mode === "voice" ? "आवाज़" : r.mode === "tap" ? "शब्द दबाएँ" : "टाइप") +
      " · " + r.seconds + " सेकंड" + (r.coverage ? " · पाठ का " + Math.round(r.coverage * 100) + "% पढ़ा" : "");
    $("#r-wpm").textContent = r.wpm;
    $("#r-acc").textContent = Math.round(r.acc * 100) + "%";
    $("#r-level").textContent = PB_LEVELS[r.level].short;
    $("#r-group").textContent = PB_GROUPS[r.group].name;
    var stuck = $("#r-stuck");
    stuck.innerHTML = "";
    if (!r.stuck || !r.stuck.length) {
      stuck.appendChild(el("span", "muted", "कोई नहीं — शाबाश!"));
    } else {
      r.stuck.forEach(function (w) { stuck.appendChild(el("span", "chip", w)); });
    }
    var box = $("#r-passage");
    box.innerHTML = "";
    (r.displayTokens || displayTokens(state.passage.text)).forEach(function (t, i) {
      var s = el("span", "w", t);
      var st = r.status ? r.status[i] : "match";
      if (st === "match") s.classList.add("read");
      else if (st === "sub") s.classList.add("stuck");
      else if (st === "skip") s.classList.add("stuck");
      box.appendChild(s);
      box.appendChild(document.createTextNode(" "));
    });
    $("#r-advice").textContent = adviceFor(r.level, r.wpm, r.acc) +
      " (अनुमानित ASER स्तर: " + PB_LEVELS[r.level].title + ")";
    var actions = $(".result-actions");
    var old = $("#btn-demo-class");
    if (old) old.remove();
    if (r.demo) {
      var b = el("button", "btn btn-ghost", "नमूना कक्षा का चार्ट");
      b.id = "btn-demo-class";
      b.addEventListener("click", function () { fillDemoClass(); go("class"); });
      actions.appendChild(b);
    }
  }

  /* ---------- class ---------- */

  function renderClass() {
    var rows = state.classRows.slice().sort(function (a, b) { return b.wpm - a.wpm; });
    var counts = { 1: 0, 2: 0, 3: 0 };
    rows.forEach(function (r) { counts[PB_LEVELS[r.level].group]++; });
    $("#st-count").textContent = rows.length;
    $("#st-avg").textContent = rows.length ? Math.round(rows.reduce(function (a, r) { return a + r.wpm; }, 0) / rows.length) : "—";
    $("#st-acc").textContent = rows.length ? Math.round(rows.reduce(function (a, r) { return a + r.acc; }, 0) / rows.length * 100) + "%" : "—";
    $("#st-story").textContent = counts[3] || 0;
    $("#class-sub").textContent = rows.length
      ? rows.length + " बच्चे जाँचे गए · बुनियादी " + counts[1] + " · विकासशील " + counts[2] + " · धाराप्रवाह " + counts[3]
      : "अभी कोई बच्चा जाँचा नहीं गया।";
    [1, 2, 3].forEach(function (g) {
      var list = $('.group-list[data-list="' + g + '"]');
      list.innerHTML = "";
      var items = rows.filter(function (r) { return PB_LEVELS[r.level].group === g; });
      $('.group-count[data-count="' + g + '"]').textContent = items.length;
      if (!items.length) {
        list.appendChild(el("div", "group-empty", "अभी खाली"));
        return;
      }
      items.forEach(function (r) {
        var card = el("div", "student");
        var left = el("div");
        left.appendChild(el("div", "student-name", r.name));
        left.appendChild(el("div", "student-meta", PB_LEVELS[r.level].short + " · " + Math.round(r.acc * 100) + "% शुद्ध" + (r.demo ? " · डेमो" : "")));
        card.appendChild(left);
        var right = el("div", "student-wpm");
        right.appendChild(document.createTextNode(String(r.wpm)));
        right.appendChild(el("small", null, " श/मि"));
        card.appendChild(right);
        list.appendChild(card);
      });
    });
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
    toast("नमूना कक्षा भर दी गई — यह डेमो डेटा है");
  }

  function exportCsv() {
    var rows = state.classRows;
    if (!rows.length) { toast("कक्षा खाली है"); return; }
    var head = ["नाम", "शब्द/मिनट", "शुद्धता %", "ASER स्तर", "समूह", "अटके शब्द", "तरीका", "पाठ", "सेकंड"];
    var lines = [head.join(",")];
    rows.forEach(function (r) {
      lines.push([
        q(r.name), r.wpm, Math.round(r.acc * 100), PB_LEVELS[r.level].title,
        PB_GROUPS[PB_LEVELS[r.level].group].name, q((r.stuck || []).join(" / ")),
        r.mode, q(r.passage || ""), r.seconds || 60
      ].join(","));
    });
    var blob = new Blob(["\ufeff" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "padho-bolke-kaksha.csv";
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  function q(s) { return '"' + String(s == null ? "" : s).replace(/"/g, '""') + '"'; }

  /* ---------- demo ---------- */

  function startDemo() {
    state.demo = true;
    state.passage = { id: "demo", label: PB_DEMO_CLIP.label, text: PB_DEMO_CLIP.text, source: "demo" };
    state.mode = "voice";
    go("read");
    setTimeout(runDemoRun, 400);
  }

  function runDemoRun() {
    var tokens = tokenize(PB_DEMO_CLIP.text);
    var shown = displayTokens(PB_DEMO_CLIP.text);
    var stumbles = PB_DEMO_CLIP.stumbleAt;
    var box = $("#passage");
    var spans = $$("#passage .w");
    $("#btn-start").disabled = true;
    $("#btn-stop").disabled = true;
    $("#mic-state").textContent = "डेमो · कंप्यूटर आवाज़";
    $("#mic-state").classList.add("is-live");
    $("#mode-hint").textContent = "डेमो चल रहा है — 5× गति, कुल 12 सेकंड।";
    var started = performance.now();
    var i = 0;
    speakClip();
    var timer = setInterval(function () {
      var elapsed = (performance.now() - started) / 1000;
      var remaining = Math.max(0, 60 - elapsed * 5);
      $("#clock").textContent = formatClock(remaining);
      var span = spans[i];
      if (span) {
        if (stumbles.indexOf(tokens[i]) === -1) {
          span.className = "w read";
          i++;
        } else {
          span.className = "w stuck";
          i++;
        }
        var read = $$("#passage .w.read").length;
        $("#live-stat").textContent = Math.round(read / (Math.max(elapsed, 1) * 5 / 60)) + " शब्द/मिनट";
        if (spans[i]) spans[i].classList.add("current");
      }
      if (i >= tokens.length || elapsed > 13) {
        clearInterval(timer);
        finishDemo(tokens, stumbles);
      }
    }, 150);
  }

  function speakClip() {
    if (!window.speechSynthesis) return;
    try {
      var u = new SpeechSynthesisUtterance(PB_DEMO_CLIP.text);
      u.lang = "hi-IN";
      u.rate = 0.9;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(u);
    } catch (e) {}
  }

  function finishDemo(tokens, stumbles) {
    var heard = tokens.filter(function (t) { return stumbles.indexOf(t) === -1; }).join(" ");
    var out = scoreRun(PB_DEMO_CLIP.text, heard, 60);
    state.result = {
      name: "आरती", wpm: out.wpm, acc: out.acc, level: out.level, group: out.group,
      stuck: stumbles, status: out.status, tokens: out.tokens, coverage: out.coverage, seconds: 60,
      mode: "voice", passage: PB_DEMO_CLIP.label, passageId: "demo", demo: true, ts: Date.now()
    };
    state.demo = false;
    go("result");
  }

  /* ---------- bindings ---------- */

  $$(".tab").forEach(function (t) {
    t.addEventListener("click", function () {
      state.setupTab = t.getAttribute("data-tab");
      $$(".tab").forEach(function (x) { x.classList.toggle("is-on", x === t); });
      $$(".tabpane").forEach(function (p) { p.classList.toggle("is-on", p.getAttribute("data-pane") === state.setupTab); });
    });
  });

  $$(".mode").forEach(function (m) {
    m.addEventListener("click", function () {
      if (state.session && state.session.running) return;
      state.mode = m.getAttribute("data-mode");
      renderRead();
    });
  });

  $("#passage").addEventListener("click", function (e) {
    if (state.mode !== "tap") return;
    var w = e.target.closest(".w");
    if (!w) return;
    if (!state.session) {
      state.session = {
        tokens: tokenize(state.passage.text), heard: "", interim: "", running: true,
        remaining: SESSION_SECONDS, tapped: {}, lastTapped: -1,
        startedAt: performance.now(), recognition: null
      };
      $("#btn-start").disabled = true;
      $("#btn-stop").disabled = false;
      state.session.timer = setInterval(tick, 100);
    }
    var i = Number(w.getAttribute("data-i"));
    var on = !state.session.tapped[i];
    state.session.tapped[i] = on;
    w.classList.toggle("tapped", on);
    w.classList.toggle("read", on);
    state.session.lastTapped = Math.max(state.session.lastTapped, on ? i : state.session.lastTapped);
  });

  $("#btn-start").addEventListener("click", startSession);
  $("#btn-stop").addEventListener("click", function () { stopSession(false); });
  $("#btn-setup-next").addEventListener("click", commitSetup);
  $("#btn-next").addEventListener("click", function () {
    state.result = null;
    $("#typed-input").value = "";
    renderRead();
    go("read");
  });
  $("#btn-demo").addEventListener("click", startDemo);
  $("#btn-csv").addEventListener("click", exportCsv);
  $("#btn-print").addEventListener("click", function () { window.print(); });
  $("#btn-clear").addEventListener("click", function () {
    if (!state.classRows.length) { toast("कक्षा पहले से खाली है"); return; }
    if (window.confirm("पूरी कक्षा की जाँच हटा दें? यह वापस नहीं आएगी।")) {
      state.classRows = [];
      saveClass();
      renderClass();
      renderHomeBoard();
      toast("कक्षा खाली कर दी गई");
    }
  });
  $("#student-name").addEventListener("keydown", function (e) {
    if (e.key === "Enter") { e.preventDefault(); if (!$("#btn-start").disabled) startSession(); }
  });

  restorePassage();
  var wantsDemo = /(^|[?&])demo=1/.test(location.search);
  var autoRun = /(^|[?&])run=demo/.test(location.search);
  if (wantsDemo && !state.classRows.length) fillDemoClass();
  var hash = (location.hash || "").replace("#", "");
  if (hash === "setup" || hash === "class" || hash === "read") {
    if (hash === "read" && !state.passage) {
      state.passage = { id: PB_PASSAGES[0].id, label: PB_PASSAGES[0].label, text: PB_PASSAGES[0].text, source: "sample" };
    }
    go(hash);
  } else {
    go("home");
  }
  if (autoRun) startDemo();
  renderHomeBoard();
  window.PB = { scoreRun: scoreRun, align: align, tokenize: tokenize, displayTokens: displayTokens, inferLevel: inferLevel, fluencyGuard: fluencyGuard };
  if (!Recognition) {
    $("#mic-state").textContent = "इस ब्राउज़र में आवाज़ पहचान नहीं है — शब्द दबाएँ चुनिए";
  }
})();
(function () {
  "use strict";

  var STORE_KEY = "padho-bolke-class-v2";
  var PASSAGE_KEY = "padho-bolke-passage-v2";

  var state = {
    view: "home",
    passage: null,
    setupTab: "paste",
    pickedSample: null,
    mode: "voice",
    result: null,
    classRows: loadClass(),
    session: null,
    demo: false
  };

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function toast(msg) {
    var t = $("#toast");
    t.textContent = msg;
    t.classList.add("is-on");
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.remove("is-on"); }, 2600);
  }

  function loadClass() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      return raw ? JSON.parse(raw) : [];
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
  }

  function go(view) {
    if (view === "read" && !state.passage) { view = "setup"; }
    state.view = view;
    document.body.setAttribute("data-view", view);
    $$(".view").forEach(function (v) { v.classList.toggle("is-on", v.id === "view-" + view); });
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (view === "home") renderHomeBoard();
    if (view === "class") renderClass();
    if (view === "setup") renderSetup();
    if (view === "read") renderRead();
    if (view === "result") renderResult();
  }

  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-go]");
    if (b) { e.preventDefault(); go(b.getAttribute("data-go")); }
  });

  function groupOfLevel(level) {
    var l = PB_LEVELS[level] || PB_LEVELS.beginner;
    return PB_GROUPS[l.group];
  }

  function renderHomeBoard() {
    var rows = state.classRows.filter(function (r) { return !r.hidden; });
    var counts = { 1: 0, 2: 0, 3: 0 };
    rows.forEach(function (r) { counts[groupOfLevel(r.level).name === PB_GROUPS[1].name ? 1 : groupOfLevel(r.level).name === PB_GROUPS[2].name ? 2 : 3]++; });
    var meta = $("#board-meta");
    meta.textContent = rows.length ? rows.length + " बच्चे जाँचे गए" : "अभी खाली";
    [1, 2, 3].forEach(function (g) {
      var col = $('#home-groups .board-col[data-g="' + g + '"] .board-col-body');
      col.innerHTML = "";
      var list = rows.filter(function (r) { return PB_LEVELS[r.level].group === g; })
        .sort(function (a, b) { return b.wpm - a.wpm; }).slice(0, 3);
      if (!list.length) { col.appendChild(el("span", "board-empty", "—")); return; }
      list.forEach(function (r) {
        var card = el("div", "board-card");
        card.appendChild(el("b", null, r.name));
        card.appendChild(el("span", null, r.wpm + " श/मि"));
        col.appendChild(card);
      });
      if (counts[g] > 3) col.appendChild(el("span", "board-empty", "+" + (counts[g] - 3) + " और"));
    });
  }

  /* ---------- setup ---------- */

  function renderSetup() {
    var list = $("#sample-list");
    if (!list.childElementCount) {
      PB_PASSAGES.forEach(function (p) {
        var btn = el("button", "sample");
        btn.type = "button";
        btn.setAttribute("data-sample", p.id);
        var main = el("div", "sample-main");
        main.appendChild(el("b", null, p.label));
        main.appendChild(el("span", null, p.tag));
        btn.appendChild(main);
        btn.appendChild(el("span", "sample-tag", countWords(p.text) + " शब्द"));
        btn.addEventListener("click", function () {
          state.pickedSample = p.id;
          $$("#sample-list .sample").forEach(function (s) { s.classList.toggle("is-on", s.getAttribute("data-sample") === p.id); });
          previewPassage({ id: p.id, label: p.label, text: p.text, source: "sample" });
        });
        list.appendChild(btn);
      });
    }
    var ladder = $("#ladder-list");
    if (!ladder.childElementCount) {
      LADDER_RUNGS.forEach(function (rung, i) {
        var li = el("li");
        li.setAttribute("data-rung", rung.key);
        li.appendChild(el("span", "rung-idx", String(i + 1)));
        var d = el("div");
        d.appendChild(el("b", null, rung.title));
        d.appendChild(el("span", null, rung.hint));
        li.appendChild(d);
        li.addEventListener("click", function () {
          state.pickedRung = rung.key;
          $$("#ladder-list li").forEach(function (x) { x.classList.toggle("is-on", x.getAttribute("data-rung") === rung.key); });
          previewPassage(rungPassage(rung.key));
        });
        ladder.appendChild(li);
      });
    }
    var paste = $("#paste-text");
    if (!paste.dataset.bound) {
      paste.dataset.bound = "1";
      paste.addEventListener("input", function () {
        var t = paste.value.trim();
        $("#paste-count").textContent = countWords(t) + " शब्द · " + t.length + " अक्षर";
        if (t) previewPassage({ id: "paste", label: "आपका अनुच्छेद", text: t, source: "paste" });
      });
    }
    if (state.passage) previewPassage(state.passage);
  }

  var LADDER_RUNGS = [
    { key: "letters", title: "अक्षर", hint: "बीस अक्षर — बच्चा जितने पहचाने, वही दबाइए", level: "letter", prev: "beginner", pass: 0.8 },
    { key: "words", title: "शब्द", hint: "पाँच दो-अक्षर शब्द", level: "word", prev: "letter", pass: 0.8 },
    { key: "para", title: "अनुच्छेद (कक्षा I स्तर)", hint: "चार पंक्तियों का अनुच्छेद", level: "para", prev: "word", pass: 0.75 },
    { key: "story", title: "कहानी (कक्षा II स्तर)", hint: "सात पंक्तियों की कहानी", level: "story", prev: "para", pass: 0.75 }
  ];

  function rungPassage(key) {
    var rung = LADDER_RUNGS.filter(function (r) { return r.key === key; })[0];
    var src = PB_ASER[key === "letters" ? "letters" : key === "words" ? "words" : key];
    var text = src.items ? src.items.join(" ") : src.text;
    return {
      id: "ladder-" + key,
      label: "ASER · " + rung.title,
      text: text,
      source: "ladder",
      rung: key
    };
  }

  function previewPassage(p) {
    var words = countWords(p.text);
    $("#pv-words").textContent = words;
    $("#pv-lines").textContent = p.text.split(/[।\n]/).filter(function (s) { return s.trim(); }).length;
    var secs = Math.max(20, Math.round(words / 1.1));
    $("#pv-time").textContent = secs + " सेकंड";
    $("#pv-note").textContent = words < 15
      ? "यह बहुत छोटा पाठ है — एक मिनट के स्कोर के लिए 30–60 शब्द ठीक रहते हैं।"
      : "एक मिनट में लगभग " + Math.round(secs / 60 * 60) + " सेकंड का पाठ। अच्छा आकार।";
  }

  function countWords(t) {
    return String(t || "").trim().split(/\s+/).filter(Boolean).length;
  }

  function commitSetup() {
    var tab = state.setupTab;
    if (tab === "paste") {
      var t = $("#paste-text").value.trim();
      if (!t) { toast("पहले अनुच्छेद चिपकाइए"); return; }
      state.passage = { id: "paste", label: "आपका अनुच्छेद", text: t, source: "paste" };
    } else if (tab === "sample") {
      if (!state.pickedSample) { toast("एक नमूना पाठ चुनिए"); return; }
      var p = PB_PASSAGES.filter(function (x) { return x.id === state.pickedSample; })[0];
      state.passage = { id: p.id, label: p.label, text: p.text, source: "sample" };
    } else {
      if (!state.pickedRung) { toast("सीढ़ी से एक पायदान चुनिए"); return; }
      state.passage = rungPassage(state.pickedRung);
      state.mode = (state.pickedRung === "letters" || state.pickedRung === "words") ? "tap" : "voice";
    }
    savePassage();
    go("read");
  }

  /* ---------- scoring engine ---------- */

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

  function similarity(a, b) {
    if (!a || !b) return 0;
    if (a === b) return 1;
    var max = Math.max(a.length, b.length);
    var dist = levenshtein(a, b);
    var score = 1 - dist / max;
    if (a.length >= 3 && b.length >= 3) {
      if (a.indexOf(b) === 0 || b.indexOf(a) === 0) score = Math.max(score, 0.82);
    }
    return Math.max(0, score);
  }

  var MATCH_THRESHOLD = 0.72;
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
        status[i - 1] = sc >= MATCH_THRESHOLD ? "match" : "sub";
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
    if (matched < 3 || acc < 0.35) return "beginner";
    if (acc < 0.55) return "letter";
    if (acc < 0.78) return "word";
    if (acc < 0.92) return "para";
    return "story";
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
    var attempted = lastMatched + 1;
    var mins = Math.max(seconds, 5) / 60;
    var wpm = Math.round(matched / mins);
    var acc = attempted ? matched / attempted : 0;
    var level = fluencyGuard(inferLevel(acc, wpm, matched), wpm);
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

  var SESSION_SECONDS = 60;
  var Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;

  function renderRead() {
    if (!state.passage) { go("setup"); return; }
    $("#passage-title").textContent = state.passage.label;
    $("#mode-hint").textContent = hintForMode(state.mode);
    var box = $("#passage");
    box.innerHTML = "";
    var tokens = displayTokens(state.passage.text);
    tokens.forEach(function (t, i) {
      var s = el("span", "w", t);
      s.setAttribute("data-i", String(i));
      box.appendChild(s);
      box.appendChild(document.createTextNode(" "));
    });
    box.classList.toggle("is-tappable", state.mode === "tap");
    $$(".mode").forEach(function (m) { m.classList.toggle("is-on", m.getAttribute("data-mode") === state.mode); });
    ["voice", "tap", "type"].forEach(function (m) {
      $("#block-" + (m === "voice" ? "voice" : m)).classList.toggle("is-hidden", m !== state.mode);
    });
    $("#block-transcript").classList.toggle("is-hidden", state.mode === "tap");
    $("#clock").textContent = "1:00";
    $("#live-stat").textContent = "0 शब्द/मिनट";
    $("#mic-state").textContent = "बंद";
    $("#mic-state").classList.remove("is-live");
    $("#transcript").textContent = "—";
    $("#btn-start").disabled = false;
    $("#btn-stop").disabled = true;
    $("#btn-start").textContent = "पढ़ना शुरू करें";
    $("#student-name").value = "";
    state.session = null;
  }

  function hintForMode(mode) {
    if (mode === "voice") return "माइक चालू कीजिए, बच्चा एक मिनट ज़ोर से पढ़े।";
    if (mode === "tap") return "जो शब्द ठीक पढ़ा, उस पर दबाइए। समय अपने आप चलेगा।";
    return "बच्चा पढ़े, आप सुने हुए शब्द टाइप करें। फिर रोकें।";
  }

  function startSession() {
    var tokens = tokenize(state.passage.text);
    state.session = {
      tokens: tokens,
      heard: "",
      interim: "",
      running: true,
      remaining: SESSION_SECONDS,
      tapped: {},
      lastTapped: -1,
      startedAt: performance.now(),
      recognition: null,
      demoStep: 0
    };
    $("#btn-start").disabled = true;
    $("#btn-stop").disabled = false;
    $$(".mode").forEach(function (m) { m.disabled = true; });
    clearHighlight();
    if (state.mode === "voice") startVoice();
    if (state.mode === "tap") {
      $("#btn-start").textContent = "चल रहा है…";
    }
    state.session.timer = setInterval(tick, 100);
  }

  function tick() {
    var s = state.session;
    if (!s || !s.running) return;
    var elapsed = (performance.now() - s.startedAt) / 1000;
    s.remaining = Math.max(0, SESSION_SECONDS - elapsed);
    $("#clock").textContent = formatClock(s.remaining);
    $(".read-clock").classList.toggle("is-low", s.remaining <= 10);
    updateLive(elapsed);
    if (s.remaining <= 0) stopSession(true);
  }

  function formatClock(sec) {
    var m = Math.floor(sec / 60), r = Math.round(sec % 60);
    if (r === 60) { m += 1; r = 0; }
    return m + ":" + (r < 10 ? "0" : "") + r;
  }

  function updateLive(elapsed) {
    var s = state.session;
    if (!s) return;
    var mins = Math.max(elapsed, 1) / 60;
    var matched = countMatchedLive(s);
    $("#live-stat").textContent = Math.round(matched / mins) + " शब्द/मिनट";
  }

  function countMatchedLive(s) {
    if (state.mode === "tap") return Object.keys(s.tapped).length;
    var spoken = tokenize(s.heard + " " + s.interim);
    if (!spoken.length) return 0;
    var res = align(s.tokens, spoken);
    var c = 0;
    res.status.forEach(function (st) { if (st === "match") c++; });
    return c;
  }

  function clearHighlight() {
    $$("#passage .w").forEach(function (w) { w.className = "w"; });
  }

  function paintAlignment() {
    var s = state.session;
    if (!s) return;
    var spoken = tokenize(s.heard + " " + s.interim);
    var res = align(s.tokens, spoken);
    var spans = $$("#passage .w");
    var nextMarked = false;
    spans.forEach(function (sp, i) {
      var st = res.status[i];
      sp.className = "w";
      if (st === "match") sp.classList.add("read");
      else if (st === "sub") sp.classList.add("stuck");
      else if (!nextMarked) { sp.classList.add("current"); nextMarked = true; }
    });
  }

  function startVoice() {
    window.PB = { scoreRun: scoreRun, align: align, tokenize: tokenize, displayTokens: displayTokens, inferLevel: inferLevel, fluencyGuard: fluencyGuard };
  if (!Recognition) {
      $("#mic-state").textContent = "इस ब्राउज़र में आवाज़ पहचान नहीं है — शब्द दबाएँ मोड चुनिए";
      toast("इस ब्राउज़र में आवाज़ पहचान नहीं है। 'शब्द दबाएँ' या 'टाइप' चुनिए।");
      return;
    }
    try {
      var rec = new Recognition();
      rec.lang = "hi-IN";
      rec.continuous = true;
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      rec.onstart = function () {
        $("#mic-state").textContent = "सुन रहे हैं…";
        $("#mic-state").classList.add("is-live");
      };
      rec.onresult = function (ev) {
        var s = state.session;
        if (!s) return;
        var interim = "";
        for (var i = ev.resultIndex; i < ev.results.length; i++) {
          var r = ev.results[i];
          if (r.isFinal) s.heard = (s.heard + " " + r[0].transcript).trim();
          else interim += r[0].transcript + " ";
        }
        s.interim = interim.trim();
        $("#transcript").textContent = (s.heard + " " + s.interim).trim() || "—";
        paintAlignment();
        updateLive((performance.now() - s.startedAt) / 1000);
      };
      rec.onerror = function (ev) {
        var msg = ev.error === "not-allowed" || ev.error === "service-not-allowed"
          ? "माइक की अनुमति नहीं मिली — शब्द दबाएँ मोड चुनिए"
          : ev.error === "no-speech" ? "आवाज़ नहीं आई" : "आवाज़ में दिक्कत: " + ev.error;
        $("#mic-state").textContent = msg;
        $("#mic-state").classList.remove("is-live");
        if (ev.error === "not-allowed" || ev.error === "service-not-allowed") {
          toast("माइक बंद है। 'शब्द दबाएँ' मोड से वही स्कोर मिलेगा।");
        }
      };
      rec.onend = function () {
        var s = state.session;
        if (s && s.running && state.mode === "voice") {
          try { rec.start(); } catch (e) {}
        }
      };
      rec.start();
      state.session.recognition = rec;
    } catch (e) {
      $("#mic-state").textContent = "माइक शुरू नहीं हुआ";
    }
  }

  function stopSession(auto) {
    var s = state.session;
    if (!s || !s.running) return;
    s.running = false;
    clearInterval(s.timer);
    if (s.recognition) { try { s.recognition.stop(); } catch (e) {} }
    $("#mic-state").textContent = "बंद";
    $("#mic-state").classList.remove("is-live");
    $$(".mode").forEach(function (m) { m.disabled = false; });
    var elapsed = Math.min(SESSION_SECONDS, (performance.now() - s.startedAt) / 1000);
    if (auto) elapsed = SESSION_SECONDS;

    var outcome;
    if (state.mode === "tap") {
      outcome = scoreTap(s, elapsed);
    } else {
      var heard = state.mode === "voice" ? s.heard + " " + s.interim : $("#typed-input").value;
      outcome = scoreRun(state.passage.text, heard, elapsed);
    }
    if (state.passage.rung) {
      var rung = LADDER_RUNGS.filter(function (r) { return r.key === state.passage.rung; })[0];
      outcome.level = outcome.acc >= rung.pass ? rung.level : rung.prev;
      outcome.group = PB_LEVELS[outcome.level].group;
    }
    var name = $("#student-name").value.trim() || nextDefaultName();
    state.result = {
      name: name,
      wpm: outcome.wpm,
      acc: outcome.acc,
      level: outcome.level,
      group: outcome.group,
      stuck: outcome.stuck,
      coverage: outcome.coverage || 0,
      status: outcome.status || null,
      tokens: outcome.tokens,
      displayTokens: displayTokens(state.passage.text),
      seconds: Math.round(elapsed),
      mode: state.mode,
      passage: state.passage.label,
      passageId: state.passage.id,
      demo: !!state.demo,
      ts: Date.now()
    };
    state.classRows.push({
      name: name, wpm: outcome.wpm, acc: outcome.acc, level: outcome.level,
      group: outcome.group, stuck: outcome.stuck, coverage: outcome.coverage || 0, mode: state.mode,
      passage: state.passage.label, seconds: Math.round(elapsed), ts: Date.now()
    });
    saveClass();
    go("result");
  }

  function scoreTap(s, seconds) {
    var tokens = s.tokens;
    var tappedCount = 0, last = -1;
    Object.keys(s.tapped).forEach(function (k) {
      if (s.tapped[k]) { tappedCount++; last = Math.max(last, Number(k)); }
    });
    var attempted = Math.max(tappedCount, last + 1);
    var mins = Math.max(seconds, 5) / 60;
    var wpm = Math.round(tappedCount / mins);
    var acc = attempted ? tappedCount / attempted : 0;
    var level = fluencyGuard(inferLevel(acc, wpm, tappedCount), wpm);
    var stuck = [];
    for (var i = 0; i <= last && stuck.length < 6; i++) {
      if (!s.tapped[i]) stuck.push(tokens[i]);
    }
    var status = tokens.map(function (_, i) { return s.tapped[i] ? "match" : "skip"; });
    return { wpm: wpm, acc: acc, level: level, group: PB_LEVELS[level].group, stuck: stuck, status: status, tokens: tokens, coverage: tokens.length ? tappedCount / tokens.length : 0 };
  }

  function nextDefaultName() {
    return "बच्चा " + (state.classRows.length + 1);
  }

  /* ---------- result ---------- */

  function renderResult() {
    var r = state.result;
    if (!r) { go("home"); return; }
    $("#result-name").textContent = r.name + (r.demo ? " (डेमो)" : "");
    $("#result-line").textContent = "एक मिनट का पाठ · " + r.passage + " · " +
      (r.mode === "voice" ? "आवाज़" : r.mode === "tap" ? "शब्द दबाएँ" : "टाइप") +
      " · " + r.seconds + " सेकंड" + (r.coverage ? " · पाठ का " + Math.round(r.coverage * 100) + "% पढ़ा" : "");
    $("#r-wpm").textContent = r.wpm;
    $("#r-acc").textContent = Math.round(r.acc * 100) + "%";
    $("#r-level").textContent = PB_LEVELS[r.level].short;
    $("#r-group").textContent = PB_GROUPS[r.group].name;
    var stuck = $("#r-stuck");
    stuck.innerHTML = "";
    if (!r.stuck || !r.stuck.length) {
      stuck.appendChild(el("span", "muted", "कोई नहीं — शाबाश!"));
    } else {
      r.stuck.forEach(function (w) { stuck.appendChild(el("span", "chip", w)); });
    }
    var box = $("#r-passage");
    box.innerHTML = "";
    (r.displayTokens || displayTokens(state.passage.text)).forEach(function (t, i) {
      var s = el("span", "w", t);
      var st = r.status ? r.status[i] : "match";
      if (st === "match") s.classList.add("read");
      else if (st === "sub") s.classList.add("stuck");
      else if (st === "skip") s.classList.add("stuck");
      box.appendChild(s);
      box.appendChild(document.createTextNode(" "));
    });
    $("#r-advice").textContent = adviceFor(r.level, r.wpm, r.acc) +
      " (अनुमानित ASER स्तर: " + PB_LEVELS[r.level].title + ")";
    var actions = $(".result-actions");
    var old = $("#btn-demo-class");
    if (old) old.remove();
    if (r.demo) {
      var b = el("button", "btn btn-ghost", "नमूना कक्षा का चार्ट");
      b.id = "btn-demo-class";
      b.addEventListener("click", function () { fillDemoClass(); go("class"); });
      actions.appendChild(b);
    }
  }

  /* ---------- class ---------- */

  function renderClass() {
    var rows = state.classRows.slice().sort(function (a, b) { return b.wpm - a.wpm; });
    var counts = { 1: 0, 2: 0, 3: 0 };
    rows.forEach(function (r) { counts[PB_LEVELS[r.level].group]++; });
    $("#st-count").textContent = rows.length;
    $("#st-avg").textContent = rows.length ? Math.round(rows.reduce(function (a, r) { return a + r.wpm; }, 0) / rows.length) : "—";
    $("#st-acc").textContent = rows.length ? Math.round(rows.reduce(function (a, r) { return a + r.acc; }, 0) / rows.length * 100) + "%" : "—";
    $("#st-story").textContent = counts[3] || 0;
    $("#class-sub").textContent = rows.length
      ? rows.length + " बच्चे जाँचे गए · बुनियादी " + counts[1] + " · विकासशील " + counts[2] + " · धाराप्रवाह " + counts[3]
      : "अभी कोई बच्चा जाँचा नहीं गया।";
    [1, 2, 3].forEach(function (g) {
      var list = $('.group-list[data-list="' + g + '"]');
      list.innerHTML = "";
      var items = rows.filter(function (r) { return PB_LEVELS[r.level].group === g; });
      $('.group-count[data-count="' + g + '"]').textContent = items.length;
      if (!items.length) {
        list.appendChild(el("div", "group-empty", "अभी खाली"));
        return;
      }
      items.forEach(function (r) {
        var card = el("div", "student");
        var left = el("div");
        left.appendChild(el("div", "student-name", r.name));
        left.appendChild(el("div", "student-meta", PB_LEVELS[r.level].short + " · " + Math.round(r.acc * 100) + "% शुद्ध" + (r.demo ? " · डेमो" : "")));
        card.appendChild(left);
        var right = el("div", "student-wpm");
        right.appendChild(document.createTextNode(String(r.wpm)));
        right.appendChild(el("small", null, " श/मि"));
        card.appendChild(right);
        list.appendChild(card);
      });
    });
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
    toast("नमूना कक्षा भर दी गई — यह डेमो डेटा है");
  }

  function exportCsv() {
    var rows = state.classRows;
    if (!rows.length) { toast("कक्षा खाली है"); return; }
    var head = ["नाम", "शब्द/मिनट", "शुद्धता %", "ASER स्तर", "समूह", "अटके शब्द", "तरीका", "पाठ", "सेकंड"];
    var lines = [head.join(",")];
    rows.forEach(function (r) {
      lines.push([
        q(r.name), r.wpm, Math.round(r.acc * 100), PB_LEVELS[r.level].title,
        PB_GROUPS[PB_LEVELS[r.level].group].name, q((r.stuck || []).join(" / ")),
        r.mode, q(r.passage || ""), r.seconds || 60
      ].join(","));
    });
    var blob = new Blob(["\ufeff" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "padho-bolke-kaksha.csv";
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  function q(s) { return '"' + String(s == null ? "" : s).replace(/"/g, '""') + '"'; }

  /* ---------- demo ---------- */

  function startDemo() {
    state.demo = true;
    state.passage = { id: "demo", label: PB_DEMO_CLIP.label, text: PB_DEMO_CLIP.text, source: "demo" };
    state.mode = "voice";
    go("read");
    setTimeout(runDemoRun, 400);
  }

  function runDemoRun() {
    var tokens = tokenize(PB_DEMO_CLIP.text);
    var shown = displayTokens(PB_DEMO_CLIP.text);
    var stumbles = PB_DEMO_CLIP.stumbleAt;
    var box = $("#passage");
    var spans = $$("#passage .w");
    $("#btn-start").disabled = true;
    $("#btn-stop").disabled = true;
    $("#mic-state").textContent = "डेमो · कंप्यूटर आवाज़";
    $("#mic-state").classList.add("is-live");
    $("#mode-hint").textContent = "डेमो चल रहा है — 5× गति, कुल 12 सेकंड।";
    var started = performance.now();
    var i = 0;
    speakClip();
    var timer = setInterval(function () {
      var elapsed = (performance.now() - started) / 1000;
      var remaining = Math.max(0, 60 - elapsed * 5);
      $("#clock").textContent = formatClock(remaining);
      var span = spans[i];
      if (span) {
        if (stumbles.indexOf(tokens[i]) === -1) {
          span.className = "w read";
          i++;
        } else {
          span.className = "w stuck";
          i++;
        }
        var read = $$("#passage .w.read").length;
        $("#live-stat").textContent = Math.round(read / (Math.max(elapsed, 1) * 5 / 60)) + " शब्द/मिनट";
        if (spans[i]) spans[i].classList.add("current");
      }
      if (i >= tokens.length || elapsed > 13) {
        clearInterval(timer);
        finishDemo(tokens, stumbles);
      }
    }, 150);
  }

  function speakClip() {
    if (!window.speechSynthesis) return;
    try {
      var u = new SpeechSynthesisUtterance(PB_DEMO_CLIP.text);
      u.lang = "hi-IN";
      u.rate = 0.9;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(u);
    } catch (e) {}
  }

  function finishDemo(tokens, stumbles) {
    var heard = tokens.filter(function (t) { return stumbles.indexOf(t) === -1; }).join(" ");
    var out = scoreRun(PB_DEMO_CLIP.text, heard, 60);
    state.result = {
      name: "आरती", wpm: out.wpm, acc: out.acc, level: out.level, group: out.group,
      stuck: stumbles, status: out.status, tokens: out.tokens, coverage: out.coverage, seconds: 60,
      mode: "voice", passage: PB_DEMO_CLIP.label, passageId: "demo", demo: true, ts: Date.now()
    };
    state.demo = false;
    go("result");
  }

  /* ---------- bindings ---------- */

  $$(".tab").forEach(function (t) {
    t.addEventListener("click", function () {
      state.setupTab = t.getAttribute("data-tab");
      $$(".tab").forEach(function (x) { x.classList.toggle("is-on", x === t); });
      $$(".tabpane").forEach(function (p) { p.classList.toggle("is-on", p.getAttribute("data-pane") === state.setupTab); });
    });
  });

  $$(".mode").forEach(function (m) {
    m.addEventListener("click", function () {
      if (state.session && state.session.running) return;
      state.mode = m.getAttribute("data-mode");
      renderRead();
    });
  });

  $("#passage").addEventListener("click", function (e) {
    if (state.mode !== "tap") return;
    var w = e.target.closest(".w");
    if (!w) return;
    if (!state.session) {
      state.session = {
        tokens: tokenize(state.passage.text), heard: "", interim: "", running: true,
        remaining: SESSION_SECONDS, tapped: {}, lastTapped: -1,
        startedAt: performance.now(), recognition: null
      };
      $("#btn-start").disabled = true;
      $("#btn-stop").disabled = false;
      state.session.timer = setInterval(tick, 100);
    }
    var i = Number(w.getAttribute("data-i"));
    var on = !state.session.tapped[i];
    state.session.tapped[i] = on;
    w.classList.toggle("tapped", on);
    w.classList.toggle("read", on);
    state.session.lastTapped = Math.max(state.session.lastTapped, on ? i : state.session.lastTapped);
  });

  $("#btn-start").addEventListener("click", startSession);
  $("#btn-stop").addEventListener("click", function () { stopSession(false); });
  $("#btn-setup-next").addEventListener("click", commitSetup);
  $("#btn-next").addEventListener("click", function () {
    state.result = null;
    $("#typed-input").value = "";
    renderRead();
    go("read");
  });
  $("#btn-demo").addEventListener("click", startDemo);
  $("#btn-csv").addEventListener("click", exportCsv);
  $("#btn-print").addEventListener("click", function () { window.print(); });
  $("#btn-clear").addEventListener("click", function () {
    if (!state.classRows.length) { toast("कक्षा पहले से खाली है"); return; }
    if (window.confirm("पूरी कक्षा की जाँच हटा दें? यह वापस नहीं आएगी।")) {
      state.classRows = [];
      saveClass();
      renderClass();
      renderHomeBoard();
      toast("कक्षा खाली कर दी गई");
    }
  });
  $("#student-name").addEventListener("keydown", function (e) {
    if (e.key === "Enter") { e.preventDefault(); if (!$("#btn-start").disabled) startSession(); }
  });

  restorePassage();
  var wantsDemo = /(^|[?&])demo=1/.test(location.search);
  var autoRun = /(^|[?&])run=demo/.test(location.search);
  if (wantsDemo && !state.classRows.length) fillDemoClass();
  var hash = (location.hash || "").replace("#", "");
  if (hash === "setup" || hash === "class" || hash === "read") {
    if (hash === "read" && !state.passage) {
      state.passage = { id: PB_PASSAGES[0].id, label: PB_PASSAGES[0].label, text: PB_PASSAGES[0].text, source: "sample" };
    }
    go(hash);
  } else {
    go("home");
  }
  if (autoRun) startDemo();
  renderHomeBoard();
  window.PB = { scoreRun: scoreRun, align: align, tokenize: tokenize, displayTokens: displayTokens, inferLevel: inferLevel, fluencyGuard: fluencyGuard };
  if (!Recognition) {
    $("#mic-state").textContent = "इस ब्राउज़र में आवाज़ पहचान नहीं है — शब्द दबाएँ चुनिए";
  }
})();
