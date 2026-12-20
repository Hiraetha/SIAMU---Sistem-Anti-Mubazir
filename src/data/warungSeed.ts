export type ExpiryStatus = "kritis" | "segera" | "aman";

export interface IngredientItem {
  id: string;
  nama: string;
  kategori: "Protein" | "Sayuran" | "Bumbu" | "Pokok";
  stok: number;
  satuan: string;
  stokMinimum: number;
  sisaHari: number;
  statusKedaluwarsa: ExpiryStatus;
  hargaPerSatuan: number;
  sumberInput: "Scan Nota" | "CSV" | "Manual";
}

export interface RecipeHppBreakdown {
  bahan: string;
  takaran: string;
  biaya: number;
}

export interface RecipeItem {
  id: string;
  nama: string;
  kategori: "Lauk Utama" | "Sayur" | "Pendamping";
  porsiTarget: number;
  prioritasAntiLimbah: boolean;
  bahanKritisTerpakai: string[];
  biayaBahanPerPorsi: number;
  biayaOperasionalPerPorsi: number;
  hppPerPorsi: number;
  hargaJualSaatIni: number;
  usulanHargaBaru?: number;
  alasanPerubahanHarga?: string;
  rincianHpp: RecipeHppBreakdown[];
  deskripsiPublik: string;
}

export interface SupplierPriceQuote {
  ingredientId: string;
  namaBahan: string;
  qtyOrder: number;
  satuan: string;
  hargaSatuan: number;
}

export interface SupplierOption {
  id: string;
  nama: string;
  lokasi: string;
  jamAntar: string;
  ongkir: number;
  gratisOngkirMin?: number;
  quotes: SupplierPriceQuote[];
}

export type GateStatus = "menunggu" | "disetujui" | "ditolak";

export interface PoGateState {
  status: GateStatus;
  selectedSupplierId: string;
  catatanPemilik: string;
  waktuKeputusan?: string;
}

export interface PriceProposalItem {
  recipeId: string;
  namaResep: string;
  hppBaru: number;
  hargaLama: number;
  hargaUsulan: number;
  alasan: string;
  keputusan: GateStatus;
}

export interface MenuPublishGateState {
  status: GateStatus;
  selectedRecipeIds: string[];
  judulPromo: string;
  waktuPublikasi?: string;
}

export const WARUNG_PROFILE = {
  nama: "Warung Makan Ibu Sari",
  alamat: "Jl. Babakan Raya No. 18, Dramaga, Bogor",
  jamBuka: "07.00 - 20.00 WIB",
  whatsapp: "6281200000000",
  labelSeed: "Data Seed Demo (18 bahan, 12 resep, 3 supplier)",
};

