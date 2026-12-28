import { useEffect, useState, type DragEvent, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  Camera,
  CheckCircle,
  CircleNotch,
  DownloadSimple,
  FileCsv,
  FileText,
  Receipt,
  Trash,
  UploadSimple,
  WarningCircle,
  X,
} from "@phosphor-icons/react";
import { useAuth } from "../context/AuthContext";
import { useWarung } from "../context/WarungContext";
import { ApiError, getFriendlyErrorMessage } from "../lib/apiClient";
import {
  agentApi,
  imporStokApi,
  type ImporStokDto,
  type ImporStokRowDto,
} from "../lib/siamuApi";
import { getTodayJakartaIso } from "../lib/siamuAdapters";
import { formatRupiah } from "../data/warungSeed";
import {
  downloadStokTemplateXlsx,
  parseStokExcelToCsv,
  STOK_TEMPLATE_FILENAME,
} from "../lib/stokTemplateExcel";
import { AppSelect } from "./AppSelect";
import { MARKET_UNITS, UnitSelect } from "./UnitSelect";

interface NotaImportModalProps {
  open: boolean;
  onClose: () => void;
  onDemoScanFallback: () => void;
}

type ImportTab = "foto" | "teks" | "csv" | "manual";

const MAX_FOTO_BYTES = 10 * 1024 * 1024;
const MAX_CSV_BYTES = 2 * 1024 * 1024;
const ALLOWED_FOTO_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const CSV_TEMPLATE_HEADER =
  "namaBahan;qty;satuan;hargaTotal;tglKedaluwarsa";
const CSV_TEMPLATE_EXCEL_CONTENT = `sep=;\r\n${CSV_TEMPLATE_HEADER}\r\n`;

