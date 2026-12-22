# API dan Konfigurasi

## Konfigurasi

Semua konfigurasi dibaca dari environment variable saat server mulai.
Lihat `.env.example` untuk templatnya.

| Variable          | Default     | Keterangan                                                                 |
| ----------------- | ----------- | -------------------------------------------------------------------------- |
| `HOST`            | `127.0.0.1` | Alamat bind server. Gunakan `0.0.0.0` untuk menerima koneksi dari luar.   |
| `PORT`            | `3000`      | Port server. Nilai tidak valid jatuh kembali ke `3000`.                    |
| `GITHUB_USERNAME` | `keika-sy`  | Username GitHub yang dimuat bila parameter `user` tidak diberikan.         |
| `GITHUB_TOKEN`    | _(kosong)_  | Token GitHub opsional (fine-grained PAT read-only cukup). Kosong = tanpa token. |
| `CACHE_TTL_SECS`  | `300`       | Umur cache dashboard per pengguna, dalam detik.                            |
| `RUST_LOG`        | _(kosong)_  | Filter log `tracing`, contoh `RUST_LOG=info`.                              |

Contoh:

```bash
HOST=0.0.0.0 PORT=8080 GITHUB_USERNAME=octocat cargo run --release
```

> Tanpa token, GitHub API membatasi 60 permintaan/jam per IP. Cache
> membantu, tetapi untuk pemakaian bersama disarankan mengisi
> `GITHUB_TOKEN`.

## API

Semua endpoint mengembalikan JSON, kecuali aset statis. Parameter `user`
bersifat opsional di endpoint data berbasis pengguna; bila dikosongkan
dipakai `GITHUB_USERNAME`. Parameter `q`, `owner`, dan `name` wajib diisi
pada endpoint yang memakainya.

| Method | Endpoint                    | Keterangan                                                                 |
| ------ | --------------------------- | -------------------------------------------------------------------------- |
| `GET`  | `/`                         | Halaman dashboard (`static/index.html`, tertanam di binary).               |
| `GET`  | `/style.css`                | Stylesheet dashboard.                                                      |
| `GET`  | `/app.js`                   | Script frontend dashboard.                                                 |
| `GET`  | `/features.js`              | Script v0.2: kontribusi, banding user, donut bahasa, filter aktivitas.     |
| `GET`  | `/repo-detail.js`           | Script v0.2: modal detail repo + saran pencarian user.                     |
| `GET`  | `/dialog-toast.js`          | Script v0.3: dialog bottom-sheet pengganti dropdown + toast.               |
| `GET`  | `/manifest.webmanifest`     | Manifest PWA (`application/manifest+json`).                                |
| `GET`  | `/sw.js`                    | Service worker PWA (shell stale-while-revalidate, `/api/` network-only).   |
| `GET`  | `/icon.svg`                 | Ikon PWA SVG.                                                              |
| `GET`  | `/icon-192.png`, `/icon-512.png` | Ikon PWA PNG untuk installability.                                    |
| `GET`  | `/apple-touch-icon.png`     | Ikon home screen iOS.                                                      |
| `GET`  | `/api/health`               | Status layanan: `{"status":"ok","service":"github-dashboard-rust","version":"..."}`. |
| `GET`  | `/api/dashboard?user=<nama>`| Payload gabungan: `profile`, `stats`, `repos`, `activity`, `generated_at`. Cache-first. |
| `GET`  | `/api/profile?user=<nama>`  | Profil publik pengguna GitHub.                                            |
| `GET`  | `/api/repos?user=<nama>`    | Repositori publik (maks. 300, terurut terbaru diperbarui).                 |
| `GET`  | `/api/activity?user=<nama>` | Aktivitas publik terbaru (maks. 30 event).                                 |
| `GET`  | `/api/contributions?user=<nama>` | Kalender kontribusi: `user`, `total`, `days[]` (`date`, `count`, `level`). |
| `GET`  | `/api/search/users?q=<kata>`| Pencarian user GitHub (maks. 8 hasil): `total_count`, `items[]`.           |
| `GET`  | `/api/repo?owner=<nama>&name=<repo>` | Detail repo: `repo`, `languages[]`, `contributors[]`, `latest_release`, `recent_commits[]`. |