export const INITIAL_INGREDIENTS: IngredientItem[] = [
  {
    id: "ing-01",
    nama: "Dada Ayam Fillet",
    kategori: "Protein",
    stok: 3.2,
    satuan: "kg",
    stokMinimum: 2.0,
    sisaHari: 1,
    statusKedaluwarsa: "kritis",
    hargaPerSatuan: 46000,
    sumberInput: "Scan Nota",
  },
  {
    id: "ing-02",
    nama: "Tempe Papan Segar",
    kategori: "Protein",
    stok: 14,
    satuan: "papan",
    stokMinimum: 6,
    sisaHari: 1,
    statusKedaluwarsa: "kritis",
    hargaPerSatuan: 5500,
    sumberInput: "Scan Nota",
  },
  {
    id: "ing-03",
    nama: "Daun Bayam Segar",
    kategori: "Sayuran",
    stok: 9,
    satuan: "ikat",
    stokMinimum: 4,
    sisaHari: 1,
    statusKedaluwarsa: "kritis",
    hargaPerSatuan: 4000,
    sumberInput: "Scan Nota",
  },
  {
    id: "ing-04",
    nama: "Ikan Tongkol Segar",
    kategori: "Protein",
    stok: 1.8,
    satuan: "kg",
    stokMinimum: 1.5,
    sisaHari: 1,
    statusKedaluwarsa: "kritis",
    hargaPerSatuan: 34000,
    sumberInput: "Scan Nota",
  },
  {
    id: "ing-05",
    nama: "Daun Kemangi",
    kategori: "Sayuran",
    stok: 6,
    satuan: "ikat",
    stokMinimum: 3,
    sisaHari: 1,
    statusKedaluwarsa: "kritis",
    hargaPerSatuan: 2500,
    sumberInput: "Manual",
  },
  {
    id: "ing-06",
    nama: "Tahu Putih Bandung",
    kategori: "Protein",
    stok: 40,
    satuan: "potong",
    stokMinimum: 20,
    sisaHari: 2,
    statusKedaluwarsa: "segera",
    hargaPerSatuan: 1000,
    sumberInput: "Scan Nota",
  },
  {
    id: "ing-07",
    nama: "Kangkung Segar",
    kategori: "Sayuran",
    stok: 11,
    satuan: "ikat",
    stokMinimum: 5,
    sisaHari: 2,
    statusKedaluwarsa: "segera",
    hargaPerSatuan: 3500,
    sumberInput: "Scan Nota",
  },
  {
    id: "ing-08",
    nama: "Cabai Merah Keriting",
    kategori: "Bumbu",
    stok: 0.7,
    satuan: "kg",
    stokMinimum: 1.5,
    sisaHari: 2,
    statusKedaluwarsa: "segera",
    hargaPerSatuan: 54000,
    sumberInput: "Scan Nota",
  },
  {
    id: "ing-09",
    nama: "Tomat Merah",
    kategori: "Sayuran",
    stok: 1.6,
    satuan: "kg",
    stokMinimum: 1.0,
    sisaHari: 2,
    statusKedaluwarsa: "segera",
    hargaPerSatuan: 16000,
    sumberInput: "CSV",
  },
  {
    id: "ing-10",
    nama: "Cabai Hijau Besar",
    kategori: "Bumbu",
    stok: 1.1,
    satuan: "kg",
    stokMinimum: 0.8,
    sisaHari: 3,
    statusKedaluwarsa: "segera",
    hargaPerSatuan: 38000,
    sumberInput: "Scan Nota",
  },
  {
    id: "ing-11",
    nama: "Cabai Rawit Merah",
    kategori: "Bumbu",
    stok: 0.4,
    satuan: "kg",
    stokMinimum: 1.0,
    sisaHari: 3,
    statusKedaluwarsa: "segera",
    hargaPerSatuan: 66000,
    sumberInput: "Scan Nota",
  },
  {
    id: "ing-12",
    nama: "Wortel Brastagi",
    kategori: "Sayuran",
    stok: 2.0,
    satuan: "kg",
    stokMinimum: 1.0,
    sisaHari: 5,
    statusKedaluwarsa: "aman",
    hargaPerSatuan: 14000,
    sumberInput: "CSV",
  },
  {
    id: "ing-13",
    nama: "Telur Ayam Negeri",
    kategori: "Protein",
    stok: 2.1,
    satuan: "kg",
    stokMinimum: 4.0,
    sisaHari: 6,
    statusKedaluwarsa: "aman",
    hargaPerSatuan: 30000,
    sumberInput: "Scan Nota",
  },
  {
    id: "ing-14",
    nama: "Bawang Merah Brebes",
    kategori: "Bumbu",
    stok: 1.4,
    satuan: "kg",
    stokMinimum: 1.0,
    sisaHari: 10,
    statusKedaluwarsa: "aman",
    hargaPerSatuan: 40000,
    sumberInput: "CSV",
  },
  {
    id: "ing-15",
    nama: "Bawang Putih Kating",
    kategori: "Bumbu",
    stok: 1.0,
    satuan: "kg",
    stokMinimum: 0.8,
    sisaHari: 14,
    statusKedaluwarsa: "aman",
    hargaPerSatuan: 42000,
    sumberInput: "CSV",
  },
  {
    id: "ing-16",
    nama: "Minyak Goreng Sawit",
    kategori: "Pokok",
    stok: 3.5,
    satuan: "liter",
    stokMinimum: 6.0,
    sisaHari: 30,
    statusKedaluwarsa: "aman",
    hargaPerSatuan: 17500,
    sumberInput: "CSV",
  },
  {
    id: "ing-17",
    nama: "Beras Ramos Setra",
    kategori: "Pokok",
    stok: 18,
    satuan: "kg",
    stokMinimum: 10,
    sisaHari: 45,
    statusKedaluwarsa: "aman",
    hargaPerSatuan: 14500,
    sumberInput: "CSV",
  },
  {
    id: "ing-18",
    nama: "Kecap Manis Botol",
    kategori: "Pokok",
    stok: 2.2,
    satuan: "liter",
    stokMinimum: 1.0,
    sisaHari: 60,
    statusKedaluwarsa: "aman",
    hargaPerSatuan: 26000,
    sumberInput: "Manual",
  },
];

