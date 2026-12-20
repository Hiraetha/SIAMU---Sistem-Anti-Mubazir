# SIAMU — Sistem Anti-Mubazir

Asisten AI untuk pemilik warung makan yang mengubah data stok dan foto nota belanja menjadi rekomendasi menu harian anti-limbah, hitungan HPP deterministik, dan perbandingan harga supplier dengan kendali penuh pemilik melalui **3 Gerbang Persetujuan (Human-in-the-Loop)**.

## Fitur Utama

- **Landing Page (`/`)**: Menampilkan 4 elemen inti di layar pertama (*above-the-fold*) dan showcase parallax scrolling mengikuti panduan visual `DESIGN.md`.
- **Demo Dashboard Interaktif (`/dashboard`)**: Langsung siap uji tanpa login dengan data seed *Warung Makan Ibu Sari* (18 bahan baku, 12 resep HPP deterministik, 3 supplier lokal) dan 3 Gerbang Approval:
  1. **Gerbang 1**: Persetujuan PO Supplier (perbandingan 3 supplier + ongkir)
  2. **Gerbang 2**: Persetujuan Perubahan Harga Jual (dampak HPP & margin per menu)
  3. **Gerbang 3**: Persetujuan Publikasi Menu WA / Story
- **Menu Publik Hari Ini (`/menu-hari-ini`)**: Tersinkronisasi langsung dengan keputusan Gerbang 2 & 3, dilengkapi tombol **Salin Teks WA** dan **Bagikan ke WhatsApp (`wa.me`)**.

## Tech Stack

- React 19 + TypeScript + Vite 6
- Tailwind CSS v4
- Motion (`motion/react`) untuk parallax scrolling
- React Router DOM v7
- Phosphor Icons & Fontsource (`Titillium Web` + `Inter`)

## Menjalankan Proyek

```bash
npm install
npm run dev
```

Build produksi:

```bash
npm run build
npm run preview
```