Kode error yang mungkin dikembalikan:

| HTTP | `code`           | Arti                                                        |
| ---- | ---------------- | ----------------------------------------------------------- |
| 400  | `invalid_input`  | Username/nama repo/query tidak valid, atau parameter wajib kosong. |
| 404  | `not_found`      | Pengguna tidak ditemukan, atau route tidak dikenal.        |
| 429  | `rate_limited`   | Rate limit GitHub API tercapai; coba lagi nanti / pakai token. |
| 502  | `upstream_error` | GitHub API mengembalikan error lain atau tidak terjangkau.  |
| 500  | `internal_error` | Kesalahan internal server.                                  |

Contoh:

```bash
curl "http://127.0.0.1:3000/api/dashboard?user=octocat"
curl "http://127.0.0.1:3000/api/contributions?user=octocat"
curl "http://127.0.0.1:3000/api/search/users?q=octo"
curl "http://127.0.0.1:3000/api/repo?owner=octocat&name=Hello-World"
curl "http://127.0.0.1:3000/api/health"
```

## Arsitektur

Satu binary Rust; frontend statis ditanam ke binary dengan `include_str!`,
jadi deployment cukup menyalin satu file executable.

```text
src/
  main.rs     Entry point: baca config, bangun state, bind, graceful shutdown
  config.rs   Konfigurasi dari environment variable
  models.rs   Struct serde untuk profil, repo, aktivitas, statistik, dashboard
  github.rs   Klien GitHub REST API (reqwest + rustls) + validasi username
  cache.rs    Cache dashboard in-memory dengan TTL (RwLock<HashMap<...>>)
  stats.rs    Agregasi statistik dari daftar repositori (fungsi murni + unit test)
  error.rs    AppError -> respons JSON + status HTTP yang konsisten
  state.rs    AppState bersama (config, klien GitHub, cache)
  routes.rs   Router Axum: aset statis, /api/*, CORS, tracing
  models_extra.rs  Struct v0.2: kontribusi, pencarian user, detail repo
  github_extra.rs  Klien v0.2: kontribusi, search users, detail repo
  routes_extra.rs  Route v0.2: /api/contributions|search/users|repo, PWA
static/
  index.html  Markup dashboard (semantik, lang="id")
  style.css   Dark Liquid Glass, responsif, prefers-reduced-motion
  app.js      Fetch /api/dashboard, render, filter + sort, pin, ekspor, aksen
  features.js Kontribusi heatmap, banding user, donut bahasa, pola aktivitas
  repo-detail.js  Modal detail repo + saran pencarian user
  manifest.webmanifest / sw.js / icon.svg   Aset PWA
tests/
  api.rs      Contract test statis: ID elemen wajib + PWA + bentuk JSON GitHub
```

Alur permintaan `GET /api/dashboard`:

1. Username divalidasi, lalu cache diperiksa.
2. Bila cache kosong/kedaluwarsa, profil, repositori, dan aktivitas diambil
   dari GitHub API secara paralel.
3. `stats.rs` mengagregasi statistik; hasilnya disimpan ke cache dan
   dikembalikan sebagai satu payload JSON.

Stack: Rust 2021, Axum 0.8, Tokio, reqwest (rustls), serde/serde_json,
tower-http (CORS + tracing). Ikon antarmuka memakai Font Awesome 6.5.2
dari cdnjs.

## Docker

Image multi-stage: build dengan `rust:1-slim`, runtime
`debian:bookworm-slim` sebagai pengguna non-root. Di dalam container
server bind ke `0.0.0.0:3000`.

```bash
docker build -t github-dashboard-rust .
docker run --rm -p 3000:3000 github-dashboard-rust
```

Dengan konfigurasi:

```bash
docker run --rm -p 8080:3000 \
  -e GITHUB_USERNAME=octocat \
  -e GITHUB_TOKEN=<token-anda> \
  -e CACHE_TTL_SECS=600 \
  github-dashboard-rust
```

Lalu buka <http://127.0.0.1:8080>. Untuk mengganti port di dalam
container, set `-e PORT=<port>` dan sesuaikan pemetaan `-p`.