export const INITIAL_RECIPES: RecipeItem[] = [
  {
    id: "rec-01",
    nama: "Ayam Suwir Kemangi",
    kategori: "Lauk Utama",
    porsiTarget: 28,
    prioritasAntiLimbah: true,
    bahanKritisTerpakai: ["Dada Ayam Fillet (sisa 1 hari)", "Daun Kemangi (sisa 1 hari)"],
    biayaBahanPerPorsi: 7950,
    biayaOperasionalPerPorsi: 1500,
    hppPerPorsi: 9450,
    hargaJualSaatIni: 16000,
    rincianHpp: [
      { bahan: "Dada Ayam Fillet", takaran: "110 g", biaya: 5060 },
      { bahan: "Cabai, Bawang & Kemangi", takaran: "45 g", biaya: 2140 },
      { bahan: "Minyak & Bumbu Dasar", takaran: "1 porsi", biaya: 750 },
      { bahan: "Gas & Kemasan Porsi", takaran: "alokasi tetap", biaya: 1500 },
    ],
    deskripsiPublik: "Suwiran dada ayam segar dimasak bumbu kuning dan daun kemangi wangi.",
  },
  {
    id: "rec-02",
    nama: "Oseng Tempe Cabai Hijau",
    kategori: "Lauk Utama",
    porsiTarget: 35,
    prioritasAntiLimbah: true,
    bahanKritisTerpakai: ["Tempe Papan Segar (sisa 1 hari)", "Cabai Hijau Besar (sisa 3 hari)"],
    biayaBahanPerPorsi: 3100,
    biayaOperasionalPerPorsi: 1000,
    hppPerPorsi: 4100,
    hargaJualSaatIni: 8000,
    rincianHpp: [
      { bahan: "Tempe Papan Segar", takaran: "0,35 papan", biaya: 1925 },
      { bahan: "Cabai Hijau & Bawang", takaran: "25 g", biaya: 725 },
      { bahan: "Kecap & Minyak", takaran: "1 porsi", biaya: 450 },
      { bahan: "Gas & Operasional", takaran: "alokasi tetap", biaya: 1000 },
    ],
    deskripsiPublik: "Potongan tempe goreng tipis ditumis kecap manis dan irisan cabai hijau segar.",
  },
  {
    id: "rec-03",
    nama: "Sayur Bayam Bening",
    kategori: "Sayur",
    porsiTarget: 24,
    prioritasAntiLimbah: true,
    bahanKritisTerpakai: ["Daun Bayam Segar (sisa 1 hari)"],
    biayaBahanPerPorsi: 2200,
    biayaOperasionalPerPorsi: 1000,
    hppPerPorsi: 3200,
    hargaJualSaatIni: 7000,
    rincianHpp: [
      { bahan: "Daun Bayam Segar", takaran: "0,35 ikat", biaya: 1400 },
      { bahan: "Bawang Merah & Temu Kunci", takaran: "15 g", biaya: 800 },
      { bahan: "Gas & Operasional", takaran: "alokasi tetap", biaya: 1000 },
    ],
    deskripsiPublik: "Kuah sayur bayam segar dengan irisan bawang merah untuk pendamping nasi hangat.",
  },
  {
    id: "rec-04",
    nama: "Tongkol Balado Kemangi",
    kategori: "Lauk Utama",
    porsiTarget: 18,
    prioritasAntiLimbah: true,
    bahanKritisTerpakai: ["Ikan Tongkol Segar (sisa 1 hari)", "Daun Kemangi (sisa 1 hari)"],
    biayaBahanPerPorsi: 7100,
    biayaOperasionalPerPorsi: 1500,
    hppPerPorsi: 8600,
    hargaJualSaatIni: 15000,
    usulanHargaBaru: 16000,
    alasanPerubahanHarga: "Harga Cabai Merah Keriting naik Rp 8.000/kg di nota pagi ini; menaikkan Rp 1.000 menjaga margin di 46,3%.",
    rincianHpp: [
      { bahan: "Ikan Tongkol Segar", takaran: "100 g", biaya: 3400 },
      { bahan: "Sambal Cabai Merah & Tomat", takaran: "50 g", biaya: 2700 },
      { bahan: "Kemangi & Minyak", takaran: "1 porsi", biaya: 1000 },
      { bahan: "Gas & Operasional", takaran: "alokasi tetap", biaya: 1500 },
    ],
    deskripsiPublik: "Potongan ikan tongkol goreng disiram sambal merah pedas sedang dan daun kemangi.",
  },
  {
    id: "rec-05",
    nama: "Telur Balado Sambal Merah",
    kategori: "Lauk Utama",
    porsiTarget: 26,
    prioritasAntiLimbah: false,
    bahanKritisTerpakai: ["Cabai Merah Keriting (sisa 2 hari)", "Tomat Merah (sisa 2 hari)"],
    biayaBahanPerPorsi: 5050,
    biayaOperasionalPerPorsi: 1200,
    hppPerPorsi: 6250,
    hargaJualSaatIni: 10000,
    usulanHargaBaru: 11000,
    alasanPerubahanHarga: "Kenaikan harga telur (Rp 30.000/kg) dan cabai merah menekan margin dari 43% ke 37,5%. Penyesuaian Rp 1.000 memulihkan margin 43,2%.",
    rincianHpp: [
      { bahan: "Telur Ayam Negeri", takaran: "1 butir (65 g)", biaya: 1950 },
      { bahan: "Cabai Merah & Tomat", takaran: "45 g", biaya: 2350 },
      { bahan: "Minyak & Bawang", takaran: "1 porsi", biaya: 750 },
      { bahan: "Gas & Operasional", takaran: "alokasi tetap", biaya: 1200 },
    ],
    deskripsiPublik: "Telur rebus goreng dengan balutan sambal tomat merah rumahan.",
  },
  {
    id: "rec-06",
    nama: "Tumis Kangkung Bawang Putih",
    kategori: "Sayur",
    porsiTarget: 22,
    prioritasAntiLimbah: true,
    bahanKritisTerpakai: ["Kangkung Segar (sisa 2 hari)"],
    biayaBahanPerPorsi: 2500,
    biayaOperasionalPerPorsi: 1000,
    hppPerPorsi: 3500,
    hargaJualSaatIni: 7500,
    rincianHpp: [
      { bahan: "Kangkung Segar", takaran: "0,5 ikat", biaya: 1750 },
      { bahan: "Bawang Putih & Cabai", takaran: "15 g", biaya: 750 },
      { bahan: "Gas & Operasional", takaran: "alokasi tetap", biaya: 1000 },
    ],
    deskripsiPublik: "Kangkung tumis cepat dengan bawang putih geprek dan sedikit saus tiram.",
  },
  {
    id: "rec-07",
    nama: "Tahu Bacem Manis",
    kategori: "Pendamping",
    porsiTarget: 40,
    prioritasAntiLimbah: false,
    bahanKritisTerpakai: ["Tahu Putih Bandung (sisa 2 hari)"],
    biayaBahanPerPorsi: 2100,
    biayaOperasionalPerPorsi: 800,
    hppPerPorsi: 2900,
    hargaJualSaatIni: 6000,
    rincianHpp: [
      { bahan: "Tahu Putih Bandung", takaran: "1 potong", biaya: 1000 },
      { bahan: "Kecap, Bawang & Ketumbar", takaran: "1 porsi", biaya: 1100 },
      { bahan: "Gas & Operasional", takaran: "alokasi tetap", biaya: 800 },
    ],
    deskripsiPublik: "Tahu putih ungkep bumbu manis gurih, digoreng sebentar sebelum disajikan.",
  },
  {
    id: "rec-08",
    nama: "Ayam Goreng Lengkuas",
    kategori: "Lauk Utama",
    porsiTarget: 20,
    prioritasAntiLimbah: false,
    bahanKritisTerpakai: [],
    biayaBahanPerPorsi: 8700,
    biayaOperasionalPerPorsi: 1500,
    hppPerPorsi: 10200,
    hargaJualSaatIni: 17000,
    rincianHpp: [
      { bahan: "Dada Ayam Fillet", takaran: "130 g", biaya: 5980 },
      { bahan: "Bumbu Lengkuas & Minyak", takaran: "1 porsi", biaya: 2720 },
      { bahan: "Gas & Operasional", takaran: "alokasi tetap", biaya: 1500 },
    ],
    deskripsiPublik: "Ayam ungkep rempah lengkuas dengan serundeng gurih.",
  },
  {
    id: "rec-09",
    nama: "Tempe Orek Kering",
    kategori: "Pendamping",
    porsiTarget: 30,
    prioritasAntiLimbah: false,
    bahanKritisTerpakai: ["Tempe Papan Segar (sisa 1 hari)"],
    biayaBahanPerPorsi: 2900,
    biayaOperasionalPerPorsi: 900,
    hppPerPorsi: 3800,
    hargaJualSaatIni: 7000,
    rincianHpp: [
      { bahan: "Tempe Papan Segar", takaran: "0,35 papan", biaya: 1925 },
      { bahan: "Kecap Manis & Bawang", takaran: "1 porsi", biaya: 975 },
      { bahan: "Gas & Operasional", takaran: "alokasi tetap", biaya: 900 },
    ],
    deskripsiPublik: "Irisan tempe renyah balut karamel kecap dan bawang goreng.",
  },
  {
    id: "rec-10",
    nama: "Sayur Sop Wortel Ayam",
    kategori: "Sayur",
    porsiTarget: 20,
    prioritasAntiLimbah: false,
    bahanKritisTerpakai: [],
    biayaBahanPerPorsi: 5200,
    biayaOperasionalPerPorsi: 1200,
    hppPerPorsi: 6400,
    hargaJualSaatIni: 12000,
    rincianHpp: [
      { bahan: "Wortel & Potongan Ayam", takaran: "120 g", biaya: 4200 },
      { bahan: "Bawang Putih & Kaldu", takaran: "1 porsi", biaya: 1000 },
      { bahan: "Gas & Operasional", takaran: "alokasi tetap", biaya: 1200 },
    ],
    deskripsiPublik: "Kuah sop hangat berisi potongan wortel manis dan daging ayam dadu.",
  },
  {
    id: "rec-11",
    nama: "Sambal Tomat Terasi",
    kategori: "Pendamping",
    porsiTarget: 45,
    prioritasAntiLimbah: false,
    bahanKritisTerpakai: ["Tomat Merah (sisa 2 hari)"],
    biayaBahanPerPorsi: 1350,
    biayaOperasionalPerPorsi: 500,
    hppPerPorsi: 1850,
    hargaJualSaatIni: 4000,
    rincianHpp: [
      { bahan: "Tomat & Cabai Rawit", takaran: "30 g", biaya: 1050 },
      { bahan: "Bawang & Minyak", takaran: "1 porsi", biaya: 300 },
      { bahan: "Gas & Operasional", takaran: "alokasi tetap", biaya: 500 },
    ],
    deskripsiPublik: "Sambal ulek tomat matang dan cabai rawit goreng segar.",
  },
  {
    id: "rec-12",
    nama: "Nasi Putih Porsi Warung",
    kategori: "Pendamping",
    porsiTarget: 80,
    prioritasAntiLimbah: false,
    bahanKritisTerpakai: [],
    biayaBahanPerPorsi: 1900,
    biayaOperasionalPerPorsi: 700,
    hppPerPorsi: 2600,
    hargaJualSaatIni: 5000,
    rincianHpp: [
      { bahan: "Beras Ramos Setra", takaran: "130 g beras", biaya: 1900 },
      { bahan: "Listrik Rice Cooker", takaran: "alokasi tetap", biaya: 700 },
    ],
    deskripsiPublik: "Nasi pulen hangat dari beras Ramos Setra.",
  },
];

