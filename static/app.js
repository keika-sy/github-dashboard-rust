"use strict";

/* GitHub Dashboard — frontend
 * Kontrak: SWARM.md (Agent 9). Fetch /api/dashboard, render profile/stats/
 * bahasa/repos/activity, filter+sort client-side, escape semua string API.
 */

const STORAGE_KEY = "gh-dashboard-user";
const DEFAULT_USER = "keika-sy";

const els = {
  form: document.getElementById("username-form"),
  input: document.getElementById("username-input"),
  refreshBtn: document.getElementById("refresh-btn"),
  status: document.getElementById("status"),
  profileCard: document.getElementById("profile-card"),
  statsGrid: document.getElementById("stats-grid"),
  languageList: document.getElementById("language-list"),
  repoSearch: document.getElementById("repo-search"),
  sortSelect: document.getElementById("sort-select"),
  repoList: document.getElementById("repo-list"),
  activityList: document.getElementById("activity-list"),
  generatedAt: document.getElementById("generated-at"),
};

let allRepos = [];
let currentUser = DEFAULT_USER;
let requestSeq = 0;

/* ---------- util: escape & format ---------- */

function escapeHtml(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** URL aman untuk href/src: hanya http(s), sisanya "#". Hasil sudah di-escape. */
function safeUrl(value) {
  const raw = String(value == null ? "" : value).trim();
  if (!raw) return "#";
  const withScheme = /^https?:\/\//i.test(raw) ? raw : "https://" + raw;
  try {
    const url = new URL(withScheme);
    if (url.protocol !== "http:" && url.protocol !== "https:") return "#";
    return escapeHtml(url.href);
  } catch {
    return "#";
  }
}

const numberFmt = new Intl.NumberFormat("id-ID");

function fmtNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) ? numberFmt.format(n) : "0";
}

