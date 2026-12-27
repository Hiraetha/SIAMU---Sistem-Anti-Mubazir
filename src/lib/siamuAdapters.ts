import type {
  ExpiryStatus,
  IngredientItem,
  RecipeItem,
  SupplierOption,
} from "../data/warungSeed";
import type {
  BahanDto,
  DashboardSummaryDto,
  HppCalcItemDto,
  MenuDto,
  StokBatchDto,
  StokSummaryItemDto,
  SupplierDto,
} from "./siamuApi";

/** Current business date in Asia/Jakarta (UTC+7) formatted as YYYY-MM-DD */
export function getTodayJakartaIso(): string {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(new Date());
}

/** Days remaining between today (Asia/Jakarta) and an ISO YYYY-MM-DD expiry date */
export function daysUntilExpiry(isoDate?: string | null): number {
  if (!isoDate) return 30;
  const clean = isoDate.slice(0, 10);
  const today = getTodayJakartaIso();
  const targetMs = Date.parse(`${clean}T00:00:00+07:00`);
  const todayMs = Date.parse(`${today}T00:00:00+07:00`);
  if (Number.isNaN(targetMs) || Number.isNaN(todayMs)) return 30;
  return Math.max(0, Math.round((targetMs - todayMs) / (1000 * 60 * 60 * 24)));
}

export function deriveExpiryStatus(days: number): ExpiryStatus {
  if (days <= 1) return "kritis";
  if (days <= 3) return "segera";
  return "aman";
}

export function extractArray<T>(
  input:
    | T[]
    | { items?: T[]; data?: T[]; batches?: T[]; runs?: T[]; results?: T[] }
    | null
    | undefined
): T[] {
  if (!input) return [];
  if (Array.isArray(input)) return input;
  if (Array.isArray(input.items)) return input.items;
  if (Array.isArray(input.data)) return input.data;
  if (Array.isArray(input.batches)) return input.batches;
  if (Array.isArray(input.runs)) return input.runs;
  if (Array.isArray(input.results)) return input.results;
  return [];
}

function mapIngredientCategory(
  raw?: string | null
): IngredientItem["kategori"] {
  const lower = (raw ?? "").toLowerCase();
  if (lower.includes("protein") || lower.includes("daging") || lower.includes("ikan")) {
    return "Protein";
  }
  if (lower.includes("sayur")) return "Sayuran";
  if (lower.includes("bumbu") || lower.includes("cabai")) return "Bumbu";
  return "Pokok";
}

function mapRecipeCategory(raw?: string | null): RecipeItem["kategori"] {
  const lower = (raw ?? "").toLowerCase();
  if (lower.includes("sayur")) return "Sayur";
  if (lower.includes("pendamping") || lower.includes("sambal") || lower.includes("minum")) {
    return "Pendamping";
  }
  return "Lauk Utama";
}

/**
 * Formats base backend units (gram, ml, pcs) into readable kitchen quantities
 * while keeping accurate pricing per displayed unit.
 */
export function formatBaseQtyForDisplay(
  qtyBase: number,
  satuanDasar: string,
  hargaPerDasar: number
): { qty: number; satuan: string; hargaPerSatuan: number } {
  if (satuanDasar === "gram" && qtyBase >= 1000) {
    return {
      qty: Number((qtyBase / 1000).toFixed(2)),
      satuan: "kg",
      hargaPerSatuan: Math.round(hargaPerDasar * 1000),
    };
  }
  if (satuanDasar === "ml" && qtyBase >= 1000) {
    return {
      qty: Number((qtyBase / 1000).toFixed(2)),
      satuan: "liter",
      hargaPerSatuan: Math.round(hargaPerDasar * 1000),
    };
  }
  return {
    qty: Number(qtyBase.toFixed(2)),
    satuan: satuanDasar || "pcs",
    hargaPerSatuan: Math.round(hargaPerDasar),
  };
}

