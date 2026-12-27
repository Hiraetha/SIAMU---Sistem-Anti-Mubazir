import {
  apiFetch,
  checkApiHealth,
  openSseStream,
  type AuthSessionResponse,
  type AuthUser,
  type SseEventFrame,
  type SseStreamOptions,
} from "./apiClient";
import {
  EVALUASI_ENDPOINTS,
  type Evaluasi,
  type EvaluasiAktifResponse,
  type JawabRequest,
  type KandidatAgentEvaluasi,
  type KejadianStream,
  type MulaiEvaluasiRequest,
  type MulaiEvaluasiResponse,
  type SaranPenyesuaian,
  type SesiPertanyaan,
} from "./contracts/kontrak-evaluasi";
import type { LangkahMasakRaw, LangkahMasakStepDto } from "./langkahMasak";

export * from "./contracts/kontrak";
export * from "./contracts/kontrak-evaluasi";
export type { LangkahMasakRaw, LangkahMasakStepDto } from "./langkahMasak";

export type BaseUnit = "gram" | "ml" | "pcs";
export type HppMethod = "FEFO_BATCH" | "WEIGHTED_AVG" | "LAST_PURCHASE";
export type ApprovalStatus =
  | "menunggu"
  | "disetujui"
  | "ditolak"
  | "revisi"
  | "kedaluwarsa";
export type ApprovalDecision = "setujui" | "tolak" | "revisi";
export type MutasiTipe = "pakai" | "buang" | "koreksi";
export type ImporTipe = "manual" | "csv" | "foto_nota";
export type KontenKanal = "wa" | "story";
export type AgentMode = "llm" | "aturan";
export type GayaFotoMenu = "warung_modern" | "studio_cerah" | "flat_lay";
export type RisetWebFokus = "harga_pasar" | "pesaing" | "resep_tren" | "umum";

export interface CursorPage<T> {
  items?: T[];
  data?: T[];
  nextCursor?: string | null;
  total?: number;
}

export interface BahanDto {
  id: string;
  nama: string;
  kategori?: string | null;
  satuanDasar: BaseUnit;
  stokMinimum?: number;
  umurSimpanDefaultHari?: number;
  aktif?: boolean;
  version: number;
  aliases?: Array<{ id?: string; alias: string }>;
  konversi?: Array<{ id?: string; satuan: string; faktorKeDasar: number }>;
}

export interface ResepItemDto {
  bahanId: string;
  bahanNama?: string;
  qty: number;
  satuanDasar: BaseUnit;
  susutPct?: number;
}

export interface MenuDto {
  id: string;
  nama: string;
  kategori?: string | null;
  jumlahPorsiResep?: number;
  hargaJual: number;
  targetMarginPct?: number;
  deskripsi?: string | null;
  estimasiMenit?: number | null;
  langkahMasak?: LangkahMasakRaw;
  fotoUrl?: string | null;
  fotoStatus?: "belum" | "diproses" | "selesai" | "gagal" | string | null;
  aktif?: boolean;
  version: number;
  resep?: ResepItemDto[];
  items?: ResepItemDto[];
}

export interface RisetSumberDto {
  judul?: string;
  title?: string;
  url: string;
  ringkasan?: string;
  snippet?: string;
}

export interface RisetWebResponse {
  riset?: {
    ringkasan?: string;
    sumber?: RisetSumberDto[];
  };
  ringkasan?: string;
  sumber?: RisetSumberDto[];
}

export interface GeneratedResepBahanDto {
  bahanId?: string | null;
  namaBahan?: string;
  bahanNama?: string;
  qty: number;
  satuanDasar?: BaseUnit;
  satuan?: string;
  susutPct?: number;
}

export interface GeneratedResepDraft {
  namaMenu: string;
  kategori?: string;
  deskripsi?: string;
  estimasiMenit?: number;
  jumlahPorsiResep?: number;
  bahanResep?: GeneratedResepBahanDto[];
  bumbuTambahan?: string[];
  langkahMasak?: LangkahMasakRaw;
  estimasiHppTotalRp?: number;
  estimasiHppPerPorsiRp?: number;
  saranHargaJualRp?: number;
  costIncomplete?: boolean;
  fotoUrl?: string | null;
}

export interface GenerateResepResponse {
  draft: GeneratedResepDraft;
  catatanDeterministic?: string | null;
  simulasi?: boolean;
  model?: string | null;
  risetReferensi?:
    | RisetSumberDto[]
    | { ringkasan?: string; sumber?: RisetSumberDto[] }
    | null;
}

