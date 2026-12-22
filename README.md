<div align="center">

<img src="static/icon.svg" width="96" alt="GitHub Dashboard Rust">

# GitHub Dashboard Rust

Dasbor profil GitHub satu halaman, ditulis dengan Rust.

[![Rust](https://img.shields.io/badge/Rust-2021-orange?logo=rust&logoColor=white)](https://www.rust-lang.org/)
[![Versi](https://img.shields.io/badge/versi-0.5.3-6ee7b7)](CHANGELOG.md)
[![Lisensi](https://img.shields.io/badge/lisensi-MIT-blue)](LICENSE)

[Fitur](#fitur) · [Mulai Cepat](#mulai-cepat) · [API](docs/api.md) · [Changelog](CHANGELOG.md)

</div>

## Ringkasan

Aplikasi web kecil untuk melihat profil GitHub siapa pun dalam satu
tampilan: statistik, kontribusi setahun, bahasa pemrograman, repositori,
dan aktivitas terbaru. Backend-nya satu binary Rust (Axum + reqwest) yang
mengambil data dari GitHub REST API, menyimpannya di cache, lalu menyajikan
antarmuka Dark Liquid Glass yang tertanam langsung di binary. Tanpa
database, tanpa build frontend terpisah.

Tampilannya dirancang untuk HP lebih dulu. Semua kontrol pilihan memakai
dialog bottom-sheet, setiap aksi dikonfirmasi toast, dan aplikasinya bisa
di-install sebagai PWA.

## Fitur

**Profil dan statistik**

- Kartu profil, pengikut, mengikuti, gist, dan tanggal bergabung
- Total repositori, bintang, fork, issue terbuka, dan pengamat
- Heatmap kontribusi setahun dengan tooltip per hari
- Donut bahasa pemrograman dengan warna resmi GitHub

**Repositori**

- Cari dan urutkan repositori (terbaru, bintang, fork, nama)
- Sematkan repositori favorit, tersimpan di browser
- Detail repositori: bahasa, kontributor, rilis terakhir, commit terbaru
- Bagikan, salin ringkasan, atau ekspor data sebagai JSON

**Aktivitas dan perbandingan**

- Aktivitas publik terbaru, urut kronologis, bisa disaring per kategori
- Pola aktivitas per hari dan jam tersibuk (WIB)
- Bandingkan dua pengguna berdampingan, metrik unggul ditandai trofi
- Saran pencarian username saat mengetik

**Antarmuka**

- Dark Liquid Glass: panel kaca gelap, radius besar, pill melayang
- Empat warna aksen: Mint, Biru, Violet, Pink
- Dialog bottom-sheet dan toast, tanpa dropdown native
- PWA installable dengan ikon 192/512 dan mode offline untuk shell

## Mulai Cepat

```bash
cargo run --release
# buka http://127.0.0.1:3000
```

Pengguna bawaan, host, port, cache, dan token GitHub opsional diatur lewat
environment variable. Rinciannya ada di [docs/api.md](docs/api.md).

## API

Semua data juga tersedia sebagai JSON, misalnya
`GET /api/dashboard?user=keika-sy`. Daftar endpoint lengkap, bentuk
respons, dan kode error ada di [docs/api.md](docs/api.md).

## Status

Versi 0.5.3, dipakai harian oleh pemiliknya dan di-deploy sebagai service
systemd di balik Cloudflare Tunnel. Data yang ditampilkan adalah data
publik GitHub; tanpa token, permintaan tunduk pada rate limit GitHub dan
dibantu cache lima menit. Riwayat perubahan ada di
[CHANGELOG.md](CHANGELOG.md).

## Lisensi

[MIT](LICENSE)

<div align="center">

Make by KeiAgent and Keya

</div>
