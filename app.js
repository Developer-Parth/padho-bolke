(function () {
  "use strict";

  var STORE_KEY = "padho-bolke-class-v3";
  var PASSAGE_KEY = "padho-bolke-passage-v2";
  var SEED_VERSION_KEY = "padho-bolke-seed-version";
  var SEED_VERSION = 3;

  var state = {
    view: "class",
    passage: null,
    setupTab: "paste",
    pickedSample: null,
    mode: "typed",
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
    if (!$("#home-groups")) return;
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
    $("#student-name").value = "";
    $("#typed-input").value = "";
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

  var SESSION_SECONDS = 60;
  var WPM_CEILING = 180;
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
    $("#block-transcript").classList.toggle("is-hidden", state.mode !== "voice");
    document.body.setAttribute("data-mode", state.mode);
    $("#clock").textContent = "1:00";
    $("#live-stat").textContent = "0 शब्द/मिनट";
    $("#live-stat").classList.add("is-hidden");
    $("#mic-state").textContent = "बंद";
    $("#mic-state").classList.remove("is-live");
    $("#transcript").textContent = "—";
    $("#btn-start").disabled = false;
    $("#btn-stop").disabled = true;
    $("#btn-start").textContent = "पढ़ना शुरू करें";
    updateTypedCount();
    state.session = null;
  }

  function hintForMode(mode) {
    if (mode === "voice") return "माइक चालू कीजिए, बच्चा एक मिनट ज़ोर से पढ़े।";
    if (mode === "tap") return "जो शब्द ठीक पढ़ा, उस पर दबाइए। समय अपने आप चलेगा।";
    return "बच्चा पढ़े, आप सुने हुए शब्द टाइप करें। फिर रोकें।";
  }

  function startSession() {
    if (!state.passage || !state.passage.text) { toast("पहले पाठ चुनिए"); return; }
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
    $("#live-stat").classList.remove("is-hidden");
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
    if (state.mode !== "voice") {
      var field = $("#read-seconds");
      var given = field ? parseFloat(field.value) : NaN;
      elapsed = Math.min(SESSION_SECONDS, given > 0 ? given : SESSION_SECONDS);
    }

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
    var wpm = Math.min(WPM_CEILING, Math.round(tappedCount / mins));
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
    if (!r) { go("class"); return; }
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
    var conf = $("#level-confirm");
    if (!conf) {
      conf = el("div", "level-confirm");
      conf.id = "level-confirm";
      conf.appendChild(el("span", "field-label", "सुझाव है — शिक्षक पुष्टि करें:"));
      var sel = document.createElement("select");
      sel.id = "level-select";
      ["beginner", "letter", "word", "para", "story"].forEach(function (k) {
        var o = document.createElement("option");
        o.value = k;
        o.textContent = PB_LEVELS[k].title;
        sel.appendChild(o);
      });
      var ok = el("button", "btn btn-ghost", "पुष्टि करें");
      ok.type = "button";
      ok.addEventListener("click", function () {
        var k = sel.value;
        var row = state.classRows[state.classRows.length - 1];
        if (row) { row.level = k; row.group = PB_LEVELS[k].group; row.confirmed = true; saveClass(); }
        state.result.level = k;
        state.result.group = PB_LEVELS[k].group;
        $("#r-level").textContent = PB_LEVELS[k].short;
        $("#r-group").textContent = PB_GROUPS[PB_LEVELS[k].group].name;
        $("#r-advice").textContent = adviceFor(k, state.result.wpm, state.result.acc) + " (शिक्षक ने पुष्टि की)";
        toast("स्तर पुष्टि किया गया: " + PB_LEVELS[k].title);
      });
      conf.appendChild(sel);
      conf.appendChild(ok);
      var actions0 = $(".result-actions");
      if (actions0) actions0.insertBefore(conf, actions0.firstChild);
    }
    if ($("#level-select")) $("#level-select").value = r.level;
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

  var LEVEL_ORDER = ["beginner", "letter", "word", "para", "story"];
  var LEVEL_TINT = {
    beginner: "var(--chart-1)",
    letter: "var(--chart-2)",
    word: "var(--chart-3)",
    para: "var(--chart-4)",
    story: "var(--chart-5)"
  };

  function renderDistribution(students) {
    var host = $("#dist-bar");
    if (!host) return;
    var counts = {};
    LEVEL_ORDER.forEach(function (k) { counts[k] = 0; });
    students.forEach(function (s) { counts[s.latest.level]++; });
    var total = students.length || 1;
    host.innerHTML = "";
    var bar = el("div", "dist-track");
    LEVEL_ORDER.forEach(function (k) {
      if (!counts[k]) return;
      var seg = el("div", "dist-seg");
      seg.style.flexGrow = String(counts[k]);
      seg.style.background = LEVEL_TINT[k];
      seg.setAttribute("title", PB_LEVELS[k].title + ": " + counts[k]);
      if (counts[k] >= 3) seg.appendChild(el("span", "dist-n", String(counts[k])));
      bar.appendChild(seg);
    });
    if (!students.length) bar.appendChild(el("div", "dist-empty", "अभी कोई बच्चा जाँचा नहीं गया"));
    host.appendChild(bar);
    var key = el("div", "dist-key");
    LEVEL_ORDER.forEach(function (k) {
      var item = el("div", "dist-key-item");
      var dot = el("span", "dist-dot");
      dot.style.background = LEVEL_TINT[k];
      item.appendChild(dot);
      item.appendChild(el("span", "dist-label", PB_LEVELS[k].short));
      item.appendChild(el("span", "dist-count", String(counts[k]) + (counts[k] ? " · " + Math.round(counts[k] / total * 100) + "%" : "")));
      key.appendChild(item);
    });
    host.appendChild(key);
  }

  function renderPrintTable(students) {
    var host = $("#view-class");
    if (!host) return;
    var wrap = $("#print-split");
    if (!wrap) {
      wrap = el("div", "print-split");
      wrap.id = "print-split";
      host.appendChild(wrap);
    }
    wrap.innerHTML = "";
    var sorted = students.slice().sort(function (a, b) { return a.latest.wpm - b.latest.wpm; });
    var half = Math.ceil(sorted.length / 2);
    function table(rows) {
      var t = el("table", "print-table");
      var head = el("tr");
      ["छात्र", "शब्द/मिनट", "शुद्धता", "स्तर"].forEach(function (h) { head.appendChild(el("th", null, h)); });
      t.appendChild(head);
      rows.forEach(function (s) {
        var tr = el("tr");
        tr.appendChild(el("td", null, s.name));
        tr.appendChild(el("td", null, String(s.latest.wpm)));
        tr.appendChild(el("td", null, Math.round(s.latest.acc * 100) + "%"));
        tr.appendChild(el("td", null, PB_LEVELS[s.latest.level].short));
        t.appendChild(tr);
      });
      return t;
    }
    if (!sorted.length) return;
    wrap.appendChild(table(sorted.slice(0, half)));
    wrap.appendChild(table(sorted.slice(half)));
  }

  function sparkline(history) {
    var vals = history.map(function (h) { return h.wpm; });
    if (vals.length < 2) return null;
    var w = 84, h = 22, max = Math.max.apply(null, vals), min = Math.min.apply(null, vals);
    var span = Math.max(1, max - min);
    var pts = vals.map(function (v, i) {
      var x = (i / (vals.length - 1)) * w;
      var y = h - ((v - min) / span) * (h - 4) - 2;
      return x.toFixed(1) + "," + y.toFixed(1);
    }).join(" ");
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 " + w + " " + h);
    svg.setAttribute("class", "spark");
    svg.setAttribute("aria-label", "गति का रुझान: " + vals.join(" से ") + " शब्द प्रति मिनट");
    var line = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
    line.setAttribute("points", pts);
    line.setAttribute("fill", "none");
    line.setAttribute("stroke", "currentColor");
    line.setAttribute("stroke-width", "2");
    line.setAttribute("stroke-linecap", "round");
    line.setAttribute("stroke-linejoin", "round");
    svg.appendChild(line);
    var last = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    var lastPt = pts.split(" ").pop().split(",");
    last.setAttribute("cx", lastPt[0]);
    last.setAttribute("cy", lastPt[1]);
    last.setAttribute("r", "2.6");
    last.setAttribute("fill", "currentColor");
    svg.appendChild(last);
    return svg;
  }

  function studentsFromRows(rows) {
    var byName = {};
    rows.forEach(function (r) {
      var key = (r.name || "").trim();
      if (!key) return;
      if (!byName[key]) byName[key] = { name: key, history: [] };
      byName[key].history.push(r);
    });
    return Object.keys(byName).map(function (k) {
      var s = byName[k];
      s.history.sort(function (a, b) { return (a.ts || 0) - (b.ts || 0); });
      s.latest = s.history[s.history.length - 1];
      s.first = s.history[0];
      return s;
    });
  }

  function shortDate(ts) {
    if (!ts) return "";
    var d = new Date(ts);
    return d.getDate() + "/" + (d.getMonth() + 1);
  }

  function renderClass() {
    var students = studentsFromRows(state.classRows);
    var counts = { 1: 0, 2: 0, 3: 0 };
    students.forEach(function (s) { counts[PB_LEVELS[s.latest.level].group]++; });
    var totalChecks = state.classRows.length;
    $("#st-count").textContent = students.length;
    $("#st-avg").textContent = students.length ? Math.round(students.reduce(function (a, s) { return a + s.latest.wpm; }, 0) / students.length) : "—";
    $("#st-acc").textContent = students.length ? Math.round(students.reduce(function (a, s) { return a + s.latest.acc; }, 0) / students.length * 100) + "%" : "—";
    $("#st-story").textContent = counts[3] || 0;
    var emptyBox = $("#class-empty");
    if (!students.length) {
      if (!emptyBox) {
        emptyBox = el("div", "class-empty");
        emptyBox.id = "class-empty";
        var mark = el("div", "class-empty-mark");
        mark.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true"><path d="M12 3.5v11M12 14.5l3.2-3.2M12 14.5 8.8 11.3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M4.5 17.5c2.2 1.6 4.9 2.4 7.5 2.4s5.3-.8 7.5-2.4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
        emptyBox.appendChild(mark);
        emptyBox.appendChild(el("h3", null, "पहला बच्चा जाँचें"));
        emptyBox.appendChild(el("p", null, "एक बच्चा, एक पाठ, एक मिनट। जाँच के बाद कक्षा अपने आप तीन समूहों में बँट जाती है।"));
        var goBtn = el("button", "btn btn-primary", "जाँच शुरू करें");
        goBtn.setAttribute("data-go", "setup");
        goBtn.type = "button";
        emptyBox.appendChild(goBtn);
        var host = $("#view-class .inst") || $("#view-class .class-stats") || $("#dist-bar");
        if (host && host.parentNode) host.parentNode.insertBefore(emptyBox, host);
        else $("#view-class").appendChild(emptyBox);
      }
      emptyBox.style.display = "";
    } else if (emptyBox) {
      emptyBox.style.display = "none";
    }
    renderDistribution(students);
    renderPrintTable(students);
    var meta = $("#print-meta");
    if (meta) {
      var d = new Date();
      meta.textContent = students.length + " बच्चे · " + totalChecks + " जाँच · " +
        d.getDate() + "/" + (d.getMonth() + 1) + "/" + d.getFullYear();
    }
    $("#class-sub").textContent = students.length
      ? students.length + " बच्चे · " + totalChecks + " जाँच · बुनियादी " + counts[1] + " · विकासशील " + counts[2] + " · धाराप्रवाह " + counts[3]
      : "अभी कोई बच्चा जाँचा नहीं गया।";
    [1, 2, 3].forEach(function (g) {
      var list = $('.group-list[data-list="' + g + '"]');
      list.innerHTML = "";
      var items = students.filter(function (s) { return PB_LEVELS[s.latest.level].group === g; });
      items.sort(function (a, b) { return b.latest.wpm - a.latest.wpm; });
      $('.group-count[data-count="' + g + '"]').textContent = items.length;
      if (!items.length) {
        list.appendChild(el("div", "group-empty", "अभी खाली"));
        return;
      }
      items.forEach(function (s) {
        var r = s.latest;
        var card = el("div", "student");
        var left = el("div");
        left.appendChild(el("div", "student-name", s.name));
        left.appendChild(el("div", "student-meta", PB_LEVELS[r.level].short + " · " + Math.round(r.acc * 100) + "% शुद्ध" + (r.demo ? " · डेमो" : "")));
        if (s.history.length > 1) {
          var delta = r.wpm - s.first.wpm;
          var row = el("div", "student-trend");
          var sp = sparkline(s.history);
          if (sp) row.appendChild(sp);
          row.appendChild(el("span", "trend-text", s.history.length + " जाँच · " + s.first.wpm + " → " + r.wpm + (delta > 0 ? " ↑" : delta < 0 ? " ↓" : " →")));
          left.appendChild(row);
        }
        card.appendChild(left);
        var right = el("div", "student-wpm");
        right.appendChild(document.createTextNode(String(r.wpm)));
        right.appendChild(el("small", null, " श/मि"));
        card.appendChild(right);
        if (s.history.length > 1) {
          card.classList.add("has-history");
          card.addEventListener("click", function () {
            var open = card.querySelector(".student-hist");
            if (open) { open.remove(); return; }
            var box = el("div", "student-hist");
            s.history.slice().reverse().forEach(function (h) {
              var line = el("div", "hist-row");
              line.appendChild(el("span", "hist-date", shortDate(h.ts)));
              line.appendChild(el("span", "hist-wpm", h.wpm + " श/मि"));
              line.appendChild(el("span", "hist-acc", Math.round(h.acc * 100) + "%"));
              line.appendChild(el("span", "hist-level", PB_LEVELS[h.level].short));
              box.appendChild(line);
            });
            card.appendChild(box);
          });
        }
        list.appendChild(card);
      });
      var words = groupStumbles(items);
      if (words.length) {
        var box = el("div", "group-work");
        box.appendChild(el("div", "group-work-title", "इस समूह के अटके शब्द"));
        var chips = el("div", "group-work-words");
        words.forEach(function (w) { chips.appendChild(el("span", "chip", w.word + " · " + w.n)); });
        box.appendChild(chips);
        box.appendChild(el("div", "group-work-task", taskForGroup(g, words)));
        list.appendChild(box);
      }
    });
  }

  function groupStumbles(students) {
    var freq = {};
    students.forEach(function (s) {
      var seen = {};
      (s.latest.stuck || []).forEach(function (raw) {
        String(raw).replace(/…$/, "").split(/\s+/).forEach(function (w) {
          w = w.trim();
          if (w.length < 2 || seen[w]) return;
          seen[w] = 1;
          freq[w] = (freq[w] || 0) + 1;
        });
      });
    });
    return Object.keys(freq).map(function (w) { return { word: w, n: freq[w] }; })
      .sort(function (a, b) { return b.n - a.n || a.word.localeCompare(b.word); })
      .slice(0, 5);
  }

  function taskForGroup(group, words) {
    var top = words.slice(0, 3).map(function (w) { return w.word; }).join(", ");
    if (group === 1) {
      return "कालीन कार्य: बोर्ड पर " + top + " लिखिए। पहले अक्षर अलग कीजिए, फिर पूरा शब्द। हर बच्चा तीन बार ज़ोर से पढ़े, आप सुनें।";
    }
    if (group === 2) {
      return "कालीन कार्य: " + top + " वाले वाक्य बनवाइए और जोड़कर पढ़वाइए। एक मिनट का समय नापिए, गति पर काम कीजिए।";
    }
    return "कालीन कार्य: " + top + " पर आधारित दो सवाल पूछिए — अर्थ और कारण। ये बच्चे बाकी समूह को पढ़ा सकते हैं।";
  }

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

  function copySeed() {
    return SEED_STUDENTS.map(function (r) {
      var copy = {};
      Object.keys(r).forEach(function (k) { copy[k] = r[k]; });
      return copy;
    });
  }

  function isSeedRow(r) {
    return !!(r && (r.seeded === true || r.mode === "seed" || r.demo === true));
  }

  function seedClassIfEmpty() {
    var raw = null;
    try { raw = localStorage.getItem(STORE_KEY); } catch (e) {}
    if (!raw) {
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
    state.classRows = real.length ? real : copySeed();
    saveClass();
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

  var DEMO_CLIPS = [
    {
      id: "letter",
      label: "नमूना 1 · अक्षर स्तर (सिंथेटिक आवाज़)",
      note: "शुरुआती पाठक — बीच-बीच से कुछ शब्द, बाकी छूट गए",
      minSeconds: 22,
      chunks: [
        { t: "हमारे", pause: 2600 },
        { t: "गाँव", pause: 3200 },
        { t: "पानी", pause: 3000 },
        { t: "बच्चे", pause: 3400 },
        { t: "शाम", pause: 2800 },
        { t: "सूरज", pause: 600 }
      ],
      rate: 0.7,
      spoken: "हमारे गाँव पानी बच्चे शाम सूरज"
    },
    {
      id: "para",
      label: "नमूना 2 · शब्द स्तर (सिंथेटिक आवाज़)",
      note: "धीमा पाठक — पाठ का आधा, कई शब्द छूटे",
      minSeconds: 38,
      chunks: [
        { t: "हमारे गाँव के पास", pause: 2200 },
        { t: "नदी बहती है", pause: 2600 },
        { t: "पानी साफ़ है", pause: 2400 },
        { t: "सुबह लोग कपड़े धोने आते हैं", pause: 2600 },
        { t: "बच्चे किनारे डूबता", pause: 400 }
      ],
      rate: 0.7,
      spoken: "हमारे गाँव के पास नदी बहती है पानी साफ़ है सुबह लोग कपड़े धोने आते हैं बच्चे किनारे डूबता"
    },
    {
      id: "story",
      label: "नमूना 3 · कहानी स्तर (सिंथेटिक आवाज़)",
      note: "धाराप्रवाह पाठक — पूरा पाठ, साफ़ और तेज़",
      minSeconds: 24,
      chunks: [
        { t: "हमारे गाँव के पास एक नदी बहती है। नदी का पानी ठंडा और साफ़ है। सुबह लोग नदी पर कपड़े धोने आते हैं। बच्चे किनारे पर खेलते हैं। शाम को सूरज नदी में डूबता दिखता है।", pause: 300 }
      ],
      rate: 1.1,
      spoken: "हमारे गाँव के पास एक नदी बहती है नदी का पानी ठंडा और साफ़ है सुबह लोग नदी पर कपड़े धोने आते हैं बच्चे किनारे पर खेलते हैं शाम को सूरज नदी में डूबता दिखता है"
    }
  ];
  var demoIndex = 0;

  function startDemo() {
    var clip = DEMO_CLIPS[demoIndex % DEMO_CLIPS.length];
    demoIndex = (demoIndex + 1) % DEMO_CLIPS.length;
    state.demo = true;
    state.passage = { id: "demo", label: clip.label, text: PB_DEMO_CLIP.text, source: "demo" };
    state.mode = "voice";
    go("read");
    setTimeout(function () { runDemoRun(clip); }, 400);
  }

  function runDemoRun(clip) {
    var tokens = tokenize(PB_DEMO_CLIP.text);
    var spans = $$("#passage .w");
    $("#btn-start").disabled = true;
    $("#btn-stop").disabled = true;
    $("#mic-state").textContent = "डेमो · सिंथेटिक आवाज़";
    $("#mic-state").classList.add("is-live");
    $("#mode-hint").textContent = clip.note;
    var started = performance.now();
    var stopTimer = setInterval(function () {
      var elapsed = (performance.now() - started) / 1000;
      $("#clock").textContent = formatClock(Math.max(0, 60 - elapsed));
    }, 200);
    var spanIdx = 0;
    speakChunks(clip, function () {
      var seconds = Math.max(clip.minSeconds || 3, (performance.now() - started) / 1000);
      clearInterval(stopTimer);
      while (spanIdx < spans.length) {
        spans[spanIdx].className = "w stuck";
        spanIdx++;
      }
      finishDemo(clip, seconds);
    });
  }

  function speakChunks(clip, done) {
    if (!window.speechSynthesis) { setTimeout(done, Math.max(1, clip.minSeconds) * 1000); return; }
    try { window.speechSynthesis.cancel(); } catch (e) {}
    var i = 0;
    function next() {
      if (i >= clip.chunks.length) { setTimeout(done, 300); return; }
      var chunk = clip.chunks[i++];
      var u = new SpeechSynthesisUtterance(chunk.t);
      u.lang = "hi-IN";
      u.rate = clip.rate;
      u.onend = function () { setTimeout(next, chunk.pause || 250); };
      u.onerror = function () { setTimeout(next, chunk.pause || 250); };
      window.speechSynthesis.speak(u);
    }
    next();
  }

  function finishDemo(clip, seconds) {
    var out = scoreRun(PB_DEMO_CLIP.text, clip.spoken, seconds);
    var slot = clip.id === "letter" ? "01" : clip.id === "para" ? "02" : "03";
    var demoName = "छात्र " + slot;
    state.classRows = state.classRows.filter(function (r) { return r.demoSlot !== clip.id; });
    state.classRows.push({
      demoSlot: clip.id, name: demoName, wpm: out.wpm, acc: out.acc, level: out.level,
      group: out.group, stuck: out.stuck, coverage: out.coverage || 0, mode: "demo",
      passage: clip.label, seconds: Math.round(seconds), demo: true, ts: Date.now()
    });
    saveClass();
    state.result = {
      name: demoName, demoSlot: clip.id, wpm: out.wpm, acc: out.acc, level: out.level, group: out.group,
      stuck: out.stuck, status: out.status, tokens: out.tokens, coverage: out.coverage,
      seconds: Math.round(seconds), mode: "voice", passage: clip.label, passageId: "demo",
      demo: true, ts: Date.now()
    };
    state.demo = false;
    go("result");
  }

  window.addEventListener("storage", function (e) {
    if (e.key !== STORE_KEY) return;
    var rows = [];
    try { rows = e.newValue ? JSON.parse(e.newValue) : []; } catch (err) { rows = []; }
    if (!Array.isArray(rows)) return;
    state.classRows = rows;
    if (state.view === "class") renderClass();
    if (state.view === "home") renderHomeBoard();
    toast("दूसरी विंडो से कक्षा अपडेट हुई");
  });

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
  function updateTypedCount() {
    var box = $("#typed-input");
    var lab = $("#typed-count");
    if (!box || !lab) return;
    var typed = tokenize(box.value || "").length;
    var total = state.passage ? tokenize(state.passage.text).length : 0;
    lab.textContent = total ? typed + " शब्द लिखे · पाठ में " + total : typed + " शब्द लिखे";
  }
  $("#typed-input").addEventListener("input", updateTypedCount);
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
  seedClassIfEmpty();
  renderHomeBoard();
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
    go("class");
  }
  if (autoRun) startDemo();
  renderHomeBoard();
  window.PB = { scoreRun: scoreRun, align: align, tokenize: tokenize, displayTokens: displayTokens, inferLevel: inferLevel, fluencyGuard: fluencyGuard };
  if (!Recognition) {
    $("#mic-state").textContent = "इस ब्राउज़र में आवाज़ पहचान नहीं है — शब्द दबाएँ चुनिए";
  }
})();
