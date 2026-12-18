// Restrained motion for Padho Bolke. No library, no build step, no network:
// everything here is CSS animation plus a few lines of the Web Animations API,
// and every effect is skipped when the device asks for reduced motion.
//
// It is deliberately a separate file so the app keeps working if it fails to
// load: app.js calls window.PBMotion only through a guard.
(function () {
  "use strict";

  var reduce = null;
  function reduced() {
    if (reduce === null) {
      try { reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches; }
      catch (e) { reduce = false; }
    }
    return reduce;
  }

  // Cards come in together, each a beat after the one before, and never for
  // longer than a short breath however many cards there are.
  function stagger(container, selector) {
    if (!container || reduced()) return;
    var items = Array.prototype.slice.call(container.querySelectorAll(selector));
    if (!items.length) return;
    container.classList.add("is-anim");
    items.forEach(function (node, i) {
      node.style.setProperty("--i", String(Math.min(i, 14)));
    });
    clearTimeout(container.__pbStagger);
    container.__pbStagger = setTimeout(function () {
      container.classList.remove("is-anim");
      items.forEach(function (node) { node.style.removeProperty("--i"); });
    }, 900);
  }

  function countUp(node, to) {
    if (!node) return;
    var target = Math.round(Number(to) || 0);
    var token = {};
    node.__pbToken = token;
    if (reduced() || target === 0 || typeof requestAnimationFrame !== "function") {
      node.textContent = String(target);
      return;
    }
    var start = performance.now();
    var duration = 620;
    function frame(now) {
      if (node.__pbToken !== token) return;
      var p = Math.min(1, (now - start) / duration);
      var eased = 1 - Math.pow(1 - p, 3);
      node.textContent = String(Math.round(target * eased));
      if (p < 1) requestAnimationFrame(frame);
      else node.textContent = String(target);
    }
    requestAnimationFrame(frame);
  }

  // The group stack fills from the left instead of appearing fully formed.
  function growStack(stack) {
    if (!stack || reduced()) return;
    var segments = Array.prototype.slice.call(stack.children);
    segments.forEach(function (seg, i) {
      if (typeof seg.animate !== "function") return;
      seg.animate(
        [{ opacity: 0, transform: "scaleX(.4)" }, { opacity: 1, transform: "none" }],
        { duration: 260, delay: i * 60, easing: "cubic-bezier(.22,.61,.36,1)", fill: "both" }
      );
    });
  }

  window.PBMotion = { reduced: reduced, stagger: stagger, countUp: countUp, growStack: growStack };
})();
