import type { RecipeItem } from "../data/warungSeed";
import type {
  DrafJawabanItem,
  Evaluasi,
  ItemEvaluasi,
  JawabanItem,
  KeluhanHarga,
  KendalaTambah,
  SaranPenyesuaian,
  SesiPertanyaan,
} from "./contracts/kontrak-evaluasi";

export interface SimulasiLogEntry {
  id: string;
  waktu: string;
  event: string;
  ringkasan: string;
  status?: "OK" | "INFO" | "GALAT";
}

export interface SimulasiEvaluasiState {
  evaluasi: Evaluasi;
  sesiAktif: SesiPertanyaan | null;
  ronde1Jawaban: Record<string, DrafJawabanItem>;
  logs: SimulasiLogEntry[];
}

function nowIso(): string {
  return new Date().toISOString();
}

function plus24HoursIso(): string {
  return new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
}

function formatClock(): string {
  return new Date().toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function pickPrimaryRecipes(recipes: RecipeItem[]): {
  menuLaris: { id: string; nama: string; porsi: number; harga: number };
  menuSisa: { id: string; nama: string; porsi: number; harga: number };
} {
  const first = recipes[0];
  const second = recipes[1] ?? recipes[0];

  return {
    menuLaris: {
      id: first?.id ?? "rec-01",
      nama: first?.nama ?? "Ayam Suwir Kemangi",
      porsi: first?.porsiTarget ?? 40,
      harga: first?.hargaJualSaatIni ?? 16000,
    },
    menuSisa: {
      id: second?.id ?? "rec-02",
      nama: second?.nama ?? "Oseng Tempe Cabai Hijau",
      porsi: second?.porsiTarget ?? 35,
      harga: second?.hargaJualSaatIni ?? 8000,
    },
  };
}

export function createSimulasiRonde1(
  tanggal: string,
  tipeHari: "KERJA" | "AKHIR_PEKAN" | "LIBUR",
  recipes: RecipeItem[]
): SimulasiEvaluasiState {
  const evalId = `sim-eval-${Date.now()}`;
  const runId = `sim-run-${Date.now()}`;
  const sesiId = `sim-sesi-r1-${Date.now()}`;
  const { menuLaris, menuSisa } = pickPrimaryRecipes(recipes);
  const serverNow = nowIso();

  const sesi: SesiPertanyaan = {
    id: sesiId,
    evaluasiId: evalId,
    runId,
    ronde: 1,
    maksRonde: 2,
    versi: 1,
    status: "DIAJUKAN",
    dibuatPada: serverNow,
    kedaluwarsaPada: plus24HoursIso(),
    waktuServer: serverNow,
    draf: {},
    pertanyaan: [
      {
        id: "q-r1-kehabisan",
        kode: "KEHABISAN",
        tipe: "YA_TIDAK",
        teks: `Apakah ${menuLaris.nama} habis sebelum jam tutup hari ini?`,
        alasan:
          "Mengetahui menu yang cepat habis membantu agen mengukur permintaan nyata untuk porsi dan harga besok.",
        wajib: false,
        peran: "SEMUA",
        resepId: menuLaris.id,
        bawaan: true,
      },
      {
        id: "q-r1-jam-habis",
        kode: "JAM_HABIS",
        tipe: "WAKTU",
        teks: `Jika habis, sekitar jam berapa ${menuLaris.nama} terjual ludes?`,
        alasan:
          "Jam habis relatif terhadap jam buka warung jadi indikator kecepatan laku (kecepatanHabis).",
        wajib: false,
        peran: "SEMUA",
        resepId: menuLaris.id,
        waktu: { min: "08:00", maks: "21:00" },
        bawaan: "12:30",
      },
      {
        id: "q-r1-peminta",
        kode: "PEMINTA_TAK_TERLAYANI",
        tipe: "ANGKA",
        teks: `Perkiraan berapa pembeli menanyakan ${menuLaris.nama} tetapi sudah habis?`,
        alasan:
          "Jumlah pembeli tak terlayani membantu menghitung tambahan porsi yang aman tanpa risiko sisa.",
        wajib: false,
        peran: "SEMUA",
        resepId: menuLaris.id,
        angka: { min: 0, maks: 60, langkah: 1, satuan: "orang" },
        bawaan: 8,
      },
      {
        id: "q-r1-sisa",
        kode: "PORSI_SISA",
        tipe: "ANGKA",
        teks: `Berapa porsi ${menuSisa.nama} yang masih tersisa saat tutup?`,
        alasan:
          "Sisa porsi dipakai untuk menghitung sell-through dan memangkas bahan yang rawan terbuang besok.",
        wajib: false,
        peran: "SEMUA",
        resepId: menuSisa.id,
        angka: { min: 0, maks: 80, langkah: 1, satuan: "porsi" },
        bawaan: 9,
      },
      {
        id: "q-r1-ramai",
        kode: "TARGET_PORSI",
        tipe: "SKALA",
        teks: "Bagaimana tingkat keramaian warung hari ini dibanding hari biasanya?",
        alasan:
          "Skala keramaian membedakan menu yang memang diminati dengan efek keramaian musiman.",
        wajib: false,
        peran: "SEMUA",
        skala: {
          min: 1,
          maks: 5,
          labelMin: "Sangat sepi",
          labelMaks: "Sangat ramai",
          labels: {
            1: "Sepi",
            2: "Agak sepi",
            3: "Normal",
            4: "Ramai",
            5: "Membludak",
          },
        },
        bawaan: 4,
      },
    ],
  };

  const evaluasi: Evaluasi = {
    id: evalId,
    tanggal,
    tipeHari,
    status: "MENUNGGU_JAWABAN",
    runId,
    sesiAktifId: sesiId,
    ronde: 1,
    maksRonde: 2,
    versi: 1,
    simulasi: true,
    item: [],
    saran: [],
  };

  return {
    evaluasi,
    sesiAktif: sesi,
    ronde1Jawaban: {},
    logs: [
      {
        id: `log-1-${Date.now()}`,
        waktu: formatClock(),
        event: "run.mulai",
        ringkasan: "Simulasi evaluasi harian dimulai (data sintetis lokal).",
        status: "INFO",
      },
      {
        id: `log-2-${Date.now()}`,
        waktu: formatClock(),
        event: "langkah.selesai",
        ringkasan: "Membaca realisasi porsi & stok kritis hari ini (42 ms).",
        status: "OK",
      },
      {
        id: `log-3-${Date.now()}`,
        waktu: formatClock(),
        event: "pertanyaan.diajukan",
        ringkasan: "Ronde 1/2: 5 pertanyaan terstruktur siap dijawab.",
        status: "OK",
      },
    ],
  };
}

function getAnsweredValue(
  map: Record<string, DrafJawabanItem>,
  id: string
): unknown {
  const entry = map[id];
  if (!entry || entry.status !== "DIJAWAB") return undefined;
  return entry.nilai;
}

export function advanceSimulasiAfterSubmit(
  prev: SimulasiEvaluasiState,
  submitted: JawabanItem[],
  recipes: RecipeItem[]
): SimulasiEvaluasiState {
  const { menuLaris, menuSisa } = pickPrimaryRecipes(recipes);
  const currentSesi = prev.sesiAktif;
  if (!currentSesi) return prev;

  const submittedMap: Record<string, DrafJawabanItem> = {};
  for (const item of submitted) {
    if (item.status === "DIJAWAB") {
      submittedMap[item.pertanyaanId] = { status: "DIJAWAB", nilai: item.nilai };
    } else {
      submittedMap[item.pertanyaanId] = { status: item.status };
    }
  }

  // Ronde 1 -> Ronde 2 follow-up
  if (currentSesi.ronde === 1) {
    const kehabisan = getAnsweredValue(submittedMap, "q-r1-kehabisan");
    const sisaVal = Number(getAnsweredValue(submittedMap, "q-r1-sisa") ?? 8);
    const serverNow = nowIso();
    const sesiId2 = `sim-sesi-r2-${Date.now()}`;

    const sesi2: SesiPertanyaan = {
      id: sesiId2,
      evaluasiId: prev.evaluasi.id,
      runId: prev.evaluasi.runId,
      ronde: 2,
      maksRonde: 2,
      versi: 1,
      status: "DIAJUKAN",
      dibuatPada: serverNow,
      kedaluwarsaPada: plus24HoursIso(),
      waktuServer: serverNow,
      draf: {},
      pertanyaan: [
        {
          id: "q-r2-kendala",
          kode: "KENDALA_TAMBAH",
          tipe: "PILIHAN_TUNGGAL",
          teks:
            kehabisan === false
              ? `Jika besok porsi ${menuLaris.nama} disesuaikan, apa kondisi dapur saat ini?`
              : `Karena ${menuLaris.nama} cepat habis, sanggupkah dapur menambah porsi besok?`,
          alasan:
            "Agen perlu membedakan apakah solusi terbaik adalah menambah porsi atau menaikkan harga saat kapasitas terbatas.",
          wajib: false,
          peran: "PEMILIK",
          resepId: menuLaris.id,
          opsi: [
            { nilai: "BISA_TAMBAH", label: "Bisa tambah porsi" },
            { nilai: "TERBATAS_BAHAN", label: "Terbatas pasokan bahan" },
            { nilai: "TERBATAS_KAPASITAS", label: "Terbatas tenaga/kompor" },
          ],
        },
        {
          id: "q-r2-keluhan",
          kode: "KELUHAN_HARGA",
          tipe: "PILIHAN_TUNGGAL",
          teks: `Apakah ada pembeli yang mengeluhkan harga ${menuLaris.nama} hari ini?`,
          alasan:
            "Saran penyesuaian harga hanya diajukan ke Approval jika tidak ada keluhan harga tinggi.",
          wajib: false,
          peran: "SEMUA",
          resepId: menuLaris.id,
          opsi: [
            { nilai: "TIDAK_ADA", label: "Tidak ada keluhan" },
            { nilai: "SEDIKIT", label: "Sedikit (1-2 orang)" },
            { nilai: "BANYAK", label: "Cukup banyak" },
          ],
        },
        {
          id: "q-r2-bahan-sisa",
          kode: "TAKARAN_BAHAN",
          tipe: "PILIHAN_GANDA",
          teks:
            sisaVal > 0
              ? `Bahan apa saja yang masih tersisa banyak terkait ${menuSisa.nama} (${sisaVal} porsi sisa)?`
              : "Bahan apa saja yang hari ini paling cepat menipis atau tersisa di dapur?",
          alasan:
            "Memetakan bahan berlebih membantu agen memprioritaskan resep anti-limbah untuk besok pagi.",
          wajib: false,
          peran: "SEMUA",
          resepId: menuSisa.id,
          opsi: [
            { nilai: "tempe", label: "Tempe papan" },
            { nilai: "cabai_hijau", label: "Cabai hijau besar" },
            { nilai: "daun_kemangi", label: "Daun kemangi" },
            { nilai: "ayam_fillet", label: "Ayam fillet" },
          ],
        },
        {
          id: "q-r2-catatan",
          kode: "CATATAN",
          tipe: "TEKS_PENDEK",
          teks: "Ada catatan khusus hari ini yang perlu diingat agen untuk besok?",
          alasan:
            "Catatan cuaca, acara sekitar, atau libur membantu mencegah salah tafsir angka penjualan.",
          wajib: false,
          peran: "SEMUA",
          teksPendek: {
            maxLength: 140,
            placeholder: "Contoh: hujan deras jam 13.00, pesanan kantor 10 porsi",
          },
        },
      ],
    };

    return {
      evaluasi: {
        ...prev.evaluasi,
        ronde: 2,
        sesiAktifId: sesiId2,
        versi: prev.evaluasi.versi + 1,
      },
      sesiAktif: sesi2,
      ronde1Jawaban: submittedMap,
      logs: [
        ...prev.logs,
        {
          id: `log-r1-submit-${Date.now()}`,
          waktu: formatClock(),
          event: "langkah.selesai",
          ringkasan: "Jawaban ronde 1 divalidasi. Agen menyiapkan pertanyaan lanjutan.",
          status: "OK",
        },
        {
          id: `log-r2-ask-${Date.now()}`,
          waktu: formatClock(),
          event: "pertanyaan.diajukan",
          ringkasan: "Ronde 2/2: 4 pertanyaan pendalaman siap dijawab.",
          status: "OK",
        },
      ],
    };
  }

  // Ronde 2 -> Evaluasi deterministik & SaranPenyesuaian
  const r1 = prev.ronde1Jawaban;
  const r2 = submittedMap;

  const kehabisan = getAnsweredValue(r1, "q-r1-kehabisan") !== false;
  const jamHabis = String(getAnsweredValue(r1, "q-r1-jam-habis") ?? "12:30");
  const peminta = Math.max(
    0,
    Number(getAnsweredValue(r1, "q-r1-peminta") ?? (kehabisan ? 8 : 0))
  );
  const porsiSisa = Math.max(0, Number(getAnsweredValue(r1, "q-r1-sisa") ?? 9));
  const kendalaRaw = String(
    getAnsweredValue(r2, "q-r2-kendala") ?? "BISA_TAMBAH"
  ) as KendalaTambah;
  const keluhanRaw = String(
    getAnsweredValue(r2, "q-r2-keluhan") ?? "TIDAK_ADA"
  ) as KeluhanHarga;

  const porsiTerjualSisa = Math.max(0, menuSisa.porsi - porsiSisa);
  const sellThroughSisa =
    menuSisa.porsi > 0
      ? Math.round((porsiTerjualSisa / menuSisa.porsi) * 100)
      : 100;

  const items: ItemEvaluasi[] = [
    {
      resepId: menuLaris.id,
      namaMenu: menuLaris.nama,
      porsiDisiapkan: menuLaris.porsi,
      porsiTerjual: kehabisan ? menuLaris.porsi : Math.max(0, menuLaris.porsi - 3),
      porsiSisa: kehabisan ? 0 : 3,
      sellThroughPersen: kehabisan ? 100 : 92,
      kehabisan,
      jamHabis: kehabisan ? jamHabis : undefined,
      kecepatanHabis: kehabisan ? 0.42 : 0.9,
      pemintaTakTerlayani: peminta,
      keluhanHarga: keluhanRaw,
      kendalaTambah: kendalaRaw,
    },
    {
      resepId: menuSisa.id,
      namaMenu: menuSisa.nama,
      porsiDisiapkan: menuSisa.porsi,
      porsiTerjual: porsiTerjualSisa,
      porsiSisa,
      sellThroughPersen: sellThroughSisa,
      kehabisan: porsiSisa === 0,
    },
  ];

  const saran: SaranPenyesuaian[] = [];

  if (porsiSisa > 0) {
    const pengurangan = Math.min(Math.max(2, Math.round(porsiSisa * 0.7)), menuSisa.porsi - 10);
    const nilaiBaru = Math.max(10, menuSisa.porsi - pengurangan);
    saran.push({
      id: `sim-saran-qty-kurang-${Date.now()}`,
      evaluasiId: prev.evaluasi.id,
      resepId: menuSisa.id,
      namaMenu: menuSisa.nama,
      jenis: "KUANTITAS",
      nilaiLama: menuSisa.porsi,
      nilaiBaru,
      satuan: "PORSI",
      alasan: `${menuSisa.nama} menyisakan ${porsiSisa} porsi (sell-through ${sellThroughSisa}%). Kurangi target masak besok menjadi ${nilaiBaru} porsi agar nol limbah.`,
      dasar: [
        {
          label: "Porsi sisa hari ini",
          nilai: porsiSisa,
          satuan: "PORSI",
          sumberTool: "evaluasi.hitung_sell_through",
          langkah: 4,
        },
        {
          label: "Tingkat laku (sell-through)",
          nilai: sellThroughSisa,
          satuan: "PERSEN",
          sumberTool: "evaluasi.hitung_sell_through",
          langkah: 4,
        },
      ],
      peringatan:
        porsiSisa >= 10
          ? ["Sisa lebih dari 25% target porsi. Pertimbangkan promo paket hemat sore hari."]
          : [],
      status: "DRAF",
    });
  }

  if (kehabisan && kendalaRaw === "BISA_TAMBAH") {
    const tambahan = Math.max(4, Math.min(15, peminta > 0 ? peminta : 6));
    const nilaiBaru = menuLaris.porsi + tambahan;
    saran.push({
      id: `sim-saran-qty-tambah-${Date.now()}`,
      evaluasiId: prev.evaluasi.id,
      resepId: menuLaris.id,
      namaMenu: menuLaris.nama,
      jenis: "KUANTITAS",
      nilaiLama: menuLaris.porsi,
      nilaiBaru,
      satuan: "PORSI",
      alasan: `${menuLaris.nama} ludes pada pukul ${jamHabis} dengan ${peminta} peminta tak terlayani dan dapur siap menambah kapasitas.`,
      dasar: [
        {
          label: "Peminta tak terlayani",
          nilai: peminta,
          satuan: "PORSI",
          sumberTool: "evaluasi.hitung_permintaan",
          langkah: 5,
        },
        {
          label: "Sell-through hari ini",
          nilai: 100,
          satuan: "PERSEN",
          sumberTool: "evaluasi.hitung_sell_through",
          langkah: 4,
        },
      ],
      peringatan: [],
      status: "DRAF",
    });
  }

  if (kehabisan && keluhanRaw !== "BANYAK") {
    const kenaikan = kendalaRaw === "BISA_TAMBAH" ? 1000 : 1500;
    const hargaBaru = menuLaris.harga + kenaikan;
    const kekuatan =
      kendalaRaw !== "BISA_TAMBAH" && keluhanRaw === "TIDAK_ADA"
        ? "KUAT"
        : "SEDANG";
    saran.push({
      id: `sim-saran-harga-${Date.now()}`,
      evaluasiId: prev.evaluasi.id,
      resepId: menuLaris.id,
      namaMenu: menuLaris.nama,
      jenis: "HARGA",
      nilaiLama: menuLaris.harga,
      nilaiBaru: hargaBaru,
      satuan: "RUPIAH",
      kekuatan,
      alasan: `${menuLaris.nama} habis cepat (${jamHabis}) tanpa penolakan harga berarti. Usulan penyesuaian harga telah dibuatkan draf di Approval Center untuk keputusan Pemilik.`,
      dasar: [
        {
          label: "Harga saat ini",
          nilai: menuLaris.harga,
          satuan: "RUPIAH",
          sumberTool: "hpp.cek_margin_menu",
          langkah: 6,
        },
        {
          label: "Sell-through",
          nilai: 100,
          satuan: "PERSEN",
          sumberTool: "evaluasi.hitung_sell_through",
          langkah: 4,
        },
      ],
      peringatan: [
        "Perubahan harga jual adalah aksi R2 dan hanya berlaku setelah disetujui Pemilik di Approval Center.",
      ],
      status: "MENUNGGU_APPROVAL",
      approvalId: `sim-approval-harga-${Date.now()}`,
    });
  }

  return {
    evaluasi: {
      ...prev.evaluasi,
      status: "SELESAI",
      sesiAktifId: undefined,
      versi: prev.evaluasi.versi + 1,
      item: items,
      saran,
      ringkasan: {
        teks: `Evaluasi harian selesai. Ditemukan ${saran.length} saran penyesuaian berbasis data penjualan dan sisa porsi hari ini.`,
        angka: [
          {
            label: "Total porsi sisa",
            nilai: porsiSisa,
            satuan: "PORSI",
          },
          {
            label: `Sell-through ${menuSisa.nama}`,
            nilai: sellThroughSisa,
            satuan: "PERSEN",
          },
          {
            label: "Total porsi terjual",
            nilai:
              (kehabisan ? menuLaris.porsi : Math.max(0, menuLaris.porsi - 3)) +
              porsiTerjualSisa,
            satuan: "PORSI",
          },
        ],
      },
    },
    sesiAktif: null,
    ronde1Jawaban: r1,
    logs: [
      ...prev.logs,
      {
        id: `log-eval-upd-${Date.now()}`,
        waktu: formatClock(),
        event: "evaluasi.diperbarui",
        ringkasan: "Kalkulasi deterministik sell-through dan potensi limbah selesai.",
        status: "OK",
      },
      {
        id: `log-saran-${Date.now()}`,
        waktu: formatClock(),
        event: "saran.dibuat",
        ringkasan: `${saran.length} saran penyesuaian siap ditinjau.`,
        status: "OK",
      },
      {
        id: `log-end-${Date.now()}`,
        waktu: formatClock(),
        event: "run.akhir",
        ringkasan: "Evaluasi simulasi selesai (status: SELESAI).",
        status: "OK",
      },
    ],
  };
}
