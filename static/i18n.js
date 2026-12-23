/* i18n Dasbor GitHub: Indonesia (bawaan) + English.
   Bahasa tersimpan di localStorage "gh-dashboard-lang".
   Terjemahan diterapkan ke teks DOM yang tampil; ganti bahasa = muat ulang. */
(function () {
  "use strict";
  var KEY = "gh-dashboard-lang";
  var lang = "id";
  try { lang = localStorage.getItem(KEY) || "id"; } catch (e) { /* abaikan */ }
  window.GHLang = lang;
  document.documentElement.lang = lang === "en" ? "en" : "id";

  var DICT = {
    "Dasbor GitHub": "GitHub Dashboard",
    "Profil, statistik, bahasa, repositori, dan aktivitas terbaru dalam satu tampilan.":
      "Profile, statistics, languages, repositories, and recent activity in one view.",
    "Nama pengguna GitHub": "GitHub username",
    "Saran nama pengguna GitHub": "GitHub username suggestions",
    "Tampilkan": "Show",
    "Muat Ulang": "Reload",
    "Muat ulang data": "Reload data",
    "Warna aksen": "Accent color",
    "Bahasa": "Language",
    "Biru": "Blue",
    "Data per:": "Data as of:",
    "Waktu data diambil dari GitHub (cache 5 menit)": "When the data was fetched from GitHub (5-minute cache)",
    "Memuat data…": "Loading data…",
    "Bagikan dan ekspor": "Share and export",
    "Bagikan": "Share",
    "Salin Ringkasan": "Copy Summary",
    "Ekspor JSON": "Export JSON",
    "Install Aplikasi": "Install App",
    "Profil": "Profile",
    "Statistik": "Statistics",
    "Kontribusi": "Contributions",
    "Bahasa Pemrograman": "Programming Languages",
    "Bandingkan Pengguna": "Compare Users",
    "Username pembanding": "Username to compare",
    "Bandingkan": "Compare",
    "Repositori": "Repositories",
    "Disematkan": "Pinned",
    "Cari repositori...": "Search repositories...",
    "Cari repositori": "Search repositories",
    "Urutkan repositori": "Sort repositories",
    "Terbaru diperbarui": "Recently updated",
    "Bintang terbanyak": "Most stars",
    "Fork terbanyak": "Most forks",
    "Nama (A–Z)": "Name (A–Z)",
    "Aktivitas Terbaru": "Recent Activity",
    "Saring aktivitas": "Filter activity",
    "Semua aktivitas": "All activity",
    "Pull request": "Pull requests",
    "Pembuatan": "Creations",
    "Rilis": "Releases",
    "Lainnya": "Other",
    "Repositori Publik": "Public Repositories",
    "Total Bintang": "Total Stars",
    "Total Fork": "Total Forks",
    "Pengikut": "Followers",
    "Mengikuti": "Following",
    "Issue Terbuka": "Open Issues",
    "Bergabung": "Joined",
    "gist publik": "public gists",
    "Tidak ada bio.": "No bio.",
    "kontribusi dalam setahun terakhir": "contributions in the last year",
    "Sedikit": "Less",
    "Banyak": "More",
    "repo": "repos",
    "Push terakhir": "Last push",
    "hari lalu": "days ago",
    "jam lalu": "hours ago",
    "menit lalu": "minutes ago",
    "baru saja": "just now",
    "kemarin": "yesterday",
    "Bintang": "Stars",
    "Pengamat": "Watchers",
    "Privat": "Private",
    "Diarsipkan": "Archived",
    "cabang": "branch",
    "Kontributor": "Contributors",
    "Rilis Terakhir": "Latest Release",
    "Commit Terbaru": "Recent Commits",
    "Buka di GitHub": "Open on GitHub",
    "Tutup": "Close",
    "Urungkan": "Undo",
    "disematkan.": "pinned.",
    "Sematan": "Pin for",
    "dilepas.": "removed.",
    "Ringkasan": "Summary for",
    "disalin.": "copied.",
    "Menampilkan dasbor": "Showing dashboard for",
    "Gagal memuat data:": "Failed to load data:",
    "tidak ditemukan di GitHub. Periksa ejaan nama penggunanya.":
      "was not found on GitHub. Check the username spelling.",
    "Pengguna": "User",
    "Data GitHub tidak ditemukan": "GitHub data not found",
    "Batas permintaan API GitHub tercapai, coba lagi nanti":
      "GitHub API rate limit reached, try again later",
    "Tidak ada repositori yang cocok dengan pencarian.":
      "No repositories match your search.",
    "Belum ada aktivitas publik terbaru.": "No recent public activity.",
    "Tidak ada aktivitas kategori ini di aktivitas terbaru.":
      "No activity in this category among recent activity.",
    "Tidak ada data bahasa.": "No language data.",
    "Tidak ada data statistik.": "No statistics data.",
    "Tidak ada repositori untuk ditampilkan.": "No repositories to show.",
    "Tidak ada aktivitas untuk ditampilkan.": "No activity to show.",
    "Belum ada data bahasa dari repositori publik.":
      "No language data from public repositories yet.",
    "Profil tidak tersedia.": "Profile unavailable.",
    "Perbandingan dengan": "Comparison with",
    "siap.": "is ready.",
    "Urutan repo:": "Repository order:",
    "Filter aktivitas:": "Activity filter:",
    "Koneksi terputus": "Connection lost",
    "Kamu sedang offline. Data terakhir tetap ditampilkan.":
      "You are offline. The last data is still shown.",
    "Koneksi kembali online.": "Back online.",
    "Jam tersibuk:": "Busiest hour:",
    "dari": "of",
    "Pola aktivitas": "Activity pattern",
    "Sen": "Mon", "Sel": "Tue", "Rab": "Wed", "Kam": "Thu",
    "Jum": "Fri", "Sab": "Sat", "Min": "Sun",
    "Detail repositori": "Repository details",
    "Sematkan repositori": "Pin repository",
    "Lepas sematan": "Unpin",
    "Tautan dasbor disalin.": "Dashboard link copied.",
    "Data diekspor sebagai JSON.": "Data exported as JSON.",
    "Aplikasi terpasang.": "App installed.",
    "Tidak ada koneksi internet. Coba lagi saat online.":
      "No internet connection. Try again when online.",
    "bulan lalu": "months ago",
    "tahun lalu": "years ago",
    "Tidak ada deskripsi.": "No description.",
    "Belum ada rilis.": "No releases yet.",
    "aktivitas terbaru": "recent activities",
    "Komentar Issue": "Issue Comment",
    "Komentar Review PR": "PR Review Comment",
    "Komentar Commit": "Commit Comment",
    "Dipublikasikan": "Published",
    "Membuat": "Created",
    "Menghapus": "Deleted",
    "Anggota": "Member",
    "Nama pengguna pembanding": "Username to compare",
    "Bahasa Teratas": "Top Language",
    "Tautan dasbor": "Dashboard link for",
    "Memuat data GitHub untuk": "Loading GitHub data for",
    "Memuat kontribusi": "Loading contributions",
    "Memuat grafik kontribusi": "Loading contribution graph",
    "Memuat profil": "Loading profile",
    "Memuat statistik": "Loading statistics",
    "Memuat daftar bahasa": "Loading language list",
    "Memuat aktivitas terbaru": "Loading recent activity",
    "Memuat daftar repositori": "Loading repository list",
    "Memuat detail": "Loading details for",
    "Gagal memuat detail repo": "Failed to load repository details",
    "Lewati ke konten utama": "Skip to main content",
    "Navigasi utama": "Main navigation",
    "beranda": "home",
    "Sematkan": "Pin",
    "Distribusi bahasa pemrograman": "Programming language distribution",
    "Heatmap kontribusi": "Contribution heatmap",
    "Pilih bahasa": "Choose language",
    "Notifikasi": "Notifications",
    "pilihan": "options",
    "Tentang": "About",
    "Ukuran": "Size",
    "Belum ada data kontribusi untuk pengguna ini.": "No contribution data for this user yet.",
    "Belum ada data bahasa untuk grafik.": "No language data for the chart yet.",
    "Pengguna ini belum punya repositori publik.": "This user has no public repositories yet.",
    "kontribusi": "contributions",
    "repositori": "repositories",
    "Sematkan repo": "Pin repository",
    "Lepas pin": "Unpin",
    "Tutup notifikasi": "Close notification",
    "Tutup pilihan": "Close options",
    "Tutup menu": "Close menu",
    "Tutup detail repositori": "Close repository details",
    "dari": "of",
    "aktivitas terbaru": "recent activities"
  };
  var KEYS = Object.keys(DICT).sort(function (a, b) { return b.length - a.length; });
  /* Satu lintasan dengan batas kata: "repo" tidak lagi merusak
     "repositori", dan hasil terjemahan tidak diterjemahkan ulang. */
  var PATTERN = new RegExp(
    "(?<![A-Za-z])(" + KEYS.map(function (k) {
      return k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    }).join("|") + ")(?![A-Za-z])", "g");

  function translateText(text) {
    return text.replace(PATTERN, function (m) { return DICT[m]; })
      .replace(/\b1 repos\b/g, "1 repo")
      .replace(/\b1 days ago\b/g, "1 day ago")
      .replace(/\b1 months ago\b/g, "1 month ago")
      .replace(/\b1 hours ago\b/g, "1 hour ago")
      .replace(/\b1 minutes ago\b/g, "1 minute ago")
      .replace(/\b1 public gists\b/g, "1 public gist")
      .replace(/\b1 contributions\b/g, "1 contribution")
      .replace(/\b1 repositories\b/g, "1 repository");
  }

  function translateNode(root) {
    if (lang !== "en" || !root) return;
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    var node;
    while ((node = walker.nextNode())) {
      if (node.parentElement && node.parentElement.closest("script, style")) continue;
      var next = translateText(node.nodeValue);
      if (next !== node.nodeValue) node.nodeValue = next;
    }
    var els = root.querySelectorAll ? Array.from(root.querySelectorAll("[placeholder],[title],[aria-label]")) : [];
    if (root.nodeType === 1) els.unshift(root);
    els.forEach(function (el) {
      ["placeholder", "title", "aria-label"].forEach(function (attr) {
        var v = el.getAttribute(attr);
        if (v) el.setAttribute(attr, translateText(v));
      });
    });
  }

  function init() {
    var select = document.getElementById("lang-select");
    if (select) {
      select.value = lang;
      select.addEventListener("change", function () {
        try { localStorage.setItem(KEY, select.value); } catch (e) { /* abaikan */ }
        window.location.reload();
      });
    }
    if (lang !== "en") return;
    document.title = "GitHub Dashboard";
    translateNode(document.body);
    var observer = new MutationObserver(function (mutations) {
      observer.disconnect();
      mutations.forEach(function (m) {
        m.addedNodes.forEach(function (n) {
          if (n.nodeType === 1) translateNode(n);
          else if (n.nodeType === 3) n.nodeValue = translateText(n.nodeValue);
        });
        if (m.type === "characterData") {
          m.target.nodeValue = translateText(m.target.nodeValue);
        }
        if (m.type === "attributes" && m.target.nodeType === 1) {
          var av = m.target.getAttribute(m.attributeName);
          if (av) m.target.setAttribute(m.attributeName, translateText(av));
        }
      });
      observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["placeholder", "title", "aria-label"] });
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["placeholder", "title", "aria-label"] });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
