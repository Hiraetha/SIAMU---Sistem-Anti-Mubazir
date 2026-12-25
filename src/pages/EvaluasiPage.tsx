import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  ArrowsClockwise,
  CheckCircle,
  CircleNotch,
  ClipboardText,
  Clock,
  FloppyDisk,
  PaperPlaneTilt,
  Play,
  SlidersHorizontal,
  WarningCircle,
} from "@phosphor-icons/react";
import { useAuth } from "../context/AuthContext";
import { useWarung } from "../context/WarungContext";
import { useEvaluasi } from "../hooks/useEvaluasi";
import { QuestionCard } from "../components/evaluasi/QuestionRegistry";
import { SaranCards } from "../components/evaluasi/SaranCards";
import { ApiError, getFriendlyErrorMessage } from "../lib/apiClient";
import { agentApi } from "../lib/siamuApi";
import { getTodayJakartaIso } from "../lib/siamuAdapters";
import { formatRupiah, WARUNG_PROFILE } from "../data/warungSeed";
import type {
  DrafJawabanItem,
  JawabanItem,
  Pertanyaan,
  SesiPertanyaan,
} from "../lib/contracts/kontrak-evaluasi";

function getDefaultTipeHari(): "KERJA" | "AKHIR_PEKAN" | "LIBUR" {
  const day = new Date().getDay();
  return day === 0 || day === 6 ? "AKHIR_PEKAN" : "KERJA";
}

function buildInitialDraft(
  sesi: SesiPertanyaan
): Record<string, DrafJawabanItem> {
  const result: Record<string, DrafJawabanItem> = {};
  for (const p of sesi.pertanyaan) {
    if (sesi.draf && sesi.draf[p.id]) {
      result[p.id] = sesi.draf[p.id];
    }
  }
  return result;
}

function serializeJawabanList(
  pertanyaan: Pertanyaan[],
  answers: Record<string, DrafJawabanItem>
): JawabanItem[] {
  return pertanyaan.map((p) => {
    const entry = answers[p.id];
    if (!entry) {
      return { pertanyaanId: p.id, status: "LEWATI" };
    }
    if (entry.status === "DIJAWAB") {
      return {
        pertanyaanId: p.id,
        status: "DIJAWAB",
        nilai: entry.nilai,
      };
    }
    return { pertanyaanId: p.id, status: entry.status };
  });
}

function validateJawabanBeforeSubmit(
  pertanyaan: Pertanyaan[],
  answers: Record<string, DrafJawabanItem>
): Record<string, string> {
  const errors: Record<string, string> = {};

  for (const p of pertanyaan) {
    const entry = answers[p.id];
    if (!entry || entry.status !== "DIJAWAB") continue;

    if (p.tipe === "ANGKA" && typeof entry.nilai === "number") {
      const min = p.angka?.min;
      const maks = p.angka?.maks;
      if (min !== undefined && entry.nilai < min) {
        errors[p.id] = `Nilai minimal adalah ${min}.`;
      } else if (maks !== undefined && entry.nilai > maks) {
        errors[p.id] = `Nilai maksimal adalah ${maks}.`;
      }
    } else if (p.tipe === "PILIHAN_GANDA") {
      if (!Array.isArray(entry.nilai) || entry.nilai.length === 0) {
        errors[p.id] = "Pilih minimal satu opsi atau klik Tidak tahu / Lewati.";
      }
    } else if (p.tipe === "TEKS_PENDEK" && typeof entry.nilai === "string") {
      const maxLen = p.teksPendek?.maxLength ?? 140;
      if (entry.nilai.length > maxLen) {
        errors[p.id] = `Maksimal ${maxLen} karakter.`;
      }
    }
  }

  return errors;
}

function formatRemainingDuration(remainingMs: number): string {
  if (remainingMs <= 0) return "Kedaluwarsa";
  const totalMinutes = Math.floor(remainingMs / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0) return `${hours} jam ${minutes} mnt lagi`;
  return `${minutes} menit lagi`;
}

