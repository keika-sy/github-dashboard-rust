"use strict";

/* GitHub Dashboard v0.2 — fitur tambahan (Agent 7, kontrak SWARM2.md)
 * 1 heatmap kontribusi, 3 banding dua user, 4 donut bahasa,
 * 5 filter + pola aktivitas. Memakai helper window.GHDash dari app.js;
 * semua string API di-escape sebelum masuk innerHTML.
 */
(function () {
  /* ---------- helper: pakai GHDash bila ada, fallback lokal ---------- */

  function gh() {
    return window.GHDash || {};
  }

  function escapeHtml(value) {
    if (typeof gh().escapeHtml === "function") return gh().escapeHtml(value);
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function safeUrl(value) {
    if (typeof gh().safeUrl === "function") return gh().safeUrl(value);
    const raw = String(value == null ? "" : value).trim();
    if (!/^https?:\/\//i.test(raw)) return "#";
    return escapeHtml(raw);
  }

  const numberFmt = new Intl.NumberFormat((window.GHLang === "en" ? "en-US" : "id-ID"));

  function fmtNumber(value) {
    if (typeof gh().fmtNumber === "function") return gh().fmtNumber(value);
    const n = Number(value);
    return Number.isFinite(n) ? numberFmt.format(n) : "0";
  }

  function fmtRelative(value) {
    if (typeof gh().fmtRelative === "function") return gh().fmtRelative(value);
    return "-";
  }

  function fmtDate(value) {
    if (typeof gh().fmtDate === "function") return gh().fmtDate(value);
    return "-";
  }

  function humanizeEventType(type) {
    if (typeof gh().humanizeEventType === "function") return gh().humanizeEventType(type);
    return String(type == null ? "Aktivitas" : type).replace(/Event$/, "") || "Aktivitas";
  }

  function el(id) {
    return document.getElementById(id);
  }

  function emptyState(icon, message) {
    return (
      '<div class="empty-state"><i class="' + icon + '" aria-hidden="true"></i>' +
      "<p>" + escapeHtml(message) + "</p></div>"
    );
  }

  async function fetchJson(url) {
    const res = await fetch(url, { headers: { Accept: "application/json" } });
    let data = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }
    if (!res.ok) {
      const msg =
        data && data.error && typeof data.error.message === "string" && data.error.message
          ? data.error.message
          : "Permintaan gagal (HTTP " + res.status + "). Coba lagi nanti.";
      throw new Error(msg);
    }
    return data;
  }

  /* ---------- state ---------- */

  let currentUser = "";
  let currentData = null;
  let contribSeq = 0;
  let compareSeq = 0;

  /* ================================================================
   * Fitur 1 — Heatmap kontribusi
   * ================================================================ */

  const MONTHS_ID = window.GHLang === "en"
    ? ["Jan", "Feb", "Mar", "Apr", "May", "Jun",
       "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
    : ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
       "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

  /** "2026-12-21" -> "21 Des 2026" tanpa geser zona waktu. */
  function fmtDayId(isoDate) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(isoDate || ""));
    if (!m) return String(isoDate || "-");
    const month = MONTHS_ID[Number(m[2]) - 1] || m[2];
    if (window.GHLang === "en") return month + " " + Number(m[3]) + ", " + m[1];
    return Number(m[3]) + " " + month + " " + m[1];
  }

  function renderContribLegend() {
    const legend = el("contrib-legend");
    if (!legend) return;
    let cells = "";
    for (let level = 0; level <= 4; level += 1) {
      cells +=
        '<span class="contrib-cell" data-level="' + level + '" aria-hidden="true"></span>';
    }
    legend.innerHTML =
      "<span>Sedikit</span>" + cells + "<span>Banyak</span>";
  }

  function renderContributions(data) {
    const grid = el("contrib-grid");
    const totalEl = el("contrib-total");
    const days = data && Array.isArray(data.days) ? data.days.slice() : [];
    days.sort((a, b) => String(a.date).localeCompare(String(b.date)));

    if (totalEl) {
      const total = data && Number.isFinite(Number(data.total))
        ? Number(data.total)
        : days.reduce((sum, d) => sum + (Number(d.count) || 0), 0);
      totalEl.innerHTML =
        '<i class="fa-solid fa-fire" aria-hidden="true"></i> ' +
        "<strong>" + escapeHtml(fmtNumber(total)) + "</strong> kontribusi dalam setahun terakhir";
    }
    renderContribLegend();
    if (!grid) return;

    if (!days.length) {
      grid.innerHTML = emptyState(
        "fa-solid fa-calendar-days",
        "Belum ada data kontribusi untuk pengguna ini."
      );
      return;
    }

    /* Kelompokkan per minggu (kolom, Minggu..Sabtu), ratakan column-major
     * agar cocok dengan grid-auto-flow: column + 7 baris di CSS. */
    const weeks = [];
    let week = null;
    for (const day of days) {
      const date = new Date(String(day.date) + "T00:00:00Z");
      if (Number.isNaN(date.getTime())) continue;
      const dow = date.getUTCDay(); // 0=Minggu .. 6=Sabtu
      if (!week || dow === 0) {
        week = new Array(7).fill(null);
        weeks.push(week);
      }
      week[dow] = day;
    }

    let html = "";
    for (const w of weeks) {
      for (let dow = 0; dow < 7; dow += 1) {
        const day = w[dow];
        if (!day) {
          html += '<span class="contrib-cell is-empty" data-level="0" aria-hidden="true"></span>';
          continue;
        }
        const count = Number(day.count) || 0;
        const level = Math.min(4, Math.max(0, Number(day.level) || 0));
        const label =
          fmtNumber(count) + " kontribusi · " + fmtDayId(day.date);
        html +=
          '<span class="contrib-cell" data-level="' + level + '"' +
          ' data-date="' + escapeHtml(day.date) + '"' +
          ' data-count="' + count + '"' +
          ' title="' + escapeHtml(label) + '"' +
          ' role="img" aria-label="' + escapeHtml(label) + '"></span>';
      }
    }
    grid.innerHTML = html;
    grid.scrollLeft = grid.scrollWidth;
    grid.setAttribute("aria-busy", "false");
  }

  async function loadContributions(user) {
    const grid = el("contrib-grid");
    const totalEl = el("contrib-total");
    if (!grid && !totalEl) return;
    const seq = ++contribSeq;
    if (grid) {
      grid.setAttribute("aria-busy", "true");
      grid.innerHTML =
        '<div class="skeleton" aria-hidden="true"></div>';
    }
    if (totalEl) {
      totalEl.innerHTML =
        '<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Memuat kontribusi…';
    }
    try {
      const data = await fetchJson(
        "/api/contributions?user=" + encodeURIComponent(user)
      );
      if (seq !== contribSeq) return; // respons lama, abaikan
      renderContributions(data);
    } catch {
      if (seq !== contribSeq) return;
      if (totalEl) totalEl.textContent = "Kontribusi tidak tersedia.";
      if (grid) {
        grid.setAttribute("aria-busy", "false");
        grid.innerHTML = emptyState(
          "fa-solid fa-calendar-days",
          "Data kontribusi belum bisa dimuat. Fitur lain tetap jalan."
        );
      }
      renderContribLegend();
    }
  }

  /* ================================================================
   * Fitur 4 — Donut bahasa
   * ================================================================ */

  const DONUT_COLORS = [
    "#6ee7b7", "#60a5fa", "#a78bfa", "#f472b6", "#fbbf24", "#34d399",
  ];
  const DONUT_OTHER_COLOR = "#94a3b8";
  const GITHUB_LANG_COLORS = {
    JavaScript: "#f1e05a", TypeScript: "#3178c6", HTML: "#e34c26",
    CSS: "#663399", Python: "#3572A5", Java: "#b07219", Shell: "#89e051",
    Rust: "#dea584", Go: "#00ADD8", PHP: "#4F5D95", "C++": "#f34b7d",
    C: "#555555", "C#": "#178600", Ruby: "#701516", Swift: "#F05138",
    Kotlin: "#A97BFF", Dart: "#00B4AB", Vue: "#41b883", Lua: "#000080",
  };

  function renderDonut(stats) {
    const donutEl = el("language-donut");
    const legendEl = el("donut-legend");
    if (!donutEl && !legendEl) return;

    const languages =
      stats && Array.isArray(stats.languages) ? stats.languages : [];
    const totalRepos = languages.reduce(
      (sum, l) => sum + (Number(l.repos) || 0),
      0
    );

    if (!languages.length || totalRepos <= 0) {
      if (donutEl) {
        donutEl.innerHTML = emptyState(
          "fa-solid fa-chart-pie",
          "Belum ada data bahasa untuk grafik."
        );
      }
      if (legendEl) legendEl.innerHTML = "";
      return;
    }

    const top = languages.slice(0, 6).map((l, i) => ({
      language: String(l.language || "-"),
      repos: Number(l.repos) || 0,
      stars: Number(l.stars) || 0,
      color: GITHUB_LANG_COLORS[String(l.language || "")] || DONUT_COLORS[i % DONUT_COLORS.length],
    }));
    const rest = languages.slice(6);
    if (rest.length) {
      top.push({
        language: "Lainnya",
        repos: rest.reduce((s, l) => s + (Number(l.repos) || 0), 0),
        stars: rest.reduce((s, l) => s + (Number(l.stars) || 0), 0),
        color: DONUT_OTHER_COLOR,
      });
    }

    let cursor = 0;
    const segments = top.map((item) => {
      const pct = (item.repos / totalRepos) * 100;
      const start = cursor;
      cursor += pct;
      return { ...item, pct, start, end: cursor };
    });

    if (donutEl) {
      const gradient =
        "conic-gradient(" +
        segments
          .map(
            (s) =>
              s.color + " " + s.start.toFixed(2) + "% " + s.end.toFixed(2) + "%"
          )
          .join(", ") +
        ")";
      const label =
        "Distribusi bahasa: " +
        segments
          .map((s) => s.language + " " + s.pct.toLocaleString(window.GHLang === "en" ? "en-US" : "id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + "%")
          .join(", ");
      donutEl.innerHTML =
        '<div class="donut-chart" role="img" aria-label="' +
        escapeHtml(label) +
        '"></div>';
      const chart = donutEl.querySelector(".donut-chart");
      if (chart) chart.style.setProperty("--donut", gradient);
    }

    if (legendEl) {
      legendEl.innerHTML = segments
        .map(
          (s) =>
            '<div class="donut-legend-item">' +
            '<span class="donut-legend-dot" style="background:' + s.color + '" aria-hidden="true"></span>' +
            "<span>" + escapeHtml(s.language) + "</span>" +
            "<strong>" +
            escapeHtml(s.pct.toLocaleString(window.GHLang === "en" ? "en-US" : "id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 })) + "%" +
            "</strong>" +
            "<span class=\"donut-repos\">" + escapeHtml(fmtNumber(s.repos)) + " repo</span>" +
            "</div>"
        )
        .join("");
    }
  }

  /* ================================================================
   * Fitur 5 — Filter + pola aktivitas
   * ================================================================ */

  function activityCategory(type) {
    const t = String(type == null ? "" : type);
    if (t === "PushEvent") return "push";
    if (t.indexOf("PullRequest") === 0) return "pull";
    if (t === "IssuesEvent" || t === "IssueCommentEvent") return "issues";
    if (t === "WatchEvent") return "star";
    if (t === "CreateEvent") return "create";
    if (t === "ReleaseEvent") return "release";
    return "other";
  }

  function eventIcon(type) {
    const map = {
      PushEvent: "fa-solid fa-arrow-up-from-bracket",
      PullRequestEvent: "fa-solid fa-code-pull-request",
      PullRequestReviewEvent: "fa-solid fa-code-pull-request",
      PullRequestReviewCommentEvent: "fa-solid fa-comment",
      IssuesEvent: "fa-solid fa-circle-dot",
      IssueCommentEvent: "fa-solid fa-comment",
      CreateEvent: "fa-solid fa-plus",
      DeleteEvent: "fa-solid fa-trash",
      ForkEvent: "fa-solid fa-code-fork",
      WatchEvent: "fa-solid fa-star",
      ReleaseEvent: "fa-solid fa-tag",
      PublicEvent: "fa-solid fa-globe",
      MemberEvent: "fa-solid fa-user-group",
      CommitCommentEvent: "fa-solid fa-comment",
      GollumEvent: "fa-solid fa-book",
    };
    return map[String(type == null ? "" : type)] || "fa-solid fa-bolt";
  }

  function activityItemHtml(item) {
    const type = item && (item.type || item.event_type);
    const repoName = item && item.repo ? item.repo.name : "";
    let repoUrl = item && item.repo ? String(item.repo.url || "") : "";
    repoUrl = repoUrl.replace(
      "https://api.github.com/repos/",
      "https://github.com/"
    );
    if (!repoUrl && repoName) repoUrl = "https://github.com/" + repoName;

    return (
      '<article class="activity-item">' +
      '<span class="stat-icon"><i class="' + eventIcon(type) + '" aria-hidden="true"></i></span>' +
      "<div>" +
      "<p><strong>" + escapeHtml(humanizeEventType(type)) + "</strong>" +
      (repoName
        ? ' &middot; <a href="' + safeUrl(repoUrl) +
          '" target="_blank" rel="noopener noreferrer">' +
          escapeHtml(repoName) + "</a>"
        : "") +
      "</p>" +
      '<p><i class="fa-solid fa-clock" aria-hidden="true"></i> ' +
      escapeHtml(fmtRelative(item && item.created_at)) +
      " (" + escapeHtml(fmtDate(item && item.created_at)) + ")</p>" +
      "</div>" +
      "</article>"
    );
  }

  function renderActivityFiltered() {
    const list = el("activity-list");
    if (!list || !currentData) return;
    const filterEl = el("activity-filter");
    const filter = filterEl ? String(filterEl.value || "all") : "all";
    const items = Array.isArray(currentData.activity)
      ? currentData.activity
      : [];
    const filtered =
      filter === "all"
        ? items
        : items.filter(
            (item) => activityCategory(item && (item.type || item.event_type)) === filter
          );

    if (!filtered.length) {
      list.innerHTML = emptyState(
        "fa-solid fa-bolt",
        filter === "all"
          ? "Belum ada aktivitas publik terbaru."
          : "Tidak ada aktivitas kategori ini di aktivitas terbaru."
      );
      return;
    }
    list.innerHTML = filtered.map(activityItemHtml).join("");
  }

  function renderActivityPattern() {
    const patternEl = el("activity-pattern");
    if (!patternEl) return;
    const items =
      currentData && Array.isArray(currentData.activity)
        ? currentData.activity
        : [];

    if (!items.length) {
      patternEl.innerHTML = emptyState(
        "fa-solid fa-chart-column",
        "Pola aktivitas belum tersedia."
      );
      return;
    }

    /* Geser UTC -> WIB (UTC+7), lalu baca hari/jam dari waktu geseran. */
    const perDay = new Array(7).fill(0); // indeks JS: 0=Minggu..6=Sabtu
    const perHour = new Array(24).fill(0);
    let counted = 0;
    for (const item of items) {
      const d = new Date(item && item.created_at);
      if (Number.isNaN(d.getTime())) continue;
      const wib = new Date(d.getTime() + 7 * 60 * 60 * 1000);
      perDay[wib.getUTCDay()] += 1;
      perHour[wib.getUTCHours()] += 1;
      counted += 1;
    }
    if (!counted) {
      patternEl.innerHTML = emptyState(
        "fa-solid fa-chart-column",
        "Pola aktivitas belum tersedia."
      );
      return;
    }

    const labels = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
    const order = [1, 2, 3, 4, 5, 6, 0]; // tampil Sen..Min
    const maxDay = Math.max(...perDay, 1);
    const bars = order
      .map((dayIdx) => {
        const n = perDay[dayIdx];
        const pct = Math.round((n / maxDay) * 100);
        return (
          '<div class="activity-pattern-bar" style="--value:' + pct + '%">' +
          "<span>" + labels[dayIdx] + "</span>" +
          '<span class="activity-pattern-track" aria-hidden="true">' +
          '<span class="activity-pattern-fill" style="width:' + pct + '%"></span>' +
          "</span>" +
          "<strong>" + escapeHtml(fmtNumber(n)) + "</strong>" +
          "</div>"
        );
      })
      .join("");

    let busiestHour = 0;
    for (let h = 1; h < 24; h += 1) {
      if (perHour[h] > perHour[busiestHour]) busiestHour = h;
    }
    const hourLabel = window.GHLang === "en" ? String(((busiestHour + 11) % 12) + 1).padStart(2, "0") + ":00 " + (busiestHour < 12 ? "AM" : "PM") : String(busiestHour).padStart(2, "0") + ".00";

    patternEl.innerHTML =
      bars +
      '<p class="activity-pattern-note">' +
      '<i class="fa-solid fa-clock" aria-hidden="true"></i> Jam tersibuk: <strong>' +
      escapeHtml(hourLabel) +
      (window.GHLang === "en" ? "" : " WIB") + "</strong> (" +
      escapeHtml(fmtNumber(perHour[busiestHour])) +
      " dari " +
      escapeHtml(fmtNumber(counted)) +
      " aktivitas terbaru)</p>";
  }

  /* ================================================================
   * Fitur 3 — Banding dua user
   * ================================================================ */

  function topLanguage(data) {
    const langs =
      data && data.stats && Array.isArray(data.stats.languages)
        ? data.stats.languages
        : [];
    return langs.length ? String(langs[0].language || "-") : "-";
  }

  function compareMetrics(data) {
    const p = (data && data.profile) || {};
    const s = (data && data.stats) || {};
    return [
      { key: "repos", icon: "fa-solid fa-book-open", label: "Repositori", value: Number(s.total_repos) || 0 },
      { key: "stars", icon: "fa-solid fa-star", label: "Total Bintang", value: Number(s.total_stars) || 0 },
      { key: "forks", icon: "fa-solid fa-code-fork", label: "Total Fork", value: Number(s.total_forks) || 0 },
      { key: "followers", icon: "fa-solid fa-users", label: "Pengikut", value: Number(p.followers) || 0 },
      { key: "following", icon: "fa-solid fa-user-plus", label: "Mengikuti", value: Number(p.following) || 0, neutral: true },
      { key: "issues", icon: "fa-solid fa-circle-dot", label: "Issue Terbuka", value: Number(s.total_open_issues) || 0, lowerBetter: true },
    ];
  }

  function compareCardHtml(data, opponentMetrics) {
    const p = (data && data.profile) || {};
    const metrics = compareMetrics(data);
    const rows = metrics
      .map((m, i) => {
        const rival = opponentMetrics[i] ? opponentMetrics[i].value : 0;
        const winner = !m.neutral && (m.lowerBetter ? m.value < rival : m.value > rival);
        return (
          '<div class="compare-row' + (winner ? " is-winner" : "") + '">' +
          '<span><i class="' + m.icon + '" aria-hidden="true"></i> ' +
          escapeHtml(m.label) +
          (winner
            ? ' <i class="fa-solid fa-trophy" aria-hidden="true"></i>'
            : "") +
          "</span>" +
          "<strong>" + escapeHtml(fmtNumber(m.value)) + "</strong>" +
          "</div>"
        );
      })
      .join("");

    const langRow =
      '<div class="compare-row">' +
      '<span><i class="fa-solid fa-code" aria-hidden="true"></i> Bahasa Teratas</span>' +
      "<strong>" + escapeHtml(topLanguage(data)) + "</strong>" +
      "</div>";

    return (
      '<article class="compare-card">' +
      '<div class="profile-head">' +
      '<img class="avatar" src="' + safeUrl(p.avatar_url) + '" alt="Avatar ' +
      escapeHtml(p.login || "") + '" width="72" height="72" loading="lazy">' +
      "<div>" +
      "<h3>" + escapeHtml(p.name || p.login || "-") + "</h3>" +
      '<p><a href="' + safeUrl(p.html_url) +
      '" target="_blank" rel="noopener noreferrer">' +
      '<i class="fa-brands fa-github" aria-hidden="true"></i> @' +
      escapeHtml(p.login || "-") + "</a></p>" +
      "</div>" +
      "</div>" +
      rows +
      langRow +
      "</article>"
    );
  }

  async function runCompare(opponentRaw) {
    const resultEl = el("compare-result");
    const btn = el("compare-btn");
    if (!resultEl) return;
    const opponent = String(opponentRaw || "").trim();

    if (!currentData) {
      resultEl.innerHTML = emptyState(
        "fa-solid fa-scale-balanced",
        "Tunggu data pengguna utama selesai dimuat dulu."
      );
      return;
    }
    if (!opponent) {
      resultEl.innerHTML = emptyState(
        "fa-solid fa-scale-balanced",
        "Isi username lawan dulu, lalu tekan Bandingkan."
      );
      return;
    }
    const me = String(
      (currentData.profile && currentData.profile.login) || currentUser || ""
    );
    if (opponent.toLowerCase() === me.toLowerCase()) {
      resultEl.innerHTML = emptyState(
        "fa-solid fa-scale-balanced",
        "Itu pengguna yang sama. Pilih username lain untuk dibandingkan."
      );
      return;
    }

    const seq = ++compareSeq;
    if (btn) {
      btn.disabled = true;
      btn.setAttribute("aria-busy", "true");
    }
    resultEl.setAttribute("aria-busy", "true");
    resultEl.innerHTML =
      '<div class="skeleton" aria-hidden="true"></div>' +
      '<div class="skeleton" aria-hidden="true"></div>';

    try {
      const opponentData = await fetchJson(
        "/api/dashboard?user=" + encodeURIComponent(opponent)
      );
      if (seq !== compareSeq) return;
      resultEl.innerHTML =
        compareCardHtml(currentData, compareMetrics(opponentData)) +
        compareCardHtml(opponentData, compareMetrics(currentData));
      if (window.GHToast) {
        window.GHToast.success("Perbandingan dengan @" + opponent + " siap.");
      }
    } catch (err) {
      if (seq !== compareSeq) return;
      resultEl.innerHTML =
        '<div class="error-state"><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>' +
        "<p>" +
        escapeHtml(err && err.message ? err.message : "Gagal memuat data lawan.") +
        "</p></div>";
      if (window.GHToast) {
        window.GHToast.error(
          err && err.message ? err.message : "Gagal memuat data lawan."
        );
      }
    } finally {
      if (seq === compareSeq) {
        resultEl.setAttribute("aria-busy", "false");
        if (btn) {
          btn.disabled = false;
          btn.removeAttribute("aria-busy");
        }
      }
    }
  }

  /* ---------- binding (idempoten) ---------- */

  function bindControls() {
    const filterEl = el("activity-filter");
    if (filterEl && !filterEl.dataset.featuresBound) {
      filterEl.dataset.featuresBound = "1";
      filterEl.addEventListener("change", renderActivityFiltered);
    }

    const compareForm = el("compare-form");
    if (compareForm && !compareForm.dataset.featuresBound) {
      compareForm.dataset.featuresBound = "1";
      compareForm.addEventListener("submit", (event) => {
        event.preventDefault();
        const input = el("compare-input");
        runCompare(input ? input.value : "");
      });
    }
  }

  /* ---------- render semua saat dashboard termuat ---------- */

  function renderAll(user, data) {
    if (!data) return;
    const previousUser = currentUser;
    currentUser = String(user || (data.profile && data.profile.login) || "");
    currentData = data;
    bindControls();

    /* Hasil banding lama tidak relevan lagi bila pengguna utama berganti. */
    if (previousUser && previousUser.toLowerCase() !== currentUser.toLowerCase()) {
      compareSeq += 1;
      const resultEl = el("compare-result");
      if (resultEl) resultEl.innerHTML = "";
    }

    loadContributions(currentUser);
    renderDonut(data.stats);
    renderActivityFiltered();
    renderActivityPattern();
  }

  document.addEventListener("ghdash:loaded", (event) => {
    const detail = (event && event.detail) || {};
    renderAll(detail.user, detail.data);
  });

  document.addEventListener("ghdash:error", () => {
    /* app.js sudah menampilkan error utama; bersihkan panel turunan
     * agar tidak menampilkan data pengguna sebelumnya. */
    contribSeq += 1;
    compareSeq += 1;
    currentData = null;
    const totalEl = el("contrib-total");
    if (totalEl) totalEl.textContent = "Kontribusi tidak tersedia.";
    const grid = el("contrib-grid");
    if (grid) {
      grid.innerHTML = emptyState(
        "fa-solid fa-calendar-days",
        "Data kontribusi belum bisa dimuat."
      );
    }
    renderDonut(null);
    const patternEl = el("activity-pattern");
    if (patternEl) patternEl.innerHTML = "";
    const resultEl = el("compare-result");
    if (resultEl) resultEl.innerHTML = "";
  });

  bindControls();
  renderContribLegend();

  /* Script ini jalan sesudah app.js; bila data sudah termuat duluan
   * (mis. dari cache cepat), render sekarang juga. */
  if (typeof gh().getData === "function" && gh().getData()) {
    const user =
      typeof gh().getUser === "function" ? gh().getUser() : "";
    renderAll(user, gh().getData());
  }
})();
