import { useMemo, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowCounterClockwise,
  Calculator,
  Camera,
  CheckCircle,
  Clock,
  MagnifyingGlass,
  Package,
  Plus,
  ShieldCheck,
  Storefront,
  Tag,
  WarningCircle,
  WhatsappLogo,
  XCircle,
} from "@phosphor-icons/react";
import { useWarung } from "../context/WarungContext";
import {
  WARUNG_PROFILE,
  calculateMarginPercent,
  calculateSupplierTotal,
  formatRupiah,
  type ExpiryStatus,
  type IngredientItem,
} from "../data/warungSeed";
import { Footer } from "../components/Footer";

type DashboardTab = "gerbang" | "stok" | "resep";
type StockFilter = "semua" | "kritis" | "segera" | "menipis" | "aman";
type RecipeFilter = "semua" | "anti-limbah" | "Lauk Utama" | "Sayur" | "Pendamping";

function parseInitialTab(param: string | null): DashboardTab {
  if (param === "stok" || param === "resep" || param === "gerbang") {
    return param;
  }
  return "gerbang";
}

export function DashboardPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState<DashboardTab>(() =>
    parseInitialTab(searchParams.get("tab"))
  );

  const {
    ingredients,
    recipes,
    suppliers,
    poGate,
    priceProposals,
    publishGate,
    addIngredient,
    importSimulatedNota,
    selectSupplierForPo,
    decidePoGate,
    decidePriceProposal,
    toggleMenuForPublish,
    updatePublishTitle,
    decidePublishGate,
    resetDemoData,
  } = useWarung();

  // Gate 1 local note state
  const [poNote, setPoNote] = useState(poGate.catatanPemilik);

  // Inventory tab state (search, filter, loading simulation for scan nota, manual add form with validation)
  const [searchQuery, setSearchQuery] = useState("");
  const [stockFilter, setStockFilter] = useState<StockFilter>("semua");
  const [scanState, setScanState] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [scanMessage, setScanMessage] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);
  const [newNama, setNewNama] = useState("");
  const [newKategori, setNewKategori] = useState<IngredientItem["kategori"]>("Sayuran");
  const [newStok, setNewStok] = useState("");
  const [newSatuan, setNewSatuan] = useState("kg");
  const [newSisaHari, setNewSisaHari] = useState("2");
  const [newHarga, setNewHarga] = useState("");
  const [formError, setFormError] = useState("");

  // Recipe tab state
  const [recipeFilter, setRecipeFilter] = useState<RecipeFilter>("semua");
  const [expandedRecipeId, setExpandedRecipeId] = useState<string>("rec-01");

  const handleTabChange = (tab: DashboardTab) => {
    setActiveTab(tab);
    setSearchParams({ tab }, { replace: true });
  };

  const pendingGatesCount = useMemo(() => {
    let count = 0;
    if (poGate.status === "menunggu") count += 1;
    if (priceProposals.some((p) => p.keputusan === "menunggu")) count += 1;
    if (publishGate.status === "menunggu") count += 1;
    return count;
  }, [poGate.status, priceProposals, publishGate.status]);

  const criticalCount = useMemo(
    () => ingredients.filter((i) => i.statusKedaluwarsa === "kritis").length,
    [ingredients]
  );

  const lowStockCount = useMemo(
    () => ingredients.filter((i) => i.stok < i.stokMinimum).length,
    [ingredients]
  );

  const filteredIngredients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ingredients.filter((item) => {
      const matchesText =
        q === "" ||
        item.nama.toLowerCase().includes(q) ||
        item.kategori.toLowerCase().includes(q);
      if (!matchesText) return false;
      if (stockFilter === "kritis") return item.statusKedaluwarsa === "kritis";
      if (stockFilter === "segera") return item.statusKedaluwarsa === "segera";
      if (stockFilter === "aman") return item.statusKedaluwarsa === "aman";
      if (stockFilter === "menipis") return item.stok < item.stokMinimum;
      return true;
    });
  }, [ingredients, searchQuery, stockFilter]);

  const filteredRecipes = useMemo(() => {
    return recipes.filter((r) => {
      if (recipeFilter === "semua") return true;
      if (recipeFilter === "anti-limbah") return r.prioritasAntiLimbah;
      return r.kategori === recipeFilter;
    });
  }, [recipes, recipeFilter]);

  const handleSimulatedNotaScan = (simulateFailure = false) => {
    setScanState("loading");
    setScanMessage("Membaca item belanja dan harga satuan dari foto nota pasar...");
    window.setTimeout(() => {
      if (simulateFailure) {
        setScanState("error");
        setScanMessage(
          "Foto nota buram dan nominal tidak terbaca. Unggah ulang foto yang lebih terang atau masukkan bahan secara manual."
        );
        return;
      }
      const added = importSimulatedNota();
      setScanState("done");
      setScanMessage(
        `Berhasil mengekstrak ${added.length} bahan dari nota pagi: ${added
          .map((a) => a.nama)
          .join(", ")}.`
      );
    }, 650);
  };

  const handleManualAdd = (event: FormEvent) => {
    event.preventDefault();
    const namaTrim = newNama.trim();
    const stokNum = Number(newStok);
    const sisaNum = Number(newSisaHari);
    const hargaNum = Number(newHarga);

    if (!namaTrim) {
      setFormError("Nama bahan wajib diisi.");
      return;
    }
    if (!Number.isFinite(stokNum) || stokNum <= 0) {
      setFormError("Jumlah stok harus angka lebih dari 0.");
      return;
    }
    if (!Number.isFinite(hargaNum) || hargaNum < 500) {
      setFormError("Harga per satuan minimal Rp 500.");
      return;
    }

    const status: ExpiryStatus =
      sisaNum <= 1 ? "kritis" : sisaNum <= 3 ? "segera" : "aman";

    addIngredient({
      nama: namaTrim,
      kategori: newKategori,
      stok: stokNum,
      satuan: newSatuan.trim() || "kg",
      stokMinimum: Math.max(1, Math.round(stokNum * 0.4)),
      sisaHari: Math.max(1, sisaNum),
      statusKedaluwarsa: status,
      hargaPerSatuan: hargaNum,
      sumberInput: "Manual",
    });

    setNewNama("");
    setNewStok("");
    setNewHarga("");
    setFormError("");
    setShowAddForm(false);
  };

  const selectedSupplier =
    suppliers.find((s) => s.id === poGate.selectedSupplierId) ?? suppliers[0];
  const selectedSupplierTotals = calculateSupplierTotal(selectedSupplier);

  return (
    <div className="min-h-[calc(100dvh-64px)] bg-white text-black">
      {/* Workspace Header Band (Spring Mint) */}
      <section className="border-b border-hairline bg-canvas-mint">
        <div className="mx-auto max-w-[1200px] px-4 py-7 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-sm font-semibold text-primary-ink">
                {WARUNG_PROFILE.labelSeed}
              </p>
              <h1 className="mt-1 font-display text-3xl font-bold leading-tight text-black sm:text-4xl">
                {WARUNG_PROFILE.nama}
              </h1>
              <p className="mt-1.5 text-sm text-muted">
                {WARUNG_PROFILE.alamat} · Jam operasional{" "}
                {WARUNG_PROFILE.jamBuka}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  resetDemoData();
                  setPoNote("");
                  setScanState("idle");
                  setScanMessage("");
                }}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-black bg-white px-4 text-sm font-semibold text-black hover:bg-surface-soft"
              >
                <ArrowCounterClockwise size={16} weight="bold" aria-hidden="true" />
                <span>Reset Data Seed</span>
              </button>

              <Link
                to="/menu-hari-ini"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-black px-5 text-sm font-semibold text-white hover:bg-[#1c2420]"
              >
                <WhatsappLogo size={18} weight="bold" aria-hidden="true" />
                <span>Buka Menu Publik Hari Ini</span>
              </Link>
            </div>
          </div>

          {/* Focused operational summary built around today's decisions */}
          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-black/15 bg-white px-4 py-3.5">
              <p className="text-xs font-semibold text-muted">
                Gerbang Menunggu ACC Pemilik
              </p>
              <p className="mt-1 font-display text-2xl font-bold text-black">
                {pendingGatesCount} dari 3 gerbang
              </p>
            </div>
            <div className="rounded-2xl border border-black/15 bg-white px-4 py-3.5">
              <p className="text-xs font-semibold text-muted">
                Bahan Kritis Kedaluwarsa (&lt;= 24 Jam)
              </p>
              <p className="mt-1 font-display text-2xl font-bold text-danger-ink">
                {criticalCount} bahan dari {ingredients.length} stok
              </p>
            </div>
            <div className="rounded-2xl border border-black/15 bg-white px-4 py-3.5">
              <p className="text-xs font-semibold text-muted">
                Stok di Bawah Batas Minimum
              </p>
              <p className="mt-1 font-display text-2xl font-bold text-warning-ink">
                {lowStockCount} bahan butuh PO restok
              </p>
            </div>
          </div>

          {/* Primary Workspace Tabs */}
          <div
            role="tablist"
            aria-label="Bagian workspace warung"
            className="mt-6 flex flex-wrap gap-2"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "gerbang"}
              onClick={() => handleTabChange("gerbang")}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-full border px-5 text-sm font-semibold transition-colors ${
                activeTab === "gerbang"
                  ? "border-black bg-black text-white"
                  : "border-black/25 bg-white text-black hover:border-black"
              }`}
            >
              <ShieldCheck size={18} weight="bold" aria-hidden="true" />
              <span>3 Gerbang Approval ({pendingGatesCount} menunggu)</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "stok"}
              onClick={() => handleTabChange("stok")}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-full border px-5 text-sm font-semibold transition-colors ${
                activeTab === "stok"
                  ? "border-black bg-black text-white"
                  : "border-black/25 bg-white text-black hover:border-black"
              }`}
            >
              <Package size={18} weight="bold" aria-hidden="true" />
              <span>Stok &amp; Scan Nota ({ingredients.length})</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "resep"}
              onClick={() => handleTabChange("resep")}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-full border px-5 text-sm font-semibold transition-colors ${
                activeTab === "resep"
                  ? "border-black bg-black text-white"
                  : "border-black/25 bg-white text-black hover:border-black"
              }`}
            >
              <Calculator size={18} weight="bold" aria-hidden="true" />
              <span>Menu &amp; HPP ({recipes.length} resep)</span>
            </button>
          </div>
        </div>
      </section>

      <main
        id="konten-utama"
        className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6 lg:px-8 lg:py-10"
      >
        {/* TAB 1: 3 GERBANG HITL */}
        {activeTab === "gerbang" && (
          <div className="flex flex-col gap-8">
            {/* GERBANG 1: PO SUPPLIER */}
            <section
              aria-labelledby="gerbang-1-title"
              className="card-asymmetric p-6 sm:p-8"
            >
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-hairline pb-5">
                <div className="flex items-start gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-black text-primary">
                    <Storefront size={22} weight="bold" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-primary-ink">
                      Gerbang 1 dari 3 (Human-in-the-Loop)
                    </p>
                    <h2
                      id="gerbang-1-title"
                      className="font-display text-2xl font-bold text-black sm:text-3xl"
                    >
                      Persetujuan PO Supplier (Restok 4 Bahan Menipis)
                    </h2>
                  </div>
                </div>

                <GateStatusPill
                  status={poGate.status}
                  timestamp={poGate.waktuKeputusan}
                />
              </div>

              <p className="mt-4 text-sm text-muted max-w-[70ch]">
                Pilih salah satu dari 3 supplier lokal di bawah ini untuk
                membandingkan total harga plus ongkos kirim sebelum menyetujui
                PO belanja.
              </p>

              {/* 3 Supplier Comparison Cards */}
              <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-3">
                {suppliers.map((sup) => {
                  const totals = calculateSupplierTotal(sup);
                  const isSelected = sup.id === poGate.selectedSupplierId;

                  return (
                    <button
                      key={sup.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => selectSupplierForPo(sup.id)}
                      className={`flex flex-col justify-between rounded-2xl border p-4 text-left transition-colors ${
                        isSelected
                          ? "border-2 border-black bg-canvas-mint/70"
                          : "border-hairline bg-white hover:border-black"
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-lg font-bold text-black">
                            {sup.nama}
                          </span>
                          {isSelected && (
                            <CheckCircle
                              size={20}
                              weight="fill"
                              aria-hidden="true"
                              className="shrink-0 text-black"
                            />
                          )}
                        </div>
                        <p className="mt-1 text-xs text-muted">
                          {sup.lokasi} · Antar {sup.jamAntar}
                        </p>

                        <ul className="mt-3 space-y-1.5 border-t border-hairline pt-3 text-xs text-black">
                          {sup.quotes.map((q) => (
                            <li
                              key={q.ingredientId}
                              className="flex justify-between gap-2"
                            >
                              <span>
                                {q.namaBahan} ({q.qtyOrder} {q.satuan})
                              </span>
                              <span className="font-semibold tabular-nums">
                                {formatRupiah(q.qtyOrder * q.hargaSatuan)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="mt-4 border-t border-black/15 pt-3">
                        <div className="flex justify-between text-xs text-muted">
                          <span>Ongkos kirim</span>
                          <span>
                            {totals.ongkir === 0
                              ? "Gratis ongkir"
                              : formatRupiah(totals.ongkir)}
                          </span>
                        </div>
                        <div className="mt-1 flex justify-between font-display text-lg font-bold text-black">
                          <span>Total PO</span>
                          <span className="tabular-nums">
                            {formatRupiah(totals.total)}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Owner approval form for Gate 1 */}
              <div className="mt-6 flex flex-col gap-4 rounded-2xl bg-surface-soft p-4 sm:p-5 lg:flex-row lg:items-end lg:justify-between">
                <div className="flex-1">
                  <label
                    htmlFor="catatan-po"
                    className="block text-sm font-semibold text-black"
                  >
                    Catatan pengiriman untuk {selectedSupplier.nama} (opsional)
                  </label>
                  <input
                    id="catatan-po"
                    type="text"
                    value={poNote}
                    onChange={(e) => setPoNote(e.target.value)}
                    placeholder="Contoh: Tolong pilih telur ukuran sedang, antar sebelum jam 06.30"
                    className="mt-1.5 w-full rounded-xl border border-black/30 bg-white px-3.5 py-2.5 text-sm text-black placeholder:text-muted"
                  />
                </div>

                <div className="flex flex-col gap-2.5 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => decidePoGate("disetujui", poNote)}
                    className="btn-primary-pill whitespace-nowrap"
                  >
                    <CheckCircle size={18} weight="bold" aria-hidden="true" />
                    <span>
                      Setujui PO ({formatRupiah(selectedSupplierTotals.total)})
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => decidePoGate("ditolak", poNote)}
                    className="btn-outline-pill whitespace-nowrap"
                  >
                    <XCircle size={18} weight="bold" aria-hidden="true" />
                    <span>Tunda PO</span>
                  </button>
                </div>
              </div>
            </section>

            {/* GERBANG 2: PERUBAHAN HARGA JUAL */}
            <section
              aria-labelledby="gerbang-2-title"
              className="card-asymmetric-alt p-6 sm:p-8"
            >
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-hairline pb-5">
                <div className="flex items-start gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-black text-primary">
                    <Tag size={22} weight="bold" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-primary-ink">
                      Gerbang 2 dari 3 (Human-in-the-Loop)
                    </p>
                    <h2
                      id="gerbang-2-title"
                      className="font-display text-2xl font-bold text-black sm:text-3xl"
                    >
                      Persetujuan Perubahan Harga Jual Menu
                    </h2>
                  </div>
                </div>
              </div>

              <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
                {priceProposals.map((item) => {
                  const oldMargin = calculateMarginPercent(
                    item.hppBaru,
                    item.hargaLama
                  );
                  const newMargin = calculateMarginPercent(
                    item.hppBaru,
                    item.hargaUsulan
                  );

                  return (
                    <article
                      key={item.recipeId}
                      className="flex flex-col justify-between rounded-2xl border border-hairline bg-white p-5"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <h3 className="font-display text-xl font-bold text-black">
                            {item.namaResep}
                          </h3>
                          <GateStatusPill status={item.keputusan} />
                        </div>

                        <p className="mt-2 text-sm text-muted leading-relaxed">
                          {item.alasan}
                        </p>

                        <dl className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-surface-soft p-3 text-xs">
                          <div>
                            <dt className="text-muted">HPP Terbaru</dt>
                            <dd className="mt-0.5 font-bold text-black tabular-nums">
                              {formatRupiah(item.hppBaru)}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-muted">Harga Lama</dt>
                            <dd className="mt-0.5 font-bold text-black tabular-nums">
                              {formatRupiah(item.hargaLama)} ({oldMargin}%)
                            </dd>
                          </div>
                          <div>
                            <dt className="text-primary-ink font-semibold">
                              Usulan Baru
                            </dt>
                            <dd className="mt-0.5 font-bold text-primary-ink tabular-nums">
                              {formatRupiah(item.hargaUsulan)} ({newMargin}%)
                            </dd>
                          </div>
                        </dl>
                      </div>

                      <div className="mt-4 flex flex-wrap gap-2.5">
                        <button
                          type="button"
                          onClick={() =>
                            decidePriceProposal(item.recipeId, "disetujui")
                          }
                          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-full bg-black px-4 text-sm font-semibold text-white hover:bg-[#1c2420]"
                        >
                          <CheckCircle size={16} weight="bold" aria-hidden="true" />
                          <span>Setujui {formatRupiah(item.hargaUsulan)}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            decidePriceProposal(item.recipeId, "ditolak")
                          }
                          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border border-black bg-white px-4 text-sm font-semibold text-black hover:bg-surface-soft"
                        >
                          <span>Tetap {formatRupiah(item.hargaLama)}</span>
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>

            {/* GERBANG 3: PUBLIKASI MENU WA / STORY */}
            <section
              aria-labelledby="gerbang-3-title"
              className="card-asymmetric p-6 sm:p-8 border-black"
            >
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-hairline pb-5">
                <div className="flex items-start gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-black bg-primary text-black">
                    <WhatsappLogo size={22} weight="bold" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-primary-ink">
                      Gerbang 3 dari 3 (Human-in-the-Loop)
                    </p>
                    <h2
                      id="gerbang-3-title"
                      className="font-display text-2xl font-bold text-black sm:text-3xl"
                    >
                      Persetujuan Publikasi Menu Spesial WA &amp; Story
                    </h2>
                  </div>
                </div>

                <GateStatusPill
                  status={publishGate.status}
                  timestamp={publishGate.waktuPublikasi}
                />
              </div>

              <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="lg:col-span-7">
                  <label
                    htmlFor="judul-promo-menu"
                    className="block text-sm font-semibold text-black"
                  >
                    Judul papan menu publik hari ini
                  </label>
                  <input
                    id="judul-promo-menu"
                    type="text"
                    value={publishGate.judulPromo}
                    onChange={(e) => updatePublishTitle(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-black/30 bg-white px-3.5 py-2.5 text-sm text-black"
                  />

                  <fieldset className="mt-4">
                    <legend className="text-sm font-semibold text-black">
                      Pilih menu anti-limbah yang ditayangkan ke halaman publik
                      ({publishGate.selectedRecipeIds.length} dipilih)
                    </legend>
                    <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {recipes.slice(0, 8).map((recipe) => {
                        const checked = publishGate.selectedRecipeIds.includes(
                          recipe.id
                        );
                        return (
                          <label
                            key={recipe.id}
                            className={`flex min-h-[48px] items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-sm ${
                              checked
                                ? "border-black bg-canvas-mint/70"
                                : "border-hairline bg-white hover:border-black/40"
                            }`}
                          >
                            <span className="flex items-center gap-2.5">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleMenuForPublish(recipe.id)}
                                className="h-4 w-4 accent-black"
                              />
                              <span className="font-medium text-black">
                                {recipe.nama}
                              </span>
                            </span>
                            <span className="text-xs font-semibold text-primary-ink tabular-nums">
                              {formatRupiah(recipe.hargaJualSaatIni)}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>
                </div>

                <div className="lg:col-span-5 flex flex-col justify-between rounded-2xl bg-black p-5 text-white">
                  <div>
                    <p className="text-xs font-semibold text-primary">
                      Sinkronisasi Langsung ke /menu-hari-ini
                    </p>
                    <h3 className="mt-1 font-display text-2xl font-bold text-white">
                      {publishGate.judulPromo || "Menu Spesial Hari Ini"}
                    </h3>
                    <p className="mt-2 text-sm text-white/80">
                      Menyetujui gerbang ini langsung memperbarui daftar menu
                      dan teks siaran WhatsApp yang dilihat pelanggan serta
                      voter QR.
                    </p>
                  </div>

                  <div className="mt-6 flex flex-col gap-2.5">
                    <button
                      type="button"
                      disabled={publishGate.selectedRecipeIds.length === 0}
                      onClick={() => decidePublishGate("disetujui")}
                      className="btn-mint-pill w-full"
                    >
                      <CheckCircle size={18} weight="bold" aria-hidden="true" />
                      <span>Setujui &amp; Tayangkan Menu</span>
                    </button>
                    <Link
                      to="/menu-hari-ini"
                      className="inline-flex min-h-[44px] w-full items-center justify-center rounded-full border border-white/30 px-4 text-sm font-semibold text-white hover:bg-white/10"
                    >
                      Lihat Hasil Halaman Menu Publik
                    </Link>
                  </div>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* TAB 2: STOK & INPUT NOTA */}
        {activeTab === "stok" && (
          <div className="flex flex-col gap-6">
            {/* Action toolbar: Scan Nota Simulation + Add Manual + Search */}
            <div className="rounded-3xl border border-hairline bg-surface-soft p-5">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    disabled={scanState === "loading"}
                    onClick={() => handleSimulatedNotaScan(false)}
                    className="btn-primary-pill"
                  >
                    <Camera size={18} weight="bold" aria-hidden="true" />
                    <span>
                      {scanState === "loading"
                        ? "Memindai Foto Nota..."
                        : "Simulasi Scan Foto Nota"}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={scanState === "loading"}
                    onClick={() => handleSimulatedNotaScan(true)}
                    className="inline-flex min-h-[44px] items-center rounded-full border border-black/30 bg-white px-4 text-sm font-semibold text-black hover:border-black"
                  >
                    Uji Error Foto Buram
                  </button>

                  <button
                    type="button"
                    aria-expanded={showAddForm}
                    onClick={() => setShowAddForm((prev) => !prev)}
                    className="btn-outline-pill"
                  >
                    <Plus size={18} weight="bold" aria-hidden="true" />
                    <span>{showAddForm ? "Tutup Form" : "Tambah Manual"}</span>
                  </button>
                </div>

                {/* Real working search box */}
                <div className="relative w-full lg:w-72">
                  <label htmlFor="cari-stok" className="sr-only">
                    Cari bahan baku warung
                  </label>
                  <MagnifyingGlass
                    size={18}
                    weight="bold"
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
                  />
                  <input
                    id="cari-stok"
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari bahan atau kategori..."
                    className="min-h-[44px] w-full rounded-full border border-black/25 bg-white pl-10 pr-4 text-sm text-black placeholder:text-muted"
                  />
                </div>
              </div>

              {/* Loading / Done / Error Live Feedback Banner (R-27) */}
              {scanState !== "idle" && (
                <div
                  role={scanState === "error" ? "alert" : "status"}
                  className={`mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm ${
                    scanState === "error"
                      ? "border-danger-ink bg-[#fdecec] text-danger-ink"
                      : scanState === "loading"
                        ? "border-black/20 bg-white text-black"
                        : "border-primary-ink bg-canvas-mint text-black"
                  }`}
                >
                  <div className="flex items-center gap-2.5 font-medium">
                    {scanState === "error" && (
                      <WarningCircle size={20} weight="bold" aria-hidden="true" />
                    )}
                    {scanState === "loading" && (
                      <Clock size={20} weight="bold" aria-hidden="true" />
                    )}
                    {scanState === "done" && (
                      <CheckCircle size={20} weight="bold" aria-hidden="true" />
                    )}
                    <span>{scanMessage}</span>
                  </div>
                  {scanState === "error" && (
                    <button
                      type="button"
                      onClick={() => handleSimulatedNotaScan(false)}
                      className="min-h-[36px] rounded-full bg-black px-3.5 text-xs font-semibold text-white"
                    >
                      Coba Pindai Ulang
                    </button>
                  )}
                </div>
              )}

              {/* Manual Add Form with visible labels & inline validation */}
              {showAddForm && (
                <form
                  onSubmit={handleManualAdd}
                  noValidate
                  className="mt-4 grid grid-cols-1 gap-4 rounded-2xl border border-black/20 bg-white p-4 sm:grid-cols-2 lg:grid-cols-6"
                >
                  <div className="lg:col-span-2">
                    <label
                      htmlFor="input-nama-bahan"
                      className="block text-xs font-semibold text-black"
                    >
                      Nama Bahan
                    </label>
                    <input
                      id="input-nama-bahan"
                      type="text"
                      value={newNama}
                      onChange={(e) => setNewNama(e.target.value)}
                      placeholder="Contoh: Buncis Segar"
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-black/30 px-3 text-sm"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="input-kategori"
                      className="block text-xs font-semibold text-black"
                    >
                      Kategori
                    </label>
                    <select
                      id="input-kategori"
                      value={newKategori}
                      onChange={(e) =>
                        setNewKategori(
                          e.target.value as IngredientItem["kategori"]
                        )
                      }
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-black/30 bg-white px-3 text-sm"
                    >
                      <option value="Sayuran">Sayuran</option>
                      <option value="Protein">Protein</option>
                      <option value="Bumbu">Bumbu</option>
                      <option value="Pokok">Pokok</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="input-stok"
                      className="block text-xs font-semibold text-black"
                    >
                      Stok ({newSatuan})
                    </label>
                    <div className="mt-1 flex gap-1.5">
                      <input
                        id="input-stok"
                        type="number"
                        step="0.1"
                        value={newStok}
                        onChange={(e) => setNewStok(e.target.value)}
                        placeholder="2"
                        className="min-h-[44px] w-full rounded-xl border border-black/30 px-3 text-sm"
                      />
                      <input
                        aria-label="Satuan bahan"
                        type="text"
                        value={newSatuan}
                        onChange={(e) => setNewSatuan(e.target.value)}
                        className="min-h-[44px] w-16 rounded-xl border border-black/30 px-2 text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="input-sisa-hari"
                      className="block text-xs font-semibold text-black"
                    >
                      Sisa Hari Simpan
                    </label>
                    <input
                      id="input-sisa-hari"
                      type="number"
                      min="1"
                      value={newSisaHari}
                      onChange={(e) => setNewSisaHari(e.target.value)}
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-black/30 px-3 text-sm"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="input-harga"
                      className="block text-xs font-semibold text-black"
                    >
                      Harga Satuan (Rp)
                    </label>
                    <input
                      id="input-harga"
                      type="number"
                      value={newHarga}
                      onChange={(e) => setNewHarga(e.target.value)}
                      placeholder="15000"
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-black/30 px-3 text-sm"
                    />
                  </div>

                  {formError && (
                    <p
                      role="alert"
                      className="sm:col-span-2 lg:col-span-6 text-sm font-semibold text-danger-ink"
                    >
                      {formError}
                    </p>
                  )}

                  <div className="sm:col-span-2 lg:col-span-6 flex justify-end">
                    <button type="submit" className="btn-primary-pill">
                      Simpan ke Daftar Stok
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* Filter pills */}
            <div
              role="group"
              aria-label="Filter status stok"
              className="flex flex-wrap gap-2"
            >
              {(
                [
                  ["semua", "Semua Bahan"],
                  ["kritis", "Kritis (<= 1 Hari)"],
                  ["segera", "Segera (2-3 Hari)"],
                  ["menipis", "Stok Menipis"],
                  ["aman", "Aman"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={stockFilter === key}
                  onClick={() => setStockFilter(key)}
                  className={`min-h-[44px] rounded-full border px-4 text-sm font-semibold ${
                    stockFilter === key
                      ? "border-black bg-black text-white"
                      : "border-hairline bg-white text-black hover:border-black"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Empty State when filter/search returns 0 items (R-27) */}
            {filteredIngredients.length === 0 ? (
              <div className="rounded-3xl border border-hairline bg-surface-soft p-10 text-center">
                <p className="font-display text-xl font-bold text-black">
                  Tidak ada bahan yang cocok dengan pencarian &ldquo;{searchQuery}&rdquo;
                </p>
                <p className="mt-2 text-sm text-muted">
                  Hapus kata kunci atau kembalikan filter ke semua bahan untuk
                  melihat seluruh {ingredients.length} item stok warung.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setStockFilter("semua");
                  }}
                  className="btn-primary-pill mt-5"
                >
                  Tampilkan Semua Bahan
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-3xl border border-hairline bg-white">
                <table className="w-full min-w-[680px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-hairline bg-surface-soft text-xs font-semibold text-black">
                      <th className="px-4 py-3.5">Bahan &amp; Kategori</th>
                      <th className="px-4 py-3.5">Sisa Kedaluwarsa</th>
                      <th className="px-4 py-3.5">Stok Saat Ini</th>
                      <th className="px-4 py-3.5">Harga Satuan</th>
                      <th className="px-4 py-3.5">Sumber Data</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hairline">
                    {filteredIngredients.map((item) => {
                      const isLow = item.stok < item.stokMinimum;
                      return (
                        <tr key={item.id} className="hover:bg-canvas-mint/25">
                          <td className="px-4 py-3.5">
                            <p className="font-semibold text-black">
                              {item.nama}
                            </p>
                            <p className="text-xs text-muted">{item.kategori}</p>
                          </td>
                          <td className="px-4 py-3.5">
                            <span
                              className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
                                item.statusKedaluwarsa === "kritis"
                                  ? "bg-[#fdecec] text-danger-ink"
                                  : item.statusKedaluwarsa === "segera"
                                    ? "bg-[#fff4e5] text-warning-ink"
                                    : "bg-canvas-mint text-primary-ink"
                              }`}
                            >
                              {item.sisaHari} hari ({item.statusKedaluwarsa})
                            </span>
                          </td>
                          <td className="px-4 py-3.5 tabular-nums">
                            <span className="font-semibold text-black">
                              {item.stok} {item.satuan}
                            </span>
                            {isLow && (
                              <span className="ml-2 inline-block rounded-full bg-[#fff4e5] px-2.5 py-0.5 text-xs font-semibold text-warning-ink">
                                Menipis (min {item.stokMinimum})
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3.5 font-semibold text-black tabular-nums">
                            {formatRupiah(item.hargaPerSatuan)}/{item.satuan}
                          </td>
                          <td className="px-4 py-3.5 text-muted">
                            {item.sumberInput}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: MENU & HPP DETERMINISTIK */}
        {activeTab === "resep" && (
          <div className="flex flex-col gap-6">
            <div
              role="group"
              aria-label="Filter kategori resep"
              className="flex flex-wrap gap-2"
            >
              {(
                [
                  ["semua", "Semua Resep (12)"],
                  ["anti-limbah", "Prioritas Anti-Limbah"],
                  ["Lauk Utama", "Lauk Utama"],
                  ["Sayur", "Sayur"],
                  ["Pendamping", "Pendamping"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={recipeFilter === key}
                  onClick={() => setRecipeFilter(key)}
                  className={`min-h-[44px] rounded-full border px-4 text-sm font-semibold ${
                    recipeFilter === key
                      ? "border-black bg-black text-white"
                      : "border-hairline bg-white text-black hover:border-black"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {filteredRecipes.map((recipe) => {
                const margin = calculateMarginPercent(
                  recipe.hppPerPorsi,
                  recipe.hargaJualSaatIni
                );
                const isOpen = expandedRecipeId === recipe.id;

                return (
                  <article
                    key={recipe.id}
                    className={`rounded-3xl border p-5 ${
                      recipe.prioritasAntiLimbah
                        ? "border-black bg-canvas-mint/40"
                        : "border-hairline bg-white"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold text-primary-ink">
                          {recipe.kategori}
                          {recipe.prioritasAntiLimbah
                            ? " · Prioritas Anti-Limbah"
                            : ""}
                        </p>
                        <h3 className="mt-0.5 font-display text-2xl font-bold text-black">
                          {recipe.nama}
                        </h3>
                      </div>
                      <span className="rounded-full border border-black bg-white px-3 py-1 text-xs font-bold text-black tabular-nums">
                        Margin {margin}%
                      </span>
                    </div>

                    <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-white p-3 border border-hairline text-xs">
                      <div>
                        <p className="text-muted">HPP / Porsi</p>
                        <p className="mt-0.5 font-bold text-black tabular-nums">
                          {formatRupiah(recipe.hppPerPorsi)}
                        </p>
                      </div>
                      <div>
                        <p className="text-muted">Harga Jual</p>
                        <p className="mt-0.5 font-bold text-primary-ink tabular-nums">
                          {formatRupiah(recipe.hargaJualSaatIni)}
                        </p>
                      </div>
                      <div>
                        <p className="text-muted">Target Porsi</p>
                        <p className="mt-0.5 font-bold text-black tabular-nums">
                          {recipe.porsiTarget} porsi
                        </p>
                      </div>
                    </div>

                    {recipe.bahanKritisTerpakai.length > 0 && (
                      <p className="mt-3 text-xs font-medium text-black">
                        Menyelamatkan:{" "}
                        <span className="text-primary-ink font-semibold">
                          {recipe.bahanKritisTerpakai.join(", ")}
                        </span>
                      </p>
                    )}

                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() =>
                        setExpandedRecipeId(isOpen ? "" : recipe.id)
                      }
                      className="mt-3 inline-flex min-h-[44px] items-center text-sm font-semibold text-black underline underline-offset-4 hover:text-primary-ink"
                    >
                      {isOpen
                        ? "Sembunyikan rincian HPP"
                        : "Lihat rincian HPP deterministik"}
                    </button>

                    {isOpen && (
                      <dl className="mt-3 divide-y divide-hairline rounded-2xl border border-hairline bg-white px-4 py-2 text-xs">
                        {recipe.rincianHpp.map((row) => (
                          <div
                            key={row.bahan}
                            className="flex justify-between gap-2 py-2"
                          >
                            <dt className="text-black">
                              {row.bahan}{" "}
                              <span className="text-muted">({row.takaran})</span>
                            </dt>
                            <dd className="font-semibold text-black tabular-nums">
                              {formatRupiah(row.biaya)}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    )}
                  </article>
                );
              })}
            </div>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}

function GateStatusPill({
  status,
  timestamp,
}: {
  status: "menunggu" | "disetujui" | "ditolak";
  timestamp?: string;
}) {
  if (status === "disetujui") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-black bg-primary px-3.5 py-1.5 text-xs font-semibold text-black">
        <CheckCircle size={15} weight="bold" aria-hidden="true" />
        <span>Disetujui{timestamp ? ` · ${timestamp}` : ""}</span>
      </span>
    );
  }
  if (status === "ditolak") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-danger-ink bg-[#fdecec] px-3.5 py-1.5 text-xs font-semibold text-danger-ink">
        <XCircle size={15} weight="bold" aria-hidden="true" />
        <span>Ditunda / Ditolak{timestamp ? ` · ${timestamp}` : ""}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-warning-ink bg-[#fff4e5] px-3.5 py-1.5 text-xs font-semibold text-warning-ink">
      <Clock size={15} weight="bold" aria-hidden="true" />
      <span>Menunggu ACC Pemilik</span>
    </span>
  );
}