export function adaptLiveIngredients(
  stokItems: StokSummaryItemDto[],
  batches: StokBatchDto[],
  bahanList: BahanDto[]
): IngredientItem[] {
  const bahanById = new Map(bahanList.map((b) => [b.id, b]));
  const nearestBatchByBahan = new Map<string, StokBatchDto>();

  batches.forEach((batch) => {
    const existing = nearestBatchByBahan.get(batch.bahanId);
    if (!existing) {
      nearestBatchByBahan.set(batch.bahanId, batch);
      return;
    }
    const curDays = daysUntilExpiry(existing.tglKedaluwarsa);
    const nextDays = daysUntilExpiry(batch.tglKedaluwarsa);
    if (nextDays < curDays) {
      nearestBatchByBahan.set(batch.bahanId, batch);
    }
  });

  if (stokItems.length > 0) {
    return stokItems
      .map((item) => {
        const master = bahanById.get(item.bahanId);
        const batch = nearestBatchByBahan.get(item.bahanId);
        const expiryIso = item.nearestExpiry ?? batch?.tglKedaluwarsa ?? null;
        const sisaHari = daysUntilExpiry(expiryIso);
        const basePrice =
          item.hargaRataRataPerDasar ??
          batch?.hargaPerSatuanDasar ??
          batch?.hargaSatuanDasar ??
          (item.totalQty > 0 && item.nilaiTotalRp
            ? item.nilaiTotalRp / item.totalQty
            : 0);
        const displayed = formatBaseQtyForDisplay(
          item.totalQty ?? 0,
          item.satuanDasar ?? master?.satuanDasar ?? "gram",
          basePrice
        );

        return {
          id: item.bahanId,
          nama: item.nama || master?.nama || "Bahan",
          kategori: mapIngredientCategory(item.kategori ?? master?.kategori),
          stok: displayed.qty,
          satuan: displayed.satuan,
          stokMinimum: item.stokMinimum ?? master?.stokMinimum ?? 0,
          sisaHari,
          statusKedaluwarsa: deriveExpiryStatus(sisaHari),
          hargaPerSatuan: displayed.hargaPerSatuan,
          sumberInput: "Scan Nota" as const,
        };
      })
      .filter((item) => item.stok > 0);
  }

  return bahanList
    .map((b) => {
      const batch = nearestBatchByBahan.get(b.id);
      const qtyBase = batch?.qtyTersisa ?? batch?.qtySisa ?? 0;
      const basePrice =
        batch?.hargaPerSatuanDasar ?? batch?.hargaSatuanDasar ?? 0;
      const sisaHari = batch?.tglKedaluwarsa
        ? daysUntilExpiry(batch.tglKedaluwarsa)
        : b.umurSimpanDefaultHari ?? 7;
      const displayed = formatBaseQtyForDisplay(qtyBase, b.satuanDasar, basePrice);

      return {
        id: b.id,
        nama: b.nama,
        kategori: mapIngredientCategory(b.kategori),
        stok: displayed.qty,
        satuan: displayed.satuan,
        stokMinimum: b.stokMinimum ?? 0,
        sisaHari,
        statusKedaluwarsa: deriveExpiryStatus(sisaHari),
        hargaPerSatuan: displayed.hargaPerSatuan,
        sumberInput: "Manual" as const,
      };
    })
    .filter((item) => item.stok > 0);
}

export function adaptLiveRecipes(
  menus: MenuDto[],
  hppMap: Map<string, HppCalcItemDto>,
  dashboard: DashboardSummaryDto | null,
  bahanList: BahanDto[]
): RecipeItem[] {
  const bahanNameById = new Map(bahanList.map((b) => [b.id, b.nama]));
  const dailyByMenuId = new Map(
    (dashboard?.menuHariIni?.items ?? []).map((item) => [item.menuId, item])
  );

  return menus.map((menu) => {
    const hpp = hppMap.get(menu.id);
    const daily = dailyByMenuId.get(menu.id);
    const rawResep = menu.resep ?? menu.items ?? [];

    const rincianHpp =
      hpp?.rincian && hpp.rincian.length > 0
        ? hpp.rincian.map((row) => ({
            bahan:
              row.bahanNama ??
              row.namaBahan ??
              (row.bahanId ? bahanNameById.get(row.bahanId) : undefined) ??
              "Bahan Resep",
            takaran: `${row.qty ?? 0} ${row.satuanDasar ?? "gram"}`,
            biaya: Math.round(row.biaya ?? row.subtotal ?? 0),
          }))
        : rawResep.length > 0
          ? rawResep.map((row) => ({
              bahan:
                row.bahanNama ??
                bahanNameById.get(row.bahanId) ??
                "Bahan Resep",
              takaran: `${row.qty} ${row.satuanDasar}`,
              biaya: 0,
            }))
          : [
              {
                bahan: "Estimasi bahan baku resep",
                takaran: `${menu.jumlahPorsiResep ?? 1} porsi`,
                biaya: Math.round(
                  hpp?.hppPerPorsi ?? Math.round(menu.hargaJual * 0.6)
                ),
              },
            ];

    const hppPerPorsi = Math.round(
      hpp?.hppPerPorsi ??
        (rincianHpp.reduce((sum, r) => sum + r.biaya, 0) ||
          Math.round(menu.hargaJual * 0.6))
    );

    return {
      id: menu.id,
      nama: menu.nama,
      kategori: mapRecipeCategory(menu.kategori),
      porsiTarget: daily?.targetPorsi ?? menu.jumlahPorsiResep ?? 20,
      prioritasAntiLimbah: Boolean(daily && (daily.skor ?? 0) > 0),
      bahanKritisTerpakai: daily ? ["Prioritas FEFO hari ini"] : [],
      biayaBahanPerPorsi: hppPerPorsi,
      biayaOperasionalPerPorsi: 0,
      hppPerPorsi,
      hargaJualSaatIni: Math.round(menu.hargaJual),
      usulanHargaBaru: hpp?.saranHargaJual
        ? Math.round(hpp.saranHargaJual)
        : undefined,
      rincianHpp,
      deskripsiPublik: `${menu.nama} disiapkan harian dari bahan baku segar warung.`,
    };
  });
}

export function adaptLiveSuppliers(suppliers: SupplierDto[]): SupplierOption[] {
  return suppliers.map((s) => ({
    id: s.id,
    nama: s.nama,
    lokasi: s.kontakWa ? `WA ${s.kontakWa}` : "Supplier Terdaftar",
    jamAntar: `Lead time ${s.leadTimeHari ?? 1} hari`,
    ongkir: Math.round(s.biayaKirim ?? 0),
    gratisOngkirMin: s.minimumOrder ? Math.round(s.minimumOrder) : undefined,
    quotes: (s.hargaList ?? []).map((q) => ({
      ingredientId: q.bahanId,
      namaBahan: q.bahanNama ?? "Bahan",
      qtyOrder: 1,
      satuan: q.satuanKemasan,
      hargaSatuan: Math.round(q.harga),
    })),
  }));
}
