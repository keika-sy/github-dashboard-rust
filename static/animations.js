/* animations.js — pemicu entrance + count-up Dasbor GitHub.
   Aman gagal: tanpa file ini tidak ada yang disembunyikan;
   dengan file ini pun ada failsafe yang menampilkan semuanya. */
(function () {
  "use strict";

  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (reduced.matches) return;
  document.documentElement.classList.add("anim-ready");

  var REVEAL_SELECTOR = [
    ".panel",
    ".stat-card:not(.skeleton-card)",
    ".repo-card",
    ".activity-item",
    ".donut-legend-item",
    ".language-donut-wrap",
    ".compare-card",
  ].join(",");

  /* Kontainer yang isinya diganti app.js/features.js saat data tiba. */
  var WATCHED = [
    "stats-grid", "repo-list", "pinned-list", "activity-list",
    "donut-legend", "compare-result", "profile-card",
  ];

  var observer = null;
  if ("IntersectionObserver" in window) {
    observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          reveal(entry.target);
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: "0px 0px -4% 0px" });
  }

  function reveal(el) {
    el.classList.remove("anim-pending");
    el.classList.add("anim-in");
    if (el.id === "contrib-grid") staggerCells(el);
    countUpWithin(el);
  }

  /* Sel heatmap diberi indeks stagger (dibatasi agar tidak lambat). */
  function staggerCells(grid) {
    var cells = grid.querySelectorAll(".contrib-cell");
    cells.forEach(function (cell, i) {
      cell.style.setProperty("--anim-i", String(Math.min(i, 180)));
    });
  }

  function prepare(el, index) {
    if (el.classList.contains("anim-in") || el.classList.contains("anim-pending")) return;
    el.style.setProperty("--anim-i", String(Math.min(index || 0, 12)));
    el.classList.add("anim-pending");
    if (observer) observer.observe(el);
    else reveal(el);
  }

  function prepareAll(root) {
    var els = (root || document).querySelectorAll(REVEAL_SELECTOR);
    els.forEach(function (el, i) { prepare(el, i % 8); });
    var grid = document.getElementById("contrib-grid");
    if (grid && grid.querySelector(".contrib-cell")) {
      if (!grid.classList.contains("anim-in")) prepare(grid, 0);
    }
  }

  /* Count-up angka statistik: hanya teks angka murni, sekali jalan. */
  function countUpWithin(root) {
    var values = root.querySelectorAll ? root.querySelectorAll(".stat-value") : [];
    values.forEach(function (el) {
      if (el.dataset.animCounted) return;
      var raw = el.textContent.trim().replace(/[.,\s]/g, "");
      if (!/^\d+$/.test(raw)) return;
      var target = parseInt(raw, 10);
      if (!target || target > 10000000) return;
      el.dataset.animCounted = "1";
      var locale = document.documentElement.lang === "en" ? "en-US" : "id-ID";
      var start = null;
      var duration = 750;
      function frame(ts) {
        if (!start) start = ts;
        var p = Math.min((ts - start) / duration, 1);
        var eased = 1 - Math.pow(1 - p, 3);
        el.textContent = Math.round(target * eased).toLocaleString(locale);
        if (p < 1) requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    });
  }

  function init() {
    prepareAll(document);

    /* Konten dinamis: siapkan anak baru tiap kontainer berubah. */
    if ("MutationObserver" in window) {
      var mo = new MutationObserver(function (mutations) {
        mutations.forEach(function (m) {
          m.addedNodes.forEach(function (node) {
            if (node.nodeType !== 1) return;
            if (node.matches && node.matches(REVEAL_SELECTOR)) {
              var siblings = node.parentNode ? node.parentNode.children.length : 0;
              prepare(node, Math.min(siblings, 12));
            }
            if (node.querySelectorAll) {
              node.querySelectorAll(REVEAL_SELECTOR).forEach(function (el, i) {
                prepare(el, i % 8);
              });
            }
            if (node.id === "contrib-grid" || node.querySelector(".contrib-cell")) {
              var grid = document.getElementById("contrib-grid");
              if (grid && !grid.classList.contains("anim-in")) prepare(grid, 0);
            }
          });
        });
      });
      WATCHED.forEach(function (id) {
        var el = document.getElementById(id);
        if (el) mo.observe(el, { childList: true });
      });
      var grid = document.getElementById("contrib-grid");
      if (grid) mo.observe(grid, { childList: true });
    }

    /* Failsafe: apa pun yang masih pending sesudah 2,5 dtk ditampilkan. */
    window.setTimeout(function () {
      document.querySelectorAll(".anim-pending").forEach(reveal);
    }, 2500);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