function stripCsvExcelDirective(content: string): string {
  return content.replace(/^\uFEFF?sep=.\r?\n/i, "").trim();
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function downloadCsvFile(content: string, filename: string): void {
  const blob = new Blob([content], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function NotaImportModal({
  open,
  onClose,
  onDemoScanFallback,
}: NotaImportModalProps) {
  const { isAuthenticated } = useAuth();
  const { liveBahan, liveSuppliers, syncFromBackend } = useWarung();

  const [tab, setTab] = useState<ImportTab>("foto");
  const [file, setFile] = useState<File | null>(null);
  const [fotoPreviewUrl, setFotoPreviewUrl] = useState<string | null>(null);
  const [isDraggingFoto, setIsDraggingFoto] = useState(false);
  const [csvFileName, setCsvFileName] = useState("");
  const [isDraggingCsv, setIsDraggingCsv] = useState(false);
  const [nomorNota, setNomorNota] = useState("");
  const [tglNota, setTglNota] = useState(() => getTodayJakartaIso());
  const [supplierId, setSupplierId] = useState("");
  const [rawText, setRawText] = useState("");
  const [csvText, setCsvText] = useState("");

  // Manual row fields
  const [manualNama, setManualNama] = useState("");
  const [manualBahanId, setManualBahanId] = useState("");
  const [manualQty, setManualQty] = useState("1");
  const [manualSatuan, setManualSatuan] = useState("kg");
  const [manualHarga, setManualHarga] = useState("25000");
  const [manualExp, setManualExp] = useState(() => getTodayJakartaIso());

  const [staged, setStaged] = useState<ImporStokDto | null>(null);
  const [rowEdits, setRowEdits] = useState<
    Record<
      string,
      {
        bahanId: string;
        qty: string;
        satuan: string;
        hargaTotal: string;
        tglKedaluwarsa: string;
        accepted: boolean;
      }
    >
  >({});

  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [duplicatePrompt, setDuplicatePrompt] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrorMsg("");
    setStatusMsg("");
    setDuplicatePrompt(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!file) {
      setFotoPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setFotoPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const handleSelectFoto = (selected: File | null) => {
    setErrorMsg("");
    setStatusMsg("");
    if (!selected) {
      setFile(null);
      return;
    }
    if (!ALLOWED_FOTO_TYPES.has(selected.type)) {
      setErrorMsg("Format file harus JPG, PNG, atau WebP.");
      return;
    }
    if (selected.size > MAX_FOTO_BYTES) {
      setErrorMsg("Ukuran foto nota maksimal 10 MB.");
      return;
    }
    setFile(selected);
  };

  const handleFotoDrop = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setIsDraggingFoto(false);
    const dropped = e.dataTransfer.files?.[0] ?? null;
    handleSelectFoto(dropped);
  };

  const handleSelectCsvFile = async (selected: File | null) => {
    setErrorMsg("");
    setStatusMsg("");
    if (!selected) return;
    const lowerName = selected.name.toLowerCase();
    const isXlsx =
      lowerName.endsWith(".xlsx") ||
      selected.type ===
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    const isCsv = lowerName.endsWith(".csv") || selected.type === "text/csv";

    if (!isXlsx && !isCsv) {
      setErrorMsg(
        "Pilih file Excel (.xlsx) atau CSV (.csv, UTF-8, pemisah koma atau titik koma)."
      );
      return;
    }
    if (selected.size > MAX_CSV_BYTES) {
      setErrorMsg("Ukuran file maksimal 2 MB.");
      return;
    }
    try {
      const content = isXlsx
        ? await parseStokExcelToCsv(await selected.arrayBuffer())
        : stripCsvExcelDirective(await selected.text());
      setCsvText(content);
      setCsvFileName(selected.name);
      setStatusMsg(
        `File "${selected.name}" (${formatFileSize(selected.size)}) berhasil dimuat. Klik "Proses ke Tabel Staging" untuk validasi per baris.`
      );
    } catch {
      setErrorMsg(
        isXlsx
          ? "Gagal membaca file Excel (.xlsx). Pastikan memakai templat SIAMU."
          : "Gagal membaca isi file CSV."
      );
    }
  };

  const handleCsvDrop = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setIsDraggingCsv(false);
    const dropped = e.dataTransfer.files?.[0] ?? null;
    void handleSelectCsvFile(dropped);
  };

  const handleDownloadExcelTemplate = async () => {
    setErrorMsg("");
    setStatusMsg("");
    try {
      await downloadStokTemplateXlsx();
      setStatusMsg(
        `Templat Excel "${STOK_TEMPLATE_FILENAME}" berhasil diunduh. Isi tabel berwarna di Excel lalu unggah kembali ke kotak di bawah.`
      );
    } catch {
      setErrorMsg("Gagal membuat file templat Excel (.xlsx).");
    }
  };

  const handleDownloadCsvTemplate = () => {
    setErrorMsg("");
    const filename = "templat-impor-stok-siamu.csv";
    downloadCsvFile(CSV_TEMPLATE_EXCEL_CONTENT, filename);
    setStatusMsg(
      `Templat CSV "${filename}" berhasil diunduh. Silakan isi datanya lalu unggah kembali.`
    );
  };

  const hydrateStaged = (dto: ImporStokDto) => {
    setStaged(dto);
    const rows = dto.rows ?? dto.baris ?? [];
    const map: typeof rowEdits = {};
    rows.forEach((r) => {
      map[r.rowId] = {
        bahanId: r.bahanId ?? "",
        qty: String(r.qty ?? 1),
        satuan: r.satuan ?? "gram",
        hargaTotal: String(r.hargaTotal ?? 0),
        tglKedaluwarsa: r.tglKedaluwarsa?.slice(0, 10) ?? "",
        accepted: r.accepted ?? true,
      };
    });
    setRowEdits(map);
    setDuplicatePrompt(Boolean(dto.duplicateSuspected));
  };

  const handleUploadOrCreate = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setStatusMsg("");
    setDuplicatePrompt(false);

    if (!isAuthenticated) {
      onDemoScanFallback();
      onClose();
      return;
    }

    setBusy(true);
    try {
      let result: ImporStokDto;
      if (tab === "foto") {
        if (!file) {
          setErrorMsg("Pilih file foto nota (JPG, PNG, atau WebP, maks 10 MB).");
          setBusy(false);
          return;
        }
        result = await agentApi.uploadNota({
          file,
          nomorNota: nomorNota.trim() || undefined,
          tglNota: tglNota || undefined,
          supplierId: supplierId || undefined,
          rawText: rawText.trim() || undefined,
        });
      } else if (tab === "teks") {
        if (!rawText.trim()) {
          setErrorMsg("Tempelkan teks nota yang ingin diekstrak.");
          setBusy(false);
          return;
        }
        result = await agentApi.ekstrakNota({
          rawText: rawText.trim(),
          nomorNota: nomorNota.trim() || undefined,
          tglNota: tglNota || undefined,
          supplierId: supplierId || undefined,
        });
      } else if (tab === "csv") {
        const cleanCsv = stripCsvExcelDirective(csvText);
        if (!cleanCsv) {
          setErrorMsg("Unggah file CSV atau isi data CSV terlebih dahulu.");
          setBusy(false);
          return;
        }
        result = await imporStokApi.create({
          tipe: "csv",
          csvText: cleanCsv,
          nomorNota: nomorNota.trim() || undefined,
          tglNota: tglNota || undefined,
          supplierId: supplierId || undefined,
        });
      } else {
        if (!manualNama.trim()) {
          setErrorMsg("Nama bahan wajib diisi untuk input manual.");
          setBusy(false);
          return;
        }
        result = await imporStokApi.create({
          tipe: "manual",
          nomorNota: nomorNota.trim() || undefined,
          tglNota: tglNota || undefined,
          supplierId: supplierId || undefined,
          rows: [
            {
              namaBahan: manualNama.trim(),
              bahanId: manualBahanId || undefined,
              qty: Number(manualQty) || 1,
              satuan: manualSatuan.trim() || "gram",
              hargaTotal: Number(manualHarga) || 0,
              tglKedaluwarsa: manualExp || undefined,
            },
          ],
        });
      }

      // Fetch full staged detail to inspect all OCR flags
      const full = result.id
        ? await imporStokApi.getById(result.id).catch(() => result)
        : result;
      hydrateStaged(full);
      setStatusMsg(
        "Draf impor stok berhasil dibuat. Periksa baris staging sebelum konfirmasi ke batch FEFO."
      );
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSaveRow = async (row: ImporStokRowDto) => {
    if (!staged) return;
    const draft = rowEdits[row.rowId];
    if (!draft) return;

    setBusy(true);
    setErrorMsg("");
    setStatusMsg("");
    try {
      await imporStokApi.updateRow(staged.id, row.rowId, {
        bahanId: draft.bahanId || undefined,
        qty: Number(draft.qty),
        satuan: draft.satuan,
        hargaTotal: Number(draft.hargaTotal),
        tglKedaluwarsa: draft.tglKedaluwarsa || undefined,
        accepted: draft.accepted,
      });
      const refreshed = await imporStokApi.getById(staged.id);
      hydrateStaged(refreshed);
      setStatusMsg(`Baris "${row.namaBahan}" berhasil diperbarui.`);
    } catch (err) {
      setStatusMsg("");
      setErrorMsg(getFriendlyErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmImport = async (overrideDuplicate = false) => {
    if (!staged) return;
    setBusy(true);
    setErrorMsg("");
    setStatusMsg("");
    try {
      await imporStokApi.konfirmasi(staged.id, { overrideDuplicate });
      setStatusMsg(
        "Impor stok dikonfirmasi. Batch FEFO dan mutasi stok berhasil tercatat."
      );
      setStaged(null);
      setDuplicatePrompt(false);
      await syncFromBackend();
    } catch (err) {
      setStatusMsg("");
      if (err instanceof ApiError && err.code === "DUPLICATE_SUSPECTED") {
        setDuplicatePrompt(true);
        setErrorMsg(getFriendlyErrorMessage(err));
      } else {
        setErrorMsg(getFriendlyErrorMessage(err));
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRejectImport = async () => {
    if (!staged) return;
    setBusy(true);
    setErrorMsg("");
    setStatusMsg("");
    try {
      await imporStokApi.tolak(staged.id);
      setStatusMsg("Draf impor stok ditolak dan dibatalkan.");
      setStaged(null);
      setDuplicatePrompt(false);
    } catch (err) {
      setStatusMsg("");
      setErrorMsg(getFriendlyErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (!open) return null;

  const stagedRows = staged?.rows ?? staged?.baris ?? [];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-impor-nota-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-mint-ink/45 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="dash-fade flex max-h-[90dvh] w-full max-w-[780px] flex-col gap-4 overflow-hidden rounded-tl-[8px] rounded-tr-[40px] rounded-br-[40px] rounded-bl-[40px] border border-mint-ink bg-mint-card p-5 shadow-[0_24px_60px_rgba(0,0,0,0.22)] sm:p-6">
        {/* Header */}
        <header className="flex items-start justify-between gap-3 border-b border-mint-outline pb-3">
          <div className="flex flex-col gap-1">
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-spring-mint px-2.5 py-0.5 text-[12px] font-bold text-mint-ink">
              <Receipt size={14} weight="bold" aria-hidden="true" />
              <span>Impor Stok &amp; Staging FEFO</span>
            </span>
            <h2
              id="modal-impor-nota-title"
              className="font-display text-[22px] font-bold leading-tight text-mint-ink"
            >
              Scan Foto Nota, Ekstrak Teks, CSV, atau Input Manual
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog impor nota"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-mint-outline bg-mint-subtle text-mint-ink hover:bg-mint-card"
          >
            <X size={18} weight="bold" aria-hidden="true" />
          </button>
        </header>

        {/* Unauthenticated Demo Notice */}
        {!isAuthenticated && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] border border-mint-ink bg-mint-canvas p-3.5 text-[13px] text-mint-ink">
            <span>
              Mode Demo aktif. Masuk akun untuk upload foto nota OCR live ke
              API, atau jalankan simulasi scan demo langsung.
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onDemoScanFallback();
                  onClose();
                }}
                className="min-h-[40px] rounded-full border border-mint-ink bg-spring-mint px-4 text-[13px] font-semibold text-mint-ink hover:bg-spring-mint-hover"
              >
                Jalankan Simulasi Demo
              </button>
              <Link
                to="/login"
                className="inline-flex min-h-[40px] items-center rounded-full bg-mint-ink px-4 text-[13px] font-semibold text-mint-on-dark"
              >
                Masuk Akun
              </Link>
            </div>
          </div>
        )}

        {/* Feedback banners */}
        {errorMsg && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-[14px] border border-red-300 bg-red-50 px-3.5 py-2.5 text-[13px] font-medium text-red-700"
          >
            <WarningCircle
              size={18}
              weight="bold"
              aria-hidden="true"
              className="mt-0.5 shrink-0 text-red-600"
            />
            <span>{errorMsg}</span>
          </div>
        )}

        {!errorMsg && statusMsg && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-[14px] border border-mint-ink bg-spring-mint/60 px-3.5 py-2.5 text-[13px] font-semibold text-mint-ink"
          >
            <CheckCircle
              size={18}
              weight="bold"
              aria-hidden="true"
              className="mt-0.5 shrink-0"
            />
            <span>{statusMsg}</span>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-1.5">
          {!staged ? (
            <form onSubmit={handleUploadOrCreate} className="flex flex-col gap-4">
              {/* Source mode tabs */}
              <div
                role="tablist"
                aria-label="Sumber impor stok"
                className="grid grid-cols-2 gap-1 rounded-[18px] border border-mint-outline bg-mint-subtle p-1 sm:grid-cols-4"
              >
                {(
                  [
                    { id: "foto", label: "Foto Nota", Icon: Camera },
                    { id: "teks", label: "Teks Nota", Icon: FileText },
                    { id: "csv", label: "Excel / CSV", Icon: FileCsv },
                    { id: "manual", label: "Manual", Icon: Receipt },
                  ] as const
                ).map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={tab === id}
                    onClick={() => {
                      setTab(id);
                      setErrorMsg("");
                      setStatusMsg("");
                    }}
                    className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-[14px] px-3 text-[13px] font-semibold transition-colors ${
                      tab === id
                        ? "bg-mint-ink text-mint-on-dark"
                        : "text-mint-muted hover:text-mint-ink"
                    }`}
                  >
                    <Icon size={15} weight="bold" aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>

              {/* Common metadata */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="nota-nomor"
                    className="text-[12px] font-semibold text-mint-ink"
                  >
                    Nomor Nota (Opsional)
                  </label>
                  <input
                    id="nota-nomor"
                    type="text"
                    value={nomorNota}
                    onChange={(e) => setNomorNota(e.target.value)}
                    placeholder="NOTA-2026-001"
                    className="min-h-[42px] rounded-[12px] border border-mint-outline bg-mint-card px-3 text-[13px] text-mint-ink"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="nota-tanggal"
                    className="text-[12px] font-semibold text-mint-ink"
                  >
                    Tanggal Nota
                  </label>
                  <input
                    id="nota-tanggal"
                    type="date"
                    value={tglNota}
                    onChange={(e) => setTglNota(e.target.value)}
                    className="min-h-[42px] rounded-[12px] border border-mint-outline bg-mint-card px-3 text-[13px] text-mint-ink"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="nota-supplier"
                    className="text-[12px] font-semibold text-mint-ink"
                  >
                    Supplier (Opsional)
                  </label>
                  <AppSelect
                    id="nota-supplier"
                    value={supplierId}
                    onChange={setSupplierId}
                    options={[
                      { value: "", label: "Pilih supplier" },
                      ...liveSuppliers.map((s) => ({
                        value: s.id,
                        label: s.nama,
                      })),
                    ]}
                    className="min-h-[42px] rounded-[12px] px-3 text-[13px]"
                  />
                </div>
              </div>

              {tab === "foto" && (
                <div className="flex flex-col gap-3 rounded-[18px] border border-mint-outline bg-mint-subtle p-4">
                  <div className="flex flex-col gap-1.5">
                    <span className="text-[13px] font-semibold text-mint-ink">
                      Unggah Foto Nota Belanja
                    </span>
                    <label
                      htmlFor="nota-file"
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDraggingFoto(true);
                      }}
                      onDragLeave={() => setIsDraggingFoto(false)}
                      onDrop={handleFotoDrop}
                      className={`group flex cursor-pointer flex-col items-center justify-center gap-2.5 rounded-[16px] border-2 border-dashed p-5 text-center transition-colors ${
                        isDraggingFoto
                          ? "border-mint-ink bg-mint-canvas"
                          : file
                            ? "border-mint-ink bg-mint-card"
                            : "border-mint-outline bg-mint-card hover:border-mint-ink hover:bg-mint-canvas/50"
                      }`}
                    >
                      <input
                        id="nota-file"
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) =>
                          handleSelectFoto(e.target.files?.[0] ?? null)
                        }
                        className="sr-only"
                      />

                      {file ? (
                        <div className="flex w-full flex-wrap items-center justify-between gap-3 text-left">
                          <div className="flex items-center gap-3">
                            {fotoPreviewUrl ? (
                              <img
                                src={fotoPreviewUrl}
                                alt="Pratinjau foto nota"
                                className="h-14 w-14 rounded-[12px] border border-mint-outline object-cover"
                              />
                            ) : (
                              <span className="flex h-14 w-14 items-center justify-center rounded-[12px] bg-spring-mint text-mint-ink">
                                <Camera size={24} weight="bold" aria-hidden="true" />
                              </span>
                            )}
                            <div className="flex flex-col">
                              <span className="max-w-[260px] truncate text-[13px] font-bold text-mint-ink sm:max-w-[360px]">
                                {file.name}
                              </span>
                              <span className="text-[12px] text-mint-muted">
                                {formatFileSize(file.size)} · Siap diproses
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="inline-flex min-h-[36px] items-center rounded-full border border-mint-ink bg-mint-subtle px-3.5 text-[12px] font-semibold text-mint-ink">
                              Ganti Foto
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setFile(null);
                              }}
                              className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-red-200 bg-red-50 px-3 text-[12px] font-semibold text-red-600 hover:bg-red-100"
                            >
                              <Trash size={14} weight="bold" aria-hidden="true" />
                              <span>Hapus</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <span className="flex h-11 w-11 items-center justify-center rounded-full border border-mint-ink bg-spring-mint text-mint-ink transition-transform group-hover:scale-105">
                            <UploadSimple size={22} weight="bold" aria-hidden="true" />
                          </span>
                          <div className="flex flex-col gap-0.5">
                            <span className="text-[14px] font-bold text-mint-ink">
                              Klik di sini atau tarik foto nota ke kotak ini
                            </span>
                            <span className="text-[12px] text-mint-muted">
                              Format JPG, PNG, atau WebP · Maksimal 10 MB
                            </span>
                          </div>
                          <span className="inline-flex min-h-[36px] items-center rounded-full bg-mint-ink px-4 text-[12px] font-semibold text-mint-on-dark">
                            Pilih Foto Nota
                          </span>
                        </>
                      )}
                    </label>
                  </div>
                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="nota-fallback-text"
                      className="text-[12px] font-semibold text-mint-ink"
                    >
                      Catatan Tambahan Nota (Opsional)
                    </label>
                    <textarea
                      id="nota-fallback-text"
                      rows={2}
                      value={rawText}
                      onChange={(e) => setRawText(e.target.value)}
                      placeholder="Jika tulisan di foto kurang jelas, tulis ringkasan belanja di sini (mis: Dada ayam 2 kg Rp 92000, Bayam 5 ikat Rp 20000)"
                      className="rounded-[12px] border border-mint-outline bg-mint-card p-2.5 text-[13px] text-mint-ink"
                    />
                  </div>
                </div>
              )}

              {tab === "teks" && (
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="nota-raw-text"
                    className="text-[13px] font-semibold text-mint-ink"
                  >
                    Teks Mentah Nota Belanja
                  </label>
                  <textarea
                    id="nota-raw-text"
                    rows={4}
                    value={rawText}
                    onChange={(e) => setRawText(e.target.value)}
                    placeholder="Tempel catatan belanja pasar, mis: Ayam fillet 3 kg 138000, Tempe 10 papan 55000"
                    className="rounded-[12px] border border-mint-outline bg-mint-card p-3 text-[13px] text-mint-ink"
                  />
                </div>
              )}

              {tab === "csv" && (
                <div className="flex flex-col gap-3 rounded-[18px] border border-mint-outline bg-mint-subtle p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-col">
                      <span className="text-[13px] font-semibold text-mint-ink">
                        Impor Stok dari Excel (.xlsx) atau CSV
                      </span>
                      <span className="text-[12px] text-mint-muted">
                        Unduh templat tabel berwarna (.xlsx), isi data stok, lalu unggah untuk divalidasi per baris sebelum disimpan.
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleDownloadExcelTemplate()}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-mint-ink bg-spring-mint px-4 text-[12px] font-semibold text-mint-ink hover:bg-spring-mint-hover"
                      >
                        <DownloadSimple size={15} weight="bold" aria-hidden="true" />
                        <span>Unduh Templat Excel (.xlsx)</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadCsvTemplate}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-full border border-mint-outline bg-mint-card px-3 text-[12px] font-semibold text-mint-ink hover:bg-mint-canvas"
                      >
                        <span>Unduh Templat CSV</span>
                      </button>
                    </div>
                  </div>

                  <label
                    htmlFor="nota-csv-file"
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDraggingCsv(true);
                    }}
                    onDragLeave={() => setIsDraggingCsv(false)}
                    onDrop={handleCsvDrop}
                    className={`flex cursor-pointer flex-wrap items-center justify-between gap-2 rounded-[14px] border-2 border-dashed px-4 py-3 transition-colors ${
                      isDraggingCsv
                        ? "border-mint-ink bg-mint-canvas"
                        : "border-mint-outline bg-mint-card hover:border-mint-ink"
                    }`}
                  >
                    <input
                      id="nota-csv-file"
                      type="file"
                      accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                      onChange={(e) =>
                        void handleSelectCsvFile(e.target.files?.[0] ?? null)
                      }
                      className="sr-only"
                    />
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-mint-subtle text-mint-ink">
                        <FileCsv size={18} weight="bold" aria-hidden="true" />
                      </span>
                      <div className="flex flex-col">
                        <span className="text-[13px] font-semibold text-mint-ink">
                          {csvFileName
                            ? `File dimuat: ${csvFileName}`
                            : "Klik atau tarik file .xlsx atau .csv ke sini"}
                        </span>
                        <span className="text-[11px] text-mint-muted">
                          Excel (.xlsx) atau CSV (UTF-8, koma/titik koma) · Maksimal 2 MB
                        </span>
                      </div>
                    </div>
                    <span className="inline-flex min-h-[34px] items-center rounded-full border border-mint-outline bg-mint-subtle px-3 text-[12px] font-semibold text-mint-ink">
                      Pilih File
                    </span>
                  </label>

                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="nota-csv"
                      className="text-[12px] font-semibold text-mint-ink"
                    >
                      Pratinjau Data Tabel (atau tempel CSV langsung)
                    </label>
                    <textarea
                      id="nota-csv"
                      rows={4}
                      value={csvText}
                      onChange={(e) => setCsvText(e.target.value)}
                      placeholder={`${CSV_TEMPLATE_HEADER}\nDada Ayam Fillet;2;kg;92000;2026-12-25`}
                      className="rounded-[12px] border border-mint-outline bg-mint-card p-3 font-mono text-[12px] text-mint-ink"
                    />
                  </div>
                </div>
              )}

              {tab === "manual" && (
                <div className="grid grid-cols-1 gap-3 rounded-[18px] border border-mint-outline bg-mint-subtle p-4 sm:grid-cols-2">
                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="manual-nama"
                      className="text-[12px] font-semibold text-mint-ink"
                    >
                      Nama Bahan
                    </label>
                    <input
                      id="manual-nama"
                      type="text"
                      value={manualNama}
                      onChange={(e) => setManualNama(e.target.value)}
                      placeholder="Contoh: Dada Ayam Fillet"
                      className="min-h-[42px] rounded-[12px] border border-mint-outline bg-mint-card px-3 text-[13px]"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="manual-bahan-id"
                      className="text-[12px] font-semibold text-mint-ink"
                    >
                      Cocokkan Master Bahan (Opsional)
                    </label>
                    <AppSelect
                      id="manual-bahan-id"
                      value={manualBahanId}
                      onChange={(val) => {
                        setManualBahanId(val);
                        const match = liveBahan.find((b) => b.id === val);
                        if (match) {
                          if (!manualNama) setManualNama(match.nama);
                          setManualSatuan(match.satuanDasar);
                        }
                      }}
                      options={[
                        { value: "", label: "Otomatis cocokkan nama" },
                        ...liveBahan.map((b) => ({
                          value: b.id,
                          label: `${b.nama} (${b.satuanDasar})`,
                        })),
                      ]}
                      className="min-h-[42px] rounded-[12px] px-3 text-[13px]"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="manual-qty"
                      className="text-[12px] font-semibold text-mint-ink"
                    >
                      Jumlah &amp; Satuan
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        id="manual-qty"
                        type="number"
                        step="any"
                        min={0.01}
                        value={manualQty}
                        onChange={(e) => setManualQty(e.target.value)}
                        className="min-h-[42px] rounded-[12px] border border-mint-outline bg-mint-card px-3 text-[13px]"
                      />
                      <UnitSelect
                        id="manual-satuan"
                        value={manualSatuan}
                        onChange={setManualSatuan}
                        className="min-h-[42px] rounded-[12px] px-3 text-[13px]"
                      />
                    </div>
                  </div>
                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="manual-harga"
                      className="text-[12px] font-semibold text-mint-ink"
                    >
                      Total Harga (Rp) &amp; Kedaluwarsa
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        id="manual-harga"
                        type="number"
                        min={0}
                        value={manualHarga}
                        onChange={(e) => setManualHarga(e.target.value)}
                        className="min-h-[42px] rounded-[12px] border border-mint-outline bg-mint-card px-3 text-[13px]"
                      />
                      <input
                        aria-label="Tanggal kedaluwarsa"
                        type="date"
                        value={manualExp}
                        onChange={(e) => setManualExp(e.target.value)}
                        className="min-h-[42px] rounded-[12px] border border-mint-outline bg-mint-card px-2 text-[12px]"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] rounded-[28px] border border-mint-outline bg-mint-card px-5 text-[14px] font-semibold text-mint-ink hover:bg-mint-subtle"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-[28px] bg-mint-ink px-6 text-[14px] font-semibold text-mint-on-dark hover:bg-mint-ink-hover disabled:opacity-60"
                >
                  {busy && (
                    <CircleNotch
                      size={16}
                      weight="bold"
                      aria-hidden="true"
                      className="animate-spin"
                    />
                  )}
                  <span>
                    {isAuthenticated
                      ? "Proses ke Tabel Staging"
                      : "Jalankan Simulasi Demo"}
                  </span>
                </button>
              </div>
            </form>
          ) : (
            /* Staging Review Table */
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[16px] border border-mint-outline bg-mint-subtle px-4 py-3 text-[13px]">
                <div>
                  <strong className="text-mint-ink">ID Impor:</strong>{" "}
                  <span className="font-mono text-[12px]">{staged.id}</span>
                  {staged.totalNota ? (
                    <span className="ml-3 font-semibold text-mint-ink">
                      Total: {formatRupiah(staged.totalNota)}
                    </span>
                  ) : null}
                </div>
                <span className="rounded-full bg-spring-mint px-2.5 py-0.5 text-[11px] font-bold text-mint-ink">
                  {stagedRows.length} baris staging
                </span>
              </div>

              {duplicatePrompt && (
                <div
                  role="alert"
                  className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-mint-ink bg-mint-canvas p-3.5 text-[13px]"
                >
                  <span className="font-semibold text-mint-ink">
                    Nota ini terdeteksi mirip impor sebelumnya. Tetap konfirmasi
                    sebagai nota baru?
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleConfirmImport(true)}
                    className="min-h-[40px] rounded-full bg-mint-ink px-4 text-[13px] font-semibold text-mint-on-dark"
                  >
                    Konfirmasi Override Duplikat
                  </button>
                </div>
              )}

              {stagedRows.length === 0 ? (
                <p className="rounded-[16px] border border-mint-outline bg-mint-subtle p-4 text-center text-[13px] text-mint-muted">
                  Tidak ada baris item yang terbaca dari nota ini.
                </p>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {stagedRows.map((row) => {
                    const edit = rowEdits[row.rowId];
                    if (!edit) return null;
                    const flags = row.flags ?? [];
                    return (
                      <div
                        key={row.rowId}
                        className="flex flex-col gap-2 rounded-[18px] border border-mint-outline bg-mint-subtle p-3.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-display text-[15px] font-bold text-mint-ink">
                              {row.namaBahan}
                            </span>
                            {!edit.bahanId && (
                              <span className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                                Belum ada di Master Bahan
                              </span>
                            )}
                            {row.perluCek && (
                              <span className="rounded-full border border-mint-ink bg-spring-mint px-2 py-0.5 text-[11px] font-bold text-mint-ink">
                                Perlu Cek (OCR rendah)
                              </span>
                            )}
                            {flags.map((flag) => (
                              <span
                                key={flag}
                                className="rounded-full border border-mint-ink bg-mint-card px-2 py-0.5 text-[11px] font-bold text-mint-ink"
                              >
                                {flag}
                              </span>
                            ))}
                          </div>
                          <label className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-mint-ink">
                            <input
                              type="checkbox"
                              checked={edit.accepted}
                              onChange={(e) =>
                                setRowEdits((prev) => ({
                                  ...prev,
                                  [row.rowId]: {
                                    ...edit,
                                    accepted: e.target.checked,
                                  },
                                }))
                              }
                            />
                            <span>Terima baris</span>
                          </label>
                        </div>

                        {!edit.bahanId && (
                          <p className="text-[11px] text-mint-muted">
                            Bahan ini belum cocok di Master Bahan (tidak dibuat otomatis). Pilih dari daftar Master Bahan di bawah atau tambahkan dulu di menu Operasional.
                          </p>
                        )}

                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                          <div className="flex flex-col gap-0.5">
                            <span className="text-[10px] font-semibold text-mint-muted">
                              Master Bahan
                            </span>
                            <AppSelect
                              ariaLabel={`Master bahan untuk ${row.namaBahan}`}
                              value={edit.bahanId}
                              onChange={(val) =>
                                setRowEdits((prev) => ({
                                  ...prev,
                                  [row.rowId]: {
                                    ...edit,
                                    bahanId: val,
                                  },
                                }))
                              }
                              options={[
                                { value: "", label: "Pilih bahan" },
                                ...liveBahan.map((b) => ({
                                  value: b.id,
                                  label: `${b.nama} (${b.satuanDasar})`,
                                })),
                              ]}
                              className="min-h-[38px] rounded-[10px] px-2 text-[12px]"
                            />
                          </div>
                          <div className="flex flex-col gap-0.5">
                            <span className="text-[10px] font-semibold text-mint-muted">
                              Jumlah
                            </span>
                            <input
                              aria-label={`Jumlah ${row.namaBahan}`}
                              type="number"
                              step="any"
                              value={edit.qty}
                              onChange={(e) =>
                                setRowEdits((prev) => ({
                                  ...prev,
                                  [row.rowId]: { ...edit, qty: e.target.value },
                                }))
                              }
                              className="min-h-[38px] w-full rounded-[10px] border border-mint-outline bg-mint-card px-2 text-[12px]"
                            />
                          </div>
                          <div className="flex flex-col gap-0.5">
                            <span className="text-[10px] font-semibold text-mint-muted">
                              Satuan
                            </span>
                            <UnitSelect
                              id={`staging-satuan-${row.rowId}`}
                              value={edit.satuan}
                              onChange={(val) =>
                                setRowEdits((prev) => ({
                                  ...prev,
                                  [row.rowId]: { ...edit, satuan: val },
                                }))
                              }
                              options={
                                edit.satuan &&
                                !(MARKET_UNITS as readonly string[]).includes(
                                  edit.satuan
                                )
                                  ? [edit.satuan, ...MARKET_UNITS]
                                  : MARKET_UNITS
                              }
                              className="min-h-[38px] rounded-[10px] px-2 text-[12px]"
                            />
                          </div>
                          <div className="flex flex-col gap-0.5">
                            <span className="text-[10px] font-semibold text-mint-muted">
                              Total Harga (Rp)
                            </span>
                            <input
                              aria-label={`Total harga ${row.namaBahan}`}
                              type="number"
                              value={edit.hargaTotal}
                              onChange={(e) =>
                                setRowEdits((prev) => ({
                                  ...prev,
                                  [row.rowId]: {
                                    ...edit,
                                    hargaTotal: e.target.value,
                                  },
                                }))
                              }
                              className="min-h-[38px] w-full rounded-[10px] border border-mint-outline bg-mint-card px-2 text-[12px]"
                            />
                          </div>
                          <div className="flex flex-col gap-0.5">
                            <span className="text-[10px] font-semibold text-mint-muted">
                              Kedaluwarsa
                            </span>
                            <input
                              aria-label={`Kedaluwarsa ${row.namaBahan}`}
                              type="date"
                              value={edit.tglKedaluwarsa}
                              onChange={(e) =>
                                setRowEdits((prev) => ({
                                  ...prev,
                                  [row.rowId]: {
                                    ...edit,
                                    tglKedaluwarsa: e.target.value,
                                  },
                                }))
                              }
                              className="min-h-[38px] w-full rounded-[10px] border border-mint-outline bg-mint-card px-2 text-[12px]"
                            />
                          </div>
                        </div>

                        <div className="flex justify-end">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleSaveRow(row)}
                            className="min-h-[36px] rounded-full border border-mint-ink bg-mint-card px-3.5 text-[12px] font-semibold text-mint-ink hover:bg-spring-mint"
                          >
                            Simpan Koreksi Baris
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-mint-outline pt-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleRejectImport()}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[28px] border border-mint-outline bg-mint-card px-4 text-[13px] font-semibold text-mint-muted hover:text-mint-ink"
                >
                  <Trash size={15} weight="bold" aria-hidden="true" />
                  <span>Tolak Draf</span>
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setStaged(null);
                      setErrorMsg("");
                      setStatusMsg("");
                      setDuplicatePrompt(false);
                    }}
                    className="min-h-[44px] rounded-[28px] border border-mint-outline bg-mint-card px-4 text-[13px] font-semibold text-mint-ink"
                  >
                    Upload Ulang
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleConfirmImport(false)}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-[36px] border border-mint-ink bg-spring-mint px-5 text-[14px] font-semibold text-mint-ink hover:bg-spring-mint-hover disabled:opacity-60"
                  >
                    {busy && (
                      <CircleNotch
                        size={16}
                        weight="bold"
                        aria-hidden="true"
                        className="animate-spin"
                      />
                    )}
                    <span>Konfirmasi Masuk Batch FEFO</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
