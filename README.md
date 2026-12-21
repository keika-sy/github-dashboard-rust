# GitHub Dashboard Rust

Dashboard web untuk melihat profil, statistik, repositori, dan aktivitas
publik pengguna GitHub mana pun — dibangun dengan Rust (Axum + Tokio) dan
antarmuka Dark Liquid Glass yang responsif sampai lebar layar ponsel.

Server mengambil data dari GitHub REST API, mengagregasi statistik di sisi
server, menyimpannya di cache in-memory, lalu menyajikannya sebagai JSON ke
frontend statis yang tertanam langsung di dalam binary. Tidak ada database
dan tidak ada build step frontend: satu binary, langsung jalan.

## Fitur

- **Profil pengguna** — avatar, nama, bio, lokasi, perusahaan, dan tautan
  profil GitHub.
- **Statistik agregat** — total repositori, bintang, fork, watcher, dan
  open issue, plus pemisahan repositori original / fork / archived.
- **Distribusi bahasa** — bahasa pemrograman teratas berdasarkan jumlah
  repositori dan bintang, ditampilkan sebagai bar proporsional.
- **Daftar repositori** — kartu repo dengan deskripsi, bahasa, bintang,
  fork, open issue, badge fork/archived/private, pencarian sisi klien, dan
  pengurutan (terbaru diperbarui, bintang, fork, nama).
- **Aktivitas publik terbaru** — event publik terakhir pengguna.
- **Cache in-memory** dengan TTL yang dapat dikonfigurasi, sehingga
  permintaan berulang tidak membakar kuota rate limit GitHub API.
- **Token opsional** — berjalan tanpa token; dengan `GITHUB_TOKEN` batas
  rate limit GitHub API jauh lebih longgar. Token hanya dipakai di server
  dan tidak pernah dikirim ke browser.
- **Validasi username** sesuai aturan GitHub sebelum permintaan apa pun
  diteruskan ke API.
- **Error JSON konsisten** — semua kegagalan API memakai bentuk
  `{"error": {"code": "...", "message": "..."}}`.

### Baru di v0.3.3

Footer "Make by KeiAgent and Keya", legenda donut tidak patah baris
("14 repo" utuh), bar bahasa memakai warna resmi GitHub konsisten dengan
donut dan legenda.

### Baru di v0.3.2

Perbaikan campuran aset lama/baru dari cache service worker (terlihat di HP:
select native + tombol dialog tampil dobel, CSS lama): aset shell berversi
(`?v=`), navigasi network-first, select native disembunyikan inline oleh JS,
ikon jam aktivitas tidak lagi ikut gaya lingkaran ikon utama.

### Baru di v0.3.1

Perbaikan 7 temuan QA browser: aktivitas urut kronologis (API events GitHub
tidak menjamin urutan), label "Push terakhir" konsisten kartu/modal, pesan
tidak dobel (status inline hanya untuk loading, konfirmasi via toast),
toolbar nonaktif + statistik empty-state saat user error, statistik modal
berjarak, warna bahasa resmi GitHub di donut + modal, persen bahasa kecil
tampil "<0,1%", trofi banding issue terbuka untuk yang lebih sedikit,
saran pencarian memin user saat ini, chip "Data per" untuk waktu cache.

### Baru di v0.3

Dialog + toast: dropdown native (warna aksen, urutan repo, filter aktivitas)
diganti dialog bottom-sheet bertema Dark Liquid Glass di ponsel dan dialog
tengah di desktop — pilihan aktif bercentang, bisa ditutup via geser ke
bawah, tap luar, tombol ✕, atau Esc, navigasi panah keyboard. Toast
konfirmasi melayang untuk pin (dengan tombol Urungkan), salin, bagikan,
ekspor, banding, install, dan perubahan koneksi — bisa digeser untuk
membuang, jeda saat disentuh, dengan bar progres. Dialog detail repo jadi
bottom-sheet di ponsel dengan handle geser dan jebakan fokus.

### Baru di v0.2.1

Audit mobile (320–844px) dan perbaikan 11 temuan: tombol banding tidak lagi
kepotong di layar sempit, toolbar rapi di 320px, ikon PWA PNG 192/512 +
tombol install + safe-area, dropdown saran pekat, semua pesan error bahasa
Indonesia, target sentuh ≥44px, service worker stale-while-revalidate
(tidak terjebak aset lama, API tidak di-cache), kartu banding berdampingan
di ponsel.

### Baru di v0.2

- **Grafik kontribusi** — heatmap kalender kontribusi setahun terakhir
  beserta totalnya, diambil dari grafik publik GitHub (tanpa token).
- **Pin repo favorit** — sematkan repositori pilihan di panel khusus;
  pilihan tersimpan di browser (`localStorage`).
- **Mode banding dua user** — dua profil berdampingan (repo, bintang,
  fork, followers, following, open issue, bahasa teratas) dengan penanda
  pemenang per metrik.
- **Donut bahasa** — grafik lingkaran distribusi bahasa (6 teratas +
  lainnya) dengan legenda persentase, melengkapi bar bahasa.
- **Filter + pola aktivitas** — saring aktivitas per jenis event
  (push/PR/issue/star/create/release/lainnya), plus pola hari aktif dan
  jam tersibuk (WIB).
- **Detail repo** — klik kartu repo untuk panel detail: rincian bahasa
  per byte, kontributor teratas, rilis terakhir, dan commit terbaru.
- **Pencarian user** — saran akun GitHub langsung saat mengetik username,
  lengkap dengan navigasi keyboard.
- **Bagikan & ekspor** — salin/bagikan tautan `?user=<nama>`, salin
  ringkasan teks profil + statistik, dan unduh data dashboard sebagai JSON.
- **Pilihan warna aksen** — mint, biru, violet, atau pink; tersimpan
  otomatis di browser.
- **PWA** — dapat di-install ke home screen ponsel; service worker
  men-cache shell aplikasi dan memakai network-first untuk `/api/`.

## Quick Start

Prasyarat: toolchain Rust edisi 2021 (stable terbaru disarankan).

```bash
git clone <url-repo-ini>
cd github-dashboard-rust
cargo run --release
```

Lalu buka <http://127.0.0.1:3000> di browser. Secara bawaan dashboard
memuat pengguna dari `GITHUB_USERNAME` (default `keika-sy`); username lain
bisa dicari lewat kolom pencarian di halaman.

Untuk pengembangan:

```bash
cargo run        # build debug + jalankan
cargo test       # unit test + contract test (tanpa jaringan)
```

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

## Lisensi

MIT.
