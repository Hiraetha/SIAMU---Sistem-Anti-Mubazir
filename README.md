# SIAMU — Sistem Anti-Mubazir

**Agen AI Perencana Menu, Kalkulator HPP Deterministik, dan Manajemen Stok Anti-Limbah untuk Warung Makan Indonesia.**

SIAMU membantu pemilik dan staf warung makan mengubah catatan stok harian serta foto nota belanja menjadi rencana menu prioritas **FEFO (*First-Expired, First-Out*)**, perhitungan HPP dan margin yang akurat, perbandingan harga supplier, hingga evaluasi harian adaptif — dengan kendali penuh di tangan pemilik melalui **3 Gerbang Persetujuan (*Human-in-the-Loop / HITL*)**.

---

## 1. Key Features

- **Landing Page (`/`)**: Pengenalan alur kerja SIAMU dengan desain modern minimalis *Spring-Mint* dan transisi halus yang ramah aksesibilitas (`prefers-reduced-motion`).
- **Dashboard 3 Kolom Sejajar (`/dashboard`)**:
  - **Kolom 01 — Stok & Anti-Limbah**: Daftar stok dengan pencarian nama bahan, filter prioritas FEFO (bahan kritis <= 24 jam), dan paginasi rapi.
  - **Kolom 02 — Kalkulator Resep & HPP Deterministik**: Pengaturan porsi, target margin, rincian biaya bahan, HPP per porsi, dan saran harga jual secara *real-time*.
  - **Kolom 03 — 3 Gerbang Approval Pemilik (HITL)**:
    1. **Gerbang 1 (PO Supplier)**: Perbandingan total belanja + ongkir antar supplier sebelum pemesanan.
    2. **Gerbang 2 (Harga Jual)**: Persetujuan perubahan harga jual menu beserta dampak margin.
    3. **Gerbang 3 (Publikasi Menu)**: Persetujuan siaran menu harian ke WhatsApp / Instagram Story & halaman Menu Publik.
  - **Panduan Interaktif (`? Cara Pakai`)**: Checklist 4 langkah penggunaan langsung di dalam dashboard.
- **Agen AI Dapur (`AgentRunnerModal`)**:
  - **Rencana Harian & Alur Tanya Pemilik**: Menjalankan perencanaan berbasis stok kritis, mendukung sesi tanya-jawab interaktif (`status: menunggu_jawaban`) dengan 7 tipe input, menampilkan ringkasan HPP/margin, draf resep, foto referensi, serta tombol **Terima & Terapkan Rencana** langsung ke Menu Harian.
  - **Ide Resep AI**: Menghasilkan ide resep baru dari stok prioritas FEFO lengkap dengan estimasi HPP, saran harga jual, langkah memasak, dan opsi simpan ke Master Menu.
  - **Riset Web**: Riset pasar, pesaing, atau tren resep beserta ringkasan dan tautan sumber.
- **Scan & Impor Stok Multi-Sumber (`NotaImportModal`)**:
  - **Foto Nota (OCR)**: Kotak *drag-and-drop* / pilih foto (JPG, PNG, WebP maks 10 MB) dengan pratinjau.
  - **Teks Nota**: Ekstraksi catatan belanja pasar langsung ke tabel staging.
  - **Excel (`.xlsx`) & CSV (FR-CSV-01 s.d. 04)**: Unduh templat tabel berwarna *Spring-Mint* (`.xlsx` via `exceljs`) atau `.csv` kosong, unggah kembali (maks 2 MB, tanpa LLM), validasi per baris di tabel staging, dan konfirmasi ke batch FEFO.
  - **Input Manual**: Pencatatan langsung dengan pencocokan otomatis satuan dasar Master Bahan.
- **Evaluasi Harian Adaptif (`/evaluasi`)**:
  - Kuesioner adaptif hingga 2 ronde dengan 7 tipe komponen input (`PILIHAN_TUNGGAL`, `PILIHAN_GANDA`, `ANGKA`, `YA_TIDAK`, `WAKTU`, `SKALA`, `TEKS_PENDEK`), simpan draf otomatis, opsi *Tidak tahu / Lewati*, koneksi SSE live + *auto-polling fallback*, pemilih kandidat rencana Agen AI, input catatan keluhan pemilik, kartu **Saran Penyesuaian Besok** (porsi & harga), serta **Riwayat Evaluasi**.