export const INITIAL_SUPPLIERS: SupplierOption[] = [
  {
    id: "sup-pasar-anyar",
    nama: "Pasar Anyar Grosir (Pak Hendra)",
    lokasi: "Jl. Dewi Sartika, Bogor (3,4 km)",
    jamAntar: "05.30 WIB",
    ongkir: 10000,
    quotes: [
      { ingredientId: "ing-13", namaBahan: "Telur Ayam Negeri", qtyOrder: 5, satuan: "kg", hargaSatuan: 29500 },
      { ingredientId: "ing-08", namaBahan: "Cabai Merah Keriting", qtyOrder: 2, satuan: "kg", hargaSatuan: 49000 },
      { ingredientId: "ing-11", namaBahan: "Cabai Rawit Merah", qtyOrder: 1.5, satuan: "kg", hargaSatuan: 61000 },
      { ingredientId: "ing-16", namaBahan: "Minyak Goreng Sawit", qtyOrder: 6, satuan: "liter", hargaSatuan: 17500 },
    ],
  },
  {
    id: "sup-barokah",
    nama: "Agen Sembako Barokah (Bu Rini)",
    lokasi: "Dramaga Cantik, Bogor (1,2 km)",
    jamAntar: "06.15 WIB",
    ongkir: 0,
    gratisOngkirMin: 250000,
    quotes: [
      { ingredientId: "ing-13", namaBahan: "Telur Ayam Negeri", qtyOrder: 5, satuan: "kg", hargaSatuan: 28500 },
      { ingredientId: "ing-08", namaBahan: "Cabai Merah Keriting", qtyOrder: 2, satuan: "kg", hargaSatuan: 51500 },
      { ingredientId: "ing-11", namaBahan: "Cabai Rawit Merah", qtyOrder: 1.5, satuan: "kg", hargaSatuan: 63000 },
      { ingredientId: "ing-16", namaBahan: "Minyak Goreng Sawit", qtyOrder: 6, satuan: "liter", hargaSatuan: 16800 },
    ],
  },
  {
    id: "sup-koperasi",
    nama: "Koperasi Tani Dramaga",
    lokasi: "Jl. Raya Dramaga KM 7 (2,1 km)",
    jamAntar: "06.45 WIB",
    ongkir: 12000,
    quotes: [
      { ingredientId: "ing-13", namaBahan: "Telur Ayam Negeri", qtyOrder: 5, satuan: "kg", hargaSatuan: 30000 },
      { ingredientId: "ing-08", namaBahan: "Cabai Merah Keriting", qtyOrder: 2, satuan: "kg", hargaSatuan: 48000 },
      { ingredientId: "ing-11", namaBahan: "Cabai Rawit Merah", qtyOrder: 1.5, satuan: "kg", hargaSatuan: 60000 },
      { ingredientId: "ing-16", namaBahan: "Minyak Goreng Sawit", qtyOrder: 6, satuan: "liter", hargaSatuan: 18000 },
    ],
  },
];

