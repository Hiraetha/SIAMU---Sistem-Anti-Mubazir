import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowCounterClockwise,
  ArrowRight,
  Calculator,
  CaretLeft,
  CaretRight,
  CheckCircle,
  Checks,
  CircleNotch,
  Cpu,
  Lock,
  MagnifyingGlass,
  Minus,
  Plus,
  Question,
  Receipt,
  ShieldCheck,
  WarningCircle,
  X,
} from "@phosphor-icons/react";
import { useAuth } from "../context/AuthContext";
import { useWarung } from "../context/WarungContext";
import { RecipeDropdown } from "../components/RecipeDropdown";
import { NotaImportModal } from "../components/NotaImportModal";
import { AgentRunnerModal } from "../components/AgentRunnerModal";
import { QuickGuideModal } from "../components/QuickGuideModal";
import { DashboardMenuDropdown } from "../components/DashboardMenuDropdown";
import {
  OnboardingTour,
  hasCompletedOnboardingTour,
  markOnboardingTourCompleted,
  resetOnboardingTour,
} from "../components/OnboardingTour";
import { AppTooltip } from "../components/AppTooltip";
import { getFriendlyErrorMessage } from "../lib/apiClient";
import { evaluasiQueryKeys } from "../lib/queryClient";
import {
  evaluasiApi,
  hargaApi,
  type ApprovalDecision,
  type ApprovalDto,
  type HppMethod,
} from "../lib/siamuApi";
import {
  WARUNG_PROFILE,
  calculateSupplierTotal,
  formatRupiah,
  type IngredientItem,
} from "../data/warungSeed";

type StockViewMode = "anti-limbah" | "semua";

const STOCK_PER_PAGE = 4;

function getStockTag(item: IngredientItem): {
  label: string;
  highlighted: boolean;
} {
  if (item.statusKedaluwarsa === "kritis") {
    return { label: "Prioritas", highlighted: true };
  }
  if (item.statusKedaluwarsa === "segera") {
    return { label: `Segera (${item.sisaHari}h)`, highlighted: false };
  }
  return { label: "Aman", highlighted: false };
}

function describeApprovalItem(
  item: ApprovalDto,
  lookups: {
    menus: Array<{ id: string; nama: string; hargaJual?: number }>;
    suppliers: Array<{ id: string; nama: string }>;
    bahan: Array<{ id: string; nama: string; satuanDasar?: string }>;
  }
): { gateLabel: string; title: string; details: string[] } {
  const snap: Record<string, unknown> =
    (item.payloadSnapshot && typeof item.payloadSnapshot === "object"
      ? item.payloadSnapshot
      : item.payload && typeof item.payload === "object"
        ? item.payload
        : item.detail && typeof item.detail === "object"
          ? item.detail
          : {}) as Record<string, unknown>;

  const rawKind = [
    item.jenisAksi,
    item.jenis,
    item.aksi,
    item.tipe,
    item.entitas,
    item.targetTipe,
    item.objekTipe,
  ]
    .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
    .join(" ")
    .toLowerCase();

  const str = (key: string): string => {
    const v = snap[key];
    return typeof v === "string" ? v.trim() : "";
  };
  const num = (key: string): number | null => {
    const v = snap[key];
    if (typeof v === "number" && Number.isFinite(v)) return v;
    if (typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v))) {
      return Number(v);
    }
    return null;
  };

  const hasPoKeys = Boolean(
    str("supplierId") ||
      str("supplierNama") ||
      Array.isArray(snap.items) ||
      num("totalRp") !== null
  );
  const hasHargaKeys = Boolean(
    num("hargaBaru") !== null ||
      num("hargaLama") !== null ||
      str("menuId") && num("hargaBaru") !== null
  );
  const hasKontenKeys = Boolean(
    str("kanal") ||
      str("teks") ||
      str("teksSiapSalin") ||
      str("kontenId")
  );

  const isPo =
    rawKind.includes("pesanan") ||
    rawKind.includes("po") ||
    rawKind.includes("restock") ||
    (!rawKind && hasPoKeys);
  const isHarga =
    rawKind.includes("harga") || (!rawKind && !isPo && hasHargaKeys);
  const isKonten =
    rawKind.includes("konten") ||
    rawKind.includes("publikasi") ||
    rawKind.includes("terbit") ||
    (!rawKind && !isPo && !isHarga && hasKontenKeys);

  const details: string[] = [];

  if (isPo) {
    const supId = str("supplierId");
    const supNama =
      str("supplierNama") ||
      str("namaSupplier") ||
      lookups.suppliers.find((s) => s.id === supId)?.nama ||
      "";
    const total =
      num("totalRp") ?? num("grandTotal") ?? num("total") ?? num("subtotal");
    const itemsArr = Array.isArray(snap.items)
      ? (snap.items as Array<Record<string, unknown>>)
      : [];

    if (supNama) details.push(`Supplier: ${supNama}`);
    if (itemsArr.length > 0) {
      const first = itemsArr[0];
      const firstBahanId =
        typeof first?.bahanId === "string" ? first.bahanId : "";
      const firstNama =
        (typeof first?.namaBahan === "string" && first.namaBahan) ||
        (typeof first?.bahanNama === "string" && first.bahanNama) ||
        lookups.bahan.find((b) => b.id === firstBahanId)?.nama ||
        "";
      const qty = first?.qty !== undefined ? String(first.qty) : "";
      const sat = typeof first?.satuan === "string" ? first.satuan : "";
      if (firstNama) {
        details.push(
          itemsArr.length > 1
            ? `${firstNama} ${qty} ${sat} (+${itemsArr.length - 1} item lain)`.trim()
            : `Item: ${firstNama} ${qty} ${sat}`.trim()
        );
      } else {
        details.push(`Jumlah item: ${itemsArr.length} bahan`);
      }
    }
    if (total !== null && total > 0) {
      details.push(`Estimasi Total: ${formatRupiah(total)}`);
    }

    const title =
      item.ringkasan ||
      item.judul ||
      item.deskripsi ||
      item.alasan ||
      (supNama
        ? `Persetujuan PO ke ${supNama}`
        : `Persetujuan PO Supplier (#${item.id.slice(0, 6)})`);

    return { gateLabel: "Gerbang 1 · PO Supplier", title, details };
  }

  if (isHarga) {
    const menuId = str("menuId") || str("resepId");
    const matchedMenu = lookups.menus.find((m) => m.id === menuId);
    const menuNama =
      str("menuNama") || str("namaMenu") || matchedMenu?.nama || "";
    const hargaLama = num("hargaLama") ?? matchedMenu?.hargaJual ?? null;
    const hargaBaru = num("hargaBaru");
    const alasan = str("alasan") || item.alasan || "";

    if (menuNama) details.push(`Menu: ${menuNama}`);
    if (hargaBaru !== null) {
      details.push(
        hargaLama !== null
          ? `Harga: ${formatRupiah(hargaLama)} → ${formatRupiah(hargaBaru)}`
          : `Harga Baru: ${formatRupiah(hargaBaru)}`
      );
    }
    if (alasan && alasan !== item.ringkasan) details.push(`Alasan: ${alasan}`);

    const title =
      item.ringkasan ||
      item.judul ||
      item.deskripsi ||
      (menuNama
        ? `Usulan Ubah Harga: ${menuNama}`
        : `Usulan Perubahan Harga (#${item.id.slice(0, 6)})`);

    return { gateLabel: "Gerbang 2 · Harga Jual", title, details };
  }

  if (isKonten) {
    const kanalRaw = str("kanal").toLowerCase();
    const kanalLabel =
      kanalRaw === "wa"
        ? "WhatsApp"
        : kanalRaw === "story"
          ? "Instagram Story"
          : kanalRaw
            ? kanalRaw.toUpperCase()
            : "";
    const teks = str("teksSiapSalin") || str("teks");
    if (kanalLabel) details.push(`Kanal: ${kanalLabel}`);
    if (teks) {
      details.push(teks.length > 96 ? `${teks.slice(0, 96)}...` : teks);
    }

    const title =
      item.ringkasan ||
      item.judul ||
      item.deskripsi ||
      item.alasan ||
      (kanalLabel
        ? `Publikasi Menu ke ${kanalLabel}`
        : `Publikasi Konten Menu (#${item.id.slice(0, 6)})`);

    return { gateLabel: "Gerbang 3 · Publikasi", title, details };
  }

  // Fallback untuk aksi lain: tampilkan field human-readable dari payloadSnapshot
  for (const [k, v] of Object.entries(snap)) {
    if (details.length >= 3) break;
    if (
      k.toLowerCase().includes("id") ||
      k.toLowerCase().includes("hash") ||
      v === null ||
      v === undefined
    ) {
      continue;
    }
    if (typeof v === "string" && v.trim()) {
      details.push(`${k}: ${v.length > 60 ? `${v.slice(0, 60)}...` : v}`);
    } else if (typeof v === "number") {
      details.push(`${k}: ${v}`);
    }
  }

  const fallbackGate =
    item.jenisAksi || item.jenis || item.aksi || item.entitas || "Approval Pemilik";
  const title =
    item.ringkasan ||
    item.judul ||
    item.deskripsi ||
    item.alasan ||
    `Persetujuan ${fallbackGate} (#${item.id.slice(0, 6)})`;

  return { gateLabel: fallbackGate, title, details };
}