export function EvaluasiPage() {
  const { user, isAuthenticated, isOwner } = useAuth();
  const { dataSource } = useWarung();
  const {
    evaluasi,
    sesiAktif,
    riwayatEvaluasi,
    selectEvaluasiById,
    kandidatAgent,
    isProcessingAnswer,
    isSimulasi,
    isLoadingInitial,
    initialError,
    streamStatus,
    lastPingAt,
    streamError,
    logs,
    mulaiMutation,
    simpanDrafMutation,
    kirimJawabanMutation,
    terapkanSaranMutation,
    abaikanSaranMutation,
    exitSimulasi,
    refreshLive,
  } = useEvaluasi();

  const [tanggal, setTanggal] = useState(() => getTodayJakartaIso());
  const [tipeHari, setTipeHari] = useState<"KERJA" | "AKHIR_PEKAN" | "LIBUR">(
    () => getDefaultTipeHari()
  );
  const [pemicu, setPemicu] = useState<"MANUAL" | "AKHIR_HARI" | "SETELAH_NOTA">(
    "AKHIR_HARI"
  );
  const [sourceAgentRunId, setSourceAgentRunId] = useState("");
  const [catatanPemilik, setCatatanPemilik] = useState("");
  const [showResolvedSaran, setShowResolvedSaran] = useState(false);

  const [answers, setAnswers] = useState<Record<string, DrafJawabanItem>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [actionError, setActionError] = useState<string>("");
  const [actionNotice, setActionNotice] = useState<string>("");
  const [draftSavedLabel, setDraftSavedLabel] = useState<string>("");
  const [busySaranId, setBusySaranId] = useState<string | null>(null);
  const [nowTick, setNowTick] = useState<number>(() => Date.now());

  const syncedSesiKeyRef = useRef<string>("");
  const serverOffsetMsRef = useRef<number>(0);
  const draftTimerRef = useRef<number | null>(null);
  const submitKeyRef = useRef<string | null>(null);

  // Sync local answers & server clock offset whenever active session changes
  useEffect(() => {
    if (!sesiAktif) {
      syncedSesiKeyRef.current = "";
      return;
    }
    const key = `${sesiAktif.id}:${sesiAktif.versi}`;
    if (syncedSesiKeyRef.current !== key) {
      syncedSesiKeyRef.current = key;
      setAnswers(buildInitialDraft(sesiAktif));
      setFieldErrors({});
      submitKeyRef.current = null;

      const serverMs = Date.parse(sesiAktif.waktuServer);
      if (!Number.isNaN(serverMs)) {
        serverOffsetMsRef.current = serverMs - Date.now();
      } else {
        serverOffsetMsRef.current = 0;
      }
    }
  }, [sesiAktif]);

  // Countdown tick every 30s (uses server offset, not raw device clock)
  useEffect(() => {
    if (!sesiAktif) return;
    const id = window.setInterval(() => setNowTick(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, [sesiAktif]);

  const remainingMs = useMemo(() => {
    if (!sesiAktif) return null;
    const expiryMs = Date.parse(sesiAktif.kedaluwarsaPada);
    if (Number.isNaN(expiryMs)) return null;
    return expiryMs - (nowTick + serverOffsetMsRef.current);
  }, [nowTick, sesiAktif]);

  const isSesiExpired =
    sesiAktif?.status === "KEDALUWARSA" ||
    (remainingMs !== null && remainingMs <= 0);

  // Clean up debounce timer on unmount
  useEffect(() => {
    return () => {
      if (draftTimerRef.current) {
        window.clearTimeout(draftTimerRef.current);
      }
    };
  }, []);

  const scheduleDraftSave = (
    sesi: SesiPertanyaan,
    nextAnswers: Record<string, DrafJawabanItem>
  ) => {
    if (draftTimerRef.current) {
      window.clearTimeout(draftTimerRef.current);
    }
    draftTimerRef.current = window.setTimeout(() => {
      const list = serializeJawabanList(sesi.pertanyaan, nextAnswers);
      simpanDrafMutation.mutate(
        { sesiId: sesi.id, versi: sesi.versi, jawaban: list },
        {
          onSuccess: () => {
            setDraftSavedLabel(
              `Draf tersimpan ${new Date().toLocaleTimeString("id-ID", {
                hour: "2-digit",
                minute: "2-digit",
              })}`
            );
          },
          onError: () => {
            // Draft auto-save failure should not block user typing
          },
        }
      );
    }, 900);
  };

  const handleAnswerChange = (pertanyaanId: string, next: DrafJawabanItem) => {
    setFieldErrors((prev) => {
      if (!prev[pertanyaanId]) return prev;
      const copy = { ...prev };
      delete copy[pertanyaanId];
      return copy;
    });
    setActionError("");
    submitKeyRef.current = null;

    setAnswers((prev) => {
      const updated = { ...prev, [pertanyaanId]: next };
      if (sesiAktif && !isSesiExpired) {
        scheduleDraftSave(sesiAktif, updated);
      }
      return updated;
    });
  };

  const handleStartEvaluasi = async (
    e?: FormEvent,
    forceSimulasi = false
  ) => {
    e?.preventDefault();
    setActionError("");
    setActionNotice("");
    setDraftSavedLabel("");

    try {
      const res = await mulaiMutation.mutateAsync({
        tanggal,
        pemicu,
        tipeHari,
        modeDemo: forceSimulasi || !isAuthenticated ? true : undefined,
        sourceAgentRunId: sourceAgentRunId || undefined,
        catatanPemilik: catatanPemilik.trim() || undefined,
        forceSimulasi,
      });
      setActionNotice(
        res.simulasi
          ? "Mode Simulasi aktif menggunakan data sintetis. Jawab ronde 1 untuk melihat alur belajar agen."
          : "Evaluasi harian dimulai. Menunggu pertanyaan dari agen melalui stream SSE."
      );
    } catch (err) {
      setActionError(getFriendlyErrorMessage(err));
    }
  };

  const handleSubmitJawaban = async (e: FormEvent) => {
    e.preventDefault();
    if (!sesiAktif || isSesiExpired) return;

    setActionError("");
    setActionNotice("");

    const errors = validateJawabanBeforeSubmit(sesiAktif.pertanyaan, answers);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setActionError("Periksa kembali jawaban yang ditandai merah.");
      return;
    }

    if (draftTimerRef.current) {
      window.clearTimeout(draftTimerRef.current);
    }

    const payloadJawaban = serializeJawabanList(sesiAktif.pertanyaan, answers);
    const idempotencyKey =
      submitKeyRef.current ??
      (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `jawab-${sesiAktif.id}-${Date.now()}`);
    submitKeyRef.current = idempotencyKey;

    try {
      await kirimJawabanMutation.mutateAsync({
        sesiId: sesiAktif.id,
        versi: sesiAktif.versi,
        jawaban: payloadJawaban,
        idempotencyKey,
      });
      submitKeyRef.current = null;
      setDraftSavedLabel("");
      setActionNotice(
        sesiAktif.ronde < sesiAktif.maksRonde
          ? `Jawaban ronde ${sesiAktif.ronde} terkirim. Agen menyiapkan pendalaman berikutnya.`
          : "Jawaban terkirim. Agen menghitung evaluasi deterministik dan saran penyesuaian."
      );
    } catch (err) {
      if (err instanceof ApiError && err.code === "SESI_KEDALUWARSA") {
        setActionError(
          "Sesi pertanyaan sudah kedaluwarsa (melebihi 24 jam). Mulai evaluasi baru untuk hari ini."
        );
      } else {
        setActionError(getFriendlyErrorMessage(err));
      }
    }
  };

  const handleTerapkanSaran = async (saranId: string) => {
    setBusySaranId(saranId);
    setActionError("");
    setActionNotice("");
    try {
      await terapkanSaranMutation.mutateAsync(saranId);
      setActionNotice(
        "Saran penyesuaian porsi berhasil diterapkan ke target rencana besok."
      );
    } catch (err) {
      setActionError(getFriendlyErrorMessage(err));
    } finally {
      setBusySaranId(null);
    }
  };

  const handleAbaikanSaran = async (saranId: string) => {
    setBusySaranId(saranId);
    setActionError("");
    setActionNotice("");
    try {
      await abaikanSaranMutation.mutateAsync(saranId);
      setActionNotice("Saran ditandai sebagai diabaikan.");
    } catch (err) {
      setActionError(getFriendlyErrorMessage(err));
    } finally {
      setBusySaranId(null);
    }
  };

  const answeredCount = useMemo(() => {
    if (!sesiAktif) return 0;
    return sesiAktif.pertanyaan.filter((p) => Boolean(answers[p.id])).length;
  }, [answers, sesiAktif]);

  const ringkasanTeks = useMemo(() => {
    if (!evaluasi?.ringkasan) return "";
    return typeof evaluasi.ringkasan === "string"
      ? evaluasi.ringkasan
      : (evaluasi.ringkasan.teks ?? "");
  }, [evaluasi?.ringkasan]);

  const ringkasanAngka = useMemo(() => {
    if (!evaluasi?.ringkasan || typeof evaluasi.ringkasan === "string") {
      return [];
    }
    return evaluasi.ringkasan.angka ?? [];
  }, [evaluasi?.ringkasan]);

  // Perbarui pesan notice secara otomatis begitu hasil evaluasi selesai agar tidak tertahan di teks "menunggu..."
  useEffect(() => {
    if (!actionNotice || !evaluasi) return;
    if (evaluasi.status === "SELESAI") {
      setActionNotice(
        "Evaluasi selesai. Lihat ringkasan dan saran penyesuaian di bawah."
      );
    } else if (evaluasi.status === "DATA_KURANG") {
      setActionNotice(
        "Evaluasi selesai: data realisasi pada tanggal ini belum cukup untuk membuat saran penyesuaian."
      );
    }
  }, [evaluasi?.status]); // eslint-disable-line react-hooks/exhaustive-deps
  const { actionableSaran, resolvedSaran } = useMemo(() => {
    const all = evaluasi?.saran ?? [];
    const actionable = all.filter(
      (s) => s.status === "DRAF" || s.status === "MENUNGGU_APPROVAL"
    );
    const resolved = all.filter(
      (s) => s.status !== "DRAF" && s.status !== "MENUNGGU_APPROVAL"
    );
    return { actionableSaran: actionable, resolvedSaran: resolved };
  }, [evaluasi?.saran]);

  const displayedSaran = showResolvedSaran
    ? (evaluasi?.saran ?? [])
    : actionableSaran;

  const hasEvaluasiOutput = Boolean(
    evaluasi &&
      (ringkasanTeks ||
        (evaluasi.saran?.length ?? 0) > 0 ||
        (evaluasi.item?.length ?? 0) > 0 ||
        evaluasi.status === "SELESAI" ||
        evaluasi.status === "DATA_KURANG")
  );

  const statusBadgeText = useMemo(() => {
    if (!evaluasi) return "Belum dimulai";
    switch (evaluasi.status) {
      case "BERJALAN":
        return "Agen sedang menganalisis";
      case "MENUNGGU_JAWABAN": {
        const ronde = evaluasi.ronde ?? sesiAktif?.ronde ?? 1;
        const maksRonde = evaluasi.maksRonde ?? sesiAktif?.maksRonde ?? 2;
        return `Menunggu jawaban (Ronde ${ronde}/${maksRonde})`;
      }
      case "SELESAI":
        return "Evaluasi selesai";
      case "DATA_KURANG":
        return "Data belum cukup";
      case "GAGAL":
        return "Evaluasi gagal";
      default:
        return evaluasi.status;
    }
  }, [evaluasi, sesiAktif?.maksRonde, sesiAktif?.ronde]);

  const handleCancelActiveRun = async () => {
    if (!evaluasi?.runId) return;
    setActionError("");
    setActionNotice("");
    try {
      await agentApi.cancelRun(evaluasi.runId);
      await refreshLive();
      setActionNotice(
        "Sesi evaluasi aktif dibatalkan. Anda kini bisa memulai evaluasi baru."
      );
    } catch (err) {
      setActionError(getFriendlyErrorMessage(err));
    }
  };

  return (
    <div className="min-h-[100dvh] bg-mint-canvas text-mint-ink font-body antialiased selection:bg-spring-mint selection:text-mint-ink">
      <div className="mx-auto flex max-w-[1160px] flex-col gap-5 px-4 py-4 sm:px-6 sm:py-6">
        {/* Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/dashboard"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[28px] border border-mint-outline bg-mint-card px-3.5 text-[13px] font-semibold text-mint-ink transition-colors hover:bg-mint-subtle"
            >
              <ArrowLeft size={15} weight="bold" aria-hidden="true" />
              <span>Dashboard</span>
            </Link>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12px] font-semibold ${
                isSimulasi
                  ? "border-mint-ink bg-spring-mint text-mint-ink"
                  : dataSource === "live"
                    ? "border-mint-ink bg-mint-card text-mint-ink"
                    : "border-mint-outline bg-mint-card text-mint-ink"
              }`}
            >
              <span>
                {isSimulasi
                  ? "Simulasi · Data Sintetis"
                  : isAuthenticated && user
                    ? `Live  · ${user.nama} (${user.peran === "pemilik" ? "Pemilik" : "Staf"})`
                    : `Mode Demo · ${WARUNG_PROFILE.nama}`}
              </span>
            </span>

            {streamStatus !== "idle" && !isSimulasi && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-mint-outline bg-mint-card px-3 py-1 text-[12px] font-semibold text-mint-muted">
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 rounded-full ${
                    streamStatus === "connected"
                      ? "bg-brand"
                      : streamStatus === "reconnecting" ||
                          streamStatus === "connecting"
                        ? "bg-hitl"
                        : "bg-mint-muted"
                  }`}
                />
                <span>
                  {streamStatus === "connected"
                    ? `SSE Terhubung${lastPingAt ? " · Live" : ""}`
                    : streamStatus === "reconnecting"
                      ? "Menyambung ulang SSE..."
                      : streamStatus === "connecting"
                        ? "Membuka stream SSE..."
                        : "Stream selesai"}
                </span>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/operasional"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[28px] border border-mint-outline bg-mint-card px-3.5 text-[13px] font-semibold text-mint-ink transition-colors hover:bg-mint-subtle"
            >
              <SlidersHorizontal size={15} weight="bold" aria-hidden="true" />
              <span>Operasional</span>
            </Link>

            {isAuthenticated && (
              <button
                type="button"
                onClick={() => void refreshLive()}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[28px] border border-mint-outline bg-mint-card px-3.5 text-[13px] font-semibold text-mint-ink transition-colors hover:bg-mint-subtle"
              >
                <ArrowsClockwise size={15} weight="bold" aria-hidden="true" />
                <span>Sinkronkan</span>
              </button>
            )}
          </div>
        </header>

        {/* Hero / Header Card */}
        <section className="rounded-tl-[8px] rounded-tr-[40px] rounded-br-[40px] rounded-bl-[40px] border border-mint-ink bg-mint-card p-5 shadow-[0_4px_20px_rgba(0,0,0,0.035)] sm:p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex max-w-[680px] flex-col gap-2">
              <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-mint-canvas px-3 py-1 text-[12px] font-bold text-mint-ink">
                <ClipboardText size={14} weight="bold" aria-hidden="true" />
                <span>Evaluasi Harian Adaptif</span>
              </span>
              <h1 className="font-display text-[28px] font-bold leading-tight tracking-[-0.015em] text-mint-ink sm:text-[34px]">
                Tutup hari 2 menit, besok masak makin pas tanpa bahan terbuang
              </h1>
              <p className="text-[14px] leading-relaxed text-mint-muted sm:text-[15px]">
                Agen menanyakan kondisi menu habis, porsi sisa, dan respons
                harga hari ini lewat kartu pilihan cepat. Setiap jawaban menjadi
                dasar penyesuaian porsi dan usulan harga jual ke Approval
                Center.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex min-h-[38px] items-center rounded-full border border-mint-outline bg-mint-subtle px-3.5 text-[12px] font-bold text-mint-ink">
                Status: {statusBadgeText}
              </span>
              {isSimulasi && isAuthenticated && (
                <button
                  type="button"
                  onClick={exitSimulasi}
                  className="inline-flex min-h-[44px] items-center rounded-[28px] border border-mint-outline bg-mint-card px-4 text-[13px] font-semibold text-mint-ink hover:bg-mint-subtle"
                >
                  Kembali ke Live API
                </button>
              )}
            </div>
          </div>

          {/* Start Evaluation Control Row */}
          <form
            onSubmit={(e) => void handleStartEvaluasi(e, false)}
            className="mt-5 grid grid-cols-1 gap-3 border-t border-mint-outline pt-4 sm:grid-cols-2 lg:grid-cols-12"
          >
            <div className="flex flex-col gap-1 lg:col-span-3">
              <label
                htmlFor="eval-tanggal"
                className="text-[12px] font-semibold text-mint-muted"
              >
                Tanggal evaluasi
              </label>
              <input
                id="eval-tanggal"
                type="date"
                value={tanggal}
                onChange={(e) => setTanggal(e.target.value)}
                className="h-[44px] rounded-[14px] border border-mint-outline bg-mint-subtle px-3 text-[14px] font-semibold text-mint-ink focus:border-mint-ink focus:bg-mint-card focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1 lg:col-span-3">
              <label
                htmlFor="eval-tipe-hari"
                className="text-[12px] font-semibold text-mint-muted"
              >
                Tipe hari
              </label>
              <select
                id="eval-tipe-hari"
                value={tipeHari}
                onChange={(e) =>
                  setTipeHari(
                    e.target.value as "KERJA" | "AKHIR_PEKAN" | "LIBUR"
                  )
                }
                className="h-[44px] rounded-[14px] border border-mint-outline bg-mint-subtle px-3 text-[14px] font-semibold text-mint-ink focus:border-mint-ink focus:bg-mint-card focus:outline-none"
              >
                <option value="KERJA">Hari Kerja</option>
                <option value="AKHIR_PEKAN">Akhir Pekan</option>
                <option value="LIBUR">Hari Libur</option>
              </select>
            </div>

            <div className="flex flex-col gap-1 lg:col-span-2">
              <label
                htmlFor="eval-pemicu"
                className="text-[12px] font-semibold text-mint-muted"
              >
                Pemicu
              </label>
              <select
                id="eval-pemicu"
                value={pemicu}
                onChange={(e) =>
                  setPemicu(
                    e.target.value as "MANUAL" | "AKHIR_HARI" | "SETELAH_NOTA"
                  )
                }
                className="h-[44px] rounded-[14px] border border-mint-outline bg-mint-subtle px-3 text-[14px] font-semibold text-mint-ink focus:border-mint-ink focus:bg-mint-card focus:outline-none"
              >
                <option value="AKHIR_HARI">Tutup Hari</option>
                <option value="MANUAL">Manual</option>
                <option value="SETELAH_NOTA">Setelah Nota</option>
              </select>
            </div>

            <div className="flex flex-wrap items-end gap-2 sm:col-span-2 lg:col-span-4">
              <button
                type="submit"
                disabled={mulaiMutation.isPending}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-[36px] border border-mint-ink bg-spring-mint px-4 text-[14px] font-bold text-mint-ink transition-colors hover:bg-spring-mint-hover disabled:opacity-60"
              >
                {mulaiMutation.isPending ? (
                  <CircleNotch
                    size={16}
                    weight="bold"
                    aria-hidden="true"
                    className="animate-spin"
                  />
                ) : (
                  <Play size={16} weight="fill" aria-hidden="true" />
                )}
                <span>
                  {isAuthenticated
                    ? "Mulai Evaluasi Harian"
                    : "Mulai Simulasi Evaluasi"}
                </span>
              </button>

              {isAuthenticated && (
                <button
                  type="button"
                  disabled={mulaiMutation.isPending}
                  onClick={() => void handleStartEvaluasi(undefined, true)}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-[28px] border border-mint-outline bg-mint-subtle px-3.5 text-[13px] font-semibold text-mint-ink transition-colors hover:bg-mint-card disabled:opacity-60"
                >
                  Coba Simulasi
                </button>
              )}
            </div>

            {/* Kandidat Rencana Agen AI & Catatan Pemilik (Opsional) */}
            <div className="flex flex-col gap-1 sm:col-span-2 lg:col-span-6">
              <label
                htmlFor="eval-kandidat-agent"
                className="text-[12px] font-semibold text-mint-muted"
              >
                Rencana Menu dari Agen AI (Opsional)
              </label>
              <select
                id="eval-kandidat-agent"
                value={sourceAgentRunId}
                onChange={(e) => setSourceAgentRunId(e.target.value)}
                className="h-[44px] rounded-[14px] border border-mint-outline bg-mint-subtle px-3 text-[13px] font-medium text-mint-ink focus:border-mint-ink focus:bg-mint-card focus:outline-none"
              >
                <option value="">
                  {kandidatAgent.length > 0
                    ? `Pilih rencana Agen AI (${kandidatAgent.length} siap dievaluasi)`
                    : "Semua menu harian aktif (belum ada kandidat Agen AI)"}
                </option>
                {kandidatAgent.map((k, idx) => {
                  const runId = k.agentRunId ?? k.id ?? `kandidat-${idx}`;
                  const label = [
                    k.namaMenu || k.ringkasan?.slice(0, 48) || `Rencana #${idx + 1}`,
                    k.tanggal ? `(${k.tanggal.slice(0, 10)})` : "",
                    k.targetPorsi ? `· ${k.targetPorsi} porsi` : "",
                  ]
                    .filter(Boolean)
                    .join(" ");
                  return (
                    <option key={runId} value={runId}>
                      {label}
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="flex flex-col gap-1 sm:col-span-2 lg:col-span-6">
              <label
                htmlFor="eval-catatan-pemilik"
                className="text-[12px] font-semibold text-mint-muted"
              >
                Catatan / Keluhan Pemilik (Opsional)
              </label>
              <input
                id="eval-catatan-pemilik"
                type="text"
                value={catatanPemilik}
                onChange={(e) => setCatatanPemilik(e.target.value)}
                placeholder='Contoh: "laku cuma 18 porsi" atau "jam 11 sudah habis, harga kemurahan"'
                className="h-[44px] rounded-[14px] border border-mint-outline bg-mint-subtle px-3 text-[13px] text-mint-ink focus:border-mint-ink focus:bg-mint-card focus:outline-none"
              />
            </div>
          </form>
        </section>

        {/* Feedback Alerts */}
        {(actionNotice || actionError || initialError) && (
          <div className="flex flex-col gap-2">
            {actionNotice && (
              <div
                role="status"
                aria-live="polite"
                className="dash-fade flex items-center gap-2.5 rounded-[18px] border border-mint-ink bg-spring-mint/80 px-4 py-3 text-[13px] font-semibold text-mint-ink"
              >
                <CheckCircle
                  size={18}
                  weight="bold"
                  aria-hidden="true"
                  className="shrink-0"
                />
                <span>{actionNotice}</span>
              </div>
            )}

            {(actionError || initialError) && (
              <div
                role="alert"
                className="dash-fade flex flex-wrap items-center justify-between gap-3 rounded-[18px] border border-danger bg-danger-soft px-4 py-3 text-[13px] font-semibold text-danger"
              >
                <div className="flex items-center gap-2">
                  <WarningCircle
                    size={18}
                    weight="bold"
                    aria-hidden="true"
                    className="shrink-0"
                  />
                  <span>{actionError || initialError}</span>
                </div>
                {!isSimulasi && (
                  <div className="flex flex-wrap items-center gap-2">
                    {evaluasi?.runId &&
                      (evaluasi.status === "MENUNGGU_JAWABAN" ||
                        evaluasi.status === "BERJALAN") && (
                        <button
                          type="button"
                          onClick={() => void handleCancelActiveRun()}
                          className="inline-flex min-h-[40px] items-center rounded-full border border-danger bg-mint-card px-3.5 text-[12px] font-semibold text-danger hover:bg-danger-soft"
                        >
                          Batalkan Sesi Aktif
                        </button>
                      )}
                    <button
                      type="button"
                      onClick={() => void handleStartEvaluasi(undefined, true)}
                      className="inline-flex min-h-[40px] items-center rounded-full bg-mint-ink px-3.5 text-[12px] font-semibold text-mint-on-dark"
                    >
                      Buka Mode Simulasi
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Main Content Grid */}
        <main className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Primary Column: Questionnaire / Results / Empty / Loading */}
          <div className="flex flex-col gap-5 lg:col-span-8">
            {isLoadingInitial ? (
              <section
                aria-busy="true"
                className="flex flex-col items-center justify-center gap-3 rounded-[32px] border border-mint-outline bg-mint-card px-6 py-12 text-center"
              >
                <CircleNotch
                  size={28}
                  weight="bold"
                  aria-hidden="true"
                  className="animate-spin text-mint-ink"
                />
                <p className="text-[14px] font-semibold text-mint-ink">
                  Memeriksa sesi evaluasi aktif dari server...
                </p>
              </section>
            ) : isProcessingAnswer || evaluasi?.status === "BERJALAN" ? (
              <section
                aria-busy="true"
                className="flex flex-col items-center justify-center gap-3 rounded-[32px] border border-mint-ink bg-mint-card px-6 py-12 text-center"
              >
                <CircleNotch
                  size={30}
                  weight="bold"
                  aria-hidden="true"
                  className="animate-spin text-mint-ink"
                />
                <h2 className="font-display text-[22px] font-bold text-mint-ink">
                  Agen sedang memproses jawaban &amp; menyusun saran...
                </h2>
                <p className="max-w-[480px] text-[14px] text-mint-muted">
                  Halaman ini akan diperbarui otomatis begitu ronde berikutnya
                  atau saran penyesuaian besok siap, tanpa perlu me-refresh
                  browser.
                </p>
              </section>
            ) : sesiAktif &&
              evaluasi?.status !== "SELESAI" &&
              evaluasi?.status !== "DATA_KURANG" &&
              (evaluasi?.status === "MENUNGGU_JAWABAN" ||
                sesiAktif.status === "DIAJUKAN" ||
                sesiAktif.status === "KEDALUWARSA") ? (
              <form
                onSubmit={handleSubmitJawaban}
                className="flex flex-col gap-4"
              >
                {/* Round Progress & Countdown Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] border border-mint-ink bg-mint-card px-5 py-4">
                  <div className="flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-mint-ink px-3 py-0.5 text-[12px] font-bold text-mint-on-dark">
                        Ronde {sesiAktif.ronde} dari {sesiAktif.maksRonde}
                      </span>
                      <span className="text-[13px] font-semibold text-mint-muted">
                        {answeredCount}/{sesiAktif.pertanyaan.length} terisi
                      </span>
                      {draftSavedLabel && (
                        <span className="inline-flex items-center gap-1 text-[12px] font-medium text-mint-muted">
                          <FloppyDisk size={13} weight="bold" aria-hidden="true" />
                          <span>{draftSavedLabel}</span>
                        </span>
                      )}
                    </div>
                    <h2 className="font-display text-[20px] font-bold text-mint-ink">
                      Jawab seperlunya, boleh pilih Tidak tahu atau Lewati
                    </h2>
                  </div>

                  {remainingMs !== null && (
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12px] font-bold ${
                        isSesiExpired
                          ? "border-danger bg-danger-soft text-danger"
                          : "border-mint-outline bg-mint-subtle text-mint-ink"
                      }`}
                    >
                      <Clock size={14} weight="bold" aria-hidden="true" />
                      <span>
                        {isSesiExpired
                          ? "Sesi kedaluwarsa"
                          : formatRemainingDuration(remainingMs)}
                      </span>
                    </span>
                  )}
                </div>

                {isSesiExpired && (
                  <div
                    role="alert"
                    className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-danger bg-danger-soft p-4 text-[13px] font-semibold text-danger"
                  >
                    <span>
                      Sesi pertanyaan sudah melewati batas 24 jam
                      (SESI_KEDALUWARSA). Mulai evaluasi baru agar angka hari
                      ini tetap akurat.
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleStartEvaluasi(undefined, isSimulasi)}
                      className="inline-flex min-h-[44px] items-center rounded-full bg-mint-ink px-4 text-[13px] font-semibold text-mint-on-dark"
                    >
                      Mulai Evaluasi Baru
                    </button>
                  </div>
                )}

                {/* Dynamic Component Registry Cards */}
                <div className="flex flex-col gap-3.5">
                  {sesiAktif.pertanyaan.map((p, idx) => (
                    <QuestionCard
                      key={p.id}
                      index={idx}
                      pertanyaan={p}
                      answer={answers[p.id]}
                      isOwner={isOwner}
                      isDemoMode={isSimulasi || !isAuthenticated}
                      validationMessage={fieldErrors[p.id]}
                      onAnswerChange={(next) => handleAnswerChange(p.id, next)}
                    />
                  ))}
                </div>

                {/* Submit Bar (diletakkan rapi di bawah daftar pertanyaan agar tidak menutupi kartu) */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] border border-mint-ink bg-mint-card p-3.5 shadow-[0_8px_28px_rgba(0,0,0,0.06)]">
                  <span className="text-[13px] font-medium text-mint-muted">
                    Pertanyaan yang belum dipilih otomatis dikirim sebagai{" "}
                    <strong className="text-mint-ink">Lewati</strong>.
                  </span>

                  <button
                    type="submit"
                    disabled={isSesiExpired || kirimJawabanMutation.isPending}
                    className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[28px] bg-mint-ink px-6 text-[14px] font-bold text-mint-on-dark transition-colors hover:bg-mint-ink-hover disabled:opacity-55 sm:w-auto"
                  >
                    {kirimJawabanMutation.isPending ? (
                      <CircleNotch
                        size={17}
                        weight="bold"
                        aria-hidden="true"
                        className="animate-spin"
                      />
                    ) : (
                      <PaperPlaneTilt
                        size={17}
                        weight="bold"
                        aria-hidden="true"
                      />
                    )}
                    <span>
                      {sesiAktif.ronde < sesiAktif.maksRonde
                        ? `Kirim Ronde ${sesiAktif.ronde} & Lanjut`
                        : "Kirim Jawaban & Hitung Saran"}
                    </span>
                  </button>
                </div>
              </form>
            ) : evaluasi &&
              (evaluasi.status === "SELESAI" ||
                evaluasi.status === "DATA_KURANG") ? (
              null
            ) : (
              /* Empty State */
              <section className="flex flex-col gap-4 rounded-[32px] border border-mint-outline bg-mint-card p-6">
                <h2 className="font-display text-[22px] font-bold text-mint-ink">
                  Belum ada sesi evaluasi aktif hari ini
                </h2>
                <p className="text-[14px] leading-relaxed text-mint-muted">
                  Klik tombol{" "}
                  <strong className="text-mint-ink">
                    {isAuthenticated
                      ? "Mulai Evaluasi Harian"
                      : "Mulai Simulasi Evaluasi"}
                  </strong>{" "}
                  di atas untuk memulai tanya-jawab singkat (maksimal 2 ronde).
                  Agen akan menanyakan menu mana yang cepat habis atau tersisa,
                  lalu menghitung koreksi porsi dan peluang harga besok secara
                  deterministik.
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-[18px] border border-mint-outline bg-mint-subtle p-3.5">
                    <span className="text-[12px] font-bold text-mint-ink">
                      1. Pertanyaan Terstruktur
                    </span>
                    <p className="mt-1 text-[12px] text-mint-muted">
                      Maksimal 5 pertanyaan per ronde, selalu tersedia tombol
                      Tidak tahu &amp; Lewati.
                    </p>
                  </div>
                  <div className="rounded-[18px] border border-mint-outline bg-mint-subtle p-3.5">
                    <span className="text-[12px] font-bold text-mint-ink">
                      2. Koreksi Porsi Besok
                    </span>
                    <p className="mt-1 text-[12px] text-mint-muted">
                      Saran kuantitas bisa langsung diterapkan atau diabaikan
                      dengan satu ketukan.
                    </p>
                  </div>
                  <div className="rounded-[18px] border border-mint-outline bg-mint-subtle p-3.5">
                    <span className="text-[12px] font-bold text-mint-ink">
                      3. Harga Tetap Aman (R2)
                    </span>
                    <p className="mt-1 text-[12px] text-mint-muted">
                      Usulan ubah harga tidak langsung berubah, melainkan masuk
                      Approval Center Pemilik.
                    </p>
                  </div>
                </div>
              </section>
            )}

            {/* Hasil Evaluasi (Ringkasan, Saran Penyesuaian & Rincian per Menu) */}
            {evaluasi && hasEvaluasiOutput && (
              <div className="flex flex-col gap-5">
                {ringkasanTeks && (
                  <section className="rounded-[28px] border border-mint-ink bg-mint-card p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="font-display text-[22px] font-bold text-mint-ink">
                        Ringkasan Evaluasi ({evaluasi.tanggal?.slice(0, 10)})
                      </h2>
                      {evaluasi.simulasi && (
                        <span className="rounded-full bg-spring-mint px-3 py-0.5 text-[12px] font-bold text-mint-ink">
                          Simulasi
                        </span>
                      )}
                    </div>
                    <p className="mt-2 text-[14px] leading-relaxed text-mint-ink">
                      {ringkasanTeks}
                    </p>
                    {ringkasanAngka.length > 0 && (
                      <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                        {ringkasanAngka.map((item, idx) => (
                          <div
                            key={`ringkasan-${idx}`}
                            className="rounded-[16px] border border-mint-outline bg-mint-subtle px-4 py-3"
                          >
                            <span className="text-[12px] font-semibold text-mint-muted">
                              {item.label}
                            </span>
                            <p className="mt-1 font-display text-[24px] font-bold text-mint-ink">
                              {item.satuan === "RUPIAH"
                                ? formatRupiah(item.nilai)
                                : item.satuan === "PERSEN"
                                  ? `${item.nilai}%`
                                  : `${item.nilai} porsi`}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                )}

                {/* Saran Penyesuaian */}
                <section className="flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <h2 className="font-display text-[22px] font-bold text-mint-ink">
                        Saran Penyesuaian Besok ({actionableSaran.length})
                      </h2>
                      <span className="text-[12px] font-semibold text-mint-muted">
                        Porsi: terapkan langsung · Harga: wajib Approval Pemilik
                      </span>
                    </div>
                    {resolvedSaran.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setShowResolvedSaran((prev) => !prev)}
                        className="inline-flex min-h-[34px] items-center rounded-full border border-mint-outline bg-mint-card px-3 text-[12px] font-semibold text-mint-ink hover:bg-mint-subtle"
                      >
                        {showResolvedSaran
                          ? "Sembunyikan yang sudah diterapkan"
                          : `Tampilkan riwayat saran (${resolvedSaran.length})`}
                      </button>
                    )}
                  </div>
                  {displayedSaran.length === 0 && resolvedSaran.length > 0 ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-[20px] border border-mint-outline bg-mint-card px-4 py-3.5 text-[13px] text-mint-muted">
                      <span>
                        Semua {resolvedSaran.length} saran pada evaluasi ini
                        sudah ditindaklanjuti.
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowResolvedSaran(true)}
                        className="font-semibold text-mint-ink underline"
                      >
                        Lihat riwayat saran
                      </button>
                    </div>
                  ) : (
                    <SaranCards
                      saranList={displayedSaran}
                      busySaranId={busySaranId}
                      onTerapkan={(id) => void handleTerapkanSaran(id)}
                      onAbaikan={(id) => void handleAbaikanSaran(id)}
                    />
                  )}
                </section>

                {/* Per-Menu Evaluation Breakdown */}
                {(evaluasi.item?.length ?? 0) > 0 && (
                  <section className="rounded-[28px] border border-mint-outline bg-mint-card p-5">
                    <h2 className="font-display text-[20px] font-bold text-mint-ink">
                      Rincian Realisasi per Menu
                    </h2>
                    <div className="mt-3 overflow-x-auto">
                      <table className="w-full min-w-[520px] border-collapse text-left text-[13px]">
                        <thead>
                          <tr className="border-b border-mint-outline text-mint-muted">
                            <th className="py-2 pr-3 font-semibold">Menu</th>
                            <th className="px-2 py-2 font-semibold">Siap</th>
                            <th className="px-2 py-2 font-semibold">Terjual</th>
                            <th className="px-2 py-2 font-semibold">Sisa</th>
                            <th className="px-2 py-2 font-semibold">Laku</th>
                            <th className="py-2 pl-2 font-semibold">Catatan</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(evaluasi.item ?? []).map((row) => (
                            <tr
                              key={row.resepId}
                              className="border-b border-mint-outline/60 last:border-b-0"
                            >
                              <td className="py-2.5 pr-3 font-bold text-mint-ink">
                                {row.namaMenu}
                              </td>
                              <td className="px-2 py-2.5">
                                {row.porsiDisiapkan}
                              </td>
                              <td className="px-2 py-2.5">
                                {row.porsiTerjual}
                              </td>
                              <td className="px-2 py-2.5 font-semibold">
                                {row.porsiSisa}
                              </td>
                              <td className="px-2 py-2.5 font-bold">
                                {row.sellThroughPersen}%
                              </td>
                              <td className="py-2.5 pl-2 text-mint-muted">
                                {row.kehabisan
                                  ? `Habis${row.jamHabis ? ` (${row.jamHabis})` : ""}`
                                  : `Sisa ${row.porsiSisa} porsi`}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                )}
              </div>
            )}
          </div>

          {/* Secondary Column: Riwayat Evaluasi, Live Stream Activity & Contract Guide */}
          <aside className="flex flex-col gap-4 lg:col-span-4">
            {isAuthenticated && riwayatEvaluasi.length > 0 && (
              <section className="rounded-[28px] border border-mint-outline bg-mint-card p-5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-[18px] font-bold text-mint-ink">
                    Riwayat Evaluasi
                  </h2>
                  <span className="rounded-full bg-mint-subtle px-2.5 py-0.5 text-[11px] font-semibold text-mint-muted">
                    {riwayatEvaluasi.length} hari
                  </span>
                </div>
                <ul className="mt-3 flex flex-col gap-2">
                  {riwayatEvaluasi.slice(0, 6).map((item) => {
                    const isSelected = evaluasi?.id === item.id;
                    const summaryText =
                      typeof item.ringkasan === "string"
                        ? item.ringkasan
                        : item.ringkasan?.teks;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => selectEvaluasiById(item.id)}
                          className={`flex w-full flex-col gap-1 rounded-[16px] border px-3.5 py-2.5 text-left transition-colors ${
                            isSelected
                              ? "border-mint-ink bg-mint-canvas"
                              : "border-mint-outline bg-mint-subtle hover:bg-mint-card"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[13px] font-bold text-mint-ink">
                              {item.tanggal?.slice(0, 10) || item.id.slice(0, 8)}
                            </span>
                            <span className="rounded-full bg-mint-card px-2 py-0.5 text-[10px] font-bold text-mint-ink">
                              {item.status}
                            </span>
                          </div>
                          {summaryText && (
                            <p className="line-clamp-2 text-[11px] text-mint-muted">
                              {summaryText}
                            </p>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}
            <section className="rounded-[28px] border border-mint-outline bg-mint-card p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-[18px] font-bold text-mint-ink">
                  Aktivitas Agen (SSE)
                </h2>
                <span className="rounded-full bg-mint-subtle px-2.5 py-0.5 text-[11px] font-semibold text-mint-muted">
                  {logs.length} kejadian
                </span>
              </div>

              {logs.length === 0 ? (
                <p className="mt-3 text-[13px] text-mint-muted">
                  {streamError ||
                    "Jejak langkah agen (cek stok, validasi jawaban, pembuatan saran) akan muncul di sini secara langsung saat evaluasi berjalan."}
                </p>
              ) : (
                <ol className="mt-3 flex flex-col gap-2">
                  {logs.map((entry) => (
                    <li
                      key={entry.id}
                      className="rounded-[14px] border border-mint-outline bg-mint-subtle px-3 py-2.5 text-[12px]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-bold text-mint-ink">
                          {entry.event}
                        </span>
                        <span className="text-[11px] text-mint-muted">
                          {entry.waktu}
                        </span>
                      </div>
                      <p className="mt-1 leading-snug text-mint-ink">
                        {entry.ringkasan}
                      </p>
                    </li>
                  ))}
                </ol>
              )}
            </section>

            <section className="rounded-[28px] border border-mint-outline bg-mint-card p-5">
              <h2 className="font-display text-[17px] font-bold text-mint-ink">
                Ketentuan Sesi &amp; Keamanan
              </h2>
              <ul className="mt-2.5 flex flex-col gap-2 text-[13px] leading-relaxed text-mint-muted">
                <li>
                  Sesi pertanyaan berlaku{" "}
                  <strong className="text-mint-ink">24 jam</strong> dan draf
                  tersimpan otomatis bila tab ditutup.
                </li>
                <li>
                  Setiap komponen pertanyaan dirender dari{" "}
                  <strong className="text-mint-ink">Component Registry</strong>{" "}
                  tervalidasi tanpa menyuntikkan HTML dari AI.
                </li>
                <li>
                  Usulan ubah harga selalu melewati{" "}
                  <strong className="text-mint-ink">
                    Approval Center Pemilik
                  </strong>{" "}
                  di Dashboard sebelum berlaku.
                </li>
              </ul>
            </section>
          </aside>
        </main>
      </div>
    </div>
  );
}
