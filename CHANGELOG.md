# Changelog

## v0.5.9

Footer menjadi "Made by KeiAgent and Keya".

## v0.5.8

Sisa mode English: empty state repo, ukuran repo, tanggal heatmap.

## v0.5.7

Mode English dibersihkan: empty state, tooltip, label aksesibilitas, dan format locale.

## v0.5.6

Perbaikan lanjutan empty state kontribusi: grid heatmap menjadi block saat kosong.

## v0.5.5

Perbaikan empty state kontribusi yang terkompresi di dalam grid heatmap.

## v0.5.4

Kartu repo: judul dan tombol pin sejajar satu baris.

## v0.5.3

Legenda bahasa di modal repo: titik warna, bar mini per bahasa, dan
persen rata kanan.

## v0.5.2

Navbar mobile: nama brand tampil lagi + chip versi dari health API.

## v0.5.1

Lapisan animasi (subagent): entrance stagger panel/kartu, hover lift
desktop, count-up statistik, heatmap/donut masuk viewport, skeleton
pulse. Menghormati prefers-reduced-motion.

## v0.5.0

Menu hamburger di mobile: Muat Ulang, warna aksen, dan bahasa pindah
ke bottom-sheet; pencarian tetap tampil. Desktop tidak berubah.

## v0.4.1

Perbaikan review mode English: kamus terjemahan satu lintasan berbatas
kata (tidak lagi merusak "repositori"), frasa bocor dilengkapi, format
persen/bulan mengikuti locale, bar bahasa modal bersegmen warna,
trofi banding Following dinetralkan.

## v0.4.0

Bahasa Inggris: pemilih bahasa Indonesia/English di nav, tersimpan di
browser. Deploy Vercel untuk frontend statis dengan rewrite API ke
backend Rust. Repo dibuat publik.

## v0.3.4

Konsistensi mobile dari screenshot HP: tombol toolbar sama tinggi,
profil di tengah, chip tanggal rapat, kolom aksen setinggi tombol
refresh.

## v0.3.3

Footer "Make by KeiAgent and Keya", legenda donut tidak patah baris
("14 repo" utuh), bar bahasa memakai warna resmi GitHub konsisten dengan
donut dan legenda.

## v0.3.2

Perbaikan campuran aset lama/baru dari cache service worker (terlihat di HP:
select native + tombol dialog tampil dobel, CSS lama): aset shell berversi
(`?v=`), navigasi network-first, select native disembunyikan inline oleh JS,
ikon jam aktivitas tidak lagi ikut gaya lingkaran ikon utama.

## v0.3.1

Perbaikan 7 temuan QA browser: aktivitas urut kronologis (API events GitHub
tidak menjamin urutan), label "Push terakhir" konsisten kartu/modal, pesan
tidak dobel (status inline hanya untuk loading, konfirmasi via toast),
toolbar nonaktif + statistik empty-state saat user error, statistik modal
berjarak, warna bahasa resmi GitHub di donut + modal, persen bahasa kecil
tampil "<0,1%", trofi banding issue terbuka untuk yang lebih sedikit,
saran pencarian memin user saat ini, chip "Data per" untuk waktu cache.

## v0.3

Dialog + toast: dropdown native (warna aksen, urutan repo, filter aktivitas)
diganti dialog bottom-sheet bertema Dark Liquid Glass di ponsel dan dialog
tengah di desktop — pilihan aktif bercentang, bisa ditutup via geser ke
bawah, tap luar, tombol ✕, atau Esc, navigasi panah keyboard. Toast
konfirmasi melayang untuk pin (dengan tombol Urungkan), salin, bagikan,
ekspor, banding, install, dan perubahan koneksi — bisa digeser untuk
membuang, jeda saat disentuh, dengan bar progres. Dialog detail repo jadi
bottom-sheet di ponsel dengan handle geser dan jebakan fokus.

## v0.2.1

Audit mobile (320–844px) dan perbaikan 11 temuan: tombol banding tidak lagi
kepotong di layar sempit, toolbar rapi di 320px, ikon PWA PNG 192/512 +
tombol install + safe-area, dropdown saran pekat, semua pesan error bahasa
Indonesia, target sentuh ≥44px, service worker stale-while-revalidate
(tidak terjebak aset lama, API tidak di-cache), kartu banding berdampingan
di ponsel.

## v0.2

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
