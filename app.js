(function () {
  "use strict";
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- winter scroll story ---------- */
  var steps = Array.prototype.slice.call(document.querySelectorAll(".step"));
  var hEl = document.getElementById("clock-h");
  var tEl = document.getElementById("clock-t");
  var fill = document.getElementById("therm-fill");
  var wins = document.querySelectorAll(".house-svg .win");
  var frost = document.querySelectorAll(".house-svg .frost");
  var current = -1;
  var shownTemp = 68;

  function setTemp(target) {
    if (reduce || typeof gsap === "undefined") { tEl.textContent = target; shownTemp = target; return; }
    var o = { v: shownTemp };
    gsap.to(o, { v: target, duration: 0.6, ease: "power2.out", onUpdate: function () { tEl.textContent = Math.round(o.v); } });
    shownTemp = target;
  }

  function activate(i) {
    if (i === current || !steps[i]) return;
    current = i;
    steps.forEach(function (s, k) { s.classList.toggle("on", k === i); });
    var s = steps[i];
    var pct = parseFloat(s.dataset.pct);
    hEl.textContent = s.dataset.hour;
    setTemp(parseInt(s.dataset.temp, 10));
    fill.style.transform = "scaleX(" + pct + ")";
    var warm = i === 0;
    wins.forEach(function (w) { w.style.fill = warm ? "#f2c46d" : "#3b4a5c"; });
    frost.forEach(function (f) { f.style.opacity = String(Math.max(0, (1 - pct) * 1.1)); });
  }

  if (steps.length && "IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) activate(steps.indexOf(e.target)); });
    }, { rootMargin: "-45% 0px -45% 0px" });
    steps.forEach(function (s) { io.observe(s); });
    activate(0);
  } else {
    steps.forEach(function (s) { s.classList.add("on"); });
  }


  /* ---------- METR chart (normal vs log scale) ---------- */
  var METR = [
    ["GPT-2", 2019.1, 0.033], ["GPT-3", 2020.4, 0.15], ["GPT-3.5", 2022.2, 0.6], ["GPT-4", 2023.2, 4],
    ["GPT-4o", 2024.37, 6], ["Claude 3.5 Sonnet", 2024.47, 11], ["o1", 2024.95, 38], ["Claude 3.7 Sonnet", 2025.15, 60],
    ["o3", 2025.3, 121], ["GPT-5", 2025.6, 214], ["Claude Opus 4.5", 2025.9, 320], ["Claude Opus 4.6", 2026.1, 719],
    ["Mythos Preview", 2026.28, 1000], ["Late-2026 model", 2026.7, 2400, 1]
  ];
  var LABEL_LOG = { "GPT-2": 1, "GPT-3": 1, "GPT-4": 1, "o1": 1, "GPT-5": 1, "Claude Opus 4.6": 1, "Mythos Preview": 1, "Late-2026 model": 1 };
  var LABEL_LIN = { "GPT-5": 1, "Claude Opus 4.6": 1, "Mythos Preview": 1, "Late-2026 model": 1 };
  function fmt(m) {
    if (m < 1) return Math.round(m * 60) + " sec";
    if (m < 60) return Math.round(m) + " min";
    var hrs = m / 60;
    return (hrs < 10 ? String(Math.round(hrs * 10) / 10) : String(Math.round(hrs))) + " hours";
  }
  var svgNS = "http://www.w3.org/2000/svg";
  function el(tag, attrs, text) {
    var e = document.createElementNS(svgNS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (text) e.textContent = text;
    return e;
  }
  function drawMetr(scale) {
    var svg = document.getElementById("metr");
    if (!svg) return;
    var desc = svg.querySelector("desc");
    while (svg.lastChild && svg.lastChild !== desc) svg.removeChild(svg.lastChild);
    var L = 84, R = 700, T = 24, B = 370;
    var x = function (yr) { return L + (yr - 2019) / (2027 - 2019) * (R - L); };
    var y, ticks;
    if (scale === "log") {
      var lo = Math.log10(0.02), hi = Math.log10(3000);
      y = function (m) { return B - (Math.log10(m) - lo) / (hi - lo) * (B - T); };
      ticks = [[1 / 60, "1 sec"], [1, "1 min"], [60, "1 hour"], [480, "workday"], [2400, "work week"]];
    } else {
      y = function (m) { return B - m / 2600 * (B - T); };
      ticks = [[0, "0"], [480, "8 hours"], [960, "16 hours"], [1440, "24 hours"], [2400, "40 hours"]];
    }
    var grid = svg.appendChild(el("g", { "class": "grid" }));
    ticks.forEach(function (g) {
      grid.appendChild(el("line", { x1: L, x2: R, y1: y(g[0]), y2: y(g[0]) }));
      grid.appendChild(el("text", { x: L - 8, y: y(g[0]) + 5, "text-anchor": "end" }, g[1]));
    });
    var ax = svg.appendChild(el("g", { "class": "axis" }));
    for (var yr = 2019; yr <= 2026; yr++) ax.appendChild(el("text", { x: x(yr + 0.5), y: B + 32, "text-anchor": "middle" }, String(yr)));
    var d = METR.filter(function (p) { return !p[3]; }).map(function (p, i) {
      return (i ? "L" : "M") + x(p[1]).toFixed(1) + " " + y(p[2]).toFixed(1);
    }).join(" ");
    var curve = svg.appendChild(el("path", { "class": "curve", d: d }));
    var labels = scale === "log" ? LABEL_LOG : LABEL_LIN;
    METR.forEach(function (p) {
      var cx = x(p[1]), cy = y(p[2]);
      svg.appendChild(el("circle", { "class": "pt" + (p[3] ? " hollow" : ""), cx: cx.toFixed(1), cy: cy.toFixed(1), r: p[3] ? 7 : 6 }));
      if (!labels[p[0]]) return;
      var right = p[1] < 2025.5;
      var lx = right ? cx + 10 : cx - 12, anchor = right ? "start" : "end";
      var ly = cy - 12;
      svg.appendChild(el("text", { "class": "plbl", x: lx, y: ly, "text-anchor": anchor }, p[0]));
      svg.appendChild(el("text", { "class": "pval", x: lx, y: ly + 17, "text-anchor": anchor }, fmt(p[2])));
    });
    if (scale === "linear") {
      svg.appendChild(el("text", { "class": "pval", x: x(2019.15), y: B - 14 }, "2019 to 2025: GPT-2, GPT-3 and GPT-4 all sit near zero"));
    }
    if (!reduce && typeof gsap !== "undefined") {
      var len = curve.getTotalLength();
      gsap.fromTo(curve, { strokeDasharray: len, strokeDashoffset: len }, { strokeDashoffset: 0, duration: 1.2, ease: "power2.inOut" });
    }
  }
  var segs = document.querySelectorAll(".segb");
  segs.forEach(function (b) {
    b.addEventListener("click", function () {
      segs.forEach(function (o) { o.setAttribute("aria-pressed", String(o === b)); });
      drawMetr(b.dataset.scale);
    });
  });

  /* ---------- quiz ---------- */
  var opts = document.querySelectorAll(".opt");
  var verdict = document.getElementById("verdict");
  opts.forEach(function (b) {
    b.addEventListener("click", function () {
      opts.forEach(function (o) { o.setAttribute("aria-pressed", "false"); o.classList.remove("right", "wrong"); });
      var ok = b.dataset.ok === "1";
      b.setAttribute("aria-pressed", "true");
      b.classList.add(ok ? "right" : "wrong");
      verdict.innerHTML = "<strong>" + (ok ? "Right." : "Not quite.") + "</strong> " + b.dataset.why;
    });
  });

  /* ---------- checklist (per-viewer, saved on this device) ---------- */
  var KEY = "prepared-checklist-v1";
  var saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { saved = {}; }
  document.querySelectorAll(".todo input").forEach(function (box) {
    box.checked = !!saved[box.dataset.k];
    box.addEventListener("change", function () {
      saved[box.dataset.k] = box.checked;
      try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) { /* storage blocked: checkmarks just won't persist */ }
    });
  });

  /* ---------- motion (GSAP) ---------- */
  function motion() {
    if (typeof gsap === "undefined") return;
    if (window.TastemakerMotion) TastemakerMotion.init({ duration: 0.5, distance: 18, ease: "power3.out", staggerStep: 0.07 });
    if (typeof ScrollTrigger === "undefined") return;
    gsap.registerPlugin(ScrollTrigger);

    var mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", function () {
      // Uri bars grow to their real share
      gsap.utils.toArray("[data-bars] .fill").forEach(function (f, i) {
        var w = parseFloat(getComputedStyle(f).getPropertyValue("--w")) || 0;
        gsap.fromTo(f, { scaleX: 0 }, { scaleX: w, duration: 0.9, ease: "power3.out", delay: i * 0.06,
          scrollTrigger: { trigger: f.closest("[data-bars]"), start: "top 80%", once: true } });
      });
      // Hero: the red "already here" line fades in last
      gsap.from(".hero h1 em", { opacity: 0, y: 10, duration: 0.6, delay: 0.5, ease: "power3.out" });
    });
    mm.add("(prefers-reduced-motion: reduce)", function () {
      gsap.utils.toArray("[data-bars] .fill").forEach(function (f) {
        f.style.transform = "scaleX(" + (parseFloat(getComputedStyle(f).getPropertyValue("--w")) || 0) + ")";
      });
    });
  }

  // Bars must show their values even if GSAP never loads.
  document.querySelectorAll("[data-bars] .fill").forEach(function (f) {
    f.style.transform = "scaleX(" + (parseFloat(getComputedStyle(f).getPropertyValue("--w")) || 0) + ")";
  });

  drawMetr("linear");
  if (document.readyState === "complete") motion(); else window.addEventListener("load", motion);
})();