export const INITIAL_PRICE_PROPOSALS: PriceProposalItem[] = [
  {
    recipeId: "rec-05",
    namaResep: "Telur Balado Sambal Merah",
    hppBaru: 6250,
    hargaLama: 10000,
    hargaUsulan: 11000,
    alasan: "Harga telur Rp 30.000/kg dan cabai merah Rp 54.000/kg menekan margin menjadi 37,5%. Kenaikan Rp 1.000 menjaga margin di 43,2%.",
    keputusan: "menunggu",
  },
  {
    recipeId: "rec-04",
    namaResep: "Tongkol Balado Kemangi",
    hppBaru: 8600,
    hargaLama: 15000,
    hargaUsulan: 16000,
    alasan: "Biaya sambal cabai merah naik pada nota pagi ini. Harga baru menjaga margin 46,3% tanpa mengurangi porsi ikan.",
    keputusan: "menunggu",
  },
];

export const INITIAL_PO_GATE: PoGateState = {
  status: "menunggu",
  selectedSupplierId: "sup-barokah",
  catatanPemilik: "",
};

export const INITIAL_PUBLISH_GATE: MenuPublishGateState = {
  status: "disetujui",
  selectedRecipeIds: ["rec-01", "rec-02", "rec-03", "rec-06"],
  judulPromo: "Menu Spesial Anti-Limbah Hari Ini",
  waktuPublikasi: "07.15 WIB (Seed Siap Uji)",
};

export function formatRupiah(nominal: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(nominal);
}

export function calculateMarginPercent(hpp: number, hargaJual: number): number {
  if (hargaJual <= 0) return 0;
  return Number((((hargaJual - hpp) / hargaJual) * 100).toFixed(1));
}

export function calculateSupplierTotal(supplier: SupplierOption): {
  subtotal: number;
  ongkir: number;
  total: number;
} {
  const subtotal = supplier.quotes.reduce(
    (sum, item) => sum + item.qtyOrder * item.hargaSatuan,
    0
  );
  const ongkir =
    supplier.gratisOngkirMin && subtotal >= supplier.gratisOngkirMin
      ? 0
      : supplier.ongkir;
  return {
    subtotal,
    ongkir,
    total: subtotal + ongkir,
  };
}