- **Operasional, Master Data & Audit (`/operasional`)**:
  - Manajemen stok & mutasi FEFO, Menu Harian & pencatatan realisasi penjualan, kalkulasi restock & siklus PO Supplier, Master Bahan/Menu/Resep/Supplier, **Panduan Masak AI** & **Foto Menu AI** (*async polling* + muat gambar terproteksi JWT), Pengaturan Warung, Manajemen Pengguna, dan verifikasi **Audit Trail**.
- **Menu Publik Hari Ini (`/menu-hari-ini`)**:
  - Tampilan menu siap bagikan yang tersinkronisasi dengan keputusan Gerbang 2 & 3, dilengkapi tombol **Salin Teks WA** dan **Bagikan ke WhatsApp (`wa.me`)**.

---

## 2. Tech Stack

| Kategori | Teknologi |
| --- | --- |
| **Frontend Framework** | React 19, TypeScript 5.8, Vite 6 |
| **Styling & Design System** | Tailwind CSS v4 (`@tailwindcss/vite`), Fontsource (`Titillium Web` & `Inter`) |
| **Routing & State / Data Fetching** | React Router DOM v7, TanStack React Query v5 (`@tanstack/react-query`) |
| **UI & Animasi** | Phosphor Icons (`@phosphor-icons/react`), Motion (`motion/react`) |
| **Excel / Spreadsheet** | ExcelJS (`exceljs`, *lazy-loaded* chunk terpisah untuk templat `.xlsx` berwarna & parser) |
| **API & Real-Time** | REST API (`fetch` + JWT Bearer + auto-refresh 401 + `Idempotency-Key` + `If-Match`), Server-Sent Events (SSE) |
| **Testing** | Node.js built-in test runner (`node --test`) |

---

## 3. System Prerequisites

Pastikan perangkat Anda telah terpasang:

- **Node.js** versi **20.x LTS** atau lebih baru (disarankan untuk Vite 6 & `node --test`)
- **npm** versi **10.x** atau lebih baru
- **Git** untuk kloning repositori
- **Browser modern** (Google Chrome, Microsoft Edge, Mozilla Firefox, atau Safari terbaru)

---

## 4. Environment Variables

Salin berkas `.env.example` menjadi `.env` di root proyek:

```bash
cp .env.example .env
```

Daftar variabel lingkungan yang digunakan:

| Variabel | Wajib | Default / Contoh | Keterangan |
| --- | --- | --- | --- |
| `VITE_API_URL` | Opsional | `https://siamu-api.yushaanet.web.id/api/v1` | Base URL backend API SIAMU (tanpa *trailing slash*). Untuk backend lokal dapat diubah ke `http://localhost:3000/api/v1`. |

---

## 5. Getting Started

1. **Clone repositori**
   ```bash
   git clone https://github.com/Hiraetha/SIAMU---Sistem-Anti-Mubazir.git
   cd SIAMU---Sistem-Anti-Mubazir
   ```

2. **Pasang dependensi**
   ```bash
   npm install
   ```

3. **Konfigurasi variabel lingkungan**
   ```bash
   cp .env.example .env
   ```
   *(Opsional)* Sesuaikan `VITE_API_URL` pada `.env` jika ingin mengarah ke server backend lokal.

4. **Jalankan server pengembangan lokal**
   ```bash
   npm run dev
   ```
   Buka aplikasi di browser pada `http://localhost:5173`.

5. **Jalankan unit test & pemeriksaan tipe**
   ```bash
   node --test tests/*.test.mjs
   npx tsc -b
   ```

6. **Build produksi & pratinjau**
   ```bash
   npm run build
   npm run preview
   ```

---

## 6. Usage Example