export interface GenerateLangkahMasakResponse {
  menu?: MenuDto;
  deskripsi?: string;
  estimasiMenit?: number;
  langkahMasak?: LangkahMasakRaw;
}

export interface GenerateFotoMenuResponse {
  fotoStatus?: "diproses" | "selesai" | "gagal" | string;
  fotoUrl?: string | null;
  menu?: MenuDto;
}

export interface SupplierHargaDto {
  id?: string;
  bahanId: string;
  bahanNama?: string;
  harga: number;
  satuanKemasan: string;
  isiKemasanSatuanDasar: number;
  berlakuDari?: string;
  sumber?: string;
}

export interface SupplierDto {
  id: string;
  nama: string;
  kontakWa?: string | null;
  leadTimeHari?: number;
  minimumOrder?: number;
  biayaKirim?: number;
  aktif?: boolean;
  version: number;
  hargaList?: SupplierHargaDto[];
}

export interface StokSummaryItemDto {
  bahanId: string;
  nama: string;
  kategori?: string | null;
  satuanDasar: BaseUnit;
  totalQty: number;
  stokMinimum?: number;
  nearestExpiry?: string | null;
  hargaRataRataPerDasar?: number;
  nilaiTotalRp?: number;
  batchCount?: number;
}

export interface StokBatchDto {
  id: string;
  bahanId: string;
  bahanNama?: string;
  namaBahan?: string;
  satuanDasar?: BaseUnit;
  qtyTersisa?: number;
  qtySisa?: number;
  qtyAwal?: number;
  hargaPerSatuanDasar?: number;
  hargaSatuanDasar?: number;
  tglMasuk?: string;
  tglKedaluwarsa?: string | null;
  status?: string;
}

export interface ImporStokRowDto {
  rowId: string;
  namaBahan: string;
  bahanId?: string | null;
  qty: number;
  satuan: string;
  hargaTotal: number;
  tglMasuk?: string | null;
  tglKedaluwarsa?: string | null;
  confidence?: number;
  perluCek?: boolean;
  accepted?: boolean;
  flags?: string[];
  rawText?: string;
}

export interface ImporStokDto {
  id: string;
  tipe?: ImporTipe;
  status?: string;
  nomorNota?: string | null;
  tglNota?: string | null;
  supplierId?: string | null;
  totalNota?: number | null;
  duplicateSuspected?: boolean;
  rows?: ImporStokRowDto[];
  baris?: ImporStokRowDto[];
}

export interface ApprovalDto {
  id: string;
  jenisAksi?: string;
  jenis?: string;
  aksi?: string;
  tipe?: string;
  entitas?: string;
  entitasId?: string;
  targetTipe?: string;
  targetId?: string;
  objekTipe?: string;
  status: ApprovalStatus;
  judul?: string;
  ringkasan?: string;
  deskripsi?: string;
  alasan?: string;
  catatan?: string | null;
  payloadSnapshot?: Record<string, unknown>;
  payload?: Record<string, unknown>;
  detail?: Record<string, unknown>;
  payloadHash?: string;
  expiresAt?: string;
  createdAt?: string;
  decidedAt?: string | null;
  executedAt?: string | null;
}

export interface DashboardMenuItemDto {
  menuId: string;
  nama: string;
  hargaJual: number;
  targetPorsi: number;
  skor?: number;
}

export interface AgentHppPerencanaanDto {
  hppPerPorsiRp?: number | null;
  totalModalRp?: number | null;
  saranHargaJualRp?: number | null;
  marginPct?: number | null;
  marginDapatDihitung?: boolean;
  peringatan?: string | null;
  alasan?: string | null;
}

export interface AgentRunDto {
  id: string;
  tanggal?: string;
  tujuan?: string;
  pemicu?: string;
  targetPorsi?: number;
  mode?: AgentMode;
  model?: string | null;
  simulasi?: boolean;
  status?: string;
  ringkasan?: string;
  approvalIds?: string[];
  sesiPertanyaanAktif?: SesiPertanyaan | null;
  hppPerencanaan?: AgentHppPerencanaanDto | null;
  drafResep?: GeneratedResepDraft | null;
  fotoReferensi?:
    | string
    | { url?: string; fotoUrl?: string; caption?: string }
    | null;
  siapEvaluasi?: boolean;
  toolCalls?: Array<{
    id?: string;
    name?: string;
    tool?: string;
    namaTool?: string;
    status?: string;
    args?: unknown;
    input?: unknown;
    result?: unknown;
    output?: Record<string, unknown> | unknown;
    durationMs?: number;
    durasiMs?: number;
  }>;
  createdAt?: string;
  mulai?: string;
  selesai?: string | null;
  finishedAt?: string | null;
}

