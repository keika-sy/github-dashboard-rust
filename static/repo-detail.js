/* GitHub Dashboard v0.2 — Agent 8: modal detail repo + autocomplete user.
   IIFE, memakai window.GHDash bila tersedia (helper lokal sebagai fallback
   karena urutan muat script paralel tidak dijamin saat pengembangan). */
(function () {
  "use strict";

  var LANG_COLORS = [
    "#6ee7b7", "#60a5fa", "#a78bfa", "#f472b6",
    "#fbbf24", "#34d399", "#f87171", "#94a3b8"
  ];
  var GITHUB_LANG_COLORS = {
    JavaScript: "#f1e05a", TypeScript: "#3178c6", HTML: "#e34c26",
    CSS: "#663399", Python: "#3572A5", Java: "#b07219", Shell: "#89e051",
    Rust: "#dea584", Go: "#00ADD8", PHP: "#4F5D95", "C++": "#f34b7d",
    C: "#555555", "C#": "#178600", Ruby: "#701516", Swift: "#F05138",
    Kotlin: "#A97BFF", Dart: "#00B4AB", Vue: "#41b883", Lua: "#000080"
  };
  function langColor(name, i) {
    return GITHUB_LANG_COLORS[name] || LANG_COLORS[i % LANG_COLORS.length];
  }

  function dash() {
    return window.GHDash || null;
  }

  function escapeHtml(value) {
    var d = dash();
    if (d && typeof d.escapeHtml === "function") return d.escapeHtml(value);
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function safeUrl(value) {
    var d = dash();
    if (d && typeof d.safeUrl === "function") return d.safeUrl(value);
    try {
      var url = new URL(String(value || ""), window.location.origin);
      if (url.protocol === "http:" || url.protocol === "https:") return url.href;
    } catch (e) { /* jatuh ke # */ }
    return "#";
  }

  function fmtNumber(value) {
    var d = dash();
    if (d && typeof d.fmtNumber === "function") return d.fmtNumber(value);
    return new Intl.NumberFormat((window.GHLang === "en" ? "en-US" : "id-ID")).format(Number(value) || 0);
  }

  function fmtDate(value) {
    var d = dash();
    if (d && typeof d.fmtDate === "function") return d.fmtDate(value);
    if (!value) return "-";
    var date = new Date(value);
    if (isNaN(date.getTime())) return String(value);
    return date.toLocaleDateString((window.GHLang === "en" ? "en-US" : "id-ID"), {
      day: "numeric", month: "short", year: "numeric"
    });
  }

  function fmtRelative(value) {
    var d = dash();
    if (d && typeof d.fmtRelative === "function") return d.fmtRelative(value);
    return fmtDate(value);
  }

  /* ---------------- Modal detail repo (fitur 6) ---------------- */

  var modal = document.getElementById("repo-modal");
  var modalContent = document.getElementById("repo-modal-content");
  var modalClose = document.getElementById("repo-modal-close");
  var lastFocused = null;
  var modalSeq = 0;

  var modalCard = modal ? modal.querySelector(".repo-modal-card") : null;
  if (modalCard && !modalCard.querySelector(".repo-modal-handle")) {
    var handle = document.createElement("span");
    handle.className = "repo-modal-handle sheet-handle";
    handle.setAttribute("aria-hidden", "true");
    modalCard.insertBefore(handle, modalCard.firstChild);
  }
  if (modalCard && typeof window.GHSheetSwipe === "function") {
    window.GHSheetSwipe(modalCard, function () { closeModal(); });
  }

  function openModal() {
    if (!modal) return;
    lastFocused = document.activeElement;
    modal.hidden = false;
    document.body.style.overflow = "hidden";
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        modal.classList.add("is-open");
        if (modalClose) modalClose.focus();
      });
    });
  }

  function closeModal() {
    if (!modal || modal.hidden || modal.classList.contains("is-closing")) return;
    modalSeq += 1;
    modal.classList.remove("is-open");
    modal.classList.add("is-closing");
    var finish = function () {
      modal.hidden = true;
      modal.classList.remove("is-closing");
      document.body.style.overflow = "";
      if (lastFocused && typeof lastFocused.focus === "function") lastFocused.focus();
    };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) finish();
    else window.setTimeout(finish, 200);
  }

  /* Jebakan fokus Tab di dalam dialog detail. */
  document.addEventListener("keydown", function (event) {
    if (event.key !== "Tab" || !modal || modal.hidden) return;
    var focusables = Array.prototype.slice.call(
      modal.querySelectorAll("button, a[href], input, select, [tabindex]")
    ).filter(function (el) { return !el.disabled && el.offsetParent !== null; });
    if (!focusables.length) return;
    var first = focusables[0];
    var last = focusables[focusables.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  function badge(label, icon, cls) {
    return '<span class="badge' + (cls ? " " + cls : "") + '"><i class="fa-solid ' + icon +
      '" aria-hidden="true"></i> ' + escapeHtml(label) + "</span>";
  }

  function renderDetail(data) {
    var repo = data.repo || {};
    var languages = Array.isArray(data.languages) ? data.languages : [];
    var contributors = Array.isArray(data.contributors) ? data.contributors : [];
    var commits = Array.isArray(data.recent_commits) ? data.recent_commits : [];
    var release = data.latest_release || null;

    var badges = "";
    if (repo.private) badges += badge("Privat", "fa-lock");
    if (repo.fork) badges += badge("Fork", "fa-code-fork");
    if (repo.archived) badges += badge("Diarsipkan", "fa-box-archive");
    if (repo.language) badges += badge(repo.language, "fa-code", "badge-lang");

    var stats =
      '<div class="repo-detail-stats">' +
      stat("fa-star", repo.stargazers_count, "Bintang") +
      stat("fa-code-fork", repo.forks_count, "Forks") +
      stat("fa-circle-dot", repo.open_issues_count, "Issues") +
      stat("fa-eye", repo.watchers_count, "Pengamat") +
      stat("fa-database", fmtSize(repo.size), "") +
      "</div>";

    var langHtml = "";
    if (languages.length) {
      var segments = languages.map(function (lang, i) {
        var pct = Math.max(0, Math.min(100, Number(lang.percent) || 0));
        return '<span class="repo-detail-lang-segment" style="width:' + pct +
          "%;background:" + langColor(lang.language, i) +
          '" title="' + escapeHtml(lang.language) + " " + pct + '%"></span>';
      }).join("");
      var legend = languages.map(function (lang, i) {
        var pct = Math.max(0, Math.min(100, Number(lang.percent) || 0));
        var color = langColor(lang.language, i);
        return '<li class="repo-detail-lang-item">' +
          '<span class="repo-detail-lang-dot" style="background:' + color + '"></span>' +
          '<span class="repo-detail-lang-name">' + escapeHtml(lang.language) + "</span>" +
          '<span class="repo-detail-lang-track"><span class="repo-detail-lang-fill" style="width:' +
          pct + "%;background:" + color + '"></span></span>' +
          '<span class="repo-detail-lang-pct">' + fmtPercent(lang.percent) + "</span></li>";
      }).join("");
      langHtml =
        '<section class="repo-detail-section"><h3><i class="fa-solid fa-chart-pie" aria-hidden="true"></i> Bahasa Pemrograman</h3>' +
        '<div class="repo-detail-lang-bar">' + segments + "</div>" +
        '<ul class="repo-detail-lang-legend">' + legend + "</ul></section>";
    }

    var contribHtml = "";
    if (contributors.length) {
      contribHtml =
        '<section class="repo-detail-section"><h3><i class="fa-solid fa-users" aria-hidden="true"></i> Kontributor</h3>' +
        '<div class="repo-detail-contributors">' +
        contributors.map(function (c) {
          return '<a class="contributor-chip" href="' + escapeHtml(safeUrl(c.html_url)) +
            '" target="_blank" rel="noopener noreferrer">' +
            '<img src="' + escapeHtml(safeUrl(c.avatar_url)) + '" alt="" loading="lazy">' +
            "<span>" + escapeHtml(c.login) + "</span>" +
            '<span class="contributor-count">' + fmtNumber(c.contributions) + "</span></a>";
        }).join("") +
        "</div></section>";
    }

    var releaseHtml =
      '<section class="repo-detail-section"><h3><i class="fa-solid fa-tag" aria-hidden="true"></i> Rilis Terakhir</h3>' +
      (release
        ? '<p class="repo-detail-release"><a href="' + escapeHtml(safeUrl(release.html_url)) +
          '" target="_blank" rel="noopener noreferrer">' +
          escapeHtml(release.name || release.tag_name) + "</a>" +
          (release.name && release.tag_name
            ? ' <span class="badge">' + escapeHtml(release.tag_name) + "</span>" : "") +
          (release.published_at
            ? ' <span class="repo-detail-muted">' + escapeHtml(fmtDate(release.published_at)) + "</span>"
            : "") +
          "</p>"
        : '<p class="empty-state">Belum ada rilis.</p>') +
      "</section>";

    var commitsHtml = "";
    if (commits.length) {
      commitsHtml =
        '<section class="repo-detail-section"><h3><i class="fa-solid fa-code-commit" aria-hidden="true"></i> Commit Terbaru</h3>' +
        '<ul class="repo-detail-commits">' +
        commits.map(function (commit) {
          return '<li class="commit-item">' +
            '<a class="commit-sha" href="' + escapeHtml(safeUrl(commit.html_url)) +
            '" target="_blank" rel="noopener noreferrer"><code>' +
            escapeHtml(commit.sha) + "</code></a>" +
            '<span class="commit-message">' + escapeHtml(commit.message) + "</span>" +
            '<span class="commit-meta">' + escapeHtml(commit.author_name) +
            " · " + escapeHtml(fmtRelative(commit.date)) + "</span></li>";
        }).join("") +
        "</ul></section>";
    }

    return (
      '<div class="repo-detail-head">' +
      '<h2 class="repo-detail-title"><i class="fa-solid fa-book" aria-hidden="true"></i> ' +
      '<a href="' + escapeHtml(safeUrl(repo.html_url)) +
      '" target="_blank" rel="noopener noreferrer">' + escapeHtml(repo.name) + "</a></h2>" +
      '<p class="repo-detail-fullname">' + escapeHtml(repo.full_name) + "</p>" +
      (badges ? '<p class="repo-detail-badges">' + badges + "</p>" : "") +
      (repo.description
        ? '<p class="repo-detail-desc">' + escapeHtml(repo.description) + "</p>" : "") +
      '<p class="repo-detail-muted">Push terakhir ' + escapeHtml(fmtRelative(repo.pushed_at || repo.updated_at)) +
      (repo.default_branch
        ? ' · cabang <code>' + escapeHtml(repo.default_branch) + "</code>" : "") +
      "</p></div>" +
      stats + langHtml + contribHtml + releaseHtml + commitsHtml +
      '<p class="repo-detail-actions"><a class="repo-detail-github-link" href="' +
      escapeHtml(safeUrl(repo.html_url)) +
      '" target="_blank" rel="noopener noreferrer">' +
      '<i class="fa-brands fa-github" aria-hidden="true"></i> Buka di GitHub</a></p>'
    );

    function stat(icon, value, label) {
      return '<div class="repo-detail-stat">' +
        '<i class="fa-solid ' + icon + '" aria-hidden="true"></i> ' +
        '<span class="repo-detail-stat-value">' + (typeof value === "string" ? escapeHtml(value) : fmtNumber(value)) + "</span> " +
        '<span class="repo-detail-stat-label">' + escapeHtml(label) + "</span></div>";
    }
  }

  function fmtSize(kb) {
    var n = Number(kb) || 0;
    var locale = window.GHLang === "en" ? "en-US" : "id-ID";
    if (n >= 1024 * 1024) return (n / (1024 * 1024)).toLocaleString(locale, { maximumFractionDigits: 2 }) + " GB";
    if (n >= 1024) return (n / 1024).toLocaleString(locale, { maximumFractionDigits: 1 }) + " MB";
    return fmtNumber(n) + " KB";
  }

  function fmtPercent(value) {
    var pct = Number(value) || 0;
    if (pct > 0 && pct < 0.1) return window.GHLang === "en" ? "<0.1%" : "<0,1%";
    return pct.toLocaleString((window.GHLang === "en" ? "en-US" : "id-ID"), { maximumFractionDigits: 1 }) + "%";
  }

  function loadRepoDetail(owner, name) {
    if (!modal || !modalContent) return;
    var seq = ++modalSeq;
    openModal();
    modalContent.innerHTML =
      '<div class="repo-detail-loading" aria-busy="true">' +
      '<div class="skeleton skeleton-title"></div>' +
      '<div class="skeleton skeleton-line"></div>' +
      '<div class="skeleton skeleton-line"></div>' +
      '<p class="repo-detail-muted"><i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Memuat detail ' +
      escapeHtml(owner) + "/" + escapeHtml(name) + "…</p></div>";

    fetch("/api/repo?owner=" + encodeURIComponent(owner) +
          "&name=" + encodeURIComponent(name))
      .then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (body) {
          if (!res.ok) {
            var msg = body && body.error && body.error.message
              ? body.error.message
              : "Gagal memuat detail repo (" + res.status + ").";
            throw new Error(msg);
          }
          return body;
        });
      })
      .then(function (data) {
        if (seq !== modalSeq) return;
        modalContent.innerHTML = renderDetail(data);
      })
      .catch(function (err) {
        if (seq !== modalSeq) return;
        modalContent.innerHTML =
          '<div class="error-state" role="alert">' +
          '<i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i> ' +
          escapeHtml(err && err.message ? err.message : "Gagal memuat detail repo.") +
          "</div>";
      });
  }

  function ownerNameFromCard(card) {
    var link = card.querySelector("h3 a[href]");
    if (!link) return null;
    try {
      var parts = new URL(link.href).pathname.split("/").filter(Boolean);
      if (parts.length >= 2) {
        return { owner: decodeURIComponent(parts[0]), name: decodeURIComponent(parts[1]) };
      }
    } catch (e) { /* abaikan */ }
    return null;
  }

  document.addEventListener("click", function (event) {
    var detailBtn = event.target.closest(".detail-btn");
    if (detailBtn) {
      var owner = detailBtn.getAttribute("data-owner");
      var name = detailBtn.getAttribute("data-name");
      if (owner && name) {
        event.preventDefault();
        loadRepoDetail(owner, name);
      }
      return;
    }
    var card = event.target.closest(".repo-card");
    if (!card) return;
    if (event.target.closest("a, button, input, select, textarea, .pin-btn")) return;
    if (card.getAttribute("aria-hidden") === "true") return;
    var target = ownerNameFromCard(card);
    if (target) loadRepoDetail(target.owner, target.name);
  });

  if (modalClose) modalClose.addEventListener("click", closeModal);
  if (modal) {
    modal.addEventListener("click", function (event) {
      if (event.target === modal) closeModal();
    });
  }
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && modal && !modal.hidden) closeModal();
  });

  /* ---------------- Autocomplete pencarian user (fitur 7) ---------------- */

  var input = document.getElementById("username-input");
  var box = document.getElementById("user-suggestions");
  var debounceTimer = null;
  var searchSeq = 0;
  var activeIndex = -1;
  var currentItems = [];

  function hideSuggestions() {
    if (!box) return;
    box.hidden = true;
    box.innerHTML = "";
    currentItems = [];
    activeIndex = -1;
    if (input) {
      input.setAttribute("aria-expanded", "false");
      input.removeAttribute("aria-activedescendant");
    }
  }

  function setActive(index) {
    if (!box) return;
    var items = box.querySelectorAll(".suggestion-item");
    if (!items.length) { activeIndex = -1; return; }
    activeIndex = ((index % items.length) + items.length) % items.length;
    items.forEach(function (item, i) {
      item.classList.toggle("is-active", i === activeIndex);
      item.setAttribute("aria-selected", i === activeIndex ? "true" : "false");
    });
    if (input && items[activeIndex]) {
      input.setAttribute("aria-activedescendant", items[activeIndex].id);
    }
  }

  function chooseUser(login) {
    if (!login) return;
    if (input) input.value = login;
    hideSuggestions();
    var d = dash();
    if (d && typeof d.loadDashboard === "function") {
      d.loadDashboard(login);
    } else {
      var form = document.getElementById("username-form");
      if (form && typeof form.requestSubmit === "function") form.requestSubmit();
    }
  }

  function renderSuggestions(items) {
    if (!box) return;
    currentItems = items;
    if (!items.length) { hideSuggestions(); return; }
    box.innerHTML = items.map(function (item, i) {
      return '<button type="button" class="suggestion-item" role="option" ' +
        'aria-selected="false" id="user-suggestion-' + i + '" data-login="' +
        escapeHtml(item.login) + '">' +
        '<img src="' + escapeHtml(safeUrl(item.avatar_url)) + '" alt="" loading="lazy">' +
        '<span class="suggestion-login">' + escapeHtml(item.login) + "</span>" +
        '<i class="fa-solid fa-arrow-right" aria-hidden="true"></i></button>';
    }).join("");
    box.hidden = false;
    activeIndex = -1;
    if (input) input.setAttribute("aria-expanded", "true");
  }

  function searchUsers(query) {
    var seq = ++searchSeq;
    fetch("/api/search/users?q=" + encodeURIComponent(query))
      .then(function (res) {
        if (!res.ok) throw new Error("search failed");
        return res.json();
      })
      .then(function (data) {
        if (seq !== searchSeq) return;
        var items = Array.isArray(data.items) ? data.items.slice() : [];
        var d = dash();
        var current = d && typeof d.getUser === "function" ? d.getUser() : "";
        if (
          current &&
          current.toLowerCase().indexOf(query.toLowerCase()) === 0 &&
          !items.some(function (item) {
            return String(item.login).toLowerCase() === current.toLowerCase();
          })
        ) {
          items.unshift({
            login: current,
            avatar_url: "https://github.com/" + encodeURIComponent(current) + ".png?size=64",
          });
        }
        renderSuggestions(items.slice(0, 8));
      })
      .catch(function () {
        if (seq === searchSeq) hideSuggestions();
      });
  }

  if (input && box) {
    input.setAttribute("aria-expanded", "false");
    input.setAttribute("aria-controls", "user-suggestions");
    input.setAttribute("autocomplete", "off");

    input.addEventListener("input", function () {
      var query = input.value.trim();
      window.clearTimeout(debounceTimer);
      if (query.length < 2) {
        searchSeq += 1;
        hideSuggestions();
        return;
      }
      debounceTimer = window.setTimeout(function () {
        searchUsers(query);
      }, 300);
    });

    input.addEventListener("keydown", function (event) {
      if (box.hidden) return;
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setActive(activeIndex + 1);
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        setActive(activeIndex - 1);
      } else if (event.key === "Enter" && activeIndex >= 0 &&
                 currentItems[activeIndex]) {
        event.preventDefault();
        chooseUser(currentItems[activeIndex].login);
      } else if (event.key === "Escape") {
        hideSuggestions();
      }
    });

    box.addEventListener("click", function (event) {
      var item = event.target.closest(".suggestion-item");
      if (item) chooseUser(item.getAttribute("data-login"));
    });

    document.addEventListener("click", function (event) {
      if (!event.target.closest("#username-form") &&
          !event.target.closest("#user-suggestions")) {
        hideSuggestions();
      }
    });
  }
})();