### Skenario A: Uji Cepat Tanpa Login (Mode Demo)
1. Buka `http://localhost:5173/` lalu klik tombol menuju **Dashboard (`/dashboard`)**.
2. Aplikasi otomatis memuat data seed *Warung Makan Ibu Sari* (18 bahan baku, 12 resep HPP deterministik, 3 supplier lokal).
3. Cari bahan kritis di **Kolom 01**, ubah porsi & margin di **Kolom 02** untuk melihat HPP dan saran harga jual berubah seketika, lalu setujui **3 Gerbang Approval** di **Kolom 03**.
4. Klik **`Menu ▾` -> `Menu Publik`** (`/menu-hari-ini`) untuk melihat hasil publikasi dan menyalin teks broadcast WhatsApp.

### Skenario B: Alur Lengkap Pemilik (Live API)
1. Masuk melalui `/login` menggunakan akun **Pemilik** (lihat bagian *Demo Credentials*).
2. **Impor Stok**: Klik **Scan & Impor Nota** di header Dashboard -> unggah foto nota, tempel teks nota, atau unduh **Templat Excel (`.xlsx`)** lalu unggah kembali -> periksa baris staging -> klik **Konfirmasi Masuk Batch FEFO**.
3. **Jalankan Agen AI**: Klik **Agen AI** -> pilih **Rencana Harian** (jawab pertanyaan agen jika diminta) atau **Ide Resep AI** -> tinjau HPP & saran harga -> klik **Terima & Terapkan Rencana**.
4. **Approval & Operasional**: Tinjau antrean persetujuan di **Kolom 03** Dashboard, atau kelola master menu (termasuk **Buat Panduan Masak** & **Buat Foto Menu AI**) di `/operasional`.
5. **Evaluasi Tutup Hari**: Buka **`Menu ▾` -> `Evaluasi`** (`/evaluasi`), pilih tanggal atau rencana Agen AI, isi catatan pemilik (opsional), lalu klik **Mulai Evaluasi Harian** untuk menjawab kuesioner singkat dan mendapatkan **Saran Penyesuaian Besok**.

---

## 7. Demo Credentials

Aplikasi dapat dicoba langsung **tanpa login** (Mode Demo lokal), atau menggunakan akun *seeded* Live API berikut untuk pengujian juri:

| Peran | Email | Password | Hak Akses |
| --- | --- | --- | --- |
| **Pemilik (`pemilik`)** | `pemilik@siamu.id` | `siamu!Database` | Akses penuh: Master Data, Agen AI, Evaluasi Harian, dan **persetujuan 3 Gerbang HITL**. |
| **Staf (`staf`)** | `staf@siamu.id` | `siamu!Database` | Operasional harian: impor stok, mutasi stok FEFO, dan pencatatan realisasi penjualan. |
| **Mode Demo (Tanpa Login)** | *Tidak perlu login* | *Tidak perlu login* | Langsung buka `/dashboard` untuk simulasi lokal interaktif seluruh alur utama. |

> **Catatan Registrasi (`/register`):** Sesuai aturan keamanan backend SIAMU, pendaftaran akun baru setelah Pemilik pertama terdaftar akan otomatis mendapatkan peran **`staf`**. Gunakan akun **Pemilik** di atas untuk menguji fitur khusus Pemilik.

---

## 8. License & Acknowledgments

### License
Proyek ini dikembangkan untuk kompetisi **Software Development — Tech League GDGoC IPB** dan dilisensikan di bawah **MIT License**.

### Acknowledgments
- **GDGoC IPB (Google Developer Groups on Campus IPB)** atas penyelenggaraan dan *Guidebook Software Development Tech League*.
- Komunitas *open-source* di balik **React**, **Vite**, **Tailwind CSS**, **TanStack Query**, **Phosphor Icons**, **Motion**, dan **ExcelJS**.
- Seluruh tim pengembang **SIAMU — Sistem Anti-Mubazir** (Frontend & Backend) serta para pelaku UMKM warung makan Indonesia yang menjadi inspirasi solusi anti-limbah ini.