export interface TerapkanAgentRunResponse {
  siapEvaluasi?: boolean;
  menuHarianId?: string;
  message?: string;
  [key: string]: unknown;
}

export interface DashboardSummaryDto {
  tanggal?: string;
  stok?: {
    totalBahanAktif?: number;
    totalBatchAktif?: number;
    expiringBatchCount?: number;
    expiringValueRp?: number;
    expiringBatches?: StokBatchDto[];
  };
  menuHariIni?: {
    id?: string;
    tanggal?: string;
    version?: number;
    alasanStrategi?: string;
    items?: DashboardMenuItemDto[];
  } | null;
  approval?: {
    menungguCount?: number;
    menungguList?: ApprovalDto[];
  };
  pesanan?: {
    draft?: number;
    menunggu_approval?: number;
    disetujui?: number;
    terkirim?: number;
    [key: string]: number | undefined;
  };
  totalEstimasiLimbahDihindariRp?: number;
  recentAgentRuns?: AgentRunDto[];
}

export interface HppCalcItemDto {
  menuId: string;
  nama?: string;
  hppPerPorsi?: number;
  hppTotal?: number;
  hargaJual?: number;
  marginPct?: number;
  saranHargaJual?: number;
  metode?: HppMethod;
  incomplete?: boolean;
  rincian?: Array<{
    bahanId?: string;
    bahanNama?: string;
    namaBahan?: string;
    qty?: number;
    satuanDasar?: string;
    biaya?: number;
    subtotal?: number;
  }>;
}

export interface HppSnapshotDto {
  id: string;
  menuId: string;
  menuNama?: string;
  metode?: HppMethod;
  hppPerPorsi: number;
  marginPct?: number;
  createdAt?: string;
}

export interface RestockCalcResponse {
  id?: string;
  usulanRestockId?: string;
  shortages?: Array<{
    bahanId: string;
    namaBahan?: string;
    bahanNama?: string;
    kurangQty?: number;
    qtyKurang?: number;
    satuanDasar?: BaseUnit;
  }>;
  options?: Array<{
    strategy?: string;
    supplierId?: string;
    supplierNama?: string;
    totalRp?: number;
    biayaKirim?: number;
    isLate?: boolean;
    minOrderNotMet?: boolean;
    recommended?: boolean;
    items?: Array<{
      bahanId: string;
      namaBahan?: string;
      qty: number;
      satuan: string;
      hargaSatuan: number;
    }>;
  }>;
}

export interface KontenMenuDto {
  id: string;
  menuHarianId?: string;
  kanal?: KontenKanal;
  gaya?: string;
  teks?: string;
  teksSiapSalin?: string;
  status?: string;
  validationErrors?: string[];
  approvalId?: string;
}

export interface AuditLogDto {
  id: string;
  aksi?: string;
  entitas?: string;
  entitasId?: string;
  aktorId?: string;
  aktorPeran?: string;
  ringkasan?: string;
  metadata?: unknown;
  createdAt?: string;
}

/** 1. Health (1 endpoint) */
export const healthApi = {
  check: checkApiHealth,
};

