// Passage import from a file: PDF or plain text.
//
// Self-contained on purpose. app.js loads this file at boot and calls
// PBDocs.accept / PBDocs.extract; nothing else here is needed by the app.
// pdf.js is vendored under vendor/ so a cold offline open still works, and it is
// only fetched the first time a PDF is actually opened, not on page load.
(function () {
  "use strict";

  var PDF_JS = "vendor/pdf.min.js";
  var PDF_WORKER = "vendor/pdf.worker.min.js";
  var MIN_TEXT_CHARS = 20;
  // Ordinary Hindi runs about one combining mark for every one to two base
  // letters: the app's own passages sit between 0.55 and 0.74. Text well below
  // that has lost its matras, which means the passage itself is wrong and any
  // score against it would be wrong too.
  var MIN_MARK_RATIO = 0.5;
  var MAX_LOST_GLYPH_SHARE = 0.005;

  var pdfLoading = null;

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var existing = document.querySelector('script[data-pb-src="' + src + '"]');
      if (existing) {
        if (existing.getAttribute("data-pb-loaded") === "1") return resolve();
        existing.addEventListener("load", function () { resolve(); });
        existing.addEventListener("error", function () { reject(new Error("could not load " + src)); });
        return;
      }
      var tag = document.createElement("script");
      tag.src = src;
      tag.setAttribute("data-pb-src", src);
      tag.addEventListener("load", function () {
        tag.setAttribute("data-pb-loaded", "1");
        resolve();
      });
      tag.addEventListener("error", function () {
        reject(new Error("could not load " + src));
      });
      document.head.appendChild(tag);
    });
  }

  function ensurePdfJs() {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    if (pdfLoading) return pdfLoading;
    pdfLoading = loadScript(PDF_JS).then(function () {
      if (!window.pdfjsLib) throw new Error("pdf.js loaded but did not register");
      try {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDF_WORKER;
      } catch (e) {}
      return window.pdfjsLib;
    }).catch(function (e) {
      pdfLoading = null;
      throw e;
    });
    return pdfLoading;
  }

  function extension(name) {
    var m = String(name || "").toLowerCase().match(/\.([a-z0-9]+)$/);
    return m ? m[1] : "";
  }

  // What this module will take, by extension first and type second, because a
  // phone often reports an empty or wrong MIME type for a downloaded file.
  function accept(file) {
    if (!file) return false;
    var ext = extension(file.name);
    if (ext === "pdf" || ext === "txt" || ext === "text" || ext === "md") return true;
    var type = String(file.type || "").toLowerCase();
    return type === "application/pdf" || type === "text/plain";
  }

  function isPdf(file) {
    var ext = extension(file && file.name);
    if (ext === "pdf") return true;
    return String((file && file.type) || "").toLowerCase() === "application/pdf";
  }

  function readTextFile(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(String(reader.result || "")); };
      reader.onerror = function () { reject(new Error("the file could not be read")); };
      reader.readAsText(file, "utf-8");
    });
  }

  function readArrayBuffer(file) {
    if (typeof file.arrayBuffer === "function") return file.arrayBuffer();
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(reader.result); };
      reader.onerror = function () { reject(new Error("the file could not be read")); };
      reader.readAsArrayBuffer(file);
    });
  }

  // Devanagari, Latin, digits and the punctuation a passage uses stay; runs of
  // whitespace, form feeds and stray control characters go. Line breaks inside a
  // page become spaces, because the app scores one flowing passage.
  function normalise(raw) {
    return String(raw || "")
      // A glyph with no mapping in the PDF's font table arrives as NUL. Dropping
      // it loses the mark but keeps the word together; replacing it with a space
      // would split "नदी" into two words and score it as a stumble.
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
      .replace(/[\u00ad\u200b-\u200f\u2060\ufeff]/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  var MARKS = /[\u093E-\u094D\u0901\u0902]/g;
  var BASES = /[\u0905-\u0914\u0915-\u0939]/g;

  function devanagariShape(text) {
    var marks = (text.match(MARKS) || []).length;
    var bases = (text.match(BASES) || []).length;
    return { marks: marks, bases: bases, ratio: bases ? marks / bases : null };
  }

  function countLetters(text) {
    var letters = 0;
    var chars = 0;
    for (var i = 0; i < text.length; i++) {
      var c = text.charAt(i);
      if (/\s/.test(c)) continue;
      chars++;
      if (/[\u0900-\u097F]/.test(c) || /[A-Za-z]/.test(c)) letters++;
    }
    return { letters: letters, chars: chars };
  }

  async function extractPdf(file) {
    var pdfjs = await ensurePdfJs();
    var data = new Uint8Array(await readArrayBuffer(file));
    var doc = await pdfjs.getDocument({ data: data, isEvalSupported: false }).promise;
    var pages = [];
    var lostGlyphs = 0;
    var rawLength = 0;
    for (var p = 1; p <= doc.numPages; p++) {
      var page = await doc.getPage(p);
      var content = await page.getTextContent();
      var line = "";
      content.items.forEach(function (item) {
        if (typeof item.str !== "string") return;
        // A glyph the font cannot map arrives as NUL. It is a lost character,
        // and how many there are is the honest measure of a broken extraction.
        lostGlyphs += (item.str.match(/\u0000/g) || []).length;
        rawLength += item.str.length;
        line += item.str;
        if (item.hasEOL) line += " ";
      });
      pages.push(line);
      if (typeof page.cleanup === "function") page.cleanup();
    }
    var total = doc.numPages;
    try { doc.destroy(); } catch (e) {}
    return { text: normalise(pages.join(" ")), pages: total, lostGlyphs: lostGlyphs, rawLength: rawLength };
  }

  // The one thing this must never do is hand back an empty passage as if it had
  // worked. A scanned chapter has pages of images and no text layer, and the
  // teacher needs to be told that in those words.
  async function extract(file) {
    if (!accept(file)) {
      return { ok: false, reason: "unsupported", message: "That file is not a PDF or a plain text file." };
    }
    var name = file.name || "the file";
    try {
      var result;
      if (isPdf(file)) {
        result = await extractPdf(file);
      } else {
        result = { text: normalise(await readTextFile(file)), pages: null };
      }
      var text = result.text;
      if (text.length < MIN_TEXT_CHARS) {
        return {
          ok: false,
          reason: "empty",
          name: name,
          pages: result.pages,
          message: isPdf(file)
            ? "This PDF has no text in it to read. It looks like a scan or photos of pages, so there is nothing to score. Paste the passage by hand, or use a PDF that was exported from a word processor."
            : "That file had no text in it."
        };
      }
      if (isPdf(file)) {
        // Two independent signs that the font table was not readable. Either one
        // is enough to refuse: a passage with missing matras scores a correct
        // reader as wrong, which is worse than asking for a paste.
        var shape = devanagariShape(text);
        var lostShare = result.rawLength ? result.lostGlyphs / result.rawLength : 0;
        var matrasBroken = shape.bases > 20 && shape.ratio != null && shape.ratio < MIN_MARK_RATIO;
        if (matrasBroken || lostShare > MAX_LOST_GLYPH_SHARE) {
          return {
            ok: false,
            reason: "broken-text",
            name: name,
            pages: result.pages,
            shape: shape,
            lostShare: Math.round(lostShare * 1000) / 1000,
            message: "This PDF's Hindi came out with its matras missing, so words like नदी would read as नद and the passage would score a correct reader as wrong. " +
              "Paste the passage by hand, or use a PDF exported with a readable font table. Nothing was loaded."
          };
        }
      }
      var letters = countLetters(text);
      if (letters.chars && letters.letters / letters.chars < 0.4) {
        return {
          ok: false,
          reason: "unreadable",
          name: name,
          pages: result.pages,
          message: "The text came out of this PDF as symbols rather than words, which happens when the font has no readable mapping. Paste the passage by hand instead."
        };
      }
      return { ok: true, text: text, pages: result.pages, name: name, kind: isPdf(file) ? "pdf" : "text" };
    } catch (e) {
      var message = e && e.message ? e.message : "the file could not be read";
      if (/password/i.test(message)) {
        return { ok: false, reason: "locked", name: name, message: "This PDF is password protected, so it cannot be read." };
      }
      return { ok: false, reason: "error", name: name, message: "That file could not be read: " + message + "." };
    }
  }

  window.PBDocs = {
    accept: accept,
    isPdf: isPdf,
    extract: extract,
    normalise: normalise,
    ensurePdfJs: ensurePdfJs
  };
})();
