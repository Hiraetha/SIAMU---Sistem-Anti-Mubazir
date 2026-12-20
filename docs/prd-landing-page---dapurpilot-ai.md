# PRD: Landing Page — DapurPilot AI (`/`)

**Versi:** 1.0\
**Target:** Tech League GDGoC IPB 2026 — Software Development\
**Prinsip Utama:** *Zero-Friction Entry* (1 layar *above-the-fold*, tanpa scroll panjang, siap diuji juri & voter dalam hitungan detik).

---

## 1. Tujuan Produk & Konteks

Landing page (`/`) berfungsi sebagai **pintu gerbang tunggal yang ringkas** bagi dua audiens utama:

1. **Juri Preliminary:** Membutuhkan akses langsung ke workspace aplikasi tanpa hambatan registrasi/login (*smoke test friendly*).
2. **Voter & Juri Poster (via QR Code):** Membutuhkan pemahaman instan dalam < 5 detik mengenai nilai produk dan akses cepat ke hasil akhir publikasi menu.

## 2. Batasan & Ruang Lingkup (*Scope*)

* **In-Scope:**
  * 1 halaman *single-viewport* (setinggi `100dvh` / `100vh` di desktop, muat tanpa scroll panjang).
  * Menampilkan **4 elemen konten inti saja** sesuai spesifikasi di bawah.
  * Integrasi langsung ke rute `/dashboard` (dengan data seed siap uji) dan `/menu-hari-ini` (halaman menu publik tanpa login).
* **Out-of-Scope:**
  * Tidak ada *footer* panjang, bagian FAQ, testimoni, tabel harga, atau formulir registrasi/login.
  * Tidak ada animasi berat yang menghambat waktu muat (*First Contentful Paint*).
  * **Gaya Visual / Desain:** Spesifikasi visual (palet warna, font, komponen UI, spasi, border radius, bayangan) **wajib merujuk penuh pada file `DESIGN.md`**.

---

## 3. Spesifikasi 4 Elemen Utama

### Elemen 1: Judul & 1 Kalimat Nilai Utama (*Value Proposition*)

* **Tujuan:** Menyampaikan identitas produk dan masalah yang diselesaikan dalam satu kali baca.
* **Konten Wajib:**
  * **Headline (H1):** `DapurPilot AI` (atau sesuai ketentuan brand di `DESIGN.md`).
  * **Sub-headline (1 Kalimat):** *"Agen AI Menu, HPP, dan Stok Anti-Limbah untuk Warung Makan dengan Kendali Penuh Pemilik."*
* **Persyaratan:**
  * Dilarang menambahkan paragraf penjelasan tambahan di bawah kalimat utama.

### Elemen 2: Ringkasan 3 Langkah Visual (*3-Step Horizontal/Flow*)

* **Tujuan:** Menjelaskan arsitektur kerja *agentic* dan prinsip *Human-in-the-Loop* (HITL) secara ringkas tanpa jargon teknis berlebih.
* **Konten Wajib (berurutan 1 → 2 → 3):**
  1. **Input Stok / Foto Nota** *(Manual, unggah CSV, atau scan foto nota belanja)*
  2. **Agen Susun Menu, Hitung HPP & Bandingkan Supplier** *(Kalkulasi deterministik, bukan tebakan LLM)*
  3. **Pemilik Approve di 3 Gerbang HITL** *(PO Supplier, Perubahan Harga Jual, & Publikasi Menu WA/Story)*
* **Persyaratan:**
  * Ditampilkan secara horizontal (3 kolom/langkah berurutan dengan indikator panah/progres) pada layar desktop, dan menumpuk ringkas pada layar ponsel tanpa membuat tinggi halaman melebihi batas nyaman.
  * Gaya ikon, kartu, dan garis penghubung mengikuti `DESIGN.md`.

### Elemen 3: Tombol Utama (*Primary CTA*)

* **Tujuan:** Mengarahkan juri langsung masuk ke mode demo interaktif tanpa hambatan autentikasi.
* **Label Teks:** `Masuk Demo Langsung (Tanpa Login)`
* **Tampilan:** Besar, paling mencolok secara hierarki visual (gaya tombol primer merujuk ke `DESIGN.md`).
* **Perilaku & Aksi:**
  * 1x klik langsung mengarahkan pengguna ke rute `/dashboard`.
  * State awal di `/dashboard` harus sudah terisi **data seed warung makan siap uji** (sesuai blueprint: *Warung Makan Ibu Sari* berisi 18 bahan dengan variasi tanggal kedaluwarsa, 12 resep, dan 3 supplier).
  * Tidak memunculkan *modal* login, *pop-up* konfirmasi, atau permintaan email/password.

