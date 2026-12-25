# PinjemDulu

**PinjemDulu** adalah aplikasi web sistem informasi peminjaman inventaris antar-OKI (Organisasi Kemahasiswaan Intra) di lingkungan Politeknik Negeri Malang (Polinema). Aplikasi ini memfasilitasi peminjam untuk mencari barang inventaris lintas organisasi, mengecek ketersediaan berbasis kuota harian, dan mengajukan peminjaman secara daring, sekaligus membantu Penanggung Jawab (PJ) Inventaris mengelola aset, transaksi peminjaman, pengembalian, serta keanggotaan di masing-masing OKI.

---

## Overview Aplikasi

PinjemDulu dirancang untuk menggantikan proses pencatatan peminjaman inventaris yang manual dan terpisah antar-organisasi menjadi satu alur terpusat:

- **Lintas OKI (Multi-OKI):** Peminjam dapat melihat katalog inventaris dari berbagai OKI dan memilih OKI aktif saat tergabung di lebih dari satu organisasi.
- **Pemisahan Peran yang Jelas:**
  - **Peminjam:** Menjelajahi katalog inventaris, memeriksa jadwal ketersediaan pada kalender kuota, mengajukan peminjaman tunggal maupun multi-barang lewat keranjang, memantau status pengajuan dan pengembalian, membaca tata tertib, serta mengajukan permohonan menjadi Penanggung Jawab (PJ).
  - **Penanggung Jawab (PJ) Inventaris:** Mengelola inventaris dan kategori milik OKI aktifnya, memproses persetujuan atau penolakan peminjaman, mencatat serah terima pengambilan barang beserta foto bukti, memverifikasi pengembalian beserta kondisi dan sanksi, meninjau pengajuan PJ baru, serta mengelola data pengguna dan permintaan reset password.

---

## Fitur Utama

### 1. Autentikasi, Profil & Multi-OKI
- Login berbasis NIM dan password dengan dukungan proteksi Cloudflare Turnstile pada lingkungan produksi.
- Pemindahan OKI aktif (`switch-oki`) bagi pengguna yang terdaftar di lebih dari satu OKI.
- Pembaruan profil mandiri (nama, nomor WhatsApp, dan ubah password) serta alur lupa password melalui permintaan reset ke PJ OKI.

### 2. Katalog Inventaris & Penjadwalan Berbasis Kuota
- Pencarian dan filter inventaris berdasarkan kategori, OKI pemilik, dan kondisi barang.
- Kalender ketersediaan barang berbasis **kuota unit per hari**:
  - Memperhitungkan hari pakai `[tgl_mulai, tgl_selesai]` serta hari buffer persiapan (`H-1`) dan pengecekan (`H+1`).
  - Peminjaman yang berstatus **Terlambat** otomatis menahan kuota barang hingga pengembalian diselesaikan.

### 3. Peminjaman Tunggal & Keranjang Multi-Barang
- Pengajuan peminjaman langsung dari halaman detail barang maupun beberapa barang sekaligus melalui **Keranjang** (untuk rentang tanggal dan keperluan yang sama).
- State keranjang terikat pada akun dan OKI aktif agar pengajuan tetap konsisten saat pengguna berganti akun atau berpindah OKI.

### 4. Pengelolaan Peminjaman, Pengambilan & Pengembalian
- Alur status peminjaman terstruktur: **Diajukan** → **Disetujui / Ditolak** → **Dipinjam** (saat barang diambil dengan bukti foto & tanggal pengambilan) → **Menunggu Konfirmasi Pengembalian** → **Dikembalikan / Selesai** (atau **Terlambat** bila melewati tenggat).
- Verifikasi pengembalian oleh PJ mencakup tanggal kembali, kondisi barang (`Baik` / `Rusak`), foto kondisi barang, serta catatan sanksi bila diperlukan.
- Pengajuan ulang pengembalian oleh peminjam apabila pengembalian sebelumnya ditolak oleh PJ.

### 5. Pengajuan PJ & Pengelolaan Pengguna
- Peminjam dapat mengajukan diri menjadi PJ dengan mengunggah surat rekomendasi/SK (JPG, PNG, atau PDF) yang dapat ditinjau oleh PJ OKI terkait.
- PJ dapat menambah atau memperbarui data pengguna, mengaktifkan/menonaktifkan status pengguna, serta memproses permintaan reset password hingga pengiriman tautan melalui WhatsApp.

### 6. Pratinjau Media & Unggah Berkas Drag-and-Drop
- Area unggah mendukung *drag-and-drop* dan pemilihan berkas langsung pada form inventaris, pengajuan PJ, pengambilan barang, serta pengembalian.
- Pratinjau gambar dan dokumen PDF terintegrasi langsung di dalam modal detail maupun setelah memilih berkas.
- Berkas privat (surat pengajuan PJ, foto pengambilan, foto kondisi pengembalian) dilindungi aksesnya menggunakan *signed URL* sementara.

---

## Arsitektur & Tech Stack

