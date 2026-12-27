import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  ArrowSquareOut,
  CheckCircle,
  CircleNotch,
  CookingPot,
  Cpu,
  FloppyDisk,
  Globe,
  PaperPlaneTilt,
  Play,
  Sparkle,
  StopCircle,
  WarningCircle,
  X,
} from "@phosphor-icons/react";
import { useAuth } from "../context/AuthContext";
import { useWarung } from "../context/WarungContext";
import {
  ApiError,
  apiFetchBlob,
  getFriendlyErrorMessage,
} from "../lib/apiClient";
import {
  agentApi,
  menuApi,
  type AgentMode,
  type AgentRunDto,
  type BaseUnit,
  type DrafJawabanItem,
  type GenerateResepResponse,
  type JawabanItem,
  type ResepItemDto,
  type RisetSumberDto,
  type RisetWebFokus,
  type RisetWebResponse,
} from "../lib/siamuApi";
import { getTodayJakartaIso } from "../lib/siamuAdapters";
import {
  normalizeLangkahMasak,
  toLangkahMasakPayload,
} from "../lib/langkahMasak";
import { formatRupiah } from "../data/warungSeed";
import { QuestionCard } from "./evaluasi/QuestionRegistry";

interface AgentRunnerModalProps {
  open: boolean;
  onClose: () => void;
}

type AgentModalTab = "rencana" | "resep" | "riset";

function formatRunStatusLabel(status?: string): string {
  const s = (status ?? "").toLowerCase();
  if (s === "menunggu_approval") return "Menunggu Approval";
  if (s === "menunggu_jawaban") return "Menunggu Jawaban";
  if (s === "running" || s === "berjalan") return "Sedang Berjalan";
  if (s === "dibatalkan" || s === "cancelled") return "Dibatalkan";
  if (s === "gagal" || s === "failed") return "Gagal";
  if (s.includes("selesai")) return "Selesai";
  return status || "Selesai";
}

function extractRunApprovalCount(run: AgentRunDto): number {
  if (run.approvalIds && run.approvalIds.length > 0) {
    return run.approvalIds.length;
  }
  const ids = new Set<string>();
  for (const tc of run.toolCalls ?? []) {
    const out = tc.output ?? tc.result;
    if (out && typeof out === "object" && "approvalId" in out) {
      const val = (out as { approvalId?: unknown }).approvalId;
      if (typeof val === "string" && val) ids.add(val);
    }
  }
  return ids.size;
}

function normalizeRisetSumber(
  ref?: GenerateResepResponse["risetReferensi"] | RisetWebResponse | null
): { ringkasan?: string; sumber: RisetSumberDto[] } {
  if (!ref) return { sumber: [] };
  if (Array.isArray(ref)) return { sumber: ref };
  if ("riset" in ref && ref.riset) {
    return {
      ringkasan: ref.riset.ringkasan ?? ref.ringkasan,
      sumber: ref.riset.sumber ?? ref.sumber ?? [],
    };
  }
  return {
    ringkasan: ref.ringkasan,
    sumber: ref.sumber ?? [],
  };
}