### Elemen 4: Tombol Sekunder (*Secondary CTA*)

* **Tujuan:** Memungkinkan voter dan juri melihat hasil akhir nyata (halaman publik warung) dengan satu klik.
* **Label Teks:** `Lihat Contoh Menu Publik Hari Ini`
* **Tampilan:** Sekunder (hierarki di bawah tombol utama, merujuk ke `DESIGN.md`).
* **Perilaku & Aksi:**
  * 1x klik langsung membuka rute `/menu-hari-ini` tanpa login.
  * Menampilkan contoh publikasi **Menu Spesial Anti-Limbah Hari Ini** lengkap dengan opsi *Salin Teks WA / Bagikan ke WhatsApp (`wa.me`)*.

---

## 4. Kebutuhan Fungsional & Teknis

| ID | Kebutuhan | Detail Teknis |
| :--- | :--- | :--- |
| **LP-01** | **Above-the-Fold 1 Layar** | Pada resolusi desktop standar (`1280×720`, `1440×900`) maupun laptop kecil, seluruh 4 elemen wajib terlihat utuh di layar pertama tanpa perlu melakukan *scroll* vertikal. |
| **LP-02** | **Responsif Mobile (QR Friendly)** | Karena tautan ini juga akan diakses juri/voter lewat pemindaian QR Code Poster dari HP, tata letak pada layar mobile (`≤ 768px`) tetap rapi, teks terbaca jelas, dan tombol memenuhi lebar layar (*full-width* / mudah ditekan jempol). |
| **LP-03** | **Prefetch / Navigasi Cepat** | Rute `/dashboard` dan `/menu-hari-ini` menggunakan navigasi sisi klien (React Router) tanpa *full page reload*. Saat halaman `/` dimuat, tidak perlu menunggu pemanggilan API berat ke backend/LLM agar *initial load* instan. |
| **LP-04** | **Kepatuhan Bahasa & Data** | 100% menggunakan Bahasa Indonesia sesuai SRS. Tidak ada *placeholder* (*lorem ipsum*) atau tautan mati. |

---

## 5. Kriteria Penerimaan (*Acceptance Criteria*)

* **AC-LP-01:** Saat membuka URL utama (`/`) di browser desktop (`1440×900` dan `1280×720`) mode incognito, ke-4 elemen (Judul & sub-judul, 3 langkah visual, tombol utama, tombol sekunder) terlihat penuh dalam 1 layar tanpa muncul *scrollbar* vertikal.
* **AC-LP-02:** Mengklik **Masuk Demo Langsung (Tanpa Login)** langsung membawa pengguna ke `/dashboard` dan menampilkan data seed warung makan (bahan hampir kedaluwarsa, stok menipis, dll.) tanpa prompt login.
* **AC-LP-03:** Mengklik **Lihat Contoh Menu Publik Hari Ini** langsung membawa pengguna ke `/menu-hari-ini` dan menampilkan hasil akhir publikasi menu harian tanpa prompt login.
* **AC-LP-04:** Seluruh warna, font, ukuran tombol, jarak antar elemen, dan komponen UI telah mengacu pada spesifikasi `DESIGN.md`.

---

## 6. Panduan Singkat untuk Agentic Coding Tool

Saat mengimplementasikan halaman `/` dari PRD ini:

1. Baca dan patuhi seluruh token desain, tipografi, dan gaya komponen di **`DESIGN.md`**.
2. Gunakan **React + TypeScript + Tailwind CSS** (dan komponen UI yang sudah ada di proyek).
3. Pastikan wrapper utama menggunakan `min-h-[100dvh] lg:h-[100dvh] lg:overflow-hidden` dengan penataan ruang vertikal yang seimbang (*flex/grid center*) agar benar-benar pas 1 layar di desktop.
4. **Jangan menambahkan elemen ekstra** di luar 4 elemen yang ditentukan (no navbar links berlebihan, no footer panjang, no login form).