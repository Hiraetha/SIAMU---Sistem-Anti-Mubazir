import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowCounterClockwise,
  ArrowLeft,
  ArrowRight,
  Calculator,
  CaretLeft,
  CaretRight,
  CheckCircle,
  Checks,
  CircleNotch,
  MagnifyingGlass,
  Minus,
  Plus,
  Receipt,
  ShieldCheck,
  WarningCircle,
  X,
} from "@phosphor-icons/react";
import { useWarung } from "../context/WarungContext";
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
    return { label: "Prioritas Anti-Limbah", highlighted: true };
  }
  if (item.statusKedaluwarsa === "segera") {
    return { label: `Segera Olah (${item.sisaHari}h)`, highlighted: false };
  }
  return { label: "Aman", highlighted: false };
}

export function DashboardPage() {
  const {
    ingredients,
    recipes,
    suppliers,
    poGate,
    priceProposals,
    publishGate,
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

  const [selectedRecipeId, setSelectedRecipeId] = useState<string>(
    () => recipes[0]?.id ?? "rec-01"
  );
  const [portions, setPortions] = useState<number>(40);
  const [targetMargin, setTargetMargin] = useState<number>(40);

  const [scanState, setScanState] = useState<
    "idle" | "loading" | "done" | "error"
  >("idle");
  const [scanMessage, setScanMessage] = useState<string>("");
  const [recentScannedIds, setRecentScannedIds] = useState<string[]>([]);

  const [gate2ApprovedLocal, setGate2ApprovedLocal] = useState<boolean>(() =>
    priceProposals.every((p) => p.keputusan === "disetujui")
  );

  // Featured quick-tabs (top 3 anti-limbah recipes)
  const featuredRecipes = useMemo(() => {
    const antiLimbah = recipes.filter((r) => r.prioritasAntiLimbah);
    return (antiLimbah.length >= 3 ? antiLimbah : recipes).slice(0, 3);
  }, [recipes]);

  const activeRecipe = useMemo(
    () => recipes.find((r) => r.id === selectedRecipeId) ?? recipes[0],
    [recipes, selectedRecipeId]
  );

  // Filtered & sorted stock items (by mode + name search)
  const filteredStock = useMemo(() => {
    const urgencyRank = { kritis: 0, segera: 1, aman: 2 } as const;
    const query = stockSearch.trim().toLowerCase();

    const base =
      stockMode === "anti-limbah" && query === ""
        ? ingredients.filter(
            (i) =>
              i.statusKedaluwarsa === "kritis" ||
              i.statusKedaluwarsa === "segera"
          )
        : stockMode === "anti-limbah"
          ? ingredients.filter(
              (i) =>
                (i.statusKedaluwarsa === "kritis" ||
                  i.statusKedaluwarsa === "segera") &&
                i.nama.toLowerCase().includes(query)
            )
          : query === ""
            ? ingredients
            : ingredients.filter((i) => i.nama.toLowerCase().includes(query));

    return [...base].sort(
      (a, b) =>
        urgencyRank[a.statusKedaluwarsa] - urgencyRank[b.statusKedaluwarsa] ||
        a.sisaHari - b.sisaHari
    );
  }, [ingredients, stockMode, stockSearch]);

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
    () => ingredients.filter((i) => i.statusKedaluwarsa === "kritis").length,
    [ingredients]
  );

  // Deterministic HPP & selling price calculation
  const calc = useMemo(() => {
    const hppPerPortion = activeRecipe.hppPerPorsi;
    const rawSellingPrice = hppPerPortion / (1 - targetMargin / 100);
    const suggestedPrice = Math.ceil(rawSellingPrice / 500) * 500;
    const estNetProfit = (suggestedPrice - hppPerPortion) * portions;

    return {
      hppPerPortion,
      suggestedPrice,
      estNetProfit,
    };
  }, [activeRecipe, portions, targetMargin]);

  // Supplier comparison for Gate 1
  const supplierComparisons = useMemo(() => {
    const list = suppliers.map((s) => ({
      supplier: s,
      totals: calculateSupplierTotal(s),
    }));
    const maxTotal = Math.max(...list.map((x) => x.totals.total));
    return { list, maxTotal };
  }, [suppliers]);

  const selectedSupplierEntry =
    supplierComparisons.list.find(
      (s) => s.supplier.id === poGate.selectedSupplierId
    ) ?? supplierComparisons.list[0];

  const poSavings = Math.max(
    0,
    supplierComparisons.maxTotal - selectedSupplierEntry.totals.total
  );

  // Gate statuses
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

  const updatePortions = (next: number) => {
    setPortions(Math.min(100, Math.max(10, next)));
  };

  const updateMargin = (next: number) => {
    setTargetMargin(Math.min(60, Math.max(20, next)));
  };

  const handleStockModeChange = (mode: StockViewMode) => {
    setStockMode(mode);
    setStockPage(1);
  };

  const handleStockSearchChange = (value: string) => {
    setStockSearch(value);
    setStockPage(1);
  };

  const handleScanNota = () => {
    if (scanState === "loading") return;
    setScanState("loading");
    setScanMessage("Memindai nota pasar...");

    window.setTimeout(() => {
      try {
        const added = importSimulatedNota();
        setRecentScannedIds(added.map((a) => a.id));
        setStockSearch("");
        setStockPage(1);
        setScanState("done");
        setScanMessage(
          `Nota masuk: ${added
            .map((a) => a.nama.replace(" (Nota Pagi)", ""))
            .join(" & ")} ditambahkan.`
        );
      } catch {
        setScanState("error");
        setScanMessage("Gagal memindai nota. Coba klik ulang.");
      }
    }, 480);
  };

  const handleToggleGate1 = () => {
    decidePoGate(
      gate1Approved ? "menunggu" : "disetujui",
      poGate.catatanPemilik
    );
  };

  const handleToggleGate2 = () => {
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
    decidePublishGate(gate3Approved ? "menunggu" : "disetujui");
  };

  const handleApproveAll = () => {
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
    setSelectedRecipeId(recipes[0]?.id ?? "rec-01");
    setPortions(40);
    setTargetMargin(40);
    setScanState("idle");
    setScanMessage("");
    setRecentScannedIds([]);
    setGate2ApprovedLocal(false);
  };

  return (
    <div className="min-h-[100dvh] lg:h-[100dvh] lg:overflow-hidden bg-mint-canvas text-mint-ink font-body antialiased selection:bg-spring-mint selection:text-mint-ink">
      <div className="mx-auto flex min-h-[100dvh] lg:h-[100dvh] max-w-[1380px] flex-col gap-3 px-4 py-3.5 sm:px-6 lg:py-4">
        {/* Top Contextual Header */}
        <header className="lp-reveal flex shrink-0 flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            <Link
              to="/"
              className="inline-flex min-h-[42px] items-center gap-2.5 rounded-[28px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mint-ink"
            >
              <img
                src="/siamu-logo.jpg"
                alt="Logo SIAMU"
                width={38}
                height={38}
                fetchPriority="high"
                decoding="async"
                className="h-9 w-9 shrink-0 rounded-[11px] object-cover shadow-[0_2px_8px_rgba(0,0,0,0.06)]"
              />
              <span className="font-display text-[21px] font-bold leading-none tracking-[-0.02em] text-mint-ink">
                SIAMU
              </span>
            </Link>

            <span className="inline-flex items-center gap-2 rounded-full border border-mint-outline bg-mint-card px-3 py-1 text-[12px] font-semibold text-mint-ink">
              <span
                className="h-2 w-2 shrink-0 rounded-full bg-spring-mint"
                aria-hidden="true"
              />
              <span>Demo Langsung · {WARUNG_PROFILE.nama}</span>
            </span>

            {scanMessage && (
              <span
                role="status"
                aria-live="polite"
                className="dash-fade inline-flex items-center gap-1.5 rounded-full border border-mint-ink bg-spring-mint/70 px-3 py-1 text-[12px] font-semibold text-mint-ink"
              >
                {scanState === "error" ? (
                  <WarningCircle size={14} weight="bold" aria-hidden="true" />
                ) : (
                  <CheckCircle size={14} weight="bold" aria-hidden="true" />
                )}
                <span>{scanMessage}</span>
                <button
                  type="button"
                  aria-label="Tutup notifikasi scan"
                  onClick={() => setScanMessage("")}
                  className="ml-0.5 rounded-full p-0.5 hover:bg-mint-ink/10"
                >
                  <X size={12} weight="bold" aria-hidden="true" />
                </button>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-[28px] border border-mint-outline bg-mint-card px-3.5 py-1.5 text-[13px] font-semibold text-mint-ink transition-colors duration-150 hover:bg-mint-subtle active:scale-[0.985] motion-reduce:transform-none"
            >
              <ArrowLeft size={15} weight="bold" aria-hidden="true" />
              <span>Beranda</span>
            </Link>

            <Link
              to="/menu-hari-ini"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-[28px] border border-mint-outline bg-mint-card px-3.5 py-1.5 text-[13px] font-semibold text-mint-ink transition-colors duration-150 hover:bg-mint-subtle active:scale-[0.985] motion-reduce:transform-none"
            >
              <span>Menu Publik</span>
              <ArrowRight size={14} weight="bold" aria-hidden="true" />
            </Link>

            <button
              type="button"
              onClick={handleResetDemo}
              aria-label="Reset data demo ke awal"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-[28px] border border-mint-outline bg-mint-card px-3.5 py-1.5 text-[13px] font-semibold text-mint-muted transition-colors duration-150 hover:bg-mint-subtle hover:text-mint-ink active:scale-[0.985] motion-reduce:transform-none"
            >
              <ArrowCounterClockwise
                size={15}
                weight="bold"
                aria-hidden="true"
              />
              <span className="hidden sm:inline">Reset</span>
            </button>

            <button
              type="button"
              onClick={handleScanNota}
              disabled={scanState === "loading"}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-[36px] border border-mint-ink bg-spring-mint px-4 py-1.5 text-[13px] font-semibold text-mint-ink transition-[background-color,transform] duration-150 ease-out hover:-translate-y-0.5 hover:bg-spring-mint-hover active:translate-y-0 active:scale-[0.985] disabled:opacity-70 motion-reduce:transform-none motion-reduce:transition-none"
            >
              {scanState === "loading" ? (
                <CircleNotch
                  size={16}
                  weight="bold"
                  aria-hidden="true"
                  className="animate-spin motion-reduce:animate-none"
                />
              ) : (
                <Receipt size={16} weight="bold" aria-hidden="true" />
              )}
              <span>
                {scanState === "loading"
                  ? "Memindai..."
                  : "Simulasi Scan Nota Baru"}
              </span>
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
              className="lp-reveal flex min-h-0 flex-1 flex-col gap-3 rounded-tl-[8px] rounded-tr-[40px] rounded-br-[40px] rounded-bl-[40px] border border-mint-outline bg-mint-card p-4 shadow-[var(--shadow-card-float)] xl:p-5"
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
                    {ingredients.length} bahan · {criticalCount} kritis ≤ 24 jam
                  </p>
                </div>

                {/* Search Bar by Stock Name */}
                <div className="relative mt-0.5">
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

              {/* Paginated Stock List (4 items per page, zero vertical expansion) */}
              {paginatedStock.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-[20px] border border-mint-outline bg-mint-subtle p-4 text-center">
                  <p className="text-[13px] font-medium text-mint-muted">
                    Stok &ldquo;{stockSearch}&rdquo; tidak ditemukan.
                  </p>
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
                </div>
              ) : (
                <div
                  key={`${stockMode}-${currentPage}-${stockSearch}`}
                  className="dash-fade flex min-h-0 flex-1 flex-col gap-2.5"
                >
                  {paginatedStock.map((item) => {
                    const tag = getStockTag(item);
                    const isNewlyScanned = recentScannedIds.includes(item.id);
                    return (
                      <div
                        key={item.id}
                        className={`flex flex-1 flex-col justify-between gap-2 rounded-[22px] border border-mint-outline bg-mint-subtle px-4 py-3.5 ${
                          isNewlyScanned
                            ? "dash-scan-flash border-mint-ink"
                            : ""
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-display text-[16px] font-bold leading-snug text-mint-ink">
                            {item.nama}
                          </span>
                          <span className="shrink-0 rounded-full border border-mint-outline bg-mint-card px-2.5 py-0.5 text-[12px] font-bold tabular-nums text-mint-ink">
                            {item.stok} {item.satuan}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[13px] font-medium tabular-nums text-mint-muted">
                            {formatRupiah(item.hargaPerSatuan)}/{item.satuan}
                          </span>
                          <span
                            className={`inline-flex shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                              tag.highlighted
                                ? "bg-spring-mint text-mint-ink"
                                : "border border-mint-outline bg-mint-card text-mint-muted"
                            }`}
                          >
                            {tag.label}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Compact Pagination Bar (‹ 1 / N ›) */}
              <div className="mt-auto flex shrink-0 items-center justify-between gap-2 border-t border-mint-outline pt-2.5">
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
                  Hal{" "}
                  <strong className="text-mint-ink">
                    {currentPage} / {totalPages}
                  </strong>{" "}
                  · {filteredStock.length} stok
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
              className="lp-reveal flex min-h-0 flex-1 flex-col gap-3 rounded-tl-[8px] rounded-tr-[40px] rounded-br-[40px] rounded-bl-[40px] border border-mint-outline bg-mint-card p-4 shadow-[var(--shadow-card-float)] xl:p-5"
              style={{ animationDelay: "140ms" }}
            >
              <header className="flex shrink-0 flex-col gap-2 border-b border-mint-outline pb-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-spring-mint font-body text-[12px] font-bold leading-none tabular-nums text-mint-ink">
                    02
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-mint-outline bg-mint-subtle px-2.5 py-1 text-[12px] font-bold text-mint-ink">
                    <Calculator size={14} weight="bold" aria-hidden="true" />
                    <span>100% Deterministik</span>
                  </span>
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

              {/* Recipe Tabs + 12-Recipe Selector */}
              <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                <div
                  role="tablist"
                  aria-label="Pilih menu unggulan"
                  className="flex flex-wrap items-center gap-1.5"
                >
                  {featuredRecipes.map((rec) => {
                    const active = rec.id === activeRecipe.id;
                    return (
                      <button
                        key={rec.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setSelectedRecipeId(rec.id)}
                        className={`min-h-[36px] rounded-[28px] px-3 py-1 text-[12px] font-semibold transition-colors duration-150 active:scale-[0.985] motion-reduce:transform-none ${
                          active
                            ? "bg-mint-ink text-mint-on-dark"
                            : "border border-mint-outline bg-mint-subtle text-mint-ink hover:bg-mint-card"
                        }`}
                      >
                        {rec.nama}
                      </button>
                    );
                  })}
                </div>

                <label className="sr-only" htmlFor="select-all-recipes">
                  Pilih dari semua 12 resep warung
                </label>
                <select
                  id="select-all-recipes"
                  value={activeRecipe.id}
                  onChange={(e) => setSelectedRecipeId(e.target.value)}
                  className="min-h-[36px] rounded-[28px] border border-mint-outline bg-mint-card px-3 py-1 text-[12px] font-semibold text-mint-ink focus-visible:outline-2 focus-visible:outline-mint-ink"
                >
                  {recipes.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.prioritasAntiLimbah ? "★ " : ""}
                      {r.nama}
                    </option>
                  ))}
                </select>
              </div>

              {/* Interactive Sliders + Stepper Controls */}
              <div className="grid shrink-0 grid-cols-1 gap-3 rounded-[20px] border border-mint-outline bg-mint-subtle px-3.5 py-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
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
                    className="mint-slider h-4 w-full cursor-pointer"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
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
                    className="mint-slider h-4 w-full cursor-pointer"
                  />
                </div>
              </div>

              {/* Compact 3-Column Breakdown Table */}
              <div className="min-h-0 flex-1 overflow-auto">
                <table className="w-full border-collapse text-left">
                  <thead className="sticky top-0 bg-mint-card">
                    <tr className="border-b border-mint-outline text-[11px] font-bold uppercase tracking-wide text-mint-muted">
                      <th className="py-1.5 pr-2">Bahan</th>
                      <th className="px-2 py-1.5 text-right">Takaran</th>
                      <th className="py-1.5 pl-2 text-right">
                        Subtotal ({portions}x)
                      </th>
                    </tr>
                  </thead>
                  <tbody
                    key={activeRecipe.id}
                    className="dash-fade divide-y divide-mint-outline"
                  >
                    {activeRecipe.rincianHpp.map((row) => (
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
                    <tr>
                      <td className="py-2 pr-2 text-[13px] font-medium text-mint-ink">
                        Gas, Minyak &amp; Kemasan
                      </td>
                      <td className="px-2 py-2 text-right text-[12px] tabular-nums text-mint-muted">
                        1 porsi
                      </td>
                      <td className="py-2 pl-2 text-right text-[13px] font-semibold tabular-nums text-mint-ink">
                        {formatRupiah(
                          activeRecipe.biayaOperasionalPerPorsi * portions
                        )}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* 2x2 KPI Grid */}
              <div className="mt-auto grid shrink-0 grid-cols-2 gap-2">
                <div className="rounded-[18px] border border-mint-outline bg-mint-subtle px-3.5 py-2.5">
                  <div className="text-[11px] font-bold text-mint-muted">
                    HPP / Porsi
                  </div>
                  <div className="font-display text-[18px] font-bold tabular-nums text-mint-ink">
                    {formatRupiah(calc.hppPerPortion)}
                  </div>
                </div>

                <div className="rounded-[18px] border border-mint-ink bg-spring-mint px-3.5 py-2.5">
                  <div className="text-[11px] font-bold text-mint-ink">
                    Saran Harga Jual
                  </div>
                  <div className="font-display text-[18px] font-bold tabular-nums text-mint-ink">
                    {formatRupiah(calc.suggestedPrice)}
                  </div>
                </div>

                <div className="rounded-[18px] border border-mint-outline bg-mint-subtle px-3.5 py-2.5">
                  <div className="text-[11px] font-bold text-mint-muted">
                    Est. Laba Bersih
                  </div>
                  <div className="font-display text-[18px] font-bold tabular-nums text-mint-ink">
                    {formatRupiah(calc.estNetProfit)}
                  </div>
                </div>

                <div className="rounded-[18px] border border-mint-outline bg-mint-subtle px-3.5 py-2.5">
                  <div className="text-[11px] font-bold text-mint-muted">
                    Bahan Kritis Diolah
                  </div>
                  <div className="font-display text-[18px] font-bold tabular-nums text-mint-ink">
                    {activeRecipe.bahanKritisTerpakai.length > 0
                      ? `${activeRecipe.bahanKritisTerpakai.length} bahan`
                      : "Reguler"}
                  </div>
                </div>
              </div>
            </article>
          </section>

          {/* COLUMN 3 (4/12): Step 03 3 Gerbang Approval Pemilik */}
          <section className="flex min-h-0 flex-col lg:col-span-4">
            <article
              className="lp-reveal flex min-h-0 flex-1 flex-col gap-3 rounded-tl-[8px] rounded-tr-[40px] rounded-br-[40px] rounded-bl-[40px] border border-mint-outline bg-mint-card p-4 shadow-[var(--shadow-card-float)] xl:p-5"
              style={{ animationDelay: "210ms" }}
            >
              <header className="flex shrink-0 flex-col gap-2 border-b border-mint-outline pb-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-spring-mint font-body text-[12px] font-bold leading-none tabular-nums text-mint-ink">
                    03
                  </span>
                  <span
                    key={approvedCount}
                    className={`dash-pop rounded-full px-3 py-0.5 text-[12px] font-bold tabular-nums ${
                      approvedCount === 3
                        ? "border border-mint-ink bg-spring-mint text-mint-ink"
                        : "border border-mint-outline bg-mint-subtle text-mint-ink"
                    }`}
                  >
                    {approvedCount} / 3
                  </span>
                </div>
                <div>
                  <h2 className="font-display text-[19px] font-bold leading-[1.2] tracking-[-0.01em] text-mint-ink">
                    3 Gerbang Approval Pemilik
                  </h2>
                  <p className="mt-0.5 text-[12px] font-medium text-mint-muted">
                    AI mengusulkan, pemilik yang memutuskan
                  </p>
                </div>
              </header>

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

                  {gate1Approved ? (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-semibold text-mint-ink">
                        {selectedSupplierEntry.supplier.nama} (
                        {formatRupiah(selectedSupplierEntry.totals.total)})
                      </span>
                      <button
                        type="button"
                        onClick={handleToggleGate1}
                        className="min-h-[32px] shrink-0 rounded-full border border-mint-outline bg-mint-card px-3 text-[12px] font-semibold text-mint-muted hover:text-mint-ink"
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
                                onClick={() => selectSupplierForPo(supplier.id)}
                                className={`min-h-[30px] rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${
                                  selected
                                    ? "border-mint-ink bg-mint-card text-mint-ink"
                                    : "border-mint-outline bg-mint-card/60 text-mint-muted hover:text-mint-ink"
                                }`}
                              >
                                {supplier.nama} · {formatRupiah(totals.total)}
                              </button>
                            );
                          }
                        )}
                      </div>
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
                      <button
                        type="button"
                        onClick={handleToggleGate1}
                        className="min-h-[38px] w-full rounded-[28px] bg-mint-ink px-3.5 py-1.5 text-[13px] font-semibold text-mint-on-dark transition-[background-color,transform] duration-150 hover:bg-mint-ink-hover active:scale-[0.985] motion-reduce:transform-none"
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
                        {activeRecipe.nama} →{" "}
                        {formatRupiah(calc.suggestedPrice)}
                      </span>
                      <button
                        type="button"
                        onClick={handleToggleGate2}
                        className="min-h-[32px] shrink-0 rounded-full border border-mint-outline bg-mint-card px-3 text-[12px] font-semibold text-mint-muted hover:text-mint-ink"
                      >
                        Batal
                      </button>
                    </div>
                  ) : (
                    <>
                      <h3 className="font-display text-[15px] font-bold leading-snug text-mint-ink">
                        Update Harga {activeRecipe.nama}
                      </h3>
                      <p className="text-[12px] font-medium text-mint-muted">
                        Dari {formatRupiah(activeRecipe.hargaJualSaatIni)} →{" "}
                        <strong className="tabular-nums text-mint-ink">
                          {formatRupiah(calc.suggestedPrice)}
                        </strong>{" "}
                        (margin {targetMargin}%).
                      </p>
                      <button
                        type="button"
                        onClick={handleToggleGate2}
                        className="min-h-[38px] w-full rounded-[28px] bg-mint-ink px-3.5 py-1.5 text-[13px] font-semibold text-mint-on-dark transition-[background-color,transform] duration-150 hover:bg-mint-ink-hover active:scale-[0.985] motion-reduce:transform-none"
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
                        onClick={handleToggleGate3}
                        className="min-h-[32px] shrink-0 rounded-full border border-mint-outline bg-mint-card px-3 text-[12px] font-semibold text-mint-muted hover:text-mint-ink"
                      >
                        Batal
                      </button>
                    </div>
                  ) : (
                    <>
                      <p className="rounded-[10px] border border-mint-outline bg-mint-card p-2 text-[12px] italic leading-snug text-mint-ink">
                        &ldquo;Siap santap hari ini di {WARUNG_PROFILE.nama}!{" "}
                        {activeRecipe.nama} ({formatRupiah(calc.suggestedPrice)}
                        ) fresh {portions} porsi.&rdquo;
                      </p>
                      <button
                        type="button"
                        onClick={handleToggleGate3}
                        className="min-h-[38px] w-full rounded-[36px] border border-mint-ink bg-spring-mint px-3.5 py-1.5 text-[13px] font-semibold text-mint-ink transition-[background-color,transform] duration-150 hover:bg-spring-mint-hover active:scale-[0.985] motion-reduce:transform-none"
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
                    onClick={handleApproveAll}
                    className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-[28px] border border-mint-ink bg-mint-card px-4 py-2 text-[13px] font-semibold text-mint-ink transition-colors duration-150 hover:bg-spring-mint active:scale-[0.985] motion-reduce:transform-none"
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
                      <ShieldCheck size={17} weight="bold" aria-hidden="true" />
                      <span className="text-[13px] font-bold">
                        Semua gerbang disetujui!
                      </span>
                    </div>
                    <Link
                      to="/menu-hari-ini"
                      className="inline-flex items-center gap-1 rounded-full bg-mint-ink px-3 py-1 text-[12px] font-semibold text-mint-on-dark hover:bg-mint-ink-hover"
                    >
                      <span>Lihat Menu</span>
                      <ArrowRight size={13} weight="bold" aria-hidden="true" />
                    </Link>
                  </div>
                )}
              </div>
            </article>
          </section>
        </main>

        {/* Compact Footer */}
        <footer className="flex shrink-0 flex-wrap items-center justify-between gap-2 text-[12px] font-medium text-mint-muted">
          <span>
            SIAMU · Kalkulasi HPP Deterministik untuk Warung Makan Indonesia
          </span>
          <span>Kendali Penuh Pemilik di 3 Gerbang HITL</span>
        </footer>
      </div>
    </div>
  );
}