function parseDate(value) {
  if (value == null || value === "") return null;
  // generated_at dari API = unix seconds sebagai string.
  if (/^\d{10,13}$/.test(String(value).trim())) {
    const n = Number(value);
    const d = new Date(String(value).trim().length <= 10 ? n * 1000 : n);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function fmtDate(value) {
  const d = parseDate(value);
  if (!d) return "-";
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function fmtDateTime(date) {
  return date.toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Tanggal relatif sederhana: "5 menit lalu", fallback tanggal biasa. */
function fmtRelative(value) {
  const d = parseDate(value);
  if (!d) return "-";
  const diffSec = Math.floor((Date.now() - d.getTime()) / 1000);
  if (diffSec < 60) return "baru saja";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return diffMin + " menit lalu";
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return diffHour + " jam lalu";
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 30) return diffDay + " hari lalu";
  const diffMonth = Math.floor(diffDay / 30);
  if (diffMonth < 12) return diffMonth + " bulan lalu";
  return fmtDate(value);
}

function humanizeEventType(type) {
  const map = {
    PushEvent: "Push",
    PullRequestEvent: "Pull Request",
    PullRequestReviewEvent: "Review Pull Request",
    PullRequestReviewCommentEvent: "Komentar Review PR",
    IssuesEvent: "Issue",
    IssueCommentEvent: "Komentar Issue",
    CreateEvent: "Membuat",
    DeleteEvent: "Menghapus",
    ForkEvent: "Fork",
    WatchEvent: "Star",
    ReleaseEvent: "Rilis",
    PublicEvent: "Dipublikasikan",
    MemberEvent: "Anggota",
    CommitCommentEvent: "Komentar Commit",
    GollumEvent: "Wiki",
  };
  const raw = String(type == null ? "" : type);
  if (map[raw]) return map[raw];
  const stripped = raw.replace(/Event$/, "");
  const spaced = stripped.replace(/([a-z0-9])([A-Z])/g, "$1 $2").trim();
  return spaced || "Aktivitas";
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

/* ---------- status / state ---------- */

function setStatus(message, kind) {
  if (!els.status) return;
  els.status.textContent = message || "";
  els.status.dataset.state = kind || "";
  els.status.setAttribute("role", kind === "error" ? "alert" : "status");
}

function setLoading(isLoading) {
  if (els.refreshBtn) {
    els.refreshBtn.disabled = isLoading;
    els.refreshBtn.setAttribute("aria-busy", String(isLoading));
  }
  for (const el of [els.profileCard, els.statsGrid, els.languageList, els.repoList, els.activityList]) {
    if (el) el.setAttribute("aria-busy", String(isLoading));
  }
}

function skeleton(count) {
  return Array.from({ length: count }, () => '<div class="skeleton" aria-hidden="true"></div>').join("");
}

function renderLoading() {
  if (els.profileCard) els.profileCard.innerHTML = skeleton(1);
  if (els.statsGrid) els.statsGrid.innerHTML = skeleton(6);
  if (els.languageList) els.languageList.innerHTML = skeleton(4);
  if (els.repoList) els.repoList.innerHTML = skeleton(4);
  if (els.activityList) els.activityList.innerHTML = skeleton(4);
}

function emptyState(icon, message) {
  return (
    '<div class="empty-state"><i class="' + icon + '" aria-hidden="true"></i>' +
    "<p>" + escapeHtml(message) + "</p></div>"
  );
}

function renderError(message) {
  const html =
    '<div class="error-state"><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>' +
    "<p>" + escapeHtml(message) + "</p></div>";
  if (els.profileCard) els.profileCard.innerHTML = html;
  if (els.statsGrid) els.statsGrid.innerHTML = "";
  if (els.languageList) els.languageList.innerHTML = emptyState("fa-solid fa-code", "Tidak ada data bahasa.");
  if (els.repoList) els.repoList.innerHTML = emptyState("fa-solid fa-folder-open", "Tidak ada repositori untuk ditampilkan.");
  if (els.activityList) els.activityList.innerHTML = emptyState("fa-solid fa-bolt", "Tidak ada aktivitas untuk ditampilkan.");
  allRepos = [];
}

/* ---------- render: profile ---------- */

function renderProfile(profile) {
  if (!els.profileCard) return;
  if (!profile) {
    els.profileCard.innerHTML = emptyState("fa-solid fa-user", "Profil tidak tersedia.");
    return;
  }

  const displayName = profile.name || profile.login || "-";
  const meta = [];
  if (profile.company) {
    meta.push('<span><i class="fa-solid fa-building" aria-hidden="true"></i> ' + escapeHtml(profile.company) + "</span>");
  }
  if (profile.location) {
    meta.push('<span><i class="fa-solid fa-location-dot" aria-hidden="true"></i> ' + escapeHtml(profile.location) + "</span>");
  }
  if (profile.blog) {
    meta.push(
      '<span><i class="fa-solid fa-link" aria-hidden="true"></i> <a href="' + safeUrl(profile.blog) +
        '" target="_blank" rel="noopener noreferrer">' + escapeHtml(profile.blog) + "</a></span>"
    );
  }
  if (profile.created_at) {
    meta.push(
      '<span><i class="fa-solid fa-calendar-days" aria-hidden="true"></i> Bergabung ' +
        escapeHtml(fmtDate(profile.created_at)) + "</span>"
    );
  }
  meta.push(
    '<span><i class="fa-solid fa-code" aria-hidden="true"></i> ' +
      escapeHtml(fmtNumber(profile.public_gists)) + " gist publik</span>"
  );

  els.profileCard.innerHTML =
    '<div class="profile-head">' +
      '<img class="avatar" src="' + safeUrl(profile.avatar_url) + '" alt="Avatar ' +
        escapeHtml(profile.login || "") + '" width="96" height="96" loading="lazy">' +
      "<div>" +
        "<h2>" + escapeHtml(displayName) + "</h2>" +
        '<p><a href="' + safeUrl(profile.html_url) + '" target="_blank" rel="noopener noreferrer">' +
          '<i class="fa-brands fa-github" aria-hidden="true"></i> @' + escapeHtml(profile.login || "-") + "</a></p>" +
        (profile.bio ? "<p>" + escapeHtml(profile.bio) + "</p>" : "") +
      "</div>" +
    "</div>" +
    '<div class="profile-meta">' + meta.join("") + "</div>";
}

/* ---------- render: stats ---------- */

function renderStats(profile, stats) {
  if (!els.statsGrid) return;
  const s = stats || {};
  const p = profile || {};
  const cards = [
    { icon: "fa-solid fa-book-open", label: "Repositori", value: s.total_repos },
    { icon: "fa-solid fa-star", label: "Total Bintang", value: s.total_stars },
    { icon: "fa-solid fa-code-fork", label: "Total Fork", value: s.total_forks },
    { icon: "fa-solid fa-users", label: "Pengikut", value: p.followers },
    { icon: "fa-solid fa-circle-dot", label: "Issue Terbuka", value: s.total_open_issues },
    { icon: "fa-solid fa-user-plus", label: "Mengikuti", value: p.following },
  ];

  els.statsGrid.innerHTML = cards
    .map(
      (card) =>
        '<article class="stat-card">' +
          '<span class="stat-icon"><i class="' + card.icon + '" aria-hidden="true"></i></span>' +
          '<span class="stat-value">' + escapeHtml(fmtNumber(card.value)) + "</span>" +
          '<span class="stat-label">' + escapeHtml(card.label) + "</span>" +
        "</article>"
    )
    .join("");
}

/* ---------- render: languages ---------- */

function renderLanguages(stats) {
  if (!els.languageList) return;
  const languages = stats && Array.isArray(stats.languages) ? stats.languages : [];
  if (!languages.length) {
    els.languageList.innerHTML = emptyState("fa-solid fa-code", "Belum ada data bahasa dari repositori publik.");
    return;
  }

  const max = Math.max(...languages.map((l) => Number(l.repos) || 0), 1);
  els.languageList.innerHTML = languages
    .map((lang) => {
      const repos = Number(lang.repos) || 0;
      const pct = Math.round((repos / max) * 100);
      return (
        '<div class="language-row">' +
          '<span><i class="fa-solid fa-code" aria-hidden="true"></i> ' + escapeHtml(lang.language || "-") + "</span>" +
          '<span>' + escapeHtml(fmtNumber(repos)) + " repo &middot; " +
            '<i class="fa-solid fa-star" aria-hidden="true"></i> ' + escapeHtml(fmtNumber(lang.stars)) + "</span>" +
          '<div class="language-bar" role="img" aria-label="' +
            escapeHtml((lang.language || "-") + ": " + repos + " repositori") + '">' +
            '<div class="language-fill" style="width:' + pct + '%"></div>' +
          "</div>" +
        "</div>"
      );
    })
    .join("");
}

/* ---------- render: repos (filter + sort client-side) ---------- */

function repoCard(repo) {
  const badges = [];
  if (repo.private) badges.push('<span class="badge"><i class="fa-solid fa-lock" aria-hidden="true"></i> Private</span>');
  if (repo.fork) badges.push('<span class="badge"><i class="fa-solid fa-code-fork" aria-hidden="true"></i> Fork</span>');
  if (repo.archived) badges.push('<span class="badge"><i class="fa-solid fa-box-archive" aria-hidden="true"></i> Archived</span>');

  const topics = Array.isArray(repo.topics)
    ? repo.topics.map((t) => '<span class="badge">' + escapeHtml(t) + "</span>").join("")
    : "";

  const meta = [];
  if (repo.language) {
    meta.push('<span><i class="fa-solid fa-code" aria-hidden="true"></i> ' + escapeHtml(repo.language) + "</span>");
  }
  meta.push('<span><i class="fa-solid fa-star" aria-hidden="true"></i> ' + escapeHtml(fmtNumber(repo.stargazers_count)) + "</span>");
  meta.push('<span><i class="fa-solid fa-code-fork" aria-hidden="true"></i> ' + escapeHtml(fmtNumber(repo.forks_count)) + "</span>");
  meta.push('<span><i class="fa-solid fa-circle-dot" aria-hidden="true"></i> ' + escapeHtml(fmtNumber(repo.open_issues_count)) + "</span>");
  meta.push(
    '<span><i class="fa-solid fa-clock" aria-hidden="true"></i> Diperbarui ' +
      escapeHtml(fmtRelative(repo.pushed_at || repo.updated_at)) + "</span>"
  );

  return (
    '<article class="repo-card">' +
      '<h3><a href="' + safeUrl(repo.html_url) + '" target="_blank" rel="noopener noreferrer">' +
        '<i class="fa-solid fa-book-open" aria-hidden="true"></i> ' + escapeHtml(repo.name || "-") + "</a></h3>" +
      (repo.description ? "<p>" + escapeHtml(repo.description) + "</p>" : "<p>Tidak ada deskripsi.</p>") +
      (badges.length || topics ? '<div class="repo-meta">' + badges.join("") + topics + "</div>" : "") +
      '<div class="repo-meta">' + meta.join("") + "</div>" +
    "</article>"
  );
}

function visibleRepos() {
  const query = els.repoSearch ? els.repoSearch.value.trim().toLowerCase() : "";
  const sort = els.sortSelect ? els.sortSelect.value : "updated";

  const filtered = !query
    ? allRepos.slice()
    : allRepos.filter((repo) => {
        const haystack = [
          repo.name,
          repo.full_name,
          repo.description,
          repo.language,
          ...(Array.isArray(repo.topics) ? repo.topics : []),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return haystack.includes(query);
      });

  const byDate = (r) => {
    const d = parseDate(r.pushed_at || r.updated_at);
    return d ? d.getTime() : 0;
  };

  filtered.sort((a, b) => {
    if (sort === "stars") return (Number(b.stargazers_count) || 0) - (Number(a.stargazers_count) || 0);
    if (sort === "forks") return (Number(b.forks_count) || 0) - (Number(a.forks_count) || 0);
    if (sort === "name") return String(a.name || "").localeCompare(String(b.name || ""), "id-ID");
    return byDate(b) - byDate(a); // updated (default)
  });

  return filtered;
}

function renderRepos() {
  if (!els.repoList) return;
  if (!allRepos.length) {
    els.repoList.innerHTML = emptyState("fa-solid fa-folder-open", "Pengguna ini belum punya repositori publik.");
    return;
  }
  const repos = visibleRepos();
  if (!repos.length) {
    els.repoList.innerHTML = emptyState("fa-solid fa-magnifying-glass", "Tidak ada repositori yang cocok dengan pencarian.");
    return;
  }
  els.repoList.innerHTML = repos.map(repoCard).join("");
}

/* ---------- render: activity ---------- */

function renderActivity(activity) {
  if (!els.activityList) return;
  const items = Array.isArray(activity) ? activity : [];
  if (!items.length) {
    els.activityList.innerHTML = emptyState("fa-solid fa-bolt", "Belum ada aktivitas publik terbaru.");
    return;
  }

  els.activityList.innerHTML = items
    .map((item) => {
      const repoName = item && item.repo ? item.repo.name : "";
      // ActivityRepo.url dari GitHub API adalah URL API; ubah ke URL web bila polanya cocok.
      let repoUrl = item && item.repo ? String(item.repo.url || "") : "";
      repoUrl = repoUrl.replace("https://api.github.com/repos/", "https://github.com/");
      if (!repoUrl && repoName) repoUrl = "https://github.com/" + repoName;

      return (
        '<article class="activity-item">' +
          '<span class="stat-icon"><i class="' + eventIcon(item && (item.type || item.event_type)) + '" aria-hidden="true"></i></span>' +
          "<div>" +
            "<p><strong>" + escapeHtml(humanizeEventType(item && (item.type || item.event_type))) + "</strong>" +
              (repoName
                ? ' &middot; <a href="' + safeUrl(repoUrl) + '" target="_blank" rel="noopener noreferrer">' +
                  escapeHtml(repoName) + "</a>"
                : "") +
            "</p>" +
            '<p><i class="fa-solid fa-clock" aria-hidden="true"></i> ' +
              escapeHtml(fmtRelative(item && item.created_at)) +
              " (" + escapeHtml(fmtDate(item && item.created_at)) + ")</p>" +
          "</div>" +
        "</article>"
      );
    })
    .join("");
}

/* ---------- fetch ---------- */

function apiErrorMessage(data, status) {
  if (data && data.error && typeof data.error.message === "string" && data.error.message) {
    return data.error.message;
  }
  if (data && typeof data.message === "string" && data.message) return data.message;
  return "Permintaan gagal (HTTP " + status + "). Coba lagi nanti.";
}

async function loadDashboard(user) {
  const username = String(user || "").trim() || DEFAULT_USER;
  currentUser = username;
  const seq = ++requestSeq;

  setLoading(true);
  setStatus("Memuat data GitHub untuk @" + username + "...", "loading");
  renderLoading();

  try {
    const res = await fetch("/api/dashboard?user=" + encodeURIComponent(username), {
      headers: { Accept: "application/json" },
    });
    let data = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }
    if (seq !== requestSeq) return; // respons lama, abaikan
    if (!res.ok) throw new Error(apiErrorMessage(data, res.status));
    if (!data || typeof data !== "object") throw new Error("Respons server tidak valid.");

    allRepos = Array.isArray(data.repos) ? data.repos : [];
    renderProfile(data.profile);
    renderStats(data.profile, data.stats);
    renderLanguages(data.stats);
    renderRepos();
    renderActivity(data.activity);

    const fetchedAt = parseDate(data.generated_at) || new Date();
    if (els.generatedAt) {
      els.generatedAt.textContent = "Diperbarui " + fmtDateTime(fetchedAt);
    }

    try {
      localStorage.setItem(STORAGE_KEY, username);
    } catch {
      /* localStorage tidak tersedia: abaikan */
    }
    if (els.input && els.input.value.trim() !== username) els.input.value = username;
    setStatus("Menampilkan dashboard @" + username + ".", "ok");
  } catch (err) {
    if (seq !== requestSeq) return;
    const message = err && err.message ? err.message : "Gagal memuat data. Periksa koneksi lalu coba lagi.";
    setStatus(message, "error");
    renderError(message);
  } finally {
    if (seq === requestSeq) setLoading(false);
  }
}

/* ---------- init & events ---------- */

function initialUser() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && saved.trim()) return saved.trim();
  } catch {
    /* abaikan */
  }
  return DEFAULT_USER;
}

if (els.form) {
  els.form.addEventListener("submit", (event) => {
    event.preventDefault();
    const username = els.input ? els.input.value.trim() : "";
    if (!username) {
      setStatus("Masukkan username GitHub terlebih dahulu.", "error");
      if (els.input) els.input.focus();
      return;
    }
    loadDashboard(username);
  });
}

if (els.refreshBtn) {
  els.refreshBtn.addEventListener("click", () => loadDashboard(currentUser));
}

if (els.repoSearch) {
  els.repoSearch.addEventListener("input", renderRepos);
}

if (els.sortSelect) {
  els.sortSelect.addEventListener("change", renderRepos);
}

const startUser = initialUser();
if (els.input) els.input.value = startUser;
loadDashboard(startUser);
