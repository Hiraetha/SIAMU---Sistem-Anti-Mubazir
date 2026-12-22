import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  Camera,
  CheckCircle,
  CircleNotch,
  FileCsv,
  FileText,
  Receipt,
  Trash,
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

interface NotaImportModalProps {
  open: boolean;
  onClose: () => void;
  onDemoScanFallback: () => void;
}

type ImportTab = "foto" | "teks" | "csv" | "manual";

export function NotaImportModal({
  open,
  onClose,
  onDemoScanFallback,
}: NotaImportModalProps) {
  const { isAuthenticated } = useAuth();
  const { liveBahan, liveSuppliers, syncFromBackend } = useWarung();

  const [tab, setTab] = useState<ImportTab>("foto");
  const [file, setFile] = useState<File | null>(null);
  const [nomorNota, setNomorNota] = useState("");
  const [tglNota, setTglNota] = useState(() => getTodayJakartaIso());
  const [supplierId, setSupplierId] = useState("");
  const [rawText, setRawText] = useState("");
  const [csvText, setCsvText] = useState(
    "namaBahan,qty,satuan,hargaTotal,tglKedaluwarsa\nDada Ayam Fillet,2,kg,92000,2026-12-25"
  );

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
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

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
        if (!csvText.trim()) {
          setErrorMsg("Isi teks CSV terlebih dahulu.");
          setBusy(false);
          return;
        }
        result = await imporStokApi.create({
          tipe: "csv",
          csvText: csvText.trim(),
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
      setErrorMsg(getFriendlyErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmImport = async (overrideDuplicate = false) => {
    if (!staged) return;
    setBusy(true);
    setErrorMsg("");
    try {
      await imporStokApi.konfirmasi(staged.id, { overrideDuplicate });
      setStatusMsg(
        "Impor stok dikonfirmasi. Batch FEFO dan mutasi stok berhasil tercatat."
      );
      setStaged(null);
      setDuplicatePrompt(false);
      await syncFromBackend();
    } catch (err) {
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
    try {
      await imporStokApi.tolak(staged.id);
      setStatusMsg("Draf impor stok ditolak dan dibatalkan.");
      setStaged(null);
      setDuplicatePrompt(false);
    } catch (err) {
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
            className="flex items-start gap-2 rounded-[14px] border border-mint-ink bg-mint-subtle px-3.5 py-2.5 text-[13px] font-medium text-mint-ink"
          >
            <WarningCircle
              size={18}
              weight="bold"
              aria-hidden="true"
              className="mt-0.5 shrink-0"
            />
            <span>{errorMsg}</span>
          </div>
        )}

        {statusMsg && (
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
        <div className="flex-1 overflow-y-auto pr-1">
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
                    { id: "csv", label: "Impor CSV", Icon: FileCsv },
                    { id: "manual", label: "Manual", Icon: Receipt },
                  ] as const
                ).map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={tab === id}
                    onClick={() => setTab(id)}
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
                  <select
                    id="nota-supplier"
                    value={supplierId}
                    onChange={(e) => setSupplierId(e.target.value)}
                    className="min-h-[42px] rounded-[12px] border border-mint-outline bg-mint-card px-3 text-[13px] text-mint-ink"
                  >
                    <option value="">Pilih supplier</option>
                    {liveSuppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nama}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {tab === "foto" && (
                <div className="flex flex-col gap-3 rounded-[18px] border border-mint-outline bg-mint-subtle p-4">
                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="nota-file"
                      className="text-[13px] font-semibold text-mint-ink"
                    >
                      Unggah Foto Nota (JPG / PNG / WebP, maks 10 MB)
                    </label>
                    <input
                      id="nota-file"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                      className="min-h-[44px] rounded-[12px] border border-mint-outline bg-mint-card p-2 text-[13px] text-mint-ink"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="nota-fallback-text"
                      className="text-[12px] font-semibold text-mint-ink"
                    >
                      Teks Fallback Opsional (jika ekstraksi vision tanpa API key)
                    </label>
                    <textarea
                      id="nota-fallback-text"
                      rows={2}
                      value={rawText}
                      onChange={(e) => setRawText(e.target.value)}
                      placeholder="Contoh: Dada ayam 2 kg Rp 92000, Bayam 5 ikat Rp 20000"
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
                    Teks Mentah Nota Belanja (POST /agent/nota/ekstrak)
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
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="nota-csv"
                    className="text-[13px] font-semibold text-mint-ink"
                  >
                    Data CSV Stok (POST /impor-stok)
                  </label>
                  <textarea
                    id="nota-csv"
                    rows={4}
                    value={csvText}
                    onChange={(e) => setCsvText(e.target.value)}
                    className="rounded-[12px] border border-mint-outline bg-mint-card p-3 font-mono text-[12px] text-mint-ink"
                  />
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
                    <select
                      id="manual-bahan-id"
                      value={manualBahanId}
                      onChange={(e) => {
                        setManualBahanId(e.target.value);
                        const match = liveBahan.find(
                          (b) => b.id === e.target.value
                        );
                        if (match && !manualNama) setManualNama(match.nama);
                      }}
                      className="min-h-[42px] rounded-[12px] border border-mint-outline bg-mint-card px-3 text-[13px]"
                    >
                      <option value="">Otomatis cocokkan nama</option>
                      {liveBahan.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.nama} ({b.satuanDasar})
                        </option>
                      ))}
                    </select>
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
                      <input
                        aria-label="Satuan bahan"
                        type="text"
                        value={manualSatuan}
                        onChange={(e) => setManualSatuan(e.target.value)}
                        placeholder="kg / gram / pcs"
                        className="min-h-[42px] rounded-[12px] border border-mint-outline bg-mint-card px-3 text-[13px]"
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

                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                          <select
                            aria-label={`Master bahan untuk ${row.namaBahan}`}
                            value={edit.bahanId}
                            onChange={(e) =>
                              setRowEdits((prev) => ({
                                ...prev,
                                [row.rowId]: {
                                  ...edit,
                                  bahanId: e.target.value,
                                },
                              }))
                            }
                            className="min-h-[38px] rounded-[10px] border border-mint-outline bg-mint-card px-2 text-[12px]"
                          >
                            <option value="">Master bahan</option>
                            {liveBahan.map((b) => (
                              <option key={b.id} value={b.id}>
                                {b.nama}
                              </option>
                            ))}
                          </select>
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
                            className="min-h-[38px] rounded-[10px] border border-mint-outline bg-mint-card px-2 text-[12px]"
                          />
                          <input
                            aria-label={`Satuan ${row.namaBahan}`}
                            type="text"
                            value={edit.satuan}
                            onChange={(e) =>
                              setRowEdits((prev) => ({
                                ...prev,
                                [row.rowId]: { ...edit, satuan: e.target.value },
                              }))
                            }
                            className="min-h-[38px] rounded-[10px] border border-mint-outline bg-mint-card px-2 text-[12px]"
                          />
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
                            className="min-h-[38px] rounded-[10px] border border-mint-outline bg-mint-card px-2 text-[12px]"
                          />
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
                            className="min-h-[38px] rounded-[10px] border border-mint-outline bg-mint-card px-2 text-[12px]"
                          />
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
                    onClick={() => setStaged(null)}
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