| Lapisan | Teknologi & Pendekatan |
| --- | --- |
| **Frontend (`FE/`)** | Vanilla JavaScript (ES Modules, SPA hash router), HTML5, Tailwind CSS v3.4, `node:test` |
| **Backend (`BE/`)** | PHP 8.1+ native (single router, PDO), token autentikasi HS256, Cloudflare Turnstile (opsional), Docker (`php:8.2-apache`) |
| **Database (`BE/database/`)** | PostgreSQL (Supabase) — aturan bisnis inti, *view*, dan *stored procedure* berada di database |
| **Storage** | Lokal (`BE/storage/uploads`) atau Supabase Storage (bucket publik & privat dengan batch signed URL) |

---

## Struktur Repository

```text
pinjemdulu/
├── README.md                  # Dokumentasi utama repository
├── BE/                        # Backend PHP native & skema database PostgreSQL
│   ├── Dockerfile             # Konfigurasi container PHP 8.2 + Apache
│   ├── README.md              # Panduan setup backend
│   ├── .env.example           # Contoh konfigurasi environment backend
│   ├── docs/API.md            # Kontrak endpoint REST API
│   ├── database/              # Skema final & skrip migrasi PostgreSQL (01..10)
│   ├── public/                # Entry point tunggal router (index.php) & .htaccess
│   └── src/                   # Bootstrap, DB helper, auth, storage, routes, & handlers
└── FE/                        # Frontend SPA (Vanilla JS + Tailwind CSS)
    ├── index.html             # Shell aplikasi utama
    ├── env.js                 # Konfigurasi runtime FE (API_BASE_URL, ENABLE_MOCK)
    ├── package.json           # Skrip build CSS & test otomatis
    ├── README.md              # Panduan pengembangan frontend
    ├── css/                   # Token warna, input Tailwind, dan hasil build app.css
    ├── js/
    │   ├── lib/               # Logika bisnis murni, validasi, route guard, & navigasi
    │   ├── state/             # Manajemen sesi, localStorage/sessionStorage, & keranjang
    │   ├── services/          # Integrasi API backend & dukungan mode mock
    │   ├── ui/                # Komponen UI bersama (modal, kalender, dropzone, media preview)
    │   └── pages/             # Modul halaman SPA (render & mount)
    └── tests/                 # Unit test otomatis berbasis node:test
```

Dokumentasi lanjutan per bagian dapat dilihat di:
- Backend: [`BE/README.md`](BE/README.md) dan [`BE/docs/API.md`](BE/docs/API.md)
- Frontend: [`FE/README.md`](FE/README.md)

---

## Menjalankan Aplikasi Secara Lokal

### Prasyarat
- **PHP 8.1+** dengan ekstensi `pdo_pgsql`, `curl`, `fileinfo`, dan `mbstring`
- **Node.js & npm** (untuk build CSS Tailwind dan menjalankan test frontend)
- **PostgreSQL / Supabase**

### 1. Setup Database & Backend (`BE/`)
1. Jalankan [`BE/database/01_skema_final.sql`](BE/database/01_skema_final.sql) pada database PostgreSQL/Supabase kosong (opsional: jalankan `02_pengujian.sql` untuk data uji awal).
2. Jika memakai `STORAGE_DRIVER=supabase`, siapkan bucket `pinjemdulu-publik` (publik) dan `pinjemdulu-privat` (privat).
3. Salin konfigurasi environment dan isi kredensial database serta `TOKEN_SECRET`:
   ```bash
   cd BE
   cp .env.example .env
   ```
   Untuk membuat `TOKEN_SECRET`:
   ```bash
   php -r "echo bin2hex(random_bytes(32));"
   ```
4. Jalankan server backend lokal:
   ```bash
   php -S localhost:8000 -t public public/index.php
   ```
5. Pastikan backend aktif dengan mengakses `http://localhost:8000/api/health`.

### 2. Setup & Menjalankan Frontend (`FE/`)
1. Masuk ke folder `FE`, pasang dependensi, bangun CSS, dan jalankan unit test:
   ```bash
   cd FE
   npm ci
   npm run build:css
   npm test
   ```
2. Sesuaikan konfigurasi [`FE/env.js`](FE/env.js):
   - Arahkan `API_BASE_URL` ke alamat backend (mis. `http://localhost:8000` untuk lokal) dengan `ENABLE_MOCK: false` untuk terhubung ke backend nyata, atau `ENABLE_MOCK: true` untuk mode simulasi tanpa backend.
3. Sajikan folder `FE/` melalui server statis (misalnya Live Server di VS Code atau `npx -y serve . -l 5173`), karena modul ES tidak dapat dijalankan langsung melalui protokol `file://`.

---

## Tim Pengembang

| Nama | Role |
| --- | --- |
| **Radian Rafie A.** | Project Manager (PM) & Frontend Developer (FE) |
| **Yahya Agusta R.** | Sekretaris & Frontend Developer (FE) |
| **Firstyara Putri H.** | QA, Analis & Desainer UI/UX |
| **Muhammad Rifqi Abdurrahman** | Backend Developer (BE) |
| **Ahmad Raffie Athaya H.** | Backend Developer (BE) |