/** 2. Auth & Users (7 endpoints) */
export const authApi = {
  register: (payload: {
    nama: string;
    email: string;
    password: string;
    kontak?: string;
  }) =>
    apiFetch<AuthSessionResponse>("/auth/register", {
      method: "POST",
      skipAuth: true,
      idempotent: false,
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string }) =>
    apiFetch<AuthSessionResponse>("/auth/login", {
      method: "POST",
      skipAuth: true,
      idempotent: false,
      body: JSON.stringify(payload),
    }),

  refresh: (refreshToken: string) =>
    apiFetch<AuthSessionResponse>("/auth/refresh", {
      method: "POST",
      skipAuth: true,
      idempotent: false,
      body: JSON.stringify({ refreshToken }),
    }),

  logout: (payload?: { refreshToken?: string; all?: boolean }) =>
    apiFetch<{ ok?: boolean; message?: string }>("/auth/logout", {
      method: "POST",
      idempotent: false,
      body: JSON.stringify(payload ?? {}),
    }),

  me: () => apiFetch<{ user?: AuthUser } | AuthUser>("/auth/me"),

  createUser: (payload: {
    nama: string;
    email: string;
    password: string;
    peran: "pemilik" | "staf";
    kontak?: string;
  }) =>
    apiFetch<{ user?: AuthUser } | AuthUser>("/auth/users", {
      method: "POST",
      idempotent: false,
      body: JSON.stringify(payload),
    }),

  updateUserStatus: (id: string, aktif: boolean) =>
    apiFetch<{ user?: AuthUser } | AuthUser>(`/auth/users/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ aktif }),
    }),
};

/** 3. Dashboard (1 endpoint) */
export const dashboardApi = {
  getSummary: (tanggal?: string) =>
    apiFetch<DashboardSummaryDto>("/dashboard", {
      query: { tanggal },
    }),
};

/** 4. Pengaturan (2 endpoints) */
export const pengaturanApi = {
  getAll: () => apiFetch<Record<string, unknown>>("/pengaturan"),
  update: (payload: Record<string, unknown>) =>
    apiFetch<Record<string, unknown>>("/pengaturan", {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
};

/** 5. Master Data - Bahan (5 endpoints) */
export const bahanApi = {
  list: (params?: { limit?: number; cursor?: string }) =>
    apiFetch<CursorPage<BahanDto> | BahanDto[]>("/bahan", { query: params }),

  create: (payload: {
    nama: string;
    kategori?: string;
    satuanDasar: BaseUnit;
    stokMinimum?: number;
    umurSimpanDefaultHari?: number;
  }) =>
    apiFetch<BahanDto>("/bahan", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  update: (
    id: string,
    version: number,
    payload: {
      nama?: string;
      kategori?: string;
      stokMinimum?: number;
      umurSimpanDefaultHari?: number;
      aktif?: boolean;
    }
  ) =>
    apiFetch<BahanDto>(`/bahan/${id}`, {
      method: "PATCH",
      ifMatchVersion: version,
      body: JSON.stringify(payload),
    }),

  addAlias: (id: string, alias: string) =>
    apiFetch<unknown>(`/bahan/${id}/alias`, {
      method: "POST",
      idempotent: false,
      body: JSON.stringify({ alias }),
    }),

  addKonversi: (id: string, satuan: string, faktorKeDasar: number) =>
    apiFetch<unknown>(`/bahan/${id}/konversi`, {
      method: "POST",
      idempotent: false,
      body: JSON.stringify({ satuan, faktorKeDasar }),
    }),
};

/** 6. Master Data - Menu & Resep (5 endpoints) */
export const menuApi = {
  list: (params?: { limit?: number; cursor?: string }) =>
    apiFetch<CursorPage<MenuDto> | MenuDto[]>("/menu", { query: params }),

  create: (payload: {
    nama: string;
    kategori?: string;
    jumlahPorsiResep?: number;
    hargaJual: number;
    targetMarginPct?: number;
    deskripsi?: string;
    estimasiMenit?: number;
    langkahMasak?: LangkahMasakStepDto[] | string[];
    fotoUrl?: string;
  }) =>
    apiFetch<MenuDto>("/menu", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  update: (
    id: string,
    version: number,
    payload: {
      nama?: string;
      kategori?: string;
      jumlahPorsiResep?: number;
      hargaJual?: number;
      targetMarginPct?: number;
      aktif?: boolean;
    }
  ) =>
    apiFetch<MenuDto>(`/menu/${id}`, {
      method: "PATCH",
      ifMatchVersion: version,
      body: JSON.stringify(payload),
    }),

  createResep: (id: string, items: ResepItemDto[]) =>
    apiFetch<unknown>(`/menu/${id}/resep`, {
      method: "POST",
      idempotent: false,
      body: JSON.stringify({ items }),
    }),

  updateResep: (id: string, items: ResepItemDto[]) =>
    apiFetch<unknown>(`/menu/${id}/resep`, {
      method: "PATCH",
      body: JSON.stringify({ items }),
    }),

  putResep: (id: string, items: ResepItemDto[]) =>
    apiFetch<unknown>(`/menu/${id}/resep`, {
      method: "PUT",
      body: JSON.stringify({ items }),
    }),
};

/** 7. Master Data - Supplier (4 endpoints) */
export const supplierApi = {
  list: (params?: { limit?: number; cursor?: string }) =>
    apiFetch<CursorPage<SupplierDto> | SupplierDto[]>("/supplier", {
      query: params,
    }),

  create: (payload: {
    nama: string;
    kontakWa?: string;
    leadTimeHari?: number;
    minimumOrder?: number;
    biayaKirim?: number;
  }) =>
    apiFetch<SupplierDto>("/supplier", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  update: (
    id: string,
    version: number,
    payload: {
      nama?: string;
      kontakWa?: string;
      leadTimeHari?: number;
      minimumOrder?: number;
      biayaKirim?: number;
      aktif?: boolean;
    }
  ) =>
    apiFetch<SupplierDto>(`/supplier/${id}`, {
      method: "PATCH",
      ifMatchVersion: version,
      body: JSON.stringify(payload),
    }),

  addHarga: (
    id: string,
    payload: {
      bahanId: string;
      harga: number;
      satuanKemasan: string;
      isiKemasanSatuanDasar: number;
      berlakuDari?: string;
      sumber?: string;
    }
  ) =>
    apiFetch<unknown>(`/supplier/${id}/harga`, {
      method: "POST",
      idempotent: false,
      body: JSON.stringify(payload),
    }),
};

/** 8. Stok & Impor (9 endpoints) */
export const imporStokApi = {
  create: (payload: {
    tipe: ImporTipe;
    fileUrl?: string;
    nomorNota?: string;
    supplierId?: string;
    totalNota?: number;
    tglNota?: string;
    csvText?: string;
    rows?: Array<{
      rowId?: string;
      namaBahan: string;
      bahanId?: string;
      qty: number;
      satuan: string;
      hargaTotal: number;
      tglMasuk?: string;
      tglKedaluwarsa?: string;
      confidence?: number;
      rawText?: string;
    }>;
  }) =>
    apiFetch<ImporStokDto>("/impor-stok", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getById: (id: string) => apiFetch<ImporStokDto>(`/impor-stok/${id}`),

  updateRow: (
    id: string,
    rowId: string,
    payload: {
      namaBahan?: string;
      bahanId?: string;
      qty?: number;
      satuan?: string;
      hargaTotal?: number;
      tglMasuk?: string;
      tglKedaluwarsa?: string;
      accepted?: boolean;
    }
  ) =>
    apiFetch<ImporStokDto>(`/impor-stok/${id}/baris/${rowId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  konfirmasi: (
    id: string,
    payload?: { overrideDuplicate?: boolean },
    agentRunId?: string
  ) =>
    apiFetch<unknown>(`/impor-stok/${id}/konfirmasi`, {
      method: "POST",
      agentRunId,
      body: JSON.stringify(payload ?? {}),
    }),

  tolak: (id: string) =>
    apiFetch<unknown>(`/impor-stok/${id}/tolak`, {
      method: "POST",
      body: JSON.stringify({}),
    }),
};

export const stokApi = {
  summary: (tanggal?: string) =>
    apiFetch<{ items?: StokSummaryItemDto[] } | StokSummaryItemDto[]>("/stok", {
      query: { tanggal },
    }),

  batches: (kedaluwarsaDalamHari?: number) =>
    apiFetch<{ items?: StokBatchDto[]; batches?: StokBatchDto[] } | StokBatchDto[]>(
      "/stok/batch",
      {
        query: { kedaluwarsa_dalam_hari: kedaluwarsaDalamHari },
      }
    ),

  mutasi: (
    payload: {
      batchId: string;
      tipe: MutasiTipe;
      qty: number;
      alasan?: string;
    },
    agentRunId?: string
  ) =>
    apiFetch<{ ownerAlert?: boolean; [key: string]: unknown }>("/stok/mutasi", {
      method: "POST",
      agentRunId,
      body: JSON.stringify(payload),
    }),

  buangKedaluwarsa: (
    payload: { batchIds: string[]; alasan?: string },
    agentRunId?: string
  ) =>
    apiFetch<unknown>("/stok/kedaluwarsa/buang", {
      method: "POST",
      agentRunId,
      body: JSON.stringify(payload),
    }),
};

/** 9. HPP (2 endpoints) */
export const hppApi = {
  hitung: (payload: {
    menuIds: string[];
    metode?: HppMethod;
    allowIncomplete?: boolean;
    persistSnapshot?: boolean;
  }) =>
    apiFetch<{ items?: HppCalcItemDto[]; results?: HppCalcItemDto[] } | HppCalcItemDto[]>(
      "/hpp/hitung",
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),

  snapshots: (params?: { menuId?: string; limit?: number }) =>
    apiFetch<{ items?: HppSnapshotDto[] } | HppSnapshotDto[]>("/hpp/snapshot", {
      query: params,
    }),
};

/** 10. Menu Harian (4 endpoints) */
export const menuHarianApi = {
  saran: (payload?: {
    tanggal?: string;
    jumlahItem?: number;
    ambangHari?: number;
  }) =>
    apiFetch<{
      candidates?: Array<{
        menuId: string;
        nama: string;
        skor?: number;
        targetPorsi?: number;
        hargaJual?: number;
      }>;
      items?: Array<{
        menuId: string;
        nama: string;
        skor?: number;
        targetPorsi?: number;
        hargaJual?: number;
      }>;
      estimasiLimbahDihindariRp?: number;
    }>("/menu-harian/saran", {
      method: "POST",
      idempotent: false,
      body: JSON.stringify(payload ?? {}),
    }),

  create: (payload: {
    tanggal?: string;
    alasanStrategi?: string;
    items?: Array<{ menuId: string; targetPorsi: number }>;
  }) =>
    apiFetch<{ id: string; version?: number; [key: string]: unknown }>(
      "/menu-harian",
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),

  updateItems: (
    id: string,
    version: number,
    items: Array<{ menuId: string; targetPorsi: number }>
  ) =>
    apiFetch<{ id: string; version?: number; [key: string]: unknown }>(
      `/menu-harian/${id}/item`,
      {
        method: "PATCH",
        ifMatchVersion: version,
        body: JSON.stringify({ items }),
      }
    ),

  realisasi: (
    id: string,
    payload: {
      items: Array<{ menuId: string; porsiTerjual: number }>;
      allowPartial?: boolean;
    },
    agentRunId?: string
  ) =>
    apiFetch<unknown>(`/menu-harian/${id}/realisasi`, {
      method: "POST",
      agentRunId,
      body: JSON.stringify(payload),
    }),
};

/** 11. Restock (2 endpoints) */
export const restockApi = {
  hitung: (payload: { menuHarianId: string; tglDibutuhkan?: string }) =>
    apiFetch<RestockCalcResponse>("/restock/hitung", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getOpsi: (id: string) =>
    apiFetch<RestockCalcResponse>(`/restock/${id}/opsi`),
};

/** 12. Pesanan / PO (6 endpoints) */
export const pesananApi = {
  createDraft: (payload: {
    supplierId: string;
    usulanRestockId?: string;
    items: Array<{
      bahanId: string;
      qty: number;
      satuan: string;
      hargaSatuan: number;
    }>;
  }) =>
    apiFetch<{ id: string; version?: number; status?: string; [key: string]: unknown }>(
      "/pesanan/draft",
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),

  update: (
    id: string,
    version: number,
    items: Array<{
      bahanId: string;
      qty: number;
      satuan: string;
      hargaSatuan: number;
    }>
  ) =>
    apiFetch<{ id: string; version?: number; [key: string]: unknown }>(
      `/pesanan/${id}`,
      {
        method: "PATCH",
        ifMatchVersion: version,
        body: JSON.stringify({ items }),
      }
    ),

  ajukanApproval: (id: string, payload?: { overrideMinOrder?: boolean }) =>
    apiFetch<{ approvalId?: string; [key: string]: unknown }>(
      `/pesanan/${id}/ajukan-approval`,
      {
        method: "POST",
        body: JSON.stringify(payload ?? {}),
      }
    ),

  kirim: (id: string) =>
    apiFetch<unknown>(`/pesanan/${id}/kirim`, {
      method: "POST",
      body: JSON.stringify({}),
    }),

  penerimaan: (
    id: string,
    payload?: {
      nomorNota?: string;
      items?: Array<{
        bahanId: string;
        qty: number;
        satuan: string;
        hargaTotal: number;
        tglKedaluwarsa?: string;
      }>;
    }
  ) =>
    apiFetch<ImporStokDto>(`/pesanan/${id}/penerimaan`, {
      method: "POST",
      body: JSON.stringify(payload ?? {}),
    }),

  batal: (id: string) =>
    apiFetch<unknown>(`/pesanan/${id}/batal`, {
      method: "POST",
      body: JSON.stringify({}),
    }),
};

/** 13. Harga Jual (3 endpoints) */
export const hargaApi = {
  createPermintaan: (payload: {
    menuId: string;
    hargaBaru: number;
    alasan?: string;
    overrideBatas?: boolean;
  }) =>
    apiFetch<{ id: string; status?: string; [key: string]: unknown }>(
      "/permintaan-ubah-harga",
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),

  ajukanApproval: (id: string) =>
    apiFetch<{ approvalId?: string; [key: string]: unknown }>(
      `/permintaan-ubah-harga/${id}/ajukan-approval`,
      {
        method: "POST",
        body: JSON.stringify({}),
      }
    ),

  terapkan: (id: string) =>
    apiFetch<unknown>(`/permintaan-ubah-harga/${id}/terapkan`, {
      method: "POST",
      body: JSON.stringify({}),
    }),
};

/** 14. Konten Menu (4 endpoints) */
export const kontenMenuApi = {
  create: (payload: {
    menuHarianId: string;
    kanal: KontenKanal;
    gaya?: string;
    teks: string;
  }) =>
    apiFetch<KontenMenuDto>("/konten-menu", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  ajukanApproval: (id: string) =>
    apiFetch<{ approvalId?: string; [key: string]: unknown }>(
      `/konten-menu/${id}/ajukan-approval`,
      {
        method: "POST",
        body: JSON.stringify({}),
      }
    ),

  publikasi: (id: string) =>
    apiFetch<KontenMenuDto>(`/konten-menu/${id}/publikasi`, {
      method: "POST",
      body: JSON.stringify({}),
    }),

  tandaiTerbit: (id: string) =>
    apiFetch<KontenMenuDto>(`/konten-menu/${id}/tandai-terbit`, {
      method: "POST",
      body: JSON.stringify({}),
    }),
};

/** 15. Approval Center (2 endpoints) */
export const approvalApi = {
  list: (status?: ApprovalStatus) =>
    apiFetch<{ items?: ApprovalDto[] } | ApprovalDto[]>("/approval", {
      query: { status },
    }),

  putusan: (
    id: string,
    payload: { putusan: ApprovalDecision; catatan?: string }
  ) =>
    apiFetch<ApprovalDto>(`/approval/${id}/putusan`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};

/** 16. Agent AI / Mastra (7 endpoints) */
export const agentApi = {
  run: (payload: {
    tanggal?: string;
    tujuan?: string;
    targetPorsi?: number;
    catatan?: string;
    mode?: AgentMode;
    modeDemo?: boolean;
    fallbackOnLlmError?: boolean;
    async?: boolean;
  }) =>
    apiFetch<AgentRunDto>("/agent/run", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  listRuns: (limit?: number) =>
    apiFetch<{ items?: AgentRunDto[]; runs?: AgentRunDto[] } | AgentRunDto[]>(
      "/agent/run",
      { query: { limit } }
    ),

  getRun: (id: string) => apiFetch<AgentRunDto>(`/agent/run/${id}`),

  cancelRun: (id: string) =>
    apiFetch<AgentRunDto>(`/agent/run/${id}/batal`, {
      method: "POST",
      body: JSON.stringify({}),
    }),

  jawabRun: (
    id: string,
    payload: JawabRequest,
    idempotencyKey?: string
  ) =>
    apiFetch<AgentRunDto>(`/agent/run/${id}/jawab`, {
      method: "POST",
      idempotent: true,
      idempotencyKey,
      body: JSON.stringify(payload),
    }),

  terapkanRun: (
    id: string,
    payload?: {
      tanggal?: string;
      targetPorsi?: number;
      hargaJualRp?: number;
    },
    idempotencyKey?: string
  ) =>
    apiFetch<TerapkanAgentRunResponse>(`/agent/run/${id}/terapkan`, {
      method: "POST",
      idempotent: true,
      idempotencyKey,
      body: JSON.stringify(payload ?? {}),
    }),

  ekstrakNota: (payload: {
    rawText: string;
    supplierId?: string;
    nomorNota?: string;
    tglNota?: string;
  }) =>
    apiFetch<ImporStokDto>("/agent/nota/ekstrak", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  uploadNota: (payload: {
    file: File;
    nomorNota?: string;
    tglNota?: string;
    supplierId?: string;
    rawText?: string;
  }) => {
    const form = new FormData();
    form.append("file", payload.file);
    if (payload.nomorNota) form.append("nomorNota", payload.nomorNota);
    if (payload.tglNota) form.append("tglNota", payload.tglNota);
    if (payload.supplierId) form.append("supplierId", payload.supplierId);
    if (payload.rawText) form.append("rawText", payload.rawText);

    return apiFetch<ImporStokDto>("/agent/nota/upload", {
      method: "POST",
      body: form,
    });
  },

  eksekusiApproval: (id: string) =>
    apiFetch<Record<string, unknown>>(`/agent/approval/${id}/eksekusi`, {
      method: "POST",
      body: JSON.stringify({}),
    }),

  generateResep: (payload: {
    tema?: string;
    prioritasFefo?: boolean;
    jumlahPorsiResep?: number;
    targetMarginPct?: number;
    gunakanRisetWeb?: boolean;
  }) =>
    apiFetch<GenerateResepResponse>("/agent/resep/generate", {
      method: "POST",
      idempotent: true,
      body: JSON.stringify(payload),
    }),

  generateLangkahMasak: (menuId: string) =>
    apiFetch<GenerateLangkahMasakResponse>(
      `/agent/menu/${menuId}/langkah-masak/generate`,
      {
        method: "POST",
        idempotent: true,
        body: JSON.stringify({}),
      }
    ),

  generateFotoMenu: (
    menuId: string,
    payload: {
      gayaFoto: GayaFotoMenu;
      catatanVisual?: string;
    },
    options?: { async?: boolean }
  ) =>
    apiFetch<GenerateFotoMenuResponse>(`/agent/menu/${menuId}/foto/generate`, {
      method: "POST",
      idempotent: true,
      query: { async: options?.async ?? true },
      body: JSON.stringify(payload),
    }),

  risetWeb: (payload: {
    query: string;
    fokus: RisetWebFokus;
    url?: string;
  }) =>
    apiFetch<RisetWebResponse>("/agent/riset-web", {
      method: "POST",
      idempotent: true,
      body: JSON.stringify(payload),
    }),
};

/** 17. Audit Trail (2 endpoints) */
export const auditApi = {
  list: (params?: {
    limit?: number;
    cursor?: string;
    aksi?: string;
    entitas?: string;
  }) =>
    apiFetch<{ items?: AuditLogDto[]; nextCursor?: string | null } | AuditLogDto[]>(
      "/audit",
      { query: params }
    ),

  verify: () =>
    apiFetch<{ valid?: boolean; checked?: number; message?: string; [key: string]: unknown }>(
      "/audit/verify"
    ),
};

export interface PengaturanEvaluasiDto {
  aktif?: boolean;
  jamEvaluasiHarian?: string;
  maksRonde?: number;
  autoSaranHarga?: boolean;
  [key: string]: unknown;
}

/** 18. Evaluasi Harian Adaptif (SRS-02: 10 endpoints + SSE stream) */
export const evaluasiApi = {
  mulai: (payload: MulaiEvaluasiRequest) =>
    apiFetch<MulaiEvaluasiResponse>(EVALUASI_ENDPOINTS.mulai, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getAktif: () =>
    apiFetch<EvaluasiAktifResponse>(EVALUASI_ENDPOINTS.aktif),

  list: () =>
    apiFetch<{ items?: Evaluasi[]; data?: Evaluasi[] } | Evaluasi[]>(
      EVALUASI_ENDPOINTS.mulai
    ),

  listKandidatAgent: () =>
    apiFetch<
      | { items?: KandidatAgentEvaluasi[]; kandidat?: KandidatAgentEvaluasi[] }
      | KandidatAgentEvaluasi[]
    >(EVALUASI_ENDPOINTS.kandidatAgent),

  getDetail: (id: string) =>
    apiFetch<Evaluasi>(EVALUASI_ENDPOINTS.detail(id)),

  getSesi: (sesiId: string) =>
    apiFetch<SesiPertanyaan>(EVALUASI_ENDPOINTS.sesi(sesiId)),

  simpanDraf: (sesiId: string, payload: JawabRequest) =>
    apiFetch<SesiPertanyaan>(EVALUASI_ENDPOINTS.draf(sesiId), {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  kirimJawaban: (
    sesiId: string,
    payload: JawabRequest,
    idempotencyKey?: string
  ) =>
    apiFetch<{ sesi?: SesiPertanyaan; evaluasi?: Evaluasi; [key: string]: unknown }>(
      EVALUASI_ENDPOINTS.jawab(sesiId),
      {
        method: "POST",
        idempotent: true,
        idempotencyKey,
        body: JSON.stringify(payload),
      }
    ),

  terapkanSaran: (saranId: string) =>
    apiFetch<SaranPenyesuaian>(EVALUASI_ENDPOINTS.terapkanSaran(saranId), {
      method: "POST",
      body: JSON.stringify({}),
    }),

  abaikanSaran: (saranId: string) =>
    apiFetch<SaranPenyesuaian>(EVALUASI_ENDPOINTS.abaikanSaran(saranId), {
      method: "POST",
      body: JSON.stringify({}),
    }),

  getPengaturan: () =>
    apiFetch<PengaturanEvaluasiDto>(EVALUASI_ENDPOINTS.pengaturan),

  updatePengaturan: (payload: Partial<PengaturanEvaluasiDto>) =>
    apiFetch<PengaturanEvaluasiDto>(EVALUASI_ENDPOINTS.pengaturan, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  subscribeRunEvents: (
    runId: string,
    options: Omit<SseStreamOptions, "onEvent" | "isTerminalEvent"> & {
      onEvent: (event: KejadianStream, rawFrame: SseEventFrame) => void;
    }
  ) =>
    openSseStream(EVALUASI_ENDPOINTS.stream(runId), {
      ...options,
      onEvent: (frame) => {
        const typed = {
          event: frame.event,
          data: frame.data,
        } as KejadianStream;
        options.onEvent(typed, frame);
      },
      isTerminalEvent: (frame) =>
        frame.event === "run.akhir" || frame.event === "run.gagal",
    }),
};