export function AgentRunnerModal({ open, onClose }: AgentRunnerModalProps) {
  const { isAuthenticated, isOwner, logout } = useAuth();
  const {
    ingredients,
    recipes,
    suppliers,
    liveBahan,
    liveAgentRuns,
    syncFromBackend,
  } = useWarung();

  const [activeTab, setActiveTab] = useState<AgentModalTab>("rencana");

  const [tanggal, setTanggal] = useState(() => getTodayJakartaIso());
  const [tujuan, setTujuan] = useState(
    "Susun menu harian prioritas bahan hampir kedaluwarsa, hitung HPP, dan siapkan draf approval pemilik"
  );
  const [targetPorsi, setTargetPorsi] = useState("25");
  const [mode, setMode] = useState<AgentMode>("llm");
  const [fallbackOnLlmError, setFallbackOnLlmError] = useState(true);
  const [catatan, setCatatan] = useState("");

  // Tab 2: Generator Resep Baru dari Stok / FEFO
  const [resepTema, setResepTema] = useState("");
  const [resepFefo, setResepFefo] = useState(true);
  const [resepPorsi, setResepPorsi] = useState("10");
  const [resepMargin, setResepMargin] = useState("40");
  const [resepRisetWeb, setResepRisetWeb] = useState(false);
  const [generatingResep, setGeneratingResep] = useState(false);
  const [savingResep, setSavingResep] = useState(false);
  const [generatedResep, setGeneratedResep] =
    useState<GenerateResepResponse | null>(null);

  // Tab 3: Riset Pasar / Tren Resep via Web Browsing
  const [risetQuery, setRisetQuery] = useState("");
  const [risetFokus, setRisetFokus] = useState<RisetWebFokus>("resep_tren");
  const [risetUrl, setRisetUrl] = useState("");
  const [runningRiset, setRunningRiset] = useState(false);
  const [risetResult, setRisetResult] = useState<RisetWebResponse | null>(null);

  const [running, setRunning] = useState(false);
  const [demoRuns, setDemoRuns] = useState<AgentRunDto[]>([]);
  const [selectedRun, setSelectedRun] = useState<AgentRunDto | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [agentAnswers, setAgentAnswers] = useState<
    Record<string, DrafJawabanItem>
  >({});
  const [submittingAnswers, setSubmittingAnswers] = useState(false);
  const [applyingPlan, setApplyingPlan] = useState(false);
  const [planSiapEvaluasi, setPlanSiapEvaluasi] = useState(false);
  const [fotoRefBlobUrl, setFotoRefBlobUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  // Recovery sesiPertanyaanAktif ketika modal dibuka ulang
  useEffect(() => {
    if (!open || !isAuthenticated || selectedRun) return;
    const pending = liveAgentRuns.find(
      (r) => r.status === "menunggu_jawaban"
    );
    if (!pending) return;
    setLoadingDetail(true);
    agentApi
      .getRun(pending.id)
      .then((detail) => {
        setSelectedRun(detail);
      })
      .catch(() => {
        // Silent recovery fallback
      })
      .finally(() => setLoadingDetail(false));
  }, [open, isAuthenticated, liveAgentRuns, selectedRun]);

  // Sinkronkan jawaban awal dari sesiPertanyaanAktif & reset status terapkan
  useEffect(() => {
    setPlanSiapEvaluasi(Boolean(selectedRun?.siapEvaluasi));
    const sesi = selectedRun?.sesiPertanyaanAktif;
    if (!sesi) {
      setAgentAnswers({});
      return;
    }
    const initial: Record<string, DrafJawabanItem> = {};
    for (const p of sesi.pertanyaan ?? []) {
      if (sesi.draf && sesi.draf[p.id]) {
        initial[p.id] = sesi.draf[p.id];
      }
    }
    setAgentAnswers(initial);
  }, [selectedRun]);

  // Muat fotoReferensi (jika path storage terproteksi JWT, fetch via apiFetchBlob)
  useEffect(() => {
    const raw = selectedRun?.fotoReferensi;
    const rawUrl =
      typeof raw === "string" ? raw : (raw?.fotoUrl ?? raw?.url ?? null);
    if (!rawUrl) {
      setFotoRefBlobUrl(null);
      return;
    }
    if (/^https?:\/\//i.test(rawUrl) && !rawUrl.includes("/storage/")) {
      setFotoRefBlobUrl(rawUrl);
      return;
    }
    let cancelled = false;
    let created: string | null = null;
    apiFetchBlob(rawUrl)
      .then((blob) => {
        if (cancelled) return;
        created = URL.createObjectURL(blob);
        setFotoRefBlobUrl(created);
      })
      .catch(() => {
        if (!cancelled) setFotoRefBlobUrl(null);
      });
    return () => {
      cancelled = true;
      if (created) URL.revokeObjectURL(created);
    };
  }, [selectedRun?.fotoReferensi]);

  const handleRunAgent = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setStatusMsg("");

    // Mode Demo: jalankan simulasi deterministik memakai data seed agar tombol selalu fungsional
    if (!isAuthenticated) {
      setRunning(true);
      window.setTimeout(() => {
        const kritis = ingredients.filter(
          (i) => i.statusKedaluwarsa === "kritis"
        );
        const prioritasMenu = recipes
          .filter((r) => r.prioritasAntiLimbah)
          .slice(0, 4);
        const porsiNum = Number(targetPorsi) || 25;

        const simulated: AgentRunDto = {
          id: `demo-run-${Date.now()}`,
          tanggal,
          tujuan: tujuan.trim() || "Rencana harian anti-limbah",
          targetPorsi: porsiNum,
          mode,
          status: "selesai (demo)",
          ringkasan:
            `Mode Demo: Ditemukan ${kritis.length} bahan kritis (≤ 24 jam). ` +
            `Agen merekomendasikan ${prioritasMenu.map((m) => m.nama).join(", ")} untuk ${porsiNum} porsi, ` +
            `membandingkan ${suppliers.length} supplier, dan menyiapkan 3 Gerbang Approval di kolom kanan Dashboard.`,
          approvalIds: ["demo-po-1", "demo-harga-2", "demo-publikasi-3"],
          toolCalls: [
            {
              name: "stok.cek_batch_fefo",
              status: "ok",
              durationMs: 42,
            },
            {
              name: "menu_harian.saran_anti_limbah",
              status: "ok",
              durationMs: 68,
            },
            {
              name: "hpp.hitung_deterministik",
              status: "ok",
              durationMs: 35,
            },
            {
              name: "approval.siapkan_3_gerbang_hitl",
              status: "ok",
              durationMs: 51,
            },
          ],
        };

        setDemoRuns((prev) => [simulated, ...prev]);
        setSelectedRun(simulated);
        setStatusMsg(
          "Simulasi Agen AI selesai. Tutup dialog ini dan tinjau 3 Gerbang Approval di kolom kanan Dashboard."
        );
        setRunning(false);
      }, 320);
      return;
    }

    if (!isOwner) {
      setErrorMsg(
        "Akun Anda login sebagai Staf. Endpoint POST /api/v1/agent/run khusus untuk Pemilik. Gunakan tombol Keluar ke Mode Demo di atas jika ingin mencoba simulasi."
      );
      return;
    }

    setRunning(true);
    try {
      const created = await agentApi.run({
        tanggal,
        tujuan: tujuan.trim() || undefined,
        targetPorsi: Number(targetPorsi) || 20,
        mode,
        fallbackOnLlmError,
        catatan: catatan.trim() || undefined,
        async: false,
      });

      const detail = created.id
        ? await agentApi.getRun(created.id).catch(() => created)
        : created;
      setSelectedRun(detail);
      setStatusMsg(
        detail.status === "menunggu_jawaban" && detail.sesiPertanyaanAktif
          ? "Agen membutuhkan konfirmasi singkat Anda. Jawab pertanyaan di bawah untuk melanjutkan."
          : "Agen AI selesai dijalankan. Tinjau ringkasan HPP, draf resep, atau terapkan rencana ke Menu Harian."
      );
      await syncFromBackend();
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err));
    } finally {
      setRunning(false);
    }
  };

  const handleInspectRun = async (run: AgentRunDto) => {
    if (!isAuthenticated || run.id.startsWith("demo-run-")) {
      setSelectedRun(run);
      return;
    }
    setLoadingDetail(true);
    setErrorMsg("");
    try {
      const detail = await agentApi.getRun(run.id);
      setSelectedRun(detail);
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err));
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleCancelRun = async (runId: string) => {
    setErrorMsg("");
    try {
      const updated = await agentApi.cancelRun(runId);
      setSelectedRun(updated);
      setStatusMsg("Eksekusi agen dibatalkan.");
      await syncFromBackend();
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err));
    }
  };

  const handleSubmitAgentAnswers = async (e: FormEvent) => {
    e.preventDefault();
    const sesi = selectedRun?.sesiPertanyaanAktif;
    if (!selectedRun || !sesi) return;

    setErrorMsg("");
    setStatusMsg("");
    setSubmittingAnswers(true);

    const jawaban: JawabanItem[] = sesi.pertanyaan.map((p) => {
      const entry = agentAnswers[p.id];
      if (!entry) return { pertanyaanId: p.id, status: "LEWATI" };
      if (entry.status === "DIJAWAB") {
        return { pertanyaanId: p.id, status: "DIJAWAB", nilai: entry.nilai };
      }
      return { pertanyaanId: p.id, status: entry.status };
    });

    try {
      const updated = await agentApi.jawabRun(selectedRun.id, {
        versi: sesi.versi,
        jawaban,
      });
      const detail = updated.id
        ? await agentApi.getRun(updated.id).catch(() => updated)
        : updated;
      setSelectedRun(detail);
      setStatusMsg(
        detail.status === "menunggu_jawaban" && detail.sesiPertanyaanAktif
          ? "Jawaban tersimpan. Silakan lengkapi ronde pertanyaan berikutnya."
          : "Jawaban terkirim dan agen selesai menyusun rencana."
      );
      await syncFromBackend();
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err));
    } finally {
      setSubmittingAnswers(false);
    }
  };

  const handleTerapkanRencana = async () => {
    if (!selectedRun) return;
    setErrorMsg("");
    setStatusMsg("");

    if (!isAuthenticated || selectedRun.id.startsWith("demo-run-")) {
      setPlanSiapEvaluasi(true);
      setStatusMsg(
        "Mode Demo: rencana ditandai siap dievaluasi. Buka halaman Evaluasi Harian untuk mencoba."
      );
      return;
    }

    if (!isOwner) {
      setErrorMsg("Menerapkan rencana ke Menu Harian khusus untuk Pemilik.");
      return;
    }

    setApplyingPlan(true);
    try {
      const res = await agentApi.terapkanRun(selectedRun.id, {
        tanggal: selectedRun.tanggal || tanggal,
        targetPorsi: selectedRun.targetPorsi || Number(targetPorsi) || undefined,
        hargaJualRp:
          selectedRun.hppPerencanaan?.saranHargaJualRp ?? undefined,
      });
      const siap = Boolean(res.siapEvaluasi ?? true);
      setPlanSiapEvaluasi(siap);
      setSelectedRun((prev) =>
        prev ? { ...prev, siapEvaluasi: siap } : prev
      );
      await syncFromBackend();
      setStatusMsg(
        "Rencana diterima & diterapkan ke Menu Harian. Menu kini siap dievaluasi di halaman Evaluasi Harian."
      );
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err));
    } finally {
      setApplyingPlan(false);
    }
  };

  const handleGenerateResep = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setStatusMsg("");

    if (!isAuthenticated) {
      setGeneratingResep(true);
      window.setTimeout(() => {
        const kritis = ingredients
          .filter((i) => i.statusKedaluwarsa === "kritis")
          .slice(0, 3);
        const porsiNum = Number(resepPorsi) || 10;
        const marginNum = Number(resepMargin) || 40;
        const estHpp = 8500;
        const saranHarga = Math.ceil((estHpp / (1 - marginNum / 100)) / 500) * 500;

        setGeneratedResep({
          draft: {
            namaMenu: resepTema.trim()
              ? `Olahan ${resepTema.trim()} (Ide FEFO)`
              : "Ayam Suwir Kemangi Pedas Manis (Ide FEFO)",
            kategori: "Lauk Utama",
            deskripsi:
              "Resep kreatif yang mengolah stok kritis prioritas FEFO agar habis terjual hari ini dengan margin sehat.",
            estimasiMenit: 25,
            jumlahPorsiResep: porsiNum,
            estimasiHppPerPorsiRp: estHpp,
            saranHargaJualRp: saranHarga,
            bahanResep: kritis.map((k) => ({
              namaBahan: k.nama,
              qty: Math.max(100, Math.round(porsiNum * 45)),
              satuanDasar: "gram" as BaseUnit,
            })),
            langkahMasak: [
              "Siapkan dan cuci bersih seluruh bahan prioritas FEFO.",
              "Tumis bumbu halus hingga harum dan matang merata.",
              "Masukkan bahan utama, aduk cepat dengan api sedang 10 menit.",
              "Tambahkan daun kemangi sesaat sebelum diangkat, koreksi rasa, dan sajikan hangat.",
            ],
          },
          risetReferensi: resepRisetWeb
            ? [
                {
                  judul: "Tren Menu Rumahan Hemat & Cepat Saji 2026",
                  url: "https://panelharga.badanpangan.go.id",
                  ringkasan:
                    "Menu lauk tumisan beraroma kemangi memiliki daya tarik tinggi di segmen makan siang Rp 15.000-18.000.",
                },
              ]
            : null,
        });
        setStatusMsg(
          "Simulasi draf resep AI siap ditinjau. Masuk sebagai Pemilik untuk menyimpan langsung ke Master Menu."
        );
        setGeneratingResep(false);
      }, 300);
      return;
    }

    setGeneratingResep(true);
    try {
      const res = await agentApi.generateResep({
        tema: resepTema.trim() || undefined,
        prioritasFefo: resepFefo,
        jumlahPorsiResep: Number(resepPorsi) || 10,
        targetMarginPct: Number(resepMargin) || 40,
        gunakanRisetWeb: resepRisetWeb,
      });
      setGeneratedResep(res);
      setStatusMsg(
        "Ide resep baru berhasil dibuat. Tinjau draf di samping, lalu simpan ke Master Menu jika setuju."
      );
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err));
    } finally {
      setGeneratingResep(false);
    }
  };

  const handleSaveGeneratedMenu = async () => {
    if (!generatedResep?.draft) return;
    setErrorMsg("");
    setStatusMsg("");

    if (!isAuthenticated) {
      setStatusMsg(
        "Mode Demo: draf resep siap disimpan setelah Anda masuk sebagai Pemilik."
      );
      return;
    }
    if (!isOwner) {
      setErrorMsg("Menyimpan menu baru ke Master Menu hanya tersedia untuk Pemilik.");
      return;
    }

    const { draft } = generatedResep;
    setSavingResep(true);
    try {
      const langkahPayload = toLangkahMasakPayload(draft.langkahMasak);
      const created = await menuApi.create({
        nama: draft.namaMenu,
        kategori: draft.kategori || "Lauk Utama",
        jumlahPorsiResep: draft.jumlahPorsiResep || Number(resepPorsi) || 10,
        hargaJual:
          draft.saranHargaJualRp ||
          Math.max(10000, Math.round((draft.estimasiHppPerPorsiRp || 8000) * 1.5)),
        targetMarginPct: Number(resepMargin) || 40,
        deskripsi: draft.deskripsi || undefined,
        estimasiMenit: draft.estimasiMenit || undefined,
        langkahMasak: langkahPayload.length > 0 ? langkahPayload : undefined,
        fotoUrl: draft.fotoUrl || undefined,
      });

      const matchedItems: ResepItemDto[] = (draft.bahanResep ?? [])
        .map<ResepItemDto | null>((item) => {
          const directId = item.bahanId ?? "";
          const byName = !directId
            ? liveBahan.find(
                (b) =>
                  b.nama.toLowerCase() ===
                  (item.namaBahan ?? item.bahanNama ?? "").toLowerCase()
              )
            : liveBahan.find((b) => b.id === directId);
          const resolvedId = directId || byName?.id || "";
          if (!resolvedId) return null;
          const unit = (item.satuanDasar ??
            byName?.satuanDasar ??
            "gram") as BaseUnit;
          const row: ResepItemDto = {
            bahanId: resolvedId,
            qty: Number(item.qty) || 1,
            satuanDasar: unit,
            ...(item.susutPct !== undefined ? { susutPct: item.susutPct } : {}),
          };
          return row;
        })
        .filter((x): x is ResepItemDto => x !== null);

      if (created.id && matchedItems.length > 0) {
        try {
          await menuApi.putResep(created.id, matchedItems);
        } catch (err) {
          if (err instanceof ApiError && (err.status === 404 || err.status === 405)) {
            await menuApi.updateResep(created.id, matchedItems);
          } else {
            throw err;
          }
        }
      }

      await syncFromBackend();
      setStatusMsg(
        `Menu "${draft.namaMenu}" berhasil disimpan ke Master Menu (${matchedItems.length} bahan resep tertaut).`
      );
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err));
    } finally {
      setSavingResep(false);
    }
  };

  const handleRunRisetWeb = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setStatusMsg("");
    if (!risetQuery.trim()) {
      setErrorMsg("Masukkan topik atau pertanyaan riset terlebih dahulu.");
      return;
    }

    if (!isAuthenticated) {
      setRunningRiset(true);
      window.setTimeout(() => {
        setRisetResult({
          riset: {
            ringkasan:
              `Simulasi Riset Web (${risetFokus}) untuk "${risetQuery.trim()}": ` +
              "Harga rata-rata menu lauk rumahan di pasar lokal berada pada kisaran Rp 15.000 - Rp 22.000 per porsi. " +
              "Menu berbahan ayam fillet, tempe, dan sayuran hijau segar paling stabil permintaannya.",
            sumber: [
              {
                judul: "Referensi Harga Pasar Pangan Harian (Demo)",
                url: "https://panelharga.badanpangan.go.id",
                ringkasan: "Pantauan harga bahan pangan pokok nasional.",
              },
            ],
          },
        });
        setStatusMsg("Simulasi riset web selesai (Mode Demo).");
        setRunningRiset(false);
      }, 300);
      return;
    }

    setRunningRiset(true);
    try {
      const res = await agentApi.risetWeb({
        query: risetQuery.trim(),
        fokus: risetFokus,
        url: risetUrl.trim() || undefined,
      });
      setRisetResult(res);
      setStatusMsg("Riset web selesai. Lihat ringkasan dan tautan sumber di samping.");
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err));
    } finally {
      setRunningRiset(false);
    }
  };

  if (!open) return null;

  const displayedRuns = isAuthenticated ? liveAgentRuns : demoRuns;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-agent-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-mint-ink/45 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="dash-fade flex max-h-[92dvh] w-full max-w-[920px] flex-col gap-3 overflow-hidden rounded-tl-[8px] rounded-tr-[32px] rounded-br-[32px] rounded-bl-[32px] border border-mint-ink bg-mint-card p-4 shadow-[0_24px_60px_rgba(0,0,0,0.22)] sm:p-5">
        <header className="flex items-center justify-between gap-3 border-b border-mint-outline pb-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-spring-mint px-2.5 py-0.5 text-[11px] font-bold text-mint-ink">
              <Cpu size={13} weight="bold" aria-hidden="true" />
              <span>Agen AI Dapur</span>
            </span>
            <h2
              id="modal-agent-title"
              className="font-display text-[19px] font-bold leading-tight text-mint-ink sm:text-[20px]"
            >
              Jalankan Agen Menu, HPP, dan Draf Approval
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog agen AI"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-mint-outline bg-mint-subtle text-mint-ink hover:bg-mint-card"
          >
            <X size={16} weight="bold" aria-hidden="true" />
          </button>
        </header>

        {!isAuthenticated ? (
          <div className="flex items-center justify-between gap-3 rounded-[14px] border border-mint-outline bg-mint-canvas px-3.5 py-2 text-[12px] text-mint-ink">
            <span className="min-w-0">
              <strong>Mode Demo:</strong> hasil di bawah adalah simulasi lokal. Masuk sebagai Pemilik untuk API live.
            </span>
            <Link
              to="/login"
              className="inline-flex min-h-[32px] shrink-0 items-center rounded-full bg-mint-ink px-3.5 text-[12px] font-semibold text-mint-on-dark"
            >
              Masuk Pemilik
            </Link>
          </div>
        ) : !isOwner ? (
          <div className="flex items-center justify-between gap-3 rounded-[14px] border border-mint-outline bg-mint-canvas px-3.5 py-2 text-[12px] font-medium text-mint-ink">
            <span className="min-w-0">
              Login sebagai <strong>Staf</strong> (pendaftar setelah Pemilik pertama otomatis Staf). Simpan ke server khusus Pemilik.
            </span>
            <button
              type="button"
              onClick={() => void logout()}
              className="min-h-[32px] shrink-0 rounded-full bg-mint-ink px-3.5 text-[12px] font-semibold text-mint-on-dark"
            >
              Keluar ke Demo
            </button>
          </div>
        ) : null}

        {errorMsg && (
          <div
            role="alert"
            className="flex items-center justify-between gap-2 rounded-[12px] border border-red-300 bg-red-50 px-3 py-2 text-[12px] font-medium text-red-700"
          >
            <div className="flex items-start gap-2">
              <WarningCircle
                size={16}
                weight="bold"
                aria-hidden="true"
                className="mt-0.5 shrink-0 text-red-600"
              />
              <span>{errorMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorMsg("")}
              aria-label="Tutup pesan error"
              className="shrink-0 rounded-full p-0.5 text-red-600 hover:bg-red-100"
            >
              <X size={14} weight="bold" aria-hidden="true" />
            </button>
          </div>
        )}

        {!errorMsg && statusMsg && (
          <div
            role="status"
            className="flex items-center justify-between gap-2 rounded-[12px] border border-mint-ink bg-spring-mint/55 px-3 py-2 text-[12px] font-semibold text-mint-ink"
          >
            <div className="flex items-start gap-2">
              <CheckCircle
                size={16}
                weight="bold"
                aria-hidden="true"
                className="mt-0.5 shrink-0"
              />
              <span>{statusMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => setStatusMsg("")}
              aria-label="Tutup pesan status"
              className="shrink-0 rounded-full p-0.5 text-mint-ink hover:bg-mint-card/60"
            >
              <X size={14} weight="bold" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Mode Switcher Tabs */}
        <div
          role="tablist"
          aria-label="Fitur Agen AI"
          className="grid grid-cols-3 gap-1 rounded-[16px] border border-mint-outline bg-mint-subtle p-1"
        >
          {(
            [
              { id: "rencana", label: "Rencana Harian", Icon: Cpu },
              { id: "resep", label: "Ide Resep AI", Icon: CookingPot },
              { id: "riset", label: "Riset Web", Icon: Globe },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={activeTab === id}
              onClick={() => {
                setActiveTab(id);
                setErrorMsg("");
                setStatusMsg("");
              }}
              className={`inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-[12px] px-3 text-[13px] font-semibold transition-colors ${
                activeTab === id
                  ? "bg-mint-ink text-mint-on-dark"
                  : "text-mint-muted hover:text-mint-ink"
              }`}
            >
              <Icon size={15} weight="bold" aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {activeTab === "rencana" &&
          selectedRun?.status === "menunggu_jawaban" &&
          selectedRun.sesiPertanyaanAktif && (
            <form
              onSubmit={handleSubmitAgentAnswers}
              className="flex min-h-0 flex-1 flex-col gap-3"
            >
              {/* Top focused bar (tanpa kotak bertumpuk) */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-mint-outline pb-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedRun(null)}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-mint-outline bg-mint-subtle px-3 text-[12px] font-semibold text-mint-ink hover:bg-mint-card"
                  >
                    <ArrowLeft size={14} weight="bold" aria-hidden="true" />
                    <span>Kembali</span>
                  </button>
                  <span className="font-display text-[16px] font-bold text-mint-ink">
                    Konfirmasi Agen · Ronde{" "}
                    {selectedRun.sesiPertanyaanAktif.ronde}/
                    {selectedRun.sesiPertanyaanAktif.maksRonde}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-spring-mint px-2.5 py-0.5 text-[11px] font-bold text-mint-ink">
                    {selectedRun.sesiPertanyaanAktif.pertanyaan.length}{" "}
                    pertanyaan
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCancelRun(selectedRun.id)}
                    className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-mint-outline bg-mint-card px-3 text-[11px] font-semibold text-mint-muted hover:border-red-300 hover:bg-red-50 hover:text-red-600"
                  >
                    <StopCircle size={13} weight="bold" aria-hidden="true" />
                    <span>Batalkan Sesi</span>
                  </button>
                </div>
              </div>

              {/* Full-width QuestionCard list */}
              <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-1">
                {selectedRun.sesiPertanyaanAktif.pertanyaan.map(
                  (pertanyaan, idx) => (
                    <QuestionCard
                      key={pertanyaan.id}
                      pertanyaan={pertanyaan}
                      index={idx}
                      answer={agentAnswers[pertanyaan.id]}
                      isOwner={isOwner}
                      isDemoMode={!isAuthenticated}
                      onAnswerChange={(next) =>
                        setAgentAnswers((prev) => ({
                          ...prev,
                          [pertanyaan.id]: next,
                        }))
                      }
                    />
                  )
                )}
              </div>

              {/* Fixed bottom submit bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-mint-outline pt-3">
                <span className="text-[12px] text-mint-muted">
                  Pertanyaan yang belum dipilih otomatis dikirim sebagai{" "}
                  <strong className="text-mint-ink">Lewati</strong>.
                </span>
                <button
                  type="submit"
                  disabled={submittingAnswers}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[28px] bg-mint-ink px-6 text-[13px] font-semibold text-mint-on-dark hover:bg-mint-ink-hover disabled:opacity-50"
                >
                  {submittingAnswers ? (
                    <CircleNotch
                      size={15}
                      weight="bold"
                      aria-hidden="true"
                      className="animate-spin"
                    />
                  ) : (
                    <PaperPlaneTilt
                      size={15}
                      weight="bold"
                      aria-hidden="true"
                    />
                  )}
                  <span>
                    {submittingAnswers
                      ? "Mengirim Jawaban..."
                      : "Kirim Jawaban ke Agen"}
                  </span>
                </button>
              </div>
            </form>
          )}

        {/* State B: Focused Full-Width Result View */}
        {activeTab === "rencana" &&
          selectedRun &&
          !(
            selectedRun.status === "menunggu_jawaban" &&
            selectedRun.sesiPertanyaanAktif
          ) && (
            <div className="flex min-h-0 flex-1 flex-col gap-3">
              {/* Top bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-mint-outline pb-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedRun(null)}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-mint-outline bg-mint-subtle px-3 text-[12px] font-semibold text-mint-ink hover:bg-mint-card"
                  >
                    <ArrowLeft size={14} weight="bold" aria-hidden="true" />
                    <span>Rencana Baru</span>
                  </button>
                  <span className="font-display text-[16px] font-bold text-mint-ink">
                    Hasil Rencana Harian
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span className="rounded-full border border-mint-ink bg-spring-mint/70 px-2.5 py-0.5 text-[11px] font-bold text-mint-ink">
                    {formatRunStatusLabel(selectedRun.status)}
                  </span>
                  {selectedRun.status === "running" && (
                    <button
                      type="button"
                      onClick={() => void handleCancelRun(selectedRun.id)}
                      className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-mint-outline bg-mint-card px-3 text-[11px] font-semibold text-mint-muted hover:border-red-300 hover:bg-red-50 hover:text-red-600"
                    >
                      <StopCircle size={13} weight="bold" aria-hidden="true" />
                      <span>Batalkan</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Scrollable full-width result content */}
              <div className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto p-1">
                {/* 4 Kartu KPI Sejajar di Paling Atas */}
                {selectedRun.hppPerencanaan && (
                  <div className="flex flex-col gap-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[12px] font-bold text-mint-ink">
                        Ringkasan HPP &amp; Margin Perencanaan
                      </span>
                      {selectedRun.hppPerencanaan.marginDapatDihitung ===
                        false && (
                        <span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                          Margin belum dapat dihitung
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                      <div className="rounded-[14px] border border-mint-outline bg-mint-subtle p-3">
                        <span className="block text-[11px] text-mint-muted">
                          HPP / Porsi
                        </span>
                        <strong className="mt-0.5 block font-display text-[17px] tabular-nums text-mint-ink">
                          {selectedRun.hppPerencanaan.hppPerPorsiRp != null
                            ? formatRupiah(
                                selectedRun.hppPerencanaan.hppPerPorsiRp
                              )
                            : "-"}
                        </strong>
                      </div>
                      <div className="rounded-[14px] border border-mint-outline bg-mint-subtle p-3">
                        <span className="block text-[11px] text-mint-muted">
                          Total Modal
                        </span>
                        <strong className="mt-0.5 block font-display text-[17px] tabular-nums text-mint-ink">
                          {selectedRun.hppPerencanaan.totalModalRp != null
                            ? formatRupiah(
                                selectedRun.hppPerencanaan.totalModalRp
                              )
                            : "-"}
                        </strong>
                      </div>
                      <div className="rounded-[14px] border border-mint-ink bg-spring-mint/75 p-3">
                        <span className="block text-[11px] font-semibold text-mint-ink">
                          Saran Harga Jual
                        </span>
                        <strong className="mt-0.5 block font-display text-[17px] tabular-nums text-mint-ink">
                          {selectedRun.hppPerencanaan.saranHargaJualRp != null
                            ? formatRupiah(
                                selectedRun.hppPerencanaan.saranHargaJualRp
                              )
                            : "-"}
                        </strong>
                      </div>
                      <div className="rounded-[14px] border border-mint-outline bg-mint-subtle p-3">
                        <span className="block text-[11px] text-mint-muted">
                          Estimasi Margin
                        </span>
                        <strong className="mt-0.5 block font-display text-[17px] tabular-nums text-mint-ink">
                          {selectedRun.hppPerencanaan.marginDapatDihitung ===
                          false
                            ? "Belum terhitung"
                            : selectedRun.hppPerencanaan.marginPct != null
                              ? `${selectedRun.hppPerencanaan.marginPct}%`
                              : "-"}
                        </strong>
                      </div>
                    </div>
                    {(selectedRun.hppPerencanaan.peringatan ||
                      selectedRun.hppPerencanaan.alasan) && (
                      <p className="rounded-[12px] border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] text-amber-800">
                        {selectedRun.hppPerencanaan.peringatan ??
                          selectedRun.hppPerencanaan.alasan}
                      </p>
                    )}
                  </div>
                )}

                {/* Ringkasan & Status Approval */}
                <div className="flex flex-col gap-2.5 rounded-[16px] border border-mint-outline bg-mint-subtle p-4 text-[13px]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-display text-[14px] font-bold text-mint-ink">
                      Ringkasan Rencana
                    </span>
                    {extractRunApprovalCount(selectedRun) > 0 && (
                      <span className="rounded-full bg-spring-mint px-3 py-0.5 text-[11px] font-bold text-mint-ink">
                        {extractRunApprovalCount(selectedRun)} draf approval
                        masuk ke Gerbang Pemilik
                      </span>
                    )}
                  </div>
                  {selectedRun.ringkasan && (
                    <p className="whitespace-pre-line leading-relaxed text-mint-ink">
                      {selectedRun.ringkasan}
                    </p>
                  )}
                </div>

                {/* Output Draf Resep & Foto Referensi */}
                {(selectedRun.drafResep || fotoRefBlobUrl) && (
                  <div className="flex flex-col gap-2 rounded-[16px] border border-mint-outline bg-mint-subtle p-4 text-[13px]">
                    <div className="flex items-start gap-3">
                      {fotoRefBlobUrl && (
                        <img
                          src={fotoRefBlobUrl}
                          alt="Foto referensi menu agen"
                          className="h-16 w-16 shrink-0 rounded-[10px] border border-mint-outline object-cover"
                        />
                      )}
                      {selectedRun.drafResep && (
                        <div className="min-w-0 flex-1">
                          <div className="font-display text-[15px] font-bold text-mint-ink">
                            {selectedRun.drafResep.namaMenu}
                          </div>
                          {selectedRun.drafResep.deskripsi && (
                            <p className="mt-0.5 text-[12px] text-mint-muted">
                              {selectedRun.drafResep.deskripsi}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                    {selectedRun.drafResep?.langkahMasak &&
                      normalizeLangkahMasak(selectedRun.drafResep.langkahMasak)
                        .length > 0 && (
                        <ol className="list-decimal space-y-1 pl-5 text-[12px] text-mint-ink">
                          {normalizeLangkahMasak(
                            selectedRun.drafResep.langkahMasak
                          )
                            .slice(0, 4)
                            .map((s, i) => (
                              <li key={i}>
                                {s.judul ? `${s.judul}: ` : ""}
                                {s.instruksi}
                              </li>
                            ))}
                        </ol>
                      )}
                  </div>
                )}

                {/* Progressive Disclosure Accordion: Detail Proses Agen (Tool Calls) */}
                {selectedRun.toolCalls && selectedRun.toolCalls.length > 0 && (
                  <details className="rounded-[16px] border border-mint-outline bg-mint-card px-4 py-3 text-[12px]">
                    <summary className="cursor-pointer select-none font-semibold text-mint-ink">
                      Lihat Detail Proses Agen ({selectedRun.toolCalls.length}{" "}
                      langkah)
                    </summary>
                    <ul className="mt-2.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                      {selectedRun.toolCalls.map((tc, idx) => {
                        const toolLabel =
                          tc.namaTool ?? tc.name ?? tc.tool ?? `step-${idx + 1}`;
                        const ms = tc.durasiMs ?? tc.durationMs;
                        return (
                          <li
                            key={`${tc.id ?? toolLabel}-${idx}`}
                            className="flex items-center justify-between gap-2 rounded-[10px] bg-mint-subtle px-3 py-1.5"
                          >
                            <span className="truncate font-mono text-[11px] font-semibold text-mint-ink">
                              {toolLabel}
                            </span>
                            <span className="shrink-0 text-[11px] text-mint-muted">
                              {tc.status ?? "ok"}
                              {ms !== undefined ? ` · ${ms}ms` : ""}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </details>
                )}
              </div>

              {/* Fixed Bottom Action Bar */}
              {selectedRun.status !== "running" && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-mint-outline pt-3">
                  <span className="text-[12px] text-mint-muted">
                    {planSiapEvaluasi
                      ? "Menu sudah diterapkan ke Menu Harian dan siap dievaluasi."
                      : "Setujui rencana ini agar masuk ke Menu Harian warung."}
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={
                        applyingPlan ||
                        planSiapEvaluasi ||
                        (isAuthenticated && !isOwner)
                      }
                      onClick={() => void handleTerapkanRencana()}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-mint-ink bg-spring-mint px-5 text-[13px] font-bold text-mint-ink hover:bg-spring-mint-hover disabled:opacity-55"
                    >
                      {applyingPlan ? (
                        <CircleNotch
                          size={15}
                          weight="bold"
                          aria-hidden="true"
                          className="animate-spin"
                        />
                      ) : (
                        <CheckCircle
                          size={15}
                          weight="bold"
                          aria-hidden="true"
                        />
                      )}
                      <span>
                        {planSiapEvaluasi
                          ? "Rencana Diterapkan · Siap Evaluasi"
                          : "Terima & Terapkan Rencana"}
                      </span>
                    </button>

                    {planSiapEvaluasi && (
                      <Link
                        to="/evaluasi"
                        onClick={onClose}
                        className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-mint-ink px-4 text-[12px] font-semibold text-mint-on-dark hover:bg-mint-ink-hover"
                      >
                        <span>Buka Evaluasi Harian</span>
                        <ArrowSquareOut
                          size={13}
                          weight="bold"
                          aria-hidden="true"
                        />
                      </Link>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

        {/* State C: Form Rencana Baru + Riwayat (2 kolom rapi) */}
        {activeTab === "rencana" && !selectedRun && (
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-y-auto p-1.5 md:grid-cols-12">
          {/* Left: Trigger form */}
          <form
            onSubmit={handleRunAgent}
            className="flex flex-col gap-2.5 md:col-span-6"
          >
            <div className="grid grid-cols-2 gap-2.5">
              <div className="flex flex-col gap-1">
                <label
                  htmlFor="agent-tanggal"
                  className="text-[12px] font-semibold text-mint-ink"
                >
                  Tanggal Operasi
                </label>
                <input
                  id="agent-tanggal"
                  type="date"
                  value={tanggal}
                  onChange={(e) => setTanggal(e.target.value)}
                  className="min-h-[40px] rounded-[12px] border border-mint-outline bg-mint-card px-3 text-[13px] focus:border-mint-ink focus:outline-none focus:ring-1 focus:ring-mint-ink"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label
                  htmlFor="agent-porsi"
                  className="text-[12px] font-semibold text-mint-ink"
                >
                  Target Porsi
                </label>
                <input
                  id="agent-porsi"
                  type="number"
                  min={5}
                  max={500}
                  value={targetPorsi}
                  onChange={(e) => setTargetPorsi(e.target.value)}
                  className="min-h-[40px] rounded-[12px] border border-mint-outline bg-mint-card px-3 text-[13px] focus:border-mint-ink focus:outline-none focus:ring-1 focus:ring-mint-ink"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="agent-mode"
                className="text-[12px] font-semibold text-mint-ink"
              >
                Mode Perencanaan
              </label>
              <select
                id="agent-mode"
                value={mode}
                onChange={(e) => setMode(e.target.value as AgentMode)}
                className="min-h-[40px] rounded-[12px] border border-mint-outline bg-mint-card px-3 text-[13px] focus:border-mint-ink focus:outline-none focus:ring-1 focus:ring-mint-ink"
              >
                <option value="llm">LLM (dengan fallback deterministik)</option>
                <option value="aturan">
                  Aturan Deterministik (cepat, tanpa LLM)
                </option>
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="agent-tujuan"
                className="text-[12px] font-semibold text-mint-ink"
              >
                Tujuan Rencana Hari Ini
              </label>
              <textarea
                id="agent-tujuan"
                rows={3}
                value={tujuan}
                onChange={(e) => setTujuan(e.target.value)}
                className="rounded-[12px] border border-mint-outline bg-mint-card p-3 text-[13px] focus:border-mint-ink focus:outline-none focus:ring-1 focus:ring-mint-ink"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="agent-catatan"
                className="text-[12px] font-semibold text-mint-ink"
              >
                Catatan Tambahan (Opsional)
              </label>
              <input
                id="agent-catatan"
                type="text"
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                placeholder="Misal: hindari menu gorengan berat"
                className="min-h-[40px] rounded-[12px] border border-mint-outline bg-mint-card px-3 text-[13px] focus:border-mint-ink focus:outline-none focus:ring-1 focus:ring-mint-ink"
              />
            </div>

            <label className="inline-flex items-center gap-2 text-[12px] font-medium text-mint-ink">
              <input
                type="checkbox"
                checked={fallbackOnLlmError}
                onChange={(e) => setFallbackOnLlmError(e.target.checked)}
              />
              <span>Otomatis fallback ke mode aturan jika LLM sedang padat</span>
            </label>

            <button
              type="submit"
              disabled={running || (isAuthenticated && !isOwner)}
              className="mt-1 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-[28px] bg-mint-ink px-5 text-[14px] font-semibold text-mint-on-dark hover:bg-mint-ink-hover disabled:opacity-50"
            >
              {running ? (
                <CircleNotch
                  size={17}
                  weight="bold"
                  aria-hidden="true"
                  className="animate-spin"
                />
              ) : (
                <Play size={17} weight="bold" aria-hidden="true" />
              )}
              <span>
                {running
                  ? "Menjalankan Agen..."
                  : !isAuthenticated
                    ? "Jalankan Agen (Simulasi Demo)"
                    : "Jalankan Agen Sekarang"}
              </span>
            </button>
          </form>

          {/* Right: Riwayat Rencana Harian */}
          <div className="flex flex-col gap-3 rounded-[20px] border border-mint-outline bg-mint-subtle p-4 md:col-span-6">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-[16px] font-bold text-mint-ink">
                Riwayat Rencana Harian
              </h3>
              {displayedRuns.length > 0 && (
                <span className="rounded-full bg-mint-card px-2.5 py-0.5 text-[11px] font-semibold text-mint-muted">
                  {displayedRuns.length} riwayat
                </span>
              )}
            </div>

            {loadingDetail ? (
              <div className="flex items-center gap-2 text-[13px] text-mint-muted">
                <CircleNotch
                  size={16}
                  className="animate-spin"
                  aria-hidden="true"
                />
                <span>Memuat detail rencana...</span>
              </div>
            ) : displayedRuns.length === 0 ? (
              <p className="text-[13px] text-mint-muted">
                Belum ada riwayat rencana. Isi formulir di sebelah kiri lalu
                klik Jalankan Agen Sekarang.
              </p>
            ) : (
              <ul className="flex flex-col gap-2">
                {displayedRuns.slice(0, 6).map((run) => (
                  <li key={run.id}>
                    <button
                      type="button"
                      onClick={() => void handleInspectRun(run)}
                      className="flex w-full items-center justify-between gap-2 rounded-[14px] border border-mint-outline bg-mint-card px-3.5 py-2.5 text-left text-[12px] transition-colors hover:border-mint-ink"
                    >
                      <span className="min-w-0 truncate font-semibold text-mint-ink">
                        {run.pemicu || run.tujuan || run.tanggal || run.id}
                      </span>
                      <span className="shrink-0 rounded-full bg-mint-subtle px-2.5 py-0.5 text-[11px] font-bold text-mint-ink">
                        {formatRunStatusLabel(run.status)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        )}

        {/* TAB 2: GENERATOR RESEP BARU DARI STOK / FEFO */}
        {activeTab === "resep" && generatedResep?.draft && (
          <div className="flex min-h-0 flex-1 flex-col gap-3">
            {/* Top focused bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-mint-outline pb-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setGeneratedResep(null)}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-mint-outline bg-mint-subtle px-3 text-[12px] font-semibold text-mint-ink hover:bg-mint-card"
                >
                  <ArrowLeft size={14} weight="bold" aria-hidden="true" />
                  <span>Buat Ide Baru</span>
                </button>
                <h3 className="font-display text-[17px] font-bold text-mint-ink">
                  {generatedResep.draft.namaMenu}
                </h3>
              </div>

              {generatedResep.draft.estimasiMenit ? (
                <span className="rounded-full border border-mint-outline bg-mint-subtle px-3 py-0.5 text-[11px] font-semibold text-mint-ink">
                  ~{generatedResep.draft.estimasiMenit} menit
                </span>
              ) : null}
            </div>

            {/* Balanced 2-column full-width body (zero white void) */}
            <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-y-auto p-1 md:grid-cols-12">
              {/* Left: KPI, Deskripsi, Bahan, Bumbu, Referensi */}
              <div className="flex flex-col gap-3 md:col-span-5">
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-[14px] border border-mint-outline bg-mint-subtle p-3">
                    <span className="block text-[11px] text-mint-muted">
                      Estimasi HPP / Porsi
                    </span>
                    <strong className="mt-0.5 block font-display text-[17px] tabular-nums text-mint-ink">
                      {formatRupiah(
                        generatedResep.draft.estimasiHppPerPorsiRp ?? 0
                      )}
                    </strong>
                  </div>
                  <div className="rounded-[14px] border border-mint-ink bg-spring-mint/75 p-3">
                    <span className="block text-[11px] font-semibold text-mint-ink">
                      Saran Harga Jual
                    </span>
                    <strong className="mt-0.5 block font-display text-[17px] tabular-nums text-mint-ink">
                      {formatRupiah(generatedResep.draft.saranHargaJualRp ?? 0)}
                    </strong>
                  </div>
                </div>

                {generatedResep.draft.deskripsi && (
                  <p className="rounded-[14px] border border-mint-outline bg-mint-canvas/60 p-3 text-[12px] leading-relaxed text-mint-ink">
                    {generatedResep.draft.deskripsi}
                  </p>
                )}

                {(generatedResep.draft.bahanResep?.length ?? 0) > 0 && (
                  <div className="rounded-[16px] border border-mint-outline bg-mint-subtle p-3.5">
                    <span className="text-[12px] font-bold text-mint-ink">
                      Komposisi Bahan ({generatedResep.draft.bahanResep?.length})
                    </span>
                    <ul className="mt-2 flex flex-col gap-1.5 text-[12px]">
                      {(generatedResep.draft.bahanResep ?? []).map((b, i) => (
                        <li
                          key={`${b.bahanId ?? b.namaBahan ?? "b"}-${i}`}
                          className="flex items-center justify-between rounded-[10px] bg-mint-card px-2.5 py-1.5"
                        >
                          <span className="font-medium text-mint-ink">
                            {b.namaBahan ?? b.bahanNama ?? b.bahanId}
                          </span>
                          <span className="font-semibold tabular-nums text-mint-ink">
                            {b.qty} {b.satuan ?? b.satuanDasar ?? ""}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {(generatedResep.draft.bumbuTambahan?.length ?? 0) > 0 && (
                  <div className="rounded-[16px] border border-mint-outline bg-mint-subtle p-3.5">
                    <span className="text-[12px] font-bold text-mint-ink">
                      Bumbu Tambahan
                    </span>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {(generatedResep.draft.bumbuTambahan ?? []).map(
                        (bumbu, idx) => (
                          <span
                            key={`${bumbu}-${idx}`}
                            className="rounded-full border border-mint-outline bg-mint-card px-2.5 py-0.5 text-[11px] font-medium text-mint-ink"
                          >
                            {bumbu}
                          </span>
                        )
                      )}
                    </div>
                  </div>
                )}

                {(() => {
                  const ref = normalizeRisetSumber(
                    generatedResep.risetReferensi
                  );
                  if (!ref.ringkasan && ref.sumber.length === 0) return null;
                  return (
                    <div className="rounded-[16px] border border-mint-outline bg-mint-subtle p-3.5 text-[12px]">
                      <span className="font-bold text-mint-ink">
                        Referensi Riset Web
                      </span>
                      {ref.ringkasan && (
                        <p className="mt-1 text-mint-muted">{ref.ringkasan}</p>
                      )}
                      {ref.sumber.length > 0 && (
                        <ul className="mt-1.5 flex flex-col gap-1">
                          {ref.sumber.map((s, idx) => (
                            <li key={`${s.url}-${idx}`}>
                              <a
                                href={s.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-semibold text-mint-ink underline hover:text-mint-muted"
                              >
                                <span>{s.judul ?? s.title ?? s.url}</span>
                                <ArrowSquareOut
                                  size={12}
                                  weight="bold"
                                  aria-hidden="true"
                                />
                              </a>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  );
                })()}
              </div>

              {/* Right: Langkah Memasak */}
              <div className="flex flex-col gap-2.5 md:col-span-7">
                {(() => {
                  const langkahSteps = normalizeLangkahMasak(
                    generatedResep.draft.langkahMasak
                  );
                  if (langkahSteps.length === 0) {
                    return (
                      <div className="rounded-[16px] border border-mint-outline bg-mint-subtle p-4 text-[13px] text-mint-muted">
                        Belum ada rincian langkah memasak untuk draf ini.
                      </div>
                    );
                  }
                  return (
                    <div className="rounded-[16px] border border-mint-outline bg-mint-subtle p-4">
                      <span className="font-display text-[14px] font-bold text-mint-ink">
                        Langkah Memasak ({langkahSteps.length} tahap)
                      </span>
                      <ol className="mt-2.5 flex flex-col gap-2 text-[12px] leading-relaxed text-mint-ink">
                        {langkahSteps.map((step, idx) => (
                          <li
                            key={`${step.langkahKe}-${idx}`}
                            className="rounded-[12px] border border-mint-outline bg-mint-card p-3"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                              <span className="font-bold text-mint-ink">
                                {step.langkahKe}.{" "}
                                {step.judul ?? `Langkah ${step.langkahKe}`}
                              </span>
                              {step.durasiMenit ? (
                                <span className="rounded-full bg-mint-subtle px-2 py-0.5 text-[11px] font-semibold text-mint-muted">
                                  ~{step.durasiMenit} mnt
                                </span>
                              ) : null}
                            </div>
                            <p className="mt-1 text-mint-ink">
                              {step.instruksi}
                            </p>
                            {step.tips && (
                              <p className="mt-1 text-[11px] font-medium text-mint-muted">
                                Tips: {step.tips}
                              </p>
                            )}
                          </li>
                        ))}
                      </ol>
                    </div>
                  );
                })()}
              </div>
            </div>

            {/* Fixed Bottom Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-mint-outline pt-3">
              <span className="text-[12px] text-mint-muted">
                Disusun dari stok aktif; HPP &amp; saran harga dihitung
                deterministik.
              </span>
              <button
                type="button"
                disabled={savingResep || (isAuthenticated && !isOwner)}
                onClick={() => void handleSaveGeneratedMenu()}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-mint-ink bg-spring-mint px-5 text-[13px] font-bold text-mint-ink hover:bg-spring-mint-hover disabled:opacity-50"
              >
                {savingResep ? (
                  <CircleNotch
                    size={15}
                    weight="bold"
                    aria-hidden="true"
                    className="animate-spin"
                  />
                ) : (
                  <FloppyDisk size={15} weight="bold" aria-hidden="true" />
                )}
                <span>Simpan ke Master Menu</span>
              </button>
            </div>
          </div>
        )}

        {activeTab === "resep" && !generatedResep?.draft && (
          <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-y-auto p-1.5 md:grid-cols-12">
            <form
              onSubmit={handleGenerateResep}
              className="flex flex-col gap-2.5 md:col-span-6"
            >
              <div className="flex flex-col gap-1">
                <label
                  htmlFor="resep-tema"
                  className="text-[12px] font-semibold text-mint-ink"
                >
                  Tema Masakan (Opsional)
                </label>
                <input
                  id="resep-tema"
                  type="text"
                  value={resepTema}
                  onChange={(e) => setResepTema(e.target.value)}
                  placeholder="Misal: pedas rumahan, kuah segar, hemat"
                  className="min-h-[40px] rounded-[12px] border border-mint-outline bg-mint-card px-3 text-[13px] focus:border-mint-ink focus:outline-none focus:ring-1 focus:ring-mint-ink"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="resep-porsi"
                    className="text-[12px] font-semibold text-mint-ink"
                  >
                    Jumlah Porsi Resep
                  </label>
                  <input
                    id="resep-porsi"
                    type="number"
                    min={1}
                    max={200}
                    value={resepPorsi}
                    onChange={(e) => setResepPorsi(e.target.value)}
                    className="min-h-[40px] rounded-[12px] border border-mint-outline bg-mint-card px-3 text-[13px] focus:border-mint-ink focus:outline-none focus:ring-1 focus:ring-mint-ink"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="resep-margin"
                    className="text-[12px] font-semibold text-mint-ink"
                  >
                    Target Margin (%)
                  </label>
                  <input
                    id="resep-margin"
                    type="number"
                    min={5}
                    max={80}
                    value={resepMargin}
                    onChange={(e) => setResepMargin(e.target.value)}
                    className="min-h-[40px] rounded-[12px] border border-mint-outline bg-mint-card px-3 text-[13px] focus:border-mint-ink focus:outline-none focus:ring-1 focus:ring-mint-ink"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-[12px] font-medium text-mint-ink">
                <input
                  type="checkbox"
                  checked={resepFefo}
                  onChange={(e) => setResepFefo(e.target.checked)}
                />
                <span>Prioritaskan bahan stok hampir kedaluwarsa (FEFO)</span>
              </label>

              <label className="inline-flex items-center gap-2 text-[12px] font-medium text-mint-ink">
                <input
                  type="checkbox"
                  checked={resepRisetWeb}
                  onChange={(e) => setResepRisetWeb(e.target.checked)}
                />
                <span>Gunakan riset web untuk inspirasi tren resep</span>
              </label>

              <button
                type="submit"
                disabled={generatingResep}
                className="mt-1 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-[28px] bg-mint-ink px-5 text-[14px] font-semibold text-mint-on-dark hover:bg-mint-ink-hover disabled:opacity-50"
              >
                {generatingResep ? (
                  <CircleNotch
                    size={17}
                    weight="bold"
                    aria-hidden="true"
                    className="animate-spin"
                  />
                ) : (
                  <Sparkle size={17} weight="bold" aria-hidden="true" />
                )}
                <span>
                  {generatingResep
                    ? "Meracik Ide Resep..."
                    : "Buat Ide Resep dari Stok"}
                </span>
              </button>
            </form>

            <div className="flex flex-col justify-center gap-2.5 rounded-[20px] border border-mint-outline bg-mint-subtle p-5 md:col-span-6">
              <h3 className="font-display text-[16px] font-bold text-mint-ink">
                Pratinjau Draf Resep AI
              </h3>
              <p className="text-[13px] leading-relaxed text-mint-muted">
                Klik &ldquo;Buat Ide Resep dari Stok&rdquo; untuk menghasilkan
                resep baru berbasis bahan stok aktif, lengkap dengan estimasi
                HPP, saran harga jual, komposisi bahan, dan langkah memasak.
              </p>
              <p className="text-[12px] text-mint-muted">
                Begitu selesai diracik, pratinjau akan terbuka lebar penuh agar
                mudah ditinjau sebelum disimpan ke Master Menu.
              </p>
            </div>
          </div>
        )}

        {/* TAB 3: RISET PASAR / TREN RESEP VIA WEB BROWSING */}
        {activeTab === "riset" && risetResult && (
          <div className="flex min-h-0 flex-1 flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-mint-outline pb-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setRisetResult(null)}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-mint-outline bg-mint-subtle px-3 text-[12px] font-semibold text-mint-ink hover:bg-mint-card"
                >
                  <ArrowLeft size={14} weight="bold" aria-hidden="true" />
                  <span>Riset Baru</span>
                </button>
                <h3 className="font-display text-[16px] font-bold text-mint-ink">
                  Hasil Ringkasan &amp; Sumber Web
                </h3>
              </div>
              <span className="rounded-full bg-spring-mint px-2.5 py-0.5 text-[11px] font-bold text-mint-ink">
                {risetFokus === "harga_pasar"
                  ? "Harga Pasar"
                  : risetFokus === "pesaing"
                    ? "Analisis Pesaing"
                    : risetFokus === "resep_tren"
                      ? "Tren Resep"
                      : "Riset Umum"}
              </span>
            </div>

            {(() => {
              const parsed = normalizeRisetSumber(risetResult);
              return (
                <div className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto p-1 text-[13px]">
                  {parsed.ringkasan && (
                    <div className="rounded-[16px] border border-mint-outline bg-mint-subtle p-4">
                      <span className="font-display text-[14px] font-bold text-mint-ink">
                        Ringkasan Temuan
                      </span>
                      <p className="mt-1.5 whitespace-pre-line leading-relaxed text-mint-ink">
                        {parsed.ringkasan}
                      </p>
                    </div>
                  )}
                  {parsed.sumber.length > 0 && (
                    <div className="flex flex-col gap-2">
                      <span className="text-[12px] font-bold text-mint-muted">
                        Tautan Sumber ({parsed.sumber.length})
                      </span>
                      <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        {parsed.sumber.map((item, idx) => (
                          <li
                            key={`${item.url}-${idx}`}
                            className="rounded-[14px] border border-mint-outline bg-mint-subtle p-3 text-[12px]"
                          >
                            <a
                              href={item.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-bold text-mint-ink underline hover:text-mint-muted"
                            >
                              <span>
                                {item.judul ?? item.title ?? item.url}
                              </span>
                              <ArrowSquareOut
                                size={13}
                                weight="bold"
                                aria-hidden="true"
                              />
                            </a>
                            {(item.ringkasan ?? item.snippet) && (
                              <p className="mt-1 text-mint-muted">
                                {item.ringkasan ?? item.snippet}
                              </p>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        )}

        {activeTab === "riset" && !risetResult && (
          <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-y-auto p-1.5 md:grid-cols-12">
            <form
              onSubmit={handleRunRisetWeb}
              className="flex flex-col gap-2.5 md:col-span-6"
            >
              <div className="flex flex-col gap-1">
                <label
                  htmlFor="riset-query"
                  className="text-[12px] font-semibold text-mint-ink"
                >
                  Topik atau Pertanyaan Riset
                </label>
                <textarea
                  id="riset-query"
                  rows={3}
                  required
                  value={risetQuery}
                  onChange={(e) => setRisetQuery(e.target.value)}
                  placeholder="Contoh: Harga pasar ayam fillet terbaru di Jawa Barat dan tren menu rice bowl Rp 18.000"
                  className="rounded-[12px] border border-mint-outline bg-mint-card p-3 text-[13px] focus:border-mint-ink focus:outline-none focus:ring-1 focus:ring-mint-ink"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="riset-fokus"
                  className="text-[12px] font-semibold text-mint-ink"
                >
                  Fokus Riset
                </label>
                <select
                  id="riset-fokus"
                  value={risetFokus}
                  onChange={(e) =>
                    setRisetFokus(e.target.value as RisetWebFokus)
                  }
                  className="min-h-[40px] rounded-[12px] border border-mint-outline bg-mint-card px-3 text-[13px] focus:border-mint-ink focus:outline-none focus:ring-1 focus:ring-mint-ink"
                >
                  <option value="harga_pasar">Harga Pasar Bahan</option>
                  <option value="pesaing">Analisis Pesaing</option>
                  <option value="resep_tren">Tren Resep &amp; Menu</option>
                  <option value="umum">Riset Umum</option>
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="riset-url"
                  className="text-[12px] font-semibold text-mint-ink"
                >
                  URL Sumber Spesifik (Opsional)
                </label>
                <input
                  id="riset-url"
                  type="url"
                  value={risetUrl}
                  onChange={(e) => setRisetUrl(e.target.value)}
                  placeholder="https://..."
                  className="min-h-[40px] rounded-[12px] border border-mint-outline bg-mint-card px-3 text-[13px] focus:border-mint-ink focus:outline-none focus:ring-1 focus:ring-mint-ink"
                />
              </div>

              <button
                type="submit"
                disabled={runningRiset}
                className="mt-1 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-[28px] bg-mint-ink px-5 text-[14px] font-semibold text-mint-on-dark hover:bg-mint-ink-hover disabled:opacity-50"
              >
                {runningRiset ? (
                  <CircleNotch
                    size={17}
                    weight="bold"
                    aria-hidden="true"
                    className="animate-spin"
                  />
                ) : (
                  <Globe size={17} weight="bold" aria-hidden="true" />
                )}
                <span>
                  {runningRiset ? "Mencari di Web..." : "Jalankan Riset Web"}
                </span>
              </button>
            </form>

            <div className="flex flex-col justify-center gap-2.5 rounded-[20px] border border-mint-outline bg-mint-subtle p-5 md:col-span-6">
              <h3 className="font-display text-[16px] font-bold text-mint-ink">
                Hasil Ringkasan &amp; Sumber Web
              </h3>
              <p className="text-[13px] leading-relaxed text-mint-muted">
                Masukkan pertanyaan riset di sebelah kiri untuk melihat
                ringkasan harga pasar, pesaing, atau tren resep beserta tautan
                sumbernya secara lebar penuh.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
