import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowCounterClockwise,
  ArrowLeft,
  ArrowRight,
  Calculator,
  CheckCircle,
  CircleNotch,
  Receipt,
  ShieldCheck,
  WarningCircle,
} from "@phosphor-icons/react";
import { useWarung } from "../context/WarungContext";
import {
  WARUNG_PROFILE,
  calculateSupplierTotal,
  formatRupiah,
  type IngredientItem,
} from "../data/warungSeed";

type StockViewMode = "anti-limbah" | "semua";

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
  const [showAllStock, setShowAllStock] = useState(false);

  const [selectedRecipeId, setSelectedRecipeId] = useState<string>(
    () => recipes[0]?.id ?? "rec-01"
  );
  const [portions, setPortions] = useState<number>(40);
  const [targetMargin, setTargetMargin] = useState<number>(40);

  const [scanState, setScanState] = useState<"idle" | "loading" | "done" | "error">("idle");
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

  // Filtered stock items sorted by urgency
  const sortedStock = useMemo(() => {
    const urgencyRank = { kritis: 0, segera: 1, aman: 2 } as const;
    const base =
      stockMode === "anti-limbah"
        ? ingredients.filter(
            (i) =>
              i.statusKedaluwarsa === "kritis" ||
              i.statusKedaluwarsa === "segera"
          )
        : ingredients;

    return [...base].sort(
      (a, b) =>
        urgencyRank[a.statusKedaluwarsa] - urgencyRank[b.statusKedaluwarsa] ||
        a.sisaHari - b.sisaHari
    );
  }, [ingredients, stockMode]);

  const visibleStock = showAllStock ? sortedStock : sortedStock.slice(0, 6);

  const criticalCount = useMemo(
    () => ingredients.filter((i) => i.statusKedaluwarsa === "kritis").length,
    [ingredients]
  );

  const criticalValueIdr = useMemo(
    () =>
      ingredients
        .filter((i) => i.statusKedaluwarsa === "kritis")
        .reduce((sum, i) => sum + i.stok * i.hargaPerSatuan, 0),
    [ingredients]
  );

  // Deterministic HPP & selling price calculation
  const calc = useMemo(() => {
    const hppPerPortion = activeRecipe.hppPerPorsi;
    const rawSellingPrice = hppPerPortion / (1 - targetMargin / 100);
    const suggestedPrice = Math.ceil(rawSellingPrice / 500) * 500;
    const estNetProfit = (suggestedPrice - hppPerPortion) * portions;
    const totalBatchCost = hppPerPortion * portions;

    return {
      hppPerPortion,
      suggestedPrice,
      estNetProfit,
      totalBatchCost,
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

  const handleScanNota = () => {
    if (scanState === "loading") return;
    setScanState("loading");
    setScanMessage("Memindai item belanja & harga satuan dari nota pasar...");

    window.setTimeout(() => {
      try {
        const added = importSimulatedNota();
        setRecentScannedIds(added.map((a) => a.id));
        setScanState("done");
        setScanMessage(
          `Nota dipindai: ${added
            .map((a) => `${a.nama.replace(" (Nota Pagi)", "")} (${formatRupiah(a.hargaPerSatuan)}/${a.satuan})`)
            .join(" & ")} ditambahkan.`
        );
      } catch {
        setScanState("error");
        setScanMessage(
          "Gagal memindai nota simulasi. Silakan coba klik ulang."
        );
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

  const handleResetDemo = () => {
    resetDemoData();
    setStockMode("anti-limbah");
    setShowAllStock(false);
    setSelectedRecipeId(recipes[0]?.id ?? "rec-01");
    setPortions(40);
    setTargetMargin(40);
    setScanState("idle");
    setScanMessage("");
    setRecentScannedIds([]);
    setGate2ApprovedLocal(false);
  };

  return (
    <div className="min-h-[100dvh] bg-mint-canvas text-mint-ink font-body antialiased selection:bg-spring-mint selection:text-mint-ink pb-28 sm:pb-24">
      <div className="mx-auto flex max-w-[1280px] flex-col gap-6 px-4 py-5 sm:px-6 lg:py-6">
        {/* Top Contextual Header (Stitch layout) */}
        <header className="lp-reveal flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3 sm:gap-4">
            <Link
              to="/"
              className="inline-flex min-h-[44px] items-center gap-2.5 rounded-[28px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mint-ink"
            >
              <img
                src="/siamu-logo.jpg"
                alt="Logo SIAMU"
                width={40}
                height={40}
                fetchPriority="high"
                decoding="async"
                className="h-10 w-10 shrink-0 rounded-[12px] object-cover shadow-[0_2px_8px_rgba(0,0,0,0.06)]"
              />
              <span className="font-display text-[22px] font-bold leading-none tracking-[-0.02em] text-mint-ink">
                SIAMU
              </span>
            </Link>

            <span className="inline-flex items-center gap-2 rounded-full border border-mint-outline bg-mint-card px-3.5 py-1.5 text-[13px] font-semibold text-mint-ink">
              <span
                className="h-2 w-2 shrink-0 rounded-full bg-spring-mint"
                aria-hidden="true"
              />
              <span>Demo Langsung · {WARUNG_PROFILE.nama}</span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[28px] border border-mint-outline bg-mint-card px-4 py-2 text-[14px] font-semibold text-mint-ink transition-[background-color,transform] duration-150 ease-out hover:bg-mint-subtle active:scale-[0.985] motion-reduce:transform-none motion-reduce:transition-none"
            >
              <ArrowLeft size={16} weight="bold" aria-hidden="true" />
              <span>Beranda</span>
            </Link>

            <button
              type="button"
              onClick={handleScanNota}
              disabled={scanState === "loading"}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-[36px] border border-mint-ink bg-spring-mint px-5 py-2 text-[14px] font-semibold text-mint-ink transition-[background-color,transform] duration-150 ease-out hover:-translate-y-0.5 hover:bg-spring-mint-hover active:translate-y-0 active:scale-[0.985] disabled:opacity-70 motion-reduce:transform-none motion-reduce:transition-none"
            >
              {scanState === "loading" ? (
                <CircleNotch
                  size={17}
                  weight="bold"
                  aria-hidden="true"
                  className="animate-spin motion-reduce:animate-none"
                />
              ) : (
                <Receipt size={17} weight="bold" aria-hidden="true" />
              )}
              <span>
                {scanState === "loading"
                  ? "Memindai Nota..."
                  : "Simulasi Scan Nota Baru"}
              </span>
            </button>
          </div>
        </header>

        {/* Scan Nota Feedback Banner (aria-live) */}
        {scanMessage && (
          <div
            role="status"
            aria-live="polite"
            className={`dash-fade flex flex-wrap items-center justify-between gap-2 rounded-[20px] border px-4 py-3 text-[14px] font-medium ${
              scanState === "error"
                ? "border-mint-ink bg-mint-card text-mint-ink"
                : "border-mint-ink bg-spring-mint/45 text-mint-ink"
            }`}
          >
            <div className="flex items-center gap-2">
              {scanState === "error" ? (
                <WarningCircle size={18} weight="bold" aria-hidden="true" />
              ) : (
                <CheckCircle size={18} weight="bold" aria-hidden="true" />
              )}
              <span>{scanMessage}</span>
            </div>
            {scanState === "error" && (
              <button
                type="button"
                onClick={handleScanNota}
                className="min-h-[36px] rounded-full bg-mint-ink px-3.5 text-[13px] font-semibold text-mint-on-dark"
              >
                Coba Lagi
              </button>
            )}
          </div>
        )}

        {/* Main 2-Column Interactive Workspace */}
        <main
          id="konten-utama"
          className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12"
        >
          {/* LEFT COLUMN (7/12): Step 01 Stok + Step 02 Kalkulator HPP Live */}
          <section className="flex flex-col gap-6 lg:col-span-7">
            {/* CARD 01: Stok Dapur & Prioritas Anti-Limbah */}
            <article
              className="lp-reveal flex flex-col gap-4 rounded-tl-[8px] rounded-tr-[40px] rounded-br-[40px] rounded-bl-[40px] border border-mint-outline bg-mint-card p-5 shadow-[var(--shadow-card-float)] sm:p-6"
              style={{ animationDelay: "70ms" }}
            >
              <header className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-spring-mint font-body text-[13px] font-bold leading-none tabular-nums text-mint-ink">
                    01
                  </span>
                  <div>
                    <h1 className="font-display text-[20px] font-semibold leading-[1.25] tracking-[-0.01em] text-mint-ink">
                      Stok Dapur &amp; Prioritas Anti-Limbah
                    </h1>
                    <p className="font-body text-[14px] font-medium text-mint-muted">
                      {ingredients.length} bahan tersinkron · {criticalCount}{" "}
                      bahan kritis ≤ 24 jam ({formatRupiah(criticalValueIdr)})
                    </p>
                  </div>
                </div>

                <div
                  role="group"
                  aria-label="Filter tampilan stok"
                  className="inline-flex items-center gap-1 rounded-full border border-mint-outline bg-mint-subtle p-1"
                >
                  <button
                    type="button"
                    aria-pressed={stockMode === "anti-limbah"}
                    onClick={() => {
                      setStockMode("anti-limbah");
                      setShowAllStock(false);
                    }}
                    className={`min-h-[38px] rounded-full px-3.5 text-[13px] font-semibold transition-colors duration-150 ${
                      stockMode === "anti-limbah"
                        ? "bg-mint-ink text-mint-on-dark"
                        : "text-mint-muted hover:text-mint-ink"
                    }`}
                  >
                    Prioritas ({sortedStock.length > 0 && stockMode === "anti-limbah" ? sortedStock.length : ingredients.filter((i) => i.statusKedaluwarsa !== "aman").length})
                  </button>
                  <button
                    type="button"
                    aria-pressed={stockMode === "semua"}
                    onClick={() => {
                      setStockMode("semua");
                      setShowAllStock(false);
                    }}
                    className={`min-h-[38px] rounded-full px-3.5 text-[13px] font-semibold transition-colors duration-150 ${
                      stockMode === "semua"
                        ? "bg-mint-ink text-mint-on-dark"
                        : "text-mint-muted hover:text-mint-ink"
                    }`}
                  >
                    Semua ({ingredients.length})
                  </button>
                </div>
              </header>

              {/* Compact Ingredient Stock Grid */}
              {visibleStock.length === 0 ? (
                <div className="rounded-[24px] border border-mint-outline bg-mint-subtle p-6 text-center text-[14px] font-medium text-mint-muted">
                  Belum ada bahan pada kategori ini.
                </div>
              ) : (
                <div
                  key={`${stockMode}-${showAllStock ? "all" : "compact"}`}
                  className="dash-fade grid grid-cols-1 gap-3 sm:grid-cols-3"
                >
                  {visibleStock.map((item) => {
                    const tag = getStockTag(item);
                    const isNewlyScanned = recentScannedIds.includes(item.id);
                    return (
                      <div
                        key={item.id}
                        className={`flex flex-col justify-between gap-1.5 rounded-[24px] border border-mint-outline bg-mint-subtle p-4 ${
                          isNewlyScanned ? "dash-scan-flash border-mint-ink" : ""
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-display text-[15px] font-bold leading-snug text-mint-ink">
                            {item.nama}
                          </span>
                          <span className="shrink-0 font-body text-[13px] font-semibold tabular-nums text-mint-ink">
                            {item.stok} {item.satuan}
                          </span>
                        </div>
                        <span className="text-[13px] font-medium tabular-nums text-mint-muted">
                          {formatRupiah(item.hargaPerSatuan)}/{item.satuan}
                        </span>
                        <span
                          className={`mt-1 inline-flex self-start rounded-full px-2.5 py-0.5 text-[12px] font-bold ${
                            tag.highlighted
                              ? "bg-spring-mint text-mint-ink"
                              : "border border-mint-outline bg-mint-card text-mint-muted"
                          }`}
                        >
                          {tag.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              {sortedStock.length > 6 && (
                <div className="flex justify-center pt-1">
                  <button
                    type="button"
                    onClick={() => setShowAllStock((prev) => !prev)}
                    className="min-h-[44px] rounded-full border border-mint-outline bg-mint-card px-4 py-2 text-[13px] font-semibold text-mint-ink transition-colors duration-150 hover:bg-mint-subtle"
                  >
                    {showAllStock
                      ? "Tampilkan Ringkas (6 Bahan)"
                      : `Lihat Semua ${sortedStock.length} Bahan`}
                  </button>
                </div>
              )}
            </article>

            {/* CARD 02: Kalkulator Resep & HPP Deterministik Live */}
            <article
              className="lp-reveal flex flex-col gap-4 rounded-tl-[8px] rounded-tr-[40px] rounded-br-[40px] rounded-bl-[40px] border border-mint-outline bg-mint-card p-5 shadow-[var(--shadow-card-float)] sm:p-6"
              style={{ animationDelay: "140ms" }}
            >
              <header className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-spring-mint font-body text-[13px] font-bold leading-none tabular-nums text-mint-ink">
                    02
                  </span>
                  <div>
                    <h2 className="font-display text-[20px] font-semibold leading-[1.25] tracking-[-0.01em] text-mint-ink">
                      Kalkulator Resep &amp; HPP Deterministik
                    </h2>
                    <p className="font-body text-[14px] font-medium text-mint-muted">
                      Ubah jumlah porsi &amp; target margin untuk kalkulasi
                      real-time
                    </p>
                  </div>
                </div>

                <span className="inline-flex items-center gap-1.5 rounded-full border border-mint-outline bg-mint-subtle px-3 py-1 text-[13px] font-semibold text-mint-ink">
                  <Calculator size={15} weight="bold" aria-hidden="true" />
                  <span>100% Deterministik</span>
                </span>
              </header>

              {/* Recipe Tabs + All 12 Recipes Selector */}
              <div className="flex flex-wrap items-center gap-2">
                <div
                  role="tablist"
                  aria-label="Pilih menu unggulan"
                  className="flex flex-wrap items-center gap-2"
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
                        className={`min-h-[44px] rounded-[28px] px-4 py-2 text-[14px] font-semibold transition-colors duration-150 active:scale-[0.985] motion-reduce:transform-none ${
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
                  className="min-h-[44px] rounded-[28px] border border-mint-outline bg-mint-card px-3.5 py-2 text-[13px] font-semibold text-mint-ink focus-visible:outline-2 focus-visible:outline-mint-ink"
                >
                  {recipes.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.prioritasAntiLimbah ? "★ " : ""}
                      {r.nama} ({r.kategori})
                    </option>
                  ))}
                </select>
              </div>

              {/* Interactive Sliders: Porsi & Margin */}
              <div className="grid grid-cols-1 gap-4 rounded-[28px] border border-mint-outline bg-mint-subtle p-4 sm:grid-cols-2">
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="input-porsi"
                      className="text-[14px] font-semibold text-mint-ink"
                    >
                      Target Porsi Hari Ini
                    </label>
                    <span className="font-display text-[20px] font-bold tabular-nums text-mint-ink">
                      {portions} porsi
                    </span>
                  </div>
                  <input
                    id="input-porsi"
                    type="range"
                    min={10}
                    max={100}
                    step={5}
                    value={portions}
                    aria-valuetext={`${portions} porsi`}
                    onChange={(e) => setPortions(Number(e.target.value))}
                    className="mint-slider h-6 w-full cursor-pointer"
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="input-margin"
                      className="text-[14px] font-semibold text-mint-ink"
                    >
                      Target Margin Laba
                    </label>
                    <span className="font-display text-[20px] font-bold tabular-nums text-mint-ink">
                      {targetMargin}%
                    </span>
                  </div>
                  <input
                    id="input-margin"
                    type="range"
                    min={20}
                    max={60}
                    step={5}
                    value={targetMargin}
                    aria-valuetext={`${targetMargin} persen`}
                    onChange={(e) => setTargetMargin(Number(e.target.value))}
                    className="mint-slider h-6 w-full cursor-pointer"
                  />
                </div>
              </div>

              {/* Live Ingredient Breakdown Table */}
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-mint-outline text-[12px] font-bold uppercase tracking-wide text-mint-muted">
                      <th className="py-2 pr-3">Bahan Baku</th>
                      <th className="px-3 py-2 text-right">Takaran / Porsi</th>
                      <th className="px-3 py-2 text-right">Biaya / Porsi</th>
                      <th className="py-2 pl-3 text-right">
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
                        <td className="py-2.5 pr-3 text-[14px] font-medium text-mint-ink">
                          {row.bahan}
                        </td>
                        <td className="px-3 py-2.5 text-right text-[14px] tabular-nums text-mint-muted">
                          {row.takaran}
                        </td>
                        <td className="px-3 py-2.5 text-right text-[14px] tabular-nums text-mint-muted">
                          {formatRupiah(row.biaya)}
                        </td>
                        <td className="py-2.5 pl-3 text-right text-[14px] font-semibold tabular-nums text-mint-ink">
                          {formatRupiah(row.biaya * portions)}
                        </td>
                      </tr>
                    ))}
                    <tr>
                      <td className="py-2.5 pr-3 text-[14px] font-medium text-mint-ink">
                        Gas, Minyak &amp; Kemasan Operasional
                      </td>
                      <td className="px-3 py-2.5 text-right text-[14px] tabular-nums text-mint-muted">
                        1 porsi
                      </td>
                      <td className="px-3 py-2.5 text-right text-[14px] tabular-nums text-mint-muted">
                        {formatRupiah(activeRecipe.biayaOperasionalPerPorsi)}
                      </td>
                      <td className="py-2.5 pl-3 text-right text-[14px] font-semibold tabular-nums text-mint-ink">
                        {formatRupiah(
                          activeRecipe.biayaOperasionalPerPorsi * portions
                        )}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* 4 Live Calculated KPIs */}
              <div className="grid grid-cols-2 gap-3 pt-1 sm:grid-cols-4">
                <div className="flex flex-col gap-0.5 rounded-[24px] border border-mint-outline bg-mint-subtle p-4">
                  <span className="text-[12px] font-bold text-mint-muted">
                    HPP / Porsi
                  </span>
                  <span className="font-display text-[20px] font-bold tabular-nums text-mint-ink">
                    {formatRupiah(calc.hppPerPortion)}
                  </span>
                </div>

                <div className="flex flex-col gap-0.5 rounded-[24px] border border-mint-ink bg-spring-mint p-4">
                  <span className="text-[12px] font-bold text-mint-ink">
                    Saran Harga Jual
                  </span>
                  <span className="font-display text-[20px] font-bold tabular-nums text-mint-ink">
                    {formatRupiah(calc.suggestedPrice)}
                  </span>
                </div>

                <div className="flex flex-col gap-0.5 rounded-[24px] border border-mint-outline bg-mint-subtle p-4">
                  <span className="text-[12px] font-bold text-mint-muted">
                    Est. Laba Bersih
                  </span>
                  <span className="font-display text-[20px] font-bold tabular-nums text-mint-ink">
                    {formatRupiah(calc.estNetProfit)}
                  </span>
                </div>

                <div className="flex flex-col gap-0.5 rounded-[24px] border border-mint-outline bg-mint-subtle p-4">
                  <span className="text-[12px] font-bold text-mint-muted">
                    Bahan Kritis Diolah
                  </span>
                  <span className="font-display text-[20px] font-bold tabular-nums text-mint-ink">
                    {activeRecipe.bahanKritisTerpakai.length > 0
                      ? `${activeRecipe.bahanKritisTerpakai.length} bahan`
                      : "Reguler"}
                  </span>
                </div>
              </div>
            </article>
          </section>

          {/* RIGHT COLUMN (5/12): Step 03 — 3 Gerbang Approval Pemilik (HITL) */}
          <aside className="flex flex-col gap-6 lg:col-span-5">
            <article
              className="lp-reveal flex flex-col gap-4 rounded-tl-[8px] rounded-tr-[40px] rounded-br-[40px] rounded-bl-[40px] border border-mint-outline bg-mint-card p-5 shadow-[var(--shadow-card-float)] sm:p-6"
              style={{ animationDelay: "210ms" }}
            >
              <header className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-spring-mint font-body text-[13px] font-bold leading-none tabular-nums text-mint-ink">
                    03
                  </span>
                  <div>
                    <h2 className="font-display text-[20px] font-semibold leading-[1.25] tracking-[-0.01em] text-mint-ink">
                      3 Gerbang Approval Pemilik
                    </h2>
                    <p className="font-body text-[14px] font-medium text-mint-muted">
                      AI mengusulkan, pemilik yang memutuskan
                    </p>
                  </div>
                </div>

                <span
                  key={approvedCount}
                  className="dash-pop shrink-0 rounded-full bg-mint-ink px-3.5 py-1 text-[13px] font-bold tabular-nums text-mint-on-dark"
                >
                  {approvedCount} / 3
                </span>
              </header>

              {/* GATE 1: PO Supplier (with live 3-supplier selector) */}
              <div className="flex flex-col gap-3 rounded-[24px] border border-mint-outline bg-mint-subtle p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[12px] font-bold uppercase tracking-wide text-mint-muted">
                      Gerbang 1 · PO Supplier
                    </span>
                    <h3 className="font-display text-[18px] font-bold leading-snug text-mint-ink">
                      Restok 4 Bahan Menipis
                    </h3>
                  </div>
                  <span
                    key={`g1-${gate1Approved}`}
                    className={`dash-pop shrink-0 rounded-full px-2.5 py-0.5 text-[12px] font-bold ${
                      gate1Approved
                        ? "bg-spring-mint text-mint-ink"
                        : "border border-mint-outline bg-mint-card text-mint-muted"
                    }`}
                  >
                    {gate1Approved ? "Disetujui" : "Menunggu"}
                  </span>
                </div>

                {/* 3 Supplier Comparison Pills */}
                <div
                  role="group"
                  aria-label="Pilih supplier PO"
                  className="grid grid-cols-1 gap-2 sm:grid-cols-3"
                >
                  {supplierComparisons.list.map(({ supplier, totals }) => {
                    const selected = supplier.id === poGate.selectedSupplierId;
                    return (
                      <button
                        key={supplier.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => selectSupplierForPo(supplier.id)}
                        className={`flex min-h-[44px] flex-col justify-between rounded-[16px] border p-2.5 text-left transition-colors duration-150 ${
                          selected
                            ? "border-mint-ink bg-mint-card shadow-xs"
                            : "border-mint-outline bg-mint-card/60 hover:bg-mint-card"
                        }`}
                      >
                        <span className="text-[12px] font-bold leading-tight text-mint-ink">
                          {supplier.nama}
                        </span>
                        <span className="mt-1 text-[12px] font-semibold tabular-nums text-mint-muted">
                          {formatRupiah(totals.total)}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <p className="text-[13px] font-medium leading-relaxed text-mint-muted">
                  Terpilih:{" "}
                  <strong className="text-mint-ink">
                    {selectedSupplierEntry.supplier.nama}
                  </strong>{" "}
                  ({selectedSupplierEntry.supplier.jamAntar}
                  {poSavings > 0
                    ? `, hemat ${formatRupiah(poSavings)}`
                    : ""}
                  ).
                </p>

                <button
                  type="button"
                  onClick={handleToggleGate1}
                  className={`min-h-[44px] w-full rounded-[28px] px-4 py-2.5 text-[14px] font-semibold transition-[background-color,transform] duration-150 active:scale-[0.985] motion-reduce:transform-none ${
                    gate1Approved
                      ? "border border-mint-outline bg-mint-card text-mint-muted hover:text-mint-ink"
                      : "bg-mint-ink text-mint-on-dark hover:bg-mint-ink-hover"
                  }`}
                >
                  {gate1Approved
                    ? "Batalkan Persetujuan PO"
                    : `Approve PO (${formatRupiah(selectedSupplierEntry.totals.total)})`}
                </button>
              </div>

              {/* GATE 2: Perubahan Harga Jual (live synced with Calculator) */}
              <div className="flex flex-col gap-3 rounded-[24px] border border-mint-outline bg-mint-subtle p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[12px] font-bold uppercase tracking-wide text-mint-muted">
                      Gerbang 2 · Harga Jual
                    </span>
                    <h3 className="font-display text-[18px] font-bold leading-snug text-mint-ink">
                      Update Harga {activeRecipe.nama}
                    </h3>
                  </div>
                  <span
                    key={`g2-${gate2Approved}`}
                    className={`dash-pop shrink-0 rounded-full px-2.5 py-0.5 text-[12px] font-bold ${
                      gate2Approved
                        ? "bg-spring-mint text-mint-ink"
                        : "border border-mint-outline bg-mint-card text-mint-muted"
                    }`}
                  >
                    {gate2Approved ? "Disetujui" : "Menunggu"}
                  </span>
                </div>

                <p className="text-[13px] font-medium leading-relaxed text-mint-muted">
                  Rekomendasi dari{" "}
                  <span className="tabular-nums">
                    {formatRupiah(activeRecipe.hargaJualSaatIni)}
                  </span>{" "}
                  menjadi{" "}
                  <strong className="tabular-nums text-mint-ink">
                    {formatRupiah(calc.suggestedPrice)}
                  </strong>{" "}
                  agar margin {targetMargin}% tetap terjaga.
                </p>

                <button
                  type="button"
                  onClick={handleToggleGate2}
                  className={`min-h-[44px] w-full rounded-[28px] px-4 py-2.5 text-[14px] font-semibold transition-[background-color,transform] duration-150 active:scale-[0.985] motion-reduce:transform-none ${
                    gate2Approved
                      ? "border border-mint-outline bg-mint-card text-mint-muted hover:text-mint-ink"
                      : "bg-mint-ink text-mint-on-dark hover:bg-mint-ink-hover"
                  }`}
                >
                  {gate2Approved
                    ? "Batalkan Persetujuan Harga"
                    : "Approve Harga Baru"}
                </button>
              </div>

              {/* GATE 3: Publikasi Menu WA / Story (live synced to /menu-hari-ini) */}
              <div className="flex flex-col gap-3 rounded-[24px] border border-mint-outline bg-mint-subtle p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[12px] font-bold uppercase tracking-wide text-mint-muted">
                      Gerbang 3 · Publikasi Menu
                    </span>
                    <h3 className="font-display text-[18px] font-bold leading-snug text-mint-ink">
                      Kirim Menu ke WA &amp; Story
                    </h3>
                  </div>
                  <span
                    key={`g3-${gate3Approved}`}
                    className={`dash-pop shrink-0 rounded-full px-2.5 py-0.5 text-[12px] font-bold ${
                      gate3Approved
                        ? "bg-spring-mint text-mint-ink"
                        : "border border-mint-outline bg-mint-card text-mint-muted"
                    }`}
                  >
                    {gate3Approved ? "Disetujui" : "Menunggu"}
                  </span>
                </div>

                <p className="rounded-[12px] border border-mint-outline bg-mint-card p-3 text-[13px] italic leading-relaxed text-mint-ink">
                  &ldquo;Siap santap hari ini di {WARUNG_PROFILE.nama}!{" "}
                  {activeRecipe.nama} ({formatRupiah(calc.suggestedPrice)})
                  fresh {portions} porsi. Pesan sebelum kehabisan!&rdquo;
                </p>

                <button
                  type="button"
                  onClick={handleToggleGate3}
                  className={`min-h-[44px] w-full rounded-[36px] px-4 py-2.5 text-[14px] font-semibold transition-[background-color,transform] duration-150 active:scale-[0.985] motion-reduce:transform-none ${
                    gate3Approved
                      ? "border border-mint-outline bg-mint-card text-mint-muted hover:text-mint-ink"
                      : "border border-mint-ink bg-spring-mint text-mint-ink hover:bg-spring-mint-hover"
                  }`}
                >
                  {gate3Approved
                    ? "Batalkan Publikasi"
                    : "Approve & Publikasikan"}
                </button>
              </div>

              {/* All Approved Banner (3/3) */}
              {approvedCount === 3 && (
                <div
                  role="status"
                  className="dash-fade flex flex-wrap items-center justify-between gap-2 rounded-[24px] border border-mint-ink bg-spring-mint p-4 text-mint-ink"
                >
                  <div className="flex items-center gap-2">
                    <ShieldCheck size={20} weight="bold" aria-hidden="true" />
                    <span className="text-[14px] font-semibold">
                      Semua gerbang disetujui. Operasional siap jalan!
                    </span>
                  </div>
                </div>
              )}
            </article>
          </aside>
        </main>

        {/* Minimal Footer */}
        <footer className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[13px] font-medium text-mint-muted">
          <span>
            SIAMU · Kalkulasi HPP Deterministik untuk Warung Makan Indonesia
          </span>
          <span>Kendali Penuh Pemilik di 3 Gerbang HITL</span>
        </footer>
      </div>

      {/* Bottom Operational Summary & Action Bar */}
      <div className="pointer-events-none fixed inset-x-0 bottom-3 z-40 px-4 sm:bottom-4 sm:px-6">
        <div className="pointer-events-auto mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-3 rounded-[28px] border border-mint-ink bg-mint-card px-4 py-3 shadow-[0_10px_30px_rgba(0,0,0,0.1)] sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5" aria-hidden="true">
              {[gate1Approved, gate2Approved, gate3Approved].map(
                (done, idx) => (
                  <span
                    key={idx}
                    className={`h-2.5 w-6 rounded-full transition-colors duration-150 ${
                      done
                        ? "bg-spring-mint border border-mint-ink"
                        : "bg-mint-subtle border border-mint-outline"
                    }`}
                  />
                )
              )}
            </div>
            <span className="text-[14px] font-semibold tabular-nums text-mint-ink">
              {approvedCount} / 3 Gerbang Disetujui
            </span>
          </div>

          <div className="flex flex-1 items-center justify-end gap-2.5 sm:flex-none">
            <button
              type="button"
              onClick={handleResetDemo}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[28px] border border-mint-outline bg-mint-subtle px-4 py-2 text-[14px] font-semibold text-mint-ink transition-colors duration-150 hover:bg-mint-card active:scale-[0.985] motion-reduce:transform-none"
            >
              <ArrowCounterClockwise
                size={16}
                weight="bold"
                aria-hidden="true"
              />
              <span>Reset Demo</span>
            </button>

            <Link
              to="/menu-hari-ini"
              className="group inline-flex min-h-[44px] items-center gap-2 rounded-[28px] bg-mint-ink px-5 py-2.5 text-[14px] font-semibold text-mint-on-dark transition-[background-color,transform] duration-150 hover:-translate-y-0.5 hover:bg-mint-ink-hover active:translate-y-0 active:scale-[0.985] motion-reduce:transform-none motion-reduce:transition-none"
            >
              <span>Lihat Menu Publik</span>
              <ArrowRight
                size={16}
                weight="bold"
                aria-hidden="true"
                className="transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transform-none"
              />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