export function DashboardPage() {
  const navigate = useNavigate();
  const { user, isAuthenticated, isOwner, checkingSession, logout } = useAuth();
  const {
    dataSource,
    loadingLive,
    isInitialLiveLoading,
    liveError,
    lastSyncedAt,
    warungProfile,
    ingredients,
    recipes,
    suppliers,
    poGate,
    priceProposals,
    publishGate,
    liveApprovals,
    liveBahan,
    liveMenus,
    liveSuppliers,
    liveHppMethod,
    syncFromBackend,
    calculateLiveHpp,
    decideAndExecuteApproval,
    importSimulatedNota,
    selectSupplierForPo,
    decidePoGate,
    decidePriceProposal,
    decidePublishGate,
    resetDemoData,
  } = useWarung();

  const [stockMode, setStockMode] = useState<StockViewMode>("anti-limbah");
  const [stockSearch, setStockSearch] = useState<string>("");
  const [stockPage, setStockPage] = useState<number>(1);
  const [expandedStockId, setExpandedStockId] = useState<string | null>(null);

  const [selectedRecipeId, setSelectedRecipeId] = useState<string>(
    () => recipes[0]?.id ?? "rec-01"
  );
  const [portions, setPortions] = useState<number>(40);
  const [targetMargin, setTargetMargin] = useState<number>(40);

  const [notaModalOpen, setNotaModalOpen] = useState(false);
  const [agentModalOpen, setAgentModalOpen] = useState(false);
  const [guideModalOpen, setGuideModalOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [hasAdjustedCalc, setHasAdjustedCalc] = useState(false);

  const [bannerState, setBannerState] = useState<"idle" | "ok" | "error">("idle");
  const [bannerMessage, setBannerMessage] = useState<string>("");
  const [recentScannedIds, setRecentScannedIds] = useState<string[]>([]);

  const [hppBusy, setHppBusy] = useState(false);
  const [priceBusy, setPriceBusy] = useState(false);
  const [approvalBusyId, setApprovalBusyId] = useState<string | null>(null);
  const [approvalNote, setApprovalNote] = useState<string>("");

  const [gate2ApprovedLocal, setGate2ApprovedLocal] = useState<boolean>(() =>
    priceProposals.every((p) => p.keputusan === "disetujui")
  );

  const aktifEvaluasiQuery = useQuery({
    queryKey: evaluasiQueryKeys.aktif(),
    queryFn: evaluasiApi.getAktif,
    enabled: isAuthenticated,
    retry: false,
  });

  // Pastikan data approval & harga menu terbaru tersinkronisasi saat membuka Dashboard
  useEffect(() => {
    if (!isAuthenticated || checkingSession) return;
    void syncFromBackend();
  }, [checkingSession, isAuthenticated, syncFromBackend]);

  const pendingEvalCount =
    aktifEvaluasiQuery.data?.sesiAktif?.status === "DIAJUKAN"
      ? aktifEvaluasiQuery.data.sesiAktif.pertanyaan.length
      : 0;

  const activeRecipe = useMemo(
    () => recipes.find((r) => r.id === selectedRecipeId) ?? recipes[0],
    [recipes, selectedRecipeId]
  );

  const canApproveHitl = !isAuthenticated || isOwner;
  const showLiveSkeleton =
    isInitialLiveLoading || (checkingSession && !isAuthenticated);
  const tourAccountKey =
    isAuthenticated && user?.id ? user.id : "demo";

  const handleReplayTour = () => {
    resetOnboardingTour(tourAccountKey);
    setTourOpen(true);
  };

  useEffect(() => {
    if (!isAuthenticated || !user?.id) return;
    if (showLiveSkeleton) return;
    if (notaModalOpen || agentModalOpen || guideModalOpen || tourOpen) return;
    if (hasCompletedOnboardingTour(user.id)) return;

    const timer = window.setTimeout(() => {
      setTourOpen(true);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [
    isAuthenticated,
    user?.id,
    showLiveSkeleton,
    notaModalOpen,
    agentModalOpen,
    guideModalOpen,
    tourOpen,
  ]);

  const availableStock = useMemo(
    () => ingredients.filter((i) => i.stok > 0),
    [ingredients]
  );

  const filteredStock = useMemo(() => {
    const urgencyRank = { kritis: 0, segera: 1, aman: 2 } as const;
    const query = stockSearch.trim().toLowerCase();

    const base =
      stockMode === "anti-limbah" && query === ""
        ? availableStock.filter(
            (i) =>
              i.statusKedaluwarsa === "kritis" ||
              i.statusKedaluwarsa === "segera"
          )
        : stockMode === "anti-limbah"
          ? availableStock.filter(
              (i) =>
                (i.statusKedaluwarsa === "kritis" ||
                  i.statusKedaluwarsa === "segera") &&
                i.nama.toLowerCase().includes(query)
            )
          : query === ""
            ? availableStock
            : availableStock.filter((i) =>
                i.nama.toLowerCase().includes(query)
              );

    return [...base].sort(
      (a, b) =>
        urgencyRank[a.statusKedaluwarsa] - urgencyRank[b.statusKedaluwarsa] ||
        a.sisaHari - b.sisaHari
    );
  }, [availableStock, stockMode, stockSearch]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredStock.length / STOCK_PER_PAGE)
  );
  const currentPage = Math.min(stockPage, totalPages);

  const paginatedStock = useMemo(() => {
    const start = (currentPage - 1) * STOCK_PER_PAGE;
    return filteredStock.slice(start, start + STOCK_PER_PAGE);
  }, [filteredStock, currentPage]);

  const criticalCount = useMemo(
    () => availableStock.filter((i) => i.statusKedaluwarsa === "kritis").length,
    [availableStock]
  );

  const calc = useMemo(() => {
    const hppPerPortion = activeRecipe?.hppPerPorsi ?? 0;
    const rawSellingPrice = hppPerPortion / (1 - targetMargin / 100);
    const suggestedPrice = Math.ceil(rawSellingPrice / 500) * 500;
    const estNetProfit = (suggestedPrice - hppPerPortion) * portions;

    return {
      hppPerPortion,
      suggestedPrice,
      estNetProfit,
    };
  }, [activeRecipe, portions, targetMargin]);

  const supplierComparisons = useMemo(() => {
    const list = suppliers.map((s) => ({
      supplier: s,
      totals: calculateSupplierTotal(s),
    }));
    const maxTotal = Math.max(0, ...list.map((x) => x.totals.total));
    return { list, maxTotal };
  }, [suppliers]);

  const selectedSupplierEntry =
    supplierComparisons.list.find(
      (s) => s.supplier.id === poGate.selectedSupplierId
    ) ?? supplierComparisons.list[0];

  const poSavings = selectedSupplierEntry
    ? Math.max(
        0,
        supplierComparisons.maxTotal - selectedSupplierEntry.totals.total
      )
    : 0;

  const gate1Approved = poGate.status === "disetujui";
  const gate2Approved =
    gate2ApprovedLocal ||
    (priceProposals.length > 0 &&
      priceProposals.every((p) => p.keputusan === "disetujui"));
  const gate3Approved = publishGate.status === "disetujui";

  const approvedCount =
    (gate1Approved ? 1 : 0) +
    (gate2Approved ? 1 : 0) +
    (gate3Approved ? 1 : 0);

  const showBanner = (state: "ok" | "error", msg: string) => {
    setBannerState(state);
    setBannerMessage(msg);
  };

  const updatePortions = (next: number) => {
    setHasAdjustedCalc(true);
    setPortions(Math.min(100, Math.max(10, next)));
  };

  const updateMargin = (next: number) => {
    setHasAdjustedCalc(true);
    setTargetMargin(Math.min(60, Math.max(20, next)));
  };

  const handleStockModeChange = (mode: StockViewMode) => {
    setStockMode(mode);
    setStockPage(1);
    setExpandedStockId(null);
  };

  const handleStockSearchChange = (value: string) => {
    setStockSearch(value);
    setStockPage(1);
    setExpandedStockId(null);
  };

  const handleDemoScanFallback = () => {
    try {
      const added = importSimulatedNota();
      setRecentScannedIds(added.map((a) => a.id));
      setStockSearch("");
      setStockPage(1);
      showBanner(
        "ok",
        `Nota masuk (Demo): ${added
          .map((a) => a.nama.replace(" (Nota Pagi)", ""))
          .join(" & ")} ditambahkan.`
      );
    } catch {
      showBanner("error", "Gagal memindai nota demo. Coba ulang.");
    }
  };

  const handleRecalcLiveHpp = async (method: HppMethod) => {
    if (!activeRecipe || dataSource !== "live") return;
    setHppBusy(true);
    const methodLabel =
      method === "FEFO_BATCH"
        ? "FEFO"
        : method === "WEIGHTED_AVG"
          ? "Rata-rata (Avg)"
          : "Harga Terakhir";
    try {
      await calculateLiveHpp([activeRecipe.id], method);
      showBanner(
        "ok",
        `HPP ${activeRecipe.nama} dihitung ulang dengan metode ${methodLabel}.`
      );
    } catch (err) {
      showBanner("error", getFriendlyErrorMessage(err));
    } finally {
      setHppBusy(false);
    }
  };

  const handleProposeLivePrice = async () => {
    if (!activeRecipe || dataSource !== "live") return;
    setPriceBusy(true);
    try {
      const created = await hargaApi.createPermintaan({
        menuId: activeRecipe.id,
        hargaBaru: calc.suggestedPrice,
        alasan: `Penyesuaian margin target ${targetMargin}% dari kalkulator HPP`,
      });
      await hargaApi.ajukanApproval(created.id);
      await syncFromBackend();
      showBanner(
        "ok",
        `Usulan harga baru ${activeRecipe.nama} (${formatRupiah(calc.suggestedPrice)}) dikirim ke Gerbang Approval Pemilik.`
      );
    } catch (err) {
      showBanner("error", getFriendlyErrorMessage(err));
    } finally {
      setPriceBusy(false);
    }
  };

  const handleLiveApprovalDecision = async (
    approvalId: string,
    putusan: ApprovalDecision
  ) => {
    if (!isOwner) {
      showBanner("error", "Aksi persetujuan khusus untuk akun Pemilik.");
      return;
    }
    setApprovalBusyId(approvalId);
    try {
      const res = await decideAndExecuteApproval(
        approvalId,
        putusan,
        approvalNote
      );
      setApprovalNote("");
      showBanner("ok", res.message);
    } catch (err) {
      showBanner("error", getFriendlyErrorMessage(err));
    } finally {
      setApprovalBusyId(null);
    }
  };

  const handleToggleGate1 = () => {
    if (!canApproveHitl) return;
    decidePoGate(
      gate1Approved ? "menunggu" : "disetujui",
      poGate.catatanPemilik
    );
  };

  const handleToggleGate2 = () => {
    if (!canApproveHitl) return;
    const nextApproved = !gate2Approved;
    setGate2ApprovedLocal(nextApproved);
    priceProposals.forEach((proposal) => {
      decidePriceProposal(
        proposal.recipeId,
        nextApproved ? "disetujui" : "menunggu"
      );
    });
  };

  const handleToggleGate3 = () => {
    if (!canApproveHitl) return;
    decidePublishGate(gate3Approved ? "menunggu" : "disetujui");
  };

  const handleApproveAll = () => {
    if (!canApproveHitl) return;
    if (!gate1Approved) {
      decidePoGate("disetujui", poGate.catatanPemilik);
    }
    if (!gate2Approved) {
      setGate2ApprovedLocal(true);
      priceProposals.forEach((proposal) => {
        decidePriceProposal(proposal.recipeId, "disetujui");
      });
    }
    if (!gate3Approved) {
      decidePublishGate("disetujui");
    }
  };

  const handleResetDemo = () => {
    resetDemoData();
    setStockMode("anti-limbah");
    setStockSearch("");
    setStockPage(1);
    setExpandedStockId(null);
    setSelectedRecipeId(recipes[0]?.id ?? "rec-01");
    setPortions(40);
    setTargetMargin(40);
    setBannerState("idle");
    setBannerMessage("");
    setRecentScannedIds([]);
    setGate2ApprovedLocal(false);
    setHasAdjustedCalc(false);
  };

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <div className="min-h-[100dvh] lg:h-[100dvh] lg:overflow-hidden bg-mint-canvas text-mint-ink font-body antialiased selection:bg-spring-mint selection:text-mint-ink">
      <div className="mx-auto flex min-h-[100dvh] lg:h-[100dvh] max-w-[1380px] flex-col gap-3 px-4 py-3.5 sm:px-6 lg:py-4">
        {/* Top Contextual Header */}
        <header className="lp-reveal relative z-30 flex shrink-0 flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            <Link
              to="/"
              className="inline-flex min-h-[42px] items-center gap-2 rounded-[28px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mint-ink"
            >
              <img
                src="/icons/logo-256.png"
                alt="Logo SIAMU"
                width={38}
                height={38}
                fetchPriority="high"
                decoding="async"
                className="h-9 w-9 shrink-0 object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.08)]"
              />
              <span className="font-display text-[21px] font-bold leading-none tracking-[-0.02em] text-mint-ink">
                SIAMU
              </span>
            </Link>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12px] font-semibold ${
                dataSource === "live" || showLiveSkeleton
                  ? "border-mint-ink bg-spring-mint text-mint-ink"
                  : "border-mint-outline bg-mint-card text-mint-ink"
              }`}
            >
              {(loadingLive || showLiveSkeleton) && (
                <CircleNotch
                  size={13}
                  weight="bold"
                  aria-hidden="true"
                  className="animate-spin"
                />
              )}
              <span>
                {showLiveSkeleton
                  ? `Memuat data ${user?.nama ?? "warung"}...`
                  : dataSource === "live" && user
                    ? `Live · ${user.nama} (${user.peran === "pemilik" ? "Pemilik" : "Staf"})${lastSyncedAt ? ` · ${lastSyncedAt}` : ""}`
                    : `Demo Langsung · ${WARUNG_PROFILE.nama}`}
              </span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <AppTooltip content="Ulang Tur Panduan" placement="bottom">
              <button
                type="button"
                onClick={handleReplayTour}
                disabled={showLiveSkeleton}
                aria-label="Ulang Tur Panduan"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-mint-outline bg-mint-card text-mint-ink transition-colors duration-150 hover:border-mint-ink hover:bg-mint-subtle disabled:opacity-45"
              >
                <ArrowCounterClockwise
                  size={17}
                  weight="bold"
                  aria-hidden="true"
                />
              </button>
            </AppTooltip>

            <AppTooltip content="Cara Pakai" placement="bottom">
              <button
                type="button"
                onClick={() => setGuideModalOpen(true)}
                aria-label="Cara Pakai"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-mint-outline bg-mint-card text-mint-ink transition-colors duration-150 hover:border-mint-ink hover:bg-mint-subtle"
              >
                <Question size={18} weight="bold" aria-hidden="true" />
              </button>
            </AppTooltip>

            <DashboardMenuDropdown
              pendingEvalCount={pendingEvalCount}
              isAuthenticated={isAuthenticated}
              loadingLive={loadingLive}
              onSync={() => void syncFromBackend()}
              onLogout={() => void handleLogout()}
              onResetDemo={handleResetDemo}
            />

            <button
              type="button"
              data-tour="agen-ai"
              onClick={() => setAgentModalOpen(true)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[28px] bg-mint-ink px-4 py-1.5 text-[13px] font-semibold text-mint-on-dark transition-colors duration-150 hover:bg-mint-ink-hover"
            >
              <Cpu size={15} weight="bold" aria-hidden="true" />
              <span>Agen AI</span>
            </button>

            <button
              type="button"
              data-tour="scan-nota"
              onClick={() => setNotaModalOpen(true)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[36px] border border-mint-ink bg-spring-mint px-4 py-1.5 text-[13px] font-semibold text-mint-ink transition-[background-color,transform] duration-150 ease-out hover:-translate-y-0.5 hover:bg-spring-mint-hover active:translate-y-0 motion-reduce:transform-none"
            >
              <Receipt size={15} weight="bold" aria-hidden="true" />
              <span>Scan &amp; Impor Nota</span>
            </button>
          </div>
        </header>

        {/* Parallel 3-Column Fixed-Height Cockpit Board (3 / 5 / 4) */}
        <main
          id="konten-utama"
          className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-12"
        >
          {/* COLUMN 1 (3/12): Step 01 Stok & Anti-Limbah + Search + Pagination */}
          <section className="flex min-h-0 flex-col lg:col-span-3">
            <article
              className="lp-reveal flex min-h-0 flex-1 flex-col gap-2.5 overflow-hidden rounded-tl-[8px] rounded-tr-[40px] rounded-br-[40px] rounded-bl-[40px] border border-mint-outline bg-mint-card p-4 shadow-[var(--shadow-card-float)] xl:p-5"
              style={{ animationDelay: "70ms" }}
            >
              <header className="flex shrink-0 flex-col gap-2 border-b border-mint-outline pb-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-spring-mint font-body text-[12px] font-bold leading-none tabular-nums text-mint-ink">
                    01
                  </span>
                  <div
                    role="group"
                    aria-label="Filter tampilan stok"
                    className="inline-flex items-center gap-1 rounded-full border border-mint-outline bg-mint-subtle p-0.5"
                  >
                    <button
                      type="button"
                      aria-pressed={stockMode === "anti-limbah"}
                      onClick={() => handleStockModeChange("anti-limbah")}
                      className={`min-h-[32px] rounded-full px-2.5 text-[12px] font-bold transition-colors duration-150 ${
                        stockMode === "anti-limbah"
                          ? "bg-mint-ink text-mint-on-dark"
                          : "text-mint-muted hover:text-mint-ink"
                      }`}
                    >
                      Prioritas
                    </button>
                    <button
                      type="button"
                      aria-pressed={stockMode === "semua"}
                      onClick={() => handleStockModeChange("semua")}
                      className={`min-h-[32px] rounded-full px-2.5 text-[12px] font-bold transition-colors duration-150 ${
                        stockMode === "semua"
                          ? "bg-mint-ink text-mint-on-dark"
                          : "text-mint-muted hover:text-mint-ink"
                      }`}
                    >
                      Semua
                    </button>
                  </div>
                </div>
                <div>
                  <h1 className="font-display text-[19px] font-bold leading-[1.2] tracking-[-0.01em] text-mint-ink">
                    Stok &amp; Anti-Limbah
                  </h1>
                  <p className="mt-0.5 text-[12px] font-medium text-mint-muted">
                    {showLiveSkeleton
                      ? "Memuat stok warung..."
                      : `${availableStock.length} bahan · ${criticalCount} kritis ≤ 24 jam`}
                  </p>
                </div>

                {/* Search Bar by Stock Name */}
                <div data-tour="stok-search" className="relative mt-0.5">
                  <label htmlFor="search-stok" className="sr-only">
                    Cari nama stok bahan
                  </label>
                  <MagnifyingGlass
                    size={16}
                    weight="bold"
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mint-muted"
                  />
                  <input
                    id="search-stok"
                    type="search"
                    value={stockSearch}
                    onChange={(e) => handleStockSearchChange(e.target.value)}
                    placeholder="Cari nama stok..."
                    className="min-h-[40px] w-full rounded-[16px] border border-mint-outline bg-mint-subtle py-1.5 pl-9 pr-8 text-[13px] font-medium text-mint-ink placeholder:text-mint-muted focus:border-mint-ink focus:bg-mint-card focus:outline-none"
                  />
                  {stockSearch && (
                    <button
                      type="button"
                      aria-label="Hapus pencarian stok"
                      onClick={() => handleStockSearchChange("")}
                      className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-mint-muted hover:bg-mint-outline/60 hover:text-mint-ink"
                    >
                      <X size={13} weight="bold" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </header>

              {/* Paginated Stock List */}
              {showLiveSkeleton ? (
                <div
                  aria-busy="true"
                  aria-label="Memuat daftar stok"
                  className="flex min-h-0 flex-1 flex-col gap-2 overflow-hidden pb-1.5"
                >
                  {[0, 1, 2, 3].map((idx) => (
                    <div
                      key={idx}
                      className="flex h-[84px] w-full shrink-0 flex-col justify-between rounded-[20px] border border-mint-outline bg-mint-subtle px-3.5 py-3 animate-pulse motion-reduce:animate-none"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="h-4 w-3/5 rounded-full bg-mint-outline" />
                        <div className="h-5 w-14 rounded-full bg-mint-outline" />
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <div className="h-3.5 w-2/5 rounded-full bg-mint-outline/80" />
                        <div className="h-5 w-16 rounded-full bg-mint-outline/80" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : paginatedStock.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-[20px] border border-mint-outline bg-mint-subtle p-4 text-center">
                  <p className="text-[13px] font-medium text-mint-muted">
                    {stockSearch
                      ? `Stok "${stockSearch}" tidak ditemukan.`
                      : availableStock.length === 0
                        ? "Belum ada stok tersedia."
                        : "Belum ada stok pada filter ini."}
                  </p>
                  {availableStock.length === 0 && !stockSearch ? (
                    <button
                      type="button"
                      onClick={() => setNotaModalOpen(true)}
                      className="min-h-[36px] rounded-full bg-mint-ink px-3.5 text-[12px] font-semibold text-mint-on-dark"
                    >
                      Scan &amp; Impor Nota
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setStockSearch("");
                        setStockMode("semua");
                        setStockPage(1);
                      }}
                      className="min-h-[36px] rounded-full bg-mint-ink px-3.5 text-[12px] font-semibold text-mint-on-dark"
                    >
                      Tampilkan Semua Stok
                    </button>
                  )}
                </div>
              ) : (
                <div
                  key={`${stockMode}-${currentPage}-${stockSearch}`}
                  className="dash-fade flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overflow-x-hidden pb-1.5 pr-1"
                >
                  {paginatedStock.map((item) => {
                    const tag = getStockTag(item);
                    const isNewlyScanned = recentScannedIds.includes(item.id);
                    const isExpanded = expandedStockId === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-expanded={isExpanded}
                        title={`${item.nama} (${item.stok} ${item.satuan})`}
                        onClick={() =>
                          setExpandedStockId((prev) =>
                            prev === item.id ? null : item.id
                          )
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Escape" && isExpanded) {
                            setExpandedStockId(null);
                          }
                        }}
                        className={`group relative flex h-[84px] w-full shrink-0 flex-col justify-between rounded-[20px] border bg-mint-subtle px-3.5 py-2.5 text-left transition-colors duration-150 hover:border-mint-ink/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mint-ink xl:px-4 xl:py-3 ${
                          isNewlyScanned
                            ? "dash-scan-flash border-mint-ink"
                            : isExpanded
                              ? "border-mint-ink bg-mint-card"
                              : "border-mint-outline"
                        }`}
                      >
                        <div className="flex min-w-0 items-center justify-between gap-2">
                          <span className="min-w-0 flex-1 truncate font-display text-[15px] font-bold leading-snug text-mint-ink xl:text-[16px]">
                            {item.nama}
                          </span>
                          <span className="shrink-0 rounded-full border border-mint-outline bg-mint-card px-2 py-0.5 text-[11px] font-bold tabular-nums text-mint-ink">
                            {item.stok} {item.satuan}
                          </span>
                        </div>
                        <div className="flex min-w-0 items-center justify-between gap-2">
                          <span className="min-w-0 truncate text-[12px] font-medium tabular-nums text-mint-muted xl:text-[13px]">
                            {formatRupiah(item.hargaPerSatuan)}/{item.satuan}
                          </span>
                          <span
                            className={`inline-flex shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              tag.highlighted
                                ? "bg-spring-mint text-mint-ink"
                                : "border border-mint-outline bg-mint-card text-mint-muted"
                            }`}
                          >
                            {tag.label}
                          </span>
                        </div>

                        <span
                          role="tooltip"
                          className={`pointer-events-none absolute inset-x-2.5 bottom-2 z-20 rounded-[12px] bg-mint-ink px-2.5 py-1.5 text-[12px] font-semibold leading-snug text-mint-on-dark shadow-[0_6px_16px_rgba(0,0,0,0.18)] transition-opacity duration-150 ${
                            isExpanded
                              ? "opacity-100"
                              : "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"
                          }`}
                        >
                          {item.nama}
                          <span className="ml-1.5 font-normal text-spring-mint">
                            · sisa {item.sisaHari} hari
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Compact Pagination Bar (‹ 1 / N ›) */}
              <div className="mt-2 flex shrink-0 items-center justify-between gap-2 border-t border-mint-outline pt-3">
                <button
                  type="button"
                  aria-label="Halaman stok sebelumnya"
                  disabled={currentPage <= 1}
                  onClick={() => setStockPage((p) => Math.max(1, p - 1))}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-mint-outline bg-mint-subtle text-mint-ink transition-colors hover:bg-mint-card disabled:opacity-40"
                >
                  <CaretLeft size={16} weight="bold" aria-hidden="true" />
                </button>

                <span className="text-[12px] font-semibold tabular-nums text-mint-muted">
                  {showLiveSkeleton ? (
                    "Memuat stok..."
                  ) : (
                    <>
                      Hal{" "}
                      <strong className="text-mint-ink">
                        {currentPage} / {totalPages}
                      </strong>{" "}
                      · {filteredStock.length} stok
                    </>
                  )}
                </span>

                <button
                  type="button"
                  aria-label="Halaman stok berikutnya"
                  disabled={currentPage >= totalPages}
                  onClick={() =>
                    setStockPage((p) => Math.min(totalPages, p + 1))
                  }
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-mint-outline bg-mint-subtle text-mint-ink transition-colors hover:bg-mint-card disabled:opacity-40"
                >
                  <CaretRight size={16} weight="bold" aria-hidden="true" />
                </button>
              </div>
            </article>
          </section>

          {/* COLUMN 2 (5/12): Step 02 Kalkulator Resep & HPP */}
          <section className="flex min-h-0 flex-col lg:col-span-5">
            <article
              data-tour="kalkulator-hpp"
              className="lp-reveal flex min-h-0 flex-1 flex-col gap-2.5 rounded-tl-[8px] rounded-tr-[40px] rounded-br-[40px] rounded-bl-[40px] border border-mint-outline bg-mint-card p-4 shadow-[var(--shadow-card-float)] xl:p-5"
              style={{ animationDelay: "140ms" }}
            >
              <header className="flex shrink-0 flex-col gap-1.5 border-b border-mint-outline pb-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-spring-mint font-body text-[12px] font-bold leading-none tabular-nums text-mint-ink">
                    02
                  </span>
                  {showLiveSkeleton ? (
                    <span
                      aria-hidden="true"
                      className="h-7 w-28 rounded-full bg-mint-subtle animate-pulse motion-reduce:animate-none"
                    />
                  ) : dataSource === "live" ? (
                    <div
                      role="group"
                      aria-label="Metode hitung HPP"
                      className="inline-flex items-center gap-1 rounded-full border border-mint-outline bg-mint-subtle p-0.5"
                    >
                      {(
                        [
                          { id: "FEFO_BATCH", label: "FEFO" },
                          { id: "WEIGHTED_AVG", label: "Avg" },
                          { id: "LAST_PURCHASE", label: "Terakhir" },
                        ] as const
                      ).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          disabled={hppBusy || !activeRecipe}
                          onClick={() => void handleRecalcLiveHpp(m.id)}
                          className={`min-h-[28px] rounded-full px-2.5 text-[11px] font-bold transition-colors ${
                            liveHppMethod === m.id
                              ? "bg-mint-ink text-mint-on-dark"
                              : "text-mint-muted hover:text-mint-ink"
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-mint-outline bg-mint-subtle px-2.5 py-1 text-[12px] font-bold text-mint-ink">
                      <Calculator size={14} weight="bold" aria-hidden="true" />
                      <span>100% Deterministik</span>
                    </span>
                  )}
                </div>
                <div>
                  <h2 className="font-display text-[19px] font-bold leading-[1.2] tracking-[-0.01em] text-mint-ink">
                    Kalkulator Resep &amp; HPP
                  </h2>
                  <p className="mt-0.5 text-[12px] font-medium text-mint-muted">
                    Atur menu, porsi, dan margin laba harian
                  </p>
                </div>
              </header>

              {showLiveSkeleton ? (
                <div
                  aria-busy="true"
                  aria-label="Memuat kalkulator resep dan HPP"
                  className="flex min-h-0 flex-1 flex-col gap-2.5 animate-pulse motion-reduce:animate-none"
                >
                  <div className="h-11 w-full shrink-0 rounded-[16px] border border-mint-outline bg-mint-subtle" />
                  <div className="grid shrink-0 grid-cols-1 gap-2.5 rounded-[18px] border border-mint-outline bg-mint-subtle p-3 sm:grid-cols-2">
                    <div className="h-9 rounded-[10px] bg-mint-outline/80" />
                    <div className="h-9 rounded-[10px] bg-mint-outline/80" />
                  </div>
                  <div className="flex min-h-[140px] flex-1 flex-col gap-2.5 py-2">
                    {[0, 1, 2, 3].map((row) => (
                      <div
                        key={row}
                        className="flex items-center justify-between gap-4 border-b border-mint-outline pb-2"
                      >
                        <div className="h-3.5 w-2/5 rounded-full bg-mint-outline" />
                        <div className="h-3.5 w-16 rounded-full bg-mint-outline/80" />
                        <div className="h-3.5 w-20 rounded-full bg-mint-outline" />
                      </div>
                    ))}
                  </div>
                  <div className="mt-auto flex shrink-0 flex-col gap-1.5">
                    <div className="grid grid-cols-2 gap-2">
                      <div className="h-[54px] rounded-[16px] bg-mint-subtle" />
                      <div className="h-[54px] rounded-[16px] bg-spring-mint/45" />
                    </div>
                    <div className="h-9 rounded-[14px] bg-mint-subtle" />
                  </div>
                </div>
              ) : (
                <>
              {activeRecipe ? (
                <RecipeDropdown
                  recipes={recipes}
                  activeRecipe={activeRecipe}
                  onSelect={setSelectedRecipeId}
                />
              ) : (
                <div className="rounded-[16px] border border-mint-outline bg-mint-subtle px-3.5 py-2.5 text-[12px] font-medium text-mint-muted">
                  Belum ada menu/resep di akun ini. Tambahkan di{" "}
                  <Link
                    to="/operasional"
                    className="font-bold text-mint-ink underline"
                  >
                    Operasional
                  </Link>{" "}
                  atau buat lewat Agen AI.
                </div>
              )}

              {/* Interactive Sliders + Stepper Controls */}
              <div className="grid shrink-0 grid-cols-1 gap-2.5 rounded-[18px] border border-mint-outline bg-mint-subtle px-3.5 py-2 sm:grid-cols-2">
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="input-porsi"
                      className="text-[12px] font-bold text-mint-ink"
                    >
                      Porsi
                    </label>
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        aria-label="Kurangi 5 porsi"
                        onClick={() => updatePortions(portions - 5)}
                        className="flex h-7 w-7 items-center justify-center rounded-full border border-mint-outline bg-mint-card text-mint-ink transition-colors hover:bg-mint-subtle active:scale-95"
                      >
                        <Minus size={13} weight="bold" aria-hidden="true" />
                      </button>
                      <span className="min-w-[58px] text-center font-display text-[14px] font-bold tabular-nums text-mint-ink">
                        {portions} porsi
                      </span>
                      <button
                        type="button"
                        aria-label="Tambah 5 porsi"
                        onClick={() => updatePortions(portions + 5)}
                        className="flex h-7 w-7 items-center justify-center rounded-full border border-mint-outline bg-mint-card text-mint-ink transition-colors hover:bg-mint-subtle active:scale-95"
                      >
                        <Plus size={13} weight="bold" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  <input
                    id="input-porsi"
                    type="range"
                    min={10}
                    max={100}
                    step={5}
                    value={portions}
                    aria-valuetext={`${portions} porsi`}
                    onChange={(e) => updatePortions(Number(e.target.value))}
                    className="mint-slider h-3.5 w-full cursor-pointer"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="input-margin"
                      className="text-[12px] font-bold text-mint-ink"
                    >
                      Margin
                    </label>
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        aria-label="Kurangi margin 5 persen"
                        onClick={() => updateMargin(targetMargin - 5)}
                        className="flex h-7 w-7 items-center justify-center rounded-full border border-mint-outline bg-mint-card text-mint-ink transition-colors hover:bg-mint-subtle active:scale-95"
                      >
                        <Minus size={13} weight="bold" aria-hidden="true" />
                      </button>
                      <span className="min-w-[40px] text-center font-display text-[14px] font-bold tabular-nums text-mint-ink">
                        {targetMargin}%
                      </span>
                      <button
                        type="button"
                        aria-label="Tambah margin 5 persen"
                        onClick={() => updateMargin(targetMargin + 5)}
                        className="flex h-7 w-7 items-center justify-center rounded-full border border-mint-outline bg-mint-card text-mint-ink transition-colors hover:bg-mint-subtle active:scale-95"
                      >
                        <Plus size={13} weight="bold" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  <input
                    id="input-margin"
                    type="range"
                    min={20}
                    max={60}
                    step={5}
                    value={targetMargin}
                    aria-valuetext={`${targetMargin} persen`}
                    onChange={(e) => updateMargin(Number(e.target.value))}
                    className="mint-slider h-3.5 w-full cursor-pointer"
                  />
                </div>
              </div>

              {/* Compact 3-Column Breakdown Table */}
              <div className="min-h-[140px] flex-1 overflow-y-auto pr-3.5">
                <table className="w-full border-collapse text-left">
                  <thead className="sticky top-0 z-10 bg-mint-card">
                    <tr className="border-b border-mint-outline text-[11px] font-bold uppercase tracking-wide text-mint-muted">
                      <th className="bg-mint-card py-1.5 pr-2">Bahan</th>
                      <th className="bg-mint-card px-2 py-1.5 text-right">
                        Takaran
                      </th>
                      <th className="bg-mint-card py-1.5 pl-2 text-right">
                        Subtotal ({portions}x)
                      </th>
                    </tr>
                  </thead>
                  <tbody
                    key={activeRecipe?.id ?? "empty"}
                    className="divide-y divide-mint-outline"
                  >
                    {(activeRecipe?.rincianHpp ?? []).map((row) => (
                      <tr key={row.bahan}>
                        <td className="py-2 pr-2 text-[13px] font-medium text-mint-ink">
                          {row.bahan}
                        </td>
                        <td className="px-2 py-2 text-right text-[12px] tabular-nums text-mint-muted">
                          {row.takaran}
                        </td>
                        <td className="py-2 pl-2 text-right text-[13px] font-semibold tabular-nums text-mint-ink">
                          {formatRupiah(row.biaya * portions)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Compact KPI Summary */}
              <div className="mt-auto flex shrink-0 flex-col gap-1.5">
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-[16px] border border-mint-outline bg-mint-subtle px-3.5 py-2">
                    <div className="text-[11px] font-bold text-mint-muted">
                      HPP / Porsi
                    </div>
                    <div className="font-display text-[17px] font-bold leading-tight tabular-nums text-mint-ink">
                      {formatRupiah(calc.hppPerPortion)}
                    </div>
                  </div>

                  <div className="rounded-[16px] border border-mint-ink bg-spring-mint px-3.5 py-2">
                    <div className="text-[11px] font-bold text-mint-ink">
                      Saran Harga Jual
                    </div>
                    <div className="font-display text-[17px] font-bold leading-tight tabular-nums text-mint-ink">
                      {formatRupiah(calc.suggestedPrice)}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-mint-outline bg-mint-subtle px-3.5 py-1.5 text-[12px]">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
                    <span className="font-medium text-mint-muted">
                      Harga Saat Ini:{" "}
                      <strong className="font-display text-[13px] font-bold tabular-nums text-mint-ink">
                        {formatRupiah(activeRecipe?.hargaJualSaatIni ?? 0)}
                      </strong>
                    </span>
                    <span className="font-medium text-mint-muted">
                      Est. Laba:{" "}
                      <strong className="font-display text-[13px] font-bold tabular-nums text-mint-ink">
                        {formatRupiah(calc.estNetProfit)}
                      </strong>
                    </span>
                  </div>
                  {dataSource === "live" && isOwner ? (
                    <button
                      type="button"
                      disabled={priceBusy || !activeRecipe}
                      onClick={() => void handleProposeLivePrice()}
                      className="min-h-[28px] rounded-full bg-mint-ink px-3 text-[11px] font-semibold text-mint-on-dark hover:bg-mint-ink-hover disabled:opacity-60"
                    >
                      {priceBusy ? "Mengajukan..." : "Ajukan Ubah Harga"}
                    </button>
                  ) : (
                    <span className="font-medium text-mint-muted">
                      Bahan Kritis:{" "}
                      <strong className="font-display text-[13px] font-bold tabular-nums text-mint-ink">
                        {(activeRecipe?.bahanKritisTerpakai.length ?? 0) > 0
                          ? `${activeRecipe?.bahanKritisTerpakai.length} bahan`
                          : "Reguler"}
                      </strong>
                    </span>
                  )}
                </div>
              </div>
                </>
              )}
            </article>
          </section>

          {/* COLUMN 3 (4/12): Step 03 3 Gerbang Approval Pemilik */}
          <section className="flex min-h-0 flex-col lg:col-span-4">
            <article
              data-tour="approval-gates"
              className="lp-reveal flex min-h-0 flex-1 flex-col gap-3 rounded-tl-[8px] rounded-tr-[40px] rounded-br-[40px] rounded-bl-[40px] border border-mint-outline bg-mint-card p-4 shadow-[var(--shadow-card-float)] xl:p-5"
              style={{ animationDelay: "210ms" }}
            >
              <header className="flex shrink-0 flex-col gap-2 border-b border-mint-outline pb-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-spring-mint font-body text-[12px] font-bold leading-none tabular-nums text-mint-ink">
                    03
                  </span>
                  <span
                    key={
                      showLiveSkeleton
                        ? "loading"
                        : dataSource === "live"
                          ? liveApprovals.length
                          : approvedCount
                    }
                    className={`dash-pop rounded-full px-3 py-0.5 text-[12px] font-bold tabular-nums ${
                      showLiveSkeleton
                        ? "border border-mint-outline bg-mint-subtle text-mint-muted"
                        : dataSource === "live"
                          ? liveApprovals.length === 0
                            ? "border border-mint-ink bg-spring-mint text-mint-ink"
                            : "border border-mint-outline bg-mint-subtle text-mint-ink"
                          : approvedCount === 3
                            ? "border border-mint-ink bg-spring-mint text-mint-ink"
                            : "border border-mint-outline bg-mint-subtle text-mint-ink"
                    }`}
                  >
                    {showLiveSkeleton
                      ? "Memuat..."
                      : dataSource === "live"
                        ? `${liveApprovals.length} menunggu`
                        : `${approvedCount} / 3`}
                  </span>
                </div>
                <div>
                  <h2 className="font-display text-[19px] font-bold leading-[1.2] tracking-[-0.01em] text-mint-ink">
                    3 Gerbang Approval Pemilik
                  </h2>
                  <p className="mt-0.5 text-[12px] font-medium text-mint-muted">
                    {!canApproveHitl
                      ? "Akun Staf: hanya Pemilik yang dapat menyetujui"
                      : "AI mengusulkan, pemilik yang memutuskan & mengeksekusi"}
                  </p>
                </div>
              </header>

              {!canApproveHitl && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-mint-ink bg-mint-canvas px-3 py-2 text-[12px] font-semibold text-mint-ink">
                  <span className="inline-flex items-center gap-1.5">
                    <Lock size={15} weight="bold" aria-hidden="true" />
                    <span>
                      Akun Staf: approval khusus Pemilik.
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => void logout()}
                    className="rounded-full bg-mint-ink px-2.5 py-1 text-[11px] font-semibold text-mint-on-dark"
                  >
                    Pakai Mode Demo
                  </button>
                </div>
              )}

              {showLiveSkeleton ? (
                <div
                  aria-busy="true"
                  aria-label="Memuat antrean approval"
                  className="flex min-h-0 flex-1 flex-col gap-2.5 animate-pulse motion-reduce:animate-none"
                >
                  {[0, 1, 2].map((idx) => (
                    <div
                      key={idx}
                      className="flex flex-col gap-2.5 rounded-[20px] border border-mint-outline bg-mint-subtle p-3.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="h-3.5 w-28 rounded-full bg-mint-outline" />
                        <div className="h-5 w-16 rounded-full bg-mint-outline/80" />
                      </div>
                      <div className="h-4 w-4/5 rounded-full bg-mint-outline" />
                      <div className="h-9 w-full rounded-[28px] bg-mint-outline/80" />
                    </div>
                  ))}
                </div>
              ) : dataSource === "live" ? (
                /* LIVE HITL APPROVAL QUEUE (2-stage: /approval/:id/putusan -> /agent/approval/:id/eksekusi) */
                <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto pr-0.5">
                  {liveApprovals.length > 0 && isOwner && (
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="approval-note"
                        className="text-[11px] font-bold text-mint-muted"
                      >
                        Catatan Pemilik (Opsional)
                      </label>
                      <input
                        id="approval-note"
                        type="text"
                        value={approvalNote}
                        onChange={(e) => setApprovalNote(e.target.value)}
                        placeholder="Misal: OK lanjutkan, margin aman"
                        className="min-h-[38px] rounded-[12px] border border-mint-outline bg-mint-subtle px-3 text-[12px] text-mint-ink focus:border-mint-ink focus:bg-mint-card focus:outline-none"
                      />
                    </div>
                  )}

                  {liveApprovals.length === 0 ? (
                    <div className="flex flex-1 flex-col items-center justify-center gap-2.5 rounded-[20px] border border-mint-outline bg-mint-subtle p-5 text-center">
                      <ShieldCheck
                        size={28}
                        weight="bold"
                        aria-hidden="true"
                        className="text-mint-ink"
                      />
                      <p className="font-display text-[16px] font-bold text-mint-ink">
                        Tidak ada antrean approval menunggu
                      </p>
                      <p className="text-[12px] leading-relaxed text-mint-muted">
                        Jalankan Agen AI atau buat draf PO, perubahan harga, atau
                        konten WA dari menu Operasional untuk memunculkan
                        persetujuan di sini.
                      </p>
                      <button
                        type="button"
                        onClick={() => setAgentModalOpen(true)}
                        className="mt-1 min-h-[38px] rounded-full bg-mint-ink px-4 text-[12px] font-semibold text-mint-on-dark"
                      >
                        Buka Agen AI
                      </button>
                    </div>
                  ) : (
                    liveApprovals.map((item) => {
                      const isBusy = approvalBusyId === item.id;
                      const info = describeApprovalItem(item, {
                        menus: liveMenus,
                        suppliers: liveSuppliers,
                        bahan: liveBahan,
                      });
                      const statusLabel =
                        item.status === "menunggu"
                          ? "Menunggu"
                          : item.status === "disetujui"
                            ? "Disetujui"
                            : item.status === "ditolak"
                              ? "Ditolak"
                              : item.status;
                      return (
                        <div
                          key={item.id}
                          className="flex flex-col gap-2 rounded-[20px] border border-mint-outline bg-mint-subtle p-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold uppercase tracking-wide text-mint-muted">
                              {info.gateLabel}
                            </span>
                            <span className="rounded-full border border-mint-outline bg-mint-card px-2 py-0.5 text-[11px] font-bold text-mint-ink">
                              {statusLabel}
                            </span>
                          </div>

                          <p className="text-[13px] font-semibold leading-snug text-mint-ink">
                            {info.title}
                          </p>

                          {info.details.length > 0 && (
                            <ul className="flex flex-col gap-1 rounded-[12px] border border-mint-outline/80 bg-mint-card px-2.5 py-2 text-[11px] text-mint-muted">
                              {info.details.map((line, idx) => (
                                <li
                                  key={`${item.id}-det-${idx}`}
                                  className="leading-snug text-mint-ink"
                                >
                                  {line}
                                </li>
                              ))}
                            </ul>
                          )}

                          <div className="grid grid-cols-3 gap-1.5">
                            <button
                              type="button"
                              disabled={!isOwner || isBusy}
                              onClick={() =>
                                void handleLiveApprovalDecision(
                                  item.id,
                                  "setujui"
                                )
                              }
                              className="col-span-2 min-h-[36px] rounded-[28px] bg-mint-ink px-3 text-[12px] font-semibold text-mint-on-dark hover:bg-mint-ink-hover disabled:opacity-45"
                            >
                              {isBusy ? "Memproses..." : "Setujui & Eksekusi"}
                            </button>
                            <button
                              type="button"
                              disabled={!isOwner || isBusy}
                              onClick={() =>
                                void handleLiveApprovalDecision(
                                  item.id,
                                  "tolak"
                                )
                              }
                              className="min-h-[36px] rounded-[28px] border border-mint-outline bg-mint-card px-2 text-[12px] font-semibold text-mint-muted hover:text-mint-ink disabled:opacity-45"
                            >
                              Tolak
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              ) : (
                /* DEMO MODE 3 GATES (Instant zero-friction fallback) */
                <>
                  <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto pr-0.5">
                    {/* Gate 1: PO Supplier */}
                    <div className="flex flex-col gap-1.5 rounded-[20px] border border-mint-outline bg-mint-subtle p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wide text-mint-muted">
                          Gerbang 1 · PO Supplier
                        </span>
                        <span
                          key={`g1-${gate1Approved}`}
                          className={`dash-pop rounded-full px-2 py-0.5 text-[11px] font-bold ${
                            gate1Approved
                              ? "bg-spring-mint text-mint-ink"
                              : "border border-mint-outline bg-mint-card text-mint-muted"
                          }`}
                        >
                          {gate1Approved ? "Disetujui" : "Menunggu"}
                        </span>
                      </div>

                      {gate1Approved && selectedSupplierEntry ? (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[13px] font-semibold text-mint-ink">
                            {selectedSupplierEntry.supplier.nama} (
                            {formatRupiah(selectedSupplierEntry.totals.total)})
                          </span>
                          <button
                            type="button"
                            disabled={!canApproveHitl}
                            onClick={handleToggleGate1}
                            className="min-h-[32px] shrink-0 rounded-full border border-mint-outline bg-mint-card px-3 text-[12px] font-semibold text-mint-muted hover:text-mint-ink disabled:opacity-45"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <>
                          <div
                            role="group"
                            aria-label="Pilih supplier PO"
                            className="flex flex-wrap gap-1"
                          >
                            {supplierComparisons.list.map(
                              ({ supplier, totals }) => {
                                const selected =
                                  supplier.id === poGate.selectedSupplierId;
                                return (
                                  <button
                                    key={supplier.id}
                                    type="button"
                                    aria-pressed={selected}
                                    onClick={() =>
                                      selectSupplierForPo(supplier.id)
                                    }
                                    className={`min-h-[30px] rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${
                                      selected
                                        ? "border-mint-ink bg-mint-card text-mint-ink"
                                        : "border-mint-outline bg-mint-card/60 text-mint-muted hover:text-mint-ink"
                                    }`}
                                  >
                                    {supplier.nama} ·{" "}
                                    {formatRupiah(totals.total)}
                                  </button>
                                );
                              }
                            )}
                          </div>
                          {selectedSupplierEntry && (
                            <p className="text-[12px] font-medium text-mint-muted">
                              Terpilih:{" "}
                              <strong className="text-mint-ink">
                                {selectedSupplierEntry.supplier.nama}
                              </strong>
                              {poSavings > 0
                                ? ` (hemat ${formatRupiah(poSavings)})`
                                : ""}
                              .
                            </p>
                          )}
                          <button
                            type="button"
                            disabled={!canApproveHitl}
                            onClick={handleToggleGate1}
                            className="min-h-[38px] w-full rounded-[28px] bg-mint-ink px-3.5 py-1.5 text-[13px] font-semibold text-mint-on-dark transition-[background-color,transform] duration-150 hover:bg-mint-ink-hover active:scale-[0.985] disabled:opacity-45 motion-reduce:transform-none"
                          >
                            Approve PO Supplier
                          </button>
                        </>
                      )}
                    </div>

                    {/* Gate 2: Harga Jual */}
                    <div className="flex flex-col gap-1.5 rounded-[20px] border border-mint-outline bg-mint-subtle p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wide text-mint-muted">
                          Gerbang 2 · Harga Jual
                        </span>
                        <span
                          key={`g2-${gate2Approved}`}
                          className={`dash-pop rounded-full px-2 py-0.5 text-[11px] font-bold ${
                            gate2Approved
                              ? "bg-spring-mint text-mint-ink"
                              : "border border-mint-outline bg-mint-card text-mint-muted"
                          }`}
                        >
                          {gate2Approved ? "Disetujui" : "Menunggu"}
                        </span>
                      </div>

                      {gate2Approved ? (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[13px] font-semibold text-mint-ink">
                            {activeRecipe?.nama} →{" "}
                            {formatRupiah(calc.suggestedPrice)}
                          </span>
                          <button
                            type="button"
                            disabled={!canApproveHitl}
                            onClick={handleToggleGate2}
                            className="min-h-[32px] shrink-0 rounded-full border border-mint-outline bg-mint-card px-3 text-[12px] font-semibold text-mint-muted hover:text-mint-ink disabled:opacity-45"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <>
                          <h3 className="font-display text-[15px] font-bold leading-snug text-mint-ink">
                            Update Harga {activeRecipe?.nama}
                          </h3>
                          <p className="text-[12px] font-medium text-mint-muted">
                            Dari{" "}
                            {formatRupiah(activeRecipe?.hargaJualSaatIni ?? 0)} →{" "}
                            <strong className="tabular-nums text-mint-ink">
                              {formatRupiah(calc.suggestedPrice)}
                            </strong>{" "}
                            (margin {targetMargin}%).
                          </p>
                          <button
                            type="button"
                            disabled={!canApproveHitl}
                            onClick={handleToggleGate2}
                            className="min-h-[38px] w-full rounded-[28px] bg-mint-ink px-3.5 py-1.5 text-[13px] font-semibold text-mint-on-dark transition-[background-color,transform] duration-150 hover:bg-mint-ink-hover active:scale-[0.985] disabled:opacity-45 motion-reduce:transform-none"
                          >
                            Approve Harga Baru
                          </button>
                        </>
                      )}
                    </div>

                    {/* Gate 3: Publikasi WA & Story */}
                    <div className="flex flex-col gap-1.5 rounded-[20px] border border-mint-outline bg-mint-subtle p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wide text-mint-muted">
                          Gerbang 3 · Publikasi
                        </span>
                        <span
                          key={`g3-${gate3Approved}`}
                          className={`dash-pop rounded-full px-2 py-0.5 text-[11px] font-bold ${
                            gate3Approved
                              ? "bg-spring-mint text-mint-ink"
                              : "border border-mint-outline bg-mint-card text-mint-muted"
                          }`}
                        >
                          {gate3Approved ? "Disetujui" : "Menunggu"}
                        </span>
                      </div>

                      {gate3Approved ? (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[13px] font-semibold text-mint-ink">
                            Menu WA &amp; Story tayang
                          </span>
                          <button
                            type="button"
                            disabled={!canApproveHitl}
                            onClick={handleToggleGate3}
                            className="min-h-[32px] shrink-0 rounded-full border border-mint-outline bg-mint-card px-3 text-[12px] font-semibold text-mint-muted hover:text-mint-ink disabled:opacity-45"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <>
                          <p className="rounded-[10px] border border-mint-outline bg-mint-card p-2 text-[12px] italic leading-snug text-mint-ink">
                            &ldquo;Siap santap hari ini di {warungProfile.nama}
                            ! {activeRecipe?.nama} (
                            {formatRupiah(calc.suggestedPrice)}) fresh{" "}
                            {portions} porsi.&rdquo;
                          </p>
                          <button
                            type="button"
                            disabled={!canApproveHitl}
                            onClick={handleToggleGate3}
                            className="min-h-[38px] w-full rounded-[36px] border border-mint-ink bg-spring-mint px-3.5 py-1.5 text-[13px] font-semibold text-mint-ink transition-[background-color,transform] duration-150 hover:bg-spring-mint-hover active:scale-[0.985] disabled:opacity-45 motion-reduce:transform-none"
                          >
                            Approve &amp; Publikasikan
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Approve All vs All Approved Banner */}
                  <div className="mt-auto shrink-0 pt-1">
                    {approvedCount < 3 ? (
                      <button
                        type="button"
                        disabled={!canApproveHitl}
                        onClick={handleApproveAll}
                        className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-[28px] border border-mint-ink bg-mint-card px-4 py-2 text-[13px] font-semibold text-mint-ink transition-colors duration-150 hover:bg-spring-mint active:scale-[0.985] disabled:opacity-45 motion-reduce:transform-none"
                      >
                        <Checks size={17} weight="bold" aria-hidden="true" />
                        <span>Setujui Semua Gerbang Sekaligus</span>
                      </button>
                    ) : (
                      <div
                        role="status"
                        className="dash-fade flex flex-wrap items-center justify-between gap-2 rounded-[20px] border border-mint-ink bg-spring-mint px-3.5 py-2.5 text-mint-ink"
                      >
                        <div className="flex items-center gap-1.5">
                          <ShieldCheck
                            size={17}
                            weight="bold"
                            aria-hidden="true"
                          />
                          <span className="text-[13px] font-bold">
                            Semua gerbang disetujui!
                          </span>
                        </div>
                        <Link
                          to="/menu-hari-ini"
                          className="inline-flex items-center gap-1 rounded-full bg-mint-ink px-3 py-1 text-[12px] font-semibold text-mint-on-dark hover:bg-mint-ink-hover"
                        >
                          <span>Lihat Menu</span>
                          <ArrowRight
                            size={13}
                            weight="bold"
                            aria-hidden="true"
                          />
                        </Link>
                      </div>
                    )}
                  </div>
                </>
              )}
            </article>
          </section>
        </main>

        {/* Compact Footer */}
        <footer className="flex shrink-0 flex-wrap items-center justify-between gap-2 text-[12px] font-medium text-mint-muted">
          <span>
            SIAMU · Kalkulasi HPP Deterministik untuk Warung Makan Indonesia
          </span>
          <span>Kendali Penuh Pemilik di 3 Gerbang Approval</span>
        </footer>
      </div>

      {/* Floating Notification Toast (di luar header agar navbar tidak pernah bergeser/wrapping) */}
      {(bannerMessage || liveError) && (
        <div
          role={bannerState === "error" || liveError ? "alert" : "status"}
          aria-live="polite"
          className={`dash-fade fixed bottom-5 right-5 z-40 flex max-w-[min(420px,calc(100vw-2rem))] items-start gap-2.5 rounded-[18px] border px-4 py-3 text-[13px] font-semibold shadow-[0_12px_32px_rgba(0,0,0,0.16)] ${
            bannerState === "error" || liveError
              ? "border-danger bg-danger-soft text-danger"
              : "border-mint-ink bg-spring-mint text-mint-ink"
          }`}
        >
          {bannerState === "error" || liveError ? (
            <WarningCircle
              size={18}
              weight="bold"
              aria-hidden="true"
              className="mt-0.5 shrink-0"
            />
          ) : (
            <CheckCircle
              size={18}
              weight="bold"
              aria-hidden="true"
              className="mt-0.5 shrink-0"
            />
          )}
          <span className="leading-snug">{bannerMessage || liveError}</span>
          {bannerMessage && (
            <button
              type="button"
              aria-label="Tutup notifikasi"
              onClick={() => setBannerMessage("")}
              className="ml-1 shrink-0 rounded-full p-0.5 hover:bg-mint-ink/10"
            >
              <X size={14} weight="bold" aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {/* Live API Modals */}
      <NotaImportModal
        open={notaModalOpen}
        onClose={() => setNotaModalOpen(false)}
        onDemoScanFallback={handleDemoScanFallback}
      />
      <AgentRunnerModal
        open={agentModalOpen}
        onClose={() => setAgentModalOpen(false)}
      />
      <QuickGuideModal
        open={guideModalOpen}
        onClose={() => setGuideModalOpen(false)}
        progress={{
          hasImportedNota: recentScannedIds.length > 0,
          hasAdjustedCalculator: hasAdjustedCalc,
          hasApprovedGate: approvedCount > 0,
          hasPublishedMenu: gate3Approved,
        }}
        isLiveMode={dataSource === "live"}
        onOpenNotaImport={() => setNotaModalOpen(true)}
        onFocusCalculator={() => {
          const el = document.getElementById("input-porsi");
          if (el) {
            el.focus();
            el.scrollIntoView({ behavior: "smooth", block: "center" });
          }
        }}
        onOpenAgentRunner={() => setAgentModalOpen(true)}
        onStartTour={handleReplayTour}
      />
      <OnboardingTour
        open={tourOpen}
        onClose={() => {
          markOnboardingTourCompleted(tourAccountKey);
          setTourOpen(false);
        }}
      />
    </div>
  );
}
