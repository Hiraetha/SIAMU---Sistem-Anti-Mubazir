import { useMemo, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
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
  type GateStatus,
  type IngredientItem,
} from "../data/warungSeed";
import { Footer } from "../components/Footer";

type DashboardTab = "gerbang" | "stok" | "resep";
type StockFilter = "semua" | "kritis" | "segera" | "menipis" | "aman";
type RecipeFilter = "semua" | "anti-limbah" | "Lauk Utama" | "Sayur" | "Pendamping";

function parseInitialTab(param: string | null): DashboardTab {
  return param === "stok" || param === "resep" || param === "gerbang"
    ? param
    : "gerbang";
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
  } = useWarung();

  const [poNote, setPoNote] = useState(poGate.catatanPemilik);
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

  const criticalItems = useMemo(
    () => ingredients.filter((i) => i.statusKedaluwarsa === "kritis"),
    [ingredients]
  );

  const criticalValueIdr = useMemo(
    () =>
      criticalItems.reduce(
        (sum, item) => sum + item.stok * item.hargaPerSatuan,
        0
      ),
    [criticalItems]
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

  const filteredRecipes = useMemo(
    () =>
      recipes.filter((r) => {
        if (recipeFilter === "semua") return true;
        if (recipeFilter === "anti-limbah") return r.prioritasAntiLimbah;
        return r.kategori === recipeFilter;
      }),
    [recipes, recipeFilter]
  );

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

    if (!namaTrim) return setFormError("Nama bahan wajib diisi.");
    if (!Number.isFinite(stokNum) || stokNum <= 0)
      return setFormError("Jumlah stok harus angka lebih dari 0.");
    if (!Number.isFinite(hargaNum) || hargaNum < 500)
      return setFormError("Harga per satuan minimal Rp 500.");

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
    <div className="min-h-[calc(100dvh-64px)] bg-canvas text-ink flex flex-col">
      {/* Header & KPI Strip */}
      <section className="border-b border-hairline bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-ai-soft px-2.5 py-0.5 text-xs font-semibold text-ai">
                {WARUNG_PROFILE.labelSeed}
              </span>
              <h1 className="mt-2 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                {WARUNG_PROFILE.nama}
              </h1>
              <p className="mt-1 text-sm text-muted">
                {WARUNG_PROFILE.alamat} · Buka {WARUNG_PROFILE.jamBuka}
              </p>
            </div>

            <Link
              to="/menu-hari-ini"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover transition-colors"
            >
              <WhatsappLogo size={18} weight="bold" aria-hidden="true" />
              <span>Buka Menu Publik Hari Ini</span>
            </Link>
          </div>

          {/* 4 KPI Cards (Daun & Rempah Semantic Colors) */}
          <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-xl border border-hairline bg-canvas p-4">
              <p className="text-xs font-semibold text-muted">
                Berisiko Kedaluwarsa (≤ 24 Jam)
              </p>
              <p className="mt-1 font-mono text-xl font-bold text-danger tabular-nums sm:text-2xl">
                {formatRupiah(criticalValueIdr)}
              </p>
              <p className="mt-0.5 text-xs text-muted">
                {criticalItems.length} bahan kritis dari {ingredients.length} stok
              </p>
            </div>

            <div className="rounded-xl border border-hairline bg-canvas p-4">
              <p className="text-xs font-semibold text-muted">
                Stok Menipis (Butuh PO)
              </p>
              <p className="mt-1 font-mono text-xl font-bold text-culinary tabular-nums sm:text-2xl">
                {lowStockCount} bahan
              </p>
              <p className="mt-0.5 text-xs text-muted">
                3 supplier lokal siap dibandingkan
              </p>
            </div>

            <div className="rounded-xl border border-amber-200 bg-hitl-soft/40 p-4">
              <p className="text-xs font-semibold text-hitl">
                Menunggu Persetujuan HITL
              </p>
              <p className="mt-1 font-mono text-xl font-bold text-ink tabular-nums sm:text-2xl">
                {pendingGatesCount} / 3 gerbang
              </p>
              <p className="mt-0.5 text-xs text-hitl">
                Kendali penuh di tangan pemilik
              </p>
            </div>

            <div className="rounded-xl border border-green-200 bg-brand-soft p-4">
              <p className="text-xs font-semibold text-brand">
                Menu Publik Tayang
              </p>
              <p className="mt-1 font-mono text-xl font-bold text-brand tabular-nums sm:text-2xl">
                {publishGate.selectedRecipeIds.length} menu
              </p>
              <p className="mt-0.5 text-xs text-muted">
                {publishGate.status === "disetujui"
                  ? "Aktif di /menu-hari-ini"
                  : "Menunggu ACC publikasi"}
              </p>
            </div>
          </div>

          {/* Workspace Tabs */}
          <div
            role="tablist"
            aria-label="Bagian workspace warung"
            className="mt-6 flex flex-wrap gap-2"
          >
            {(
              [
                ["gerbang", `3 Gerbang HITL (${pendingGatesCount} menunggu)`, ShieldCheck],
                ["stok", `Stok & Scan Nota (${ingredients.length})`, Package],
                ["resep", `Menu & HPP (${recipes.length} resep)`, Calculator],
              ] as const
            ).map(([key, label, Icon]) => {
              const active = activeTab === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleTabChange(key)}
                  className={`inline-flex min-h-[42px] items-center gap-2 rounded-lg border px-4 text-sm font-semibold transition-colors ${
                    active
                      ? "border-brand bg-brand text-white"
                      : "border-hairline bg-surface text-muted hover:text-ink hover:border-stone-300"
                  }`}
                >
                  <Icon size={17} weight="bold" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <main
        id="konten-utama"
        className="mx-auto w-full max-w-7xl flex-1 px-4 py-7 sm:px-6 lg:px-8"
      >
        {/* TAB 1: 3 GERBANG HITL */}
        {activeTab === "gerbang" && (
          <div className="space-y-6">
            {/* GERBANG 1: PO SUPPLIER */}
            <section
              aria-labelledby="gerbang-1-title"
              className={`rounded-xl border bg-surface p-5 sm:p-6 ${
                poGate.status === "menunggu"
                  ? "border-amber-300 ring-2 ring-amber-400/40 shadow-sm"
                  : "border-hairline"
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-hairline pb-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-teal-200 bg-ai-soft text-ai">
                    <Storefront size={20} weight="bold" aria-hidden="true" />
                  </div>
                  <div>
                    <span className="font-mono text-xs font-semibold text-ai">
                      GATE #1 · AI Tool: compare_supplier_prices
                    </span>
                    <h2
                      id="gerbang-1-title"
                      className="text-lg font-bold text-ink sm:text-xl"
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

              <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-3">
                {suppliers.map((sup) => {
                  const totals = calculateSupplierTotal(sup);
                  const isSelected = sup.id === poGate.selectedSupplierId;
                  return (
                    <button
                      key={sup.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => selectSupplierForPo(sup.id)}
                      className={`flex flex-col justify-between rounded-xl border p-4 text-left transition-colors ${
                        isSelected
                          ? "border-brand bg-brand-soft/70 ring-1 ring-brand"
                          : "border-hairline bg-surface hover:border-stone-300"
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-sm text-ink">
                            {sup.nama}
                          </span>
                          {isSelected && (
                            <CheckCircle
                              size={18}
                              weight="fill"
                              aria-hidden="true"
                              className="shrink-0 text-brand"
                            />
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-muted">
                          {sup.lokasi} · Antar {sup.jamAntar}
                        </p>

                        <ul className="mt-3 space-y-1 border-t border-hairline pt-2.5 text-xs text-ink">
                          {sup.quotes.map((q) => (
                            <li
                              key={q.ingredientId}
                              className="flex justify-between gap-2"
                            >
                              <span className="text-muted">
                                {q.namaBahan} ({q.qtyOrder} {q.satuan})
                              </span>
                              <span className="font-mono font-semibold text-ink tabular-nums">
                                {formatRupiah(q.qtyOrder * q.hargaSatuan)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="mt-3 border-t border-hairline pt-2.5">
                        <div className="flex justify-between text-xs text-muted">
                          <span>Ongkir</span>
                          <span>
                            {totals.ongkir === 0
                              ? "Gratis ongkir"
                              : formatRupiah(totals.ongkir)}
                          </span>
                        </div>
                        <div className="mt-1 flex justify-between text-sm font-bold text-ink">
                          <span>Total PO</span>
                          <span className="font-mono tabular-nums text-brand">
                            {formatRupiah(totals.total)}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="mt-5 flex flex-col gap-3 rounded-xl border border-hairline bg-subtle p-4 lg:flex-row lg:items-end">
                <div className="flex-1">
                  <label
                    htmlFor="catatan-po"
                    className="block text-xs font-semibold text-ink"
                  >
                    Catatan pengiriman untuk {selectedSupplier.nama} (opsional)
                  </label>
                  <input
                    id="catatan-po"
                    type="text"
                    value={poNote}
                    onChange={(e) => setPoNote(e.target.value)}
                    placeholder="Contoh: Pilih telur ukuran sedang, antar sebelum jam 06.30"
                    className="mt-1.5 min-h-[42px] w-full rounded-lg border border-hairline bg-surface px-3 text-sm text-ink placeholder:text-muted"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => decidePoGate("ditolak", poNote)}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-red-200 bg-danger-soft px-4 text-sm font-semibold text-danger hover:bg-red-100 transition-colors"
                  >
                    <XCircle size={17} weight="bold" aria-hidden="true" />
                    <span>Tunda / Reject</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => decidePoGate("disetujui", poNote)}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover transition-colors"
                  >
                    <CheckCircle size={17} weight="bold" aria-hidden="true" />
                    <span>
                      Approve PO ({formatRupiah(selectedSupplierTotals.total)})
                    </span>
                  </button>
                </div>
              </div>
            </section>

            {/* GERBANG 2: PERUBAHAN HARGA JUAL */}
            <section
              aria-labelledby="gerbang-2-title"
              className={`rounded-xl border bg-surface p-5 sm:p-6 ${
                priceProposals.some((p) => p.keputusan === "menunggu")
                  ? "border-amber-300 ring-2 ring-amber-400/40 shadow-sm"
                  : "border-hairline"
              }`}
            >
              <div className="flex items-start gap-3 border-b border-hairline pb-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-teal-200 bg-ai-soft text-ai">
                  <Tag size={20} weight="bold" aria-hidden="true" />
                </div>
                <div>
                  <span className="font-mono text-xs font-semibold text-ai">
                    GATE #2 · AI Tool: calculate_menu_hpp_and_margin
                  </span>
                  <h2
                    id="gerbang-2-title"
                    className="text-lg font-bold text-ink sm:text-xl"
                  >
                    Persetujuan Perubahan Harga Jual Menu
                  </h2>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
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
                      className="flex flex-col justify-between rounded-xl border border-hairline bg-canvas p-4"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-base font-bold text-ink">
                            {item.namaResep}
                          </h3>
                          <GateStatusPill status={item.keputusan} />
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-muted">
                          {item.alasan}
                        </p>

                        <dl className="mt-3 grid grid-cols-3 gap-2 rounded-lg border border-hairline bg-surface p-3 text-xs">
                          <div>
                            <dt className="text-muted">HPP Pasti</dt>
                            <dd className="mt-0.5 font-mono font-bold text-ink tabular-nums">
                              {formatRupiah(item.hppBaru)}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-muted">Harga Lama</dt>
                            <dd className="mt-0.5 font-mono font-semibold text-muted tabular-nums">
                              {formatRupiah(item.hargaLama)} ({oldMargin}%)
                            </dd>
                          </div>
                          <div>
                            <dt className="font-semibold text-brand">
                              Usulan Baru
                            </dt>
                            <dd className="mt-0.5 font-mono font-bold text-brand tabular-nums">
                              {formatRupiah(item.hargaUsulan)} ({newMargin}%)
                            </dd>
                          </div>
                        </dl>
                      </div>

                      <div className="mt-4 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            decidePriceProposal(item.recipeId, "ditolak")
                          }
                          className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-hairline bg-surface px-3.5 text-xs font-semibold text-ink hover:bg-subtle transition-colors"
                        >
                          Tetap {formatRupiah(item.hargaLama)}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            decidePriceProposal(item.recipeId, "disetujui")
                          }
                          className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-brand px-4 text-xs font-semibold text-white hover:bg-brand-hover transition-colors"
                        >
                          <CheckCircle size={15} weight="bold" aria-hidden="true" />
                          <span>Approve {formatRupiah(item.hargaUsulan)}</span>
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
              className={`rounded-xl border bg-surface p-5 sm:p-6 ${
                publishGate.status === "menunggu"
                  ? "border-amber-300 ring-2 ring-amber-400/40 shadow-sm"
                  : "border-hairline"
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-hairline pb-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-orange-200 bg-culinary-soft text-culinary">
                    <WhatsappLogo size={20} weight="bold" aria-hidden="true" />
                  </div>
                  <div>
                    <span className="font-mono text-xs font-semibold text-culinary">
                      GATE #3 · AI Tool: propose_daily_menu_publish
                    </span>
                    <h2
                      id="gerbang-3-title"
                      className="text-lg font-bold text-ink sm:text-xl"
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

              <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-12">
                <div className="lg:col-span-7 space-y-4">
                  <div>
                    <label
                      htmlFor="judul-promo-menu"
                      className="block text-xs font-semibold text-ink"
                    >
                      Judul papan menu publik hari ini
                    </label>
                    <input
                      id="judul-promo-menu"
                      type="text"
                      value={publishGate.judulPromo}
                      onChange={(e) => updatePublishTitle(e.target.value)}
                      className="mt-1.5 min-h-[42px] w-full rounded-lg border border-hairline bg-canvas px-3 text-sm text-ink"
                    />
                  </div>

                  <fieldset>
                    <legend className="text-xs font-semibold text-ink">
                      Pilih menu anti-limbah yang ditayangkan (
                      {publishGate.selectedRecipeIds.length} dipilih)
                    </legend>
                    <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {recipes.slice(0, 8).map((recipe) => {
                        const checked = publishGate.selectedRecipeIds.includes(
                          recipe.id
                        );
                        return (
                          <label
                            key={recipe.id}
                            className={`flex min-h-[44px] items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs transition-colors ${
                              checked
                                ? "border-brand bg-brand-soft"
                                : "border-hairline bg-surface hover:border-stone-300"
                            }`}
                          >
                            <span className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleMenuForPublish(recipe.id)}
                                className="h-4 w-4 accent-green-700"
                              />
                              <span className="font-semibold text-ink">
                                {recipe.nama}
                              </span>
                            </span>
                            <span className="font-mono font-semibold text-brand tabular-nums">
                              {formatRupiah(recipe.hargaJualSaatIni)}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>
                </div>

                <div className="lg:col-span-5 flex flex-col justify-between rounded-xl border border-green-200 bg-brand-soft p-5">
                  <div>
                    <span className="font-mono text-xs font-semibold text-brand">
                      Sinkronisasi Langsung → /menu-hari-ini
                    </span>
                    <h3 className="mt-1.5 text-lg font-bold text-ink">
                      {publishGate.judulPromo || "Menu Spesial Hari Ini"}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted">
                      Setelah Anda menyetujui gerbang ini, halaman menu publik
                      dan format teks WhatsApp otomatis diperbarui sesuai daftar
                      menu dan harga final.
                    </p>
                  </div>

                  <div className="mt-5 flex flex-col gap-2">
                    <button
                      type="button"
                      disabled={publishGate.selectedRecipeIds.length === 0}
                      onClick={() => decidePublishGate("disetujui")}
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-45 transition-colors"
                    >
                      <CheckCircle size={17} weight="bold" aria-hidden="true" />
                      <span>Approve &amp; Publikasikan Menu</span>
                    </button>
                    <Link
                      to="/menu-hari-ini"
                      className="inline-flex min-h-[40px] w-full items-center justify-center rounded-lg border border-hairline bg-surface px-4 text-xs font-semibold text-ink hover:bg-subtle transition-colors"
                    >
                      Lihat Hasil di /menu-hari-ini
                    </Link>
                  </div>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* TAB 2: STOK & SCAN NOTA */}
        {activeTab === "stok" && (
          <div className="space-y-5">
            <div className="rounded-xl border border-hairline bg-surface p-4 sm:p-5">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={scanState === "loading"}
                    onClick={() => handleSimulatedNotaScan(false)}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50 transition-colors"
                  >
                    <Camera size={17} weight="bold" aria-hidden="true" />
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
                    className="inline-flex min-h-[42px] items-center rounded-lg border border-red-200 bg-danger-soft px-3.5 text-xs font-semibold text-danger hover:bg-red-100 transition-colors"
                  >
                    Uji Error Foto Buram
                  </button>

                  <button
                    type="button"
                    aria-expanded={showAddForm}
                    onClick={() => setShowAddForm((prev) => !prev)}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-hairline bg-subtle px-3.5 text-sm font-semibold text-ink hover:border-stone-300 transition-colors"
                  >
                    <Plus size={16} weight="bold" aria-hidden="true" />
                    <span>{showAddForm ? "Tutup Form" : "Tambah Manual"}</span>
                  </button>
                </div>

                <div className="relative w-full lg:w-72">
                  <label htmlFor="cari-stok" className="sr-only">
                    Cari bahan baku warung
                  </label>
                  <MagnifyingGlass
                    size={16}
                    weight="bold"
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                  />
                  <input
                    id="cari-stok"
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari bahan atau kategori..."
                    className="min-h-[42px] w-full rounded-lg border border-hairline bg-canvas pl-9 pr-3 text-sm text-ink placeholder:text-muted"
                  />
                </div>
              </div>

              {scanState !== "idle" && (
                <div
                  role={scanState === "error" ? "alert" : "status"}
                  className={`mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3 text-xs font-medium ${
                    scanState === "error"
                      ? "border-red-200 bg-danger-soft text-danger"
                      : scanState === "loading"
                        ? "border-teal-200 bg-ai-soft text-ai"
                        : "border-green-200 bg-brand-soft text-brand"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {scanState === "error" && (
                      <WarningCircle size={18} weight="bold" aria-hidden="true" />
                    )}
                    {scanState === "loading" && (
                      <Clock size={18} weight="bold" aria-hidden="true" />
                    )}
                    {scanState === "done" && (
                      <CheckCircle size={18} weight="bold" aria-hidden="true" />
                    )}
                    <span>{scanMessage}</span>
                  </div>
                  {scanState === "error" && (
                    <button
                      type="button"
                      onClick={() => handleSimulatedNotaScan(false)}
                      className="rounded-lg bg-danger px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      Coba Pindai Ulang
                    </button>
                  )}
                </div>
              )}

              {showAddForm && (
                <form
                  onSubmit={handleManualAdd}
                  noValidate
                  className="mt-4 grid grid-cols-1 gap-3 rounded-xl border border-hairline bg-canvas p-4 sm:grid-cols-2 lg:grid-cols-6"
                >
                  <div className="lg:col-span-2">
                    <label
                      htmlFor="input-nama-bahan"
                      className="block text-xs font-semibold text-ink"
                    >
                      Nama Bahan
                    </label>
                    <input
                      id="input-nama-bahan"
                      type="text"
                      value={newNama}
                      onChange={(e) => setNewNama(e.target.value)}
                      placeholder="Contoh: Buncis Segar"
                      className="mt-1 min-h-[40px] w-full rounded-lg border border-hairline bg-surface px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="input-kategori"
                      className="block text-xs font-semibold text-ink"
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
                      className="mt-1 min-h-[40px] w-full rounded-lg border border-hairline bg-surface px-2.5 text-sm"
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
                      className="block text-xs font-semibold text-ink"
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
                        className="min-h-[40px] w-full rounded-lg border border-hairline bg-surface px-2.5 text-sm"
                      />
                      <input
                        aria-label="Satuan bahan"
                        type="text"
                        value={newSatuan}
                        onChange={(e) => setNewSatuan(e.target.value)}
                        className="min-h-[40px] w-16 rounded-lg border border-hairline bg-surface px-2 text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label
                      htmlFor="input-sisa-hari"
                      className="block text-xs font-semibold text-ink"
                    >
                      Sisa Hari
                    </label>
                    <input
                      id="input-sisa-hari"
                      type="number"
                      min="1"
                      value={newSisaHari}
                      onChange={(e) => setNewSisaHari(e.target.value)}
                      className="mt-1 min-h-[40px] w-full rounded-lg border border-hairline bg-surface px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="input-harga"
                      className="block text-xs font-semibold text-ink"
                    >
                      Harga Satuan (Rp)
                    </label>
                    <input
                      id="input-harga"
                      type="number"
                      value={newHarga}
                      onChange={(e) => setNewHarga(e.target.value)}
                      placeholder="15000"
                      className="mt-1 min-h-[40px] w-full rounded-lg border border-hairline bg-surface px-3 text-sm"
                    />
                  </div>

                  {formError && (
                    <p
                      role="alert"
                      className="sm:col-span-2 lg:col-span-6 text-xs font-semibold text-danger"
                    >
                      {formError}
                    </p>
                  )}

                  <div className="sm:col-span-2 lg:col-span-6 flex justify-end">
                    <button
                      type="submit"
                      className="inline-flex min-h-[40px] items-center rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover"
                    >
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
                  ["kritis", "Kritis (≤ 1 Hari)"],
                  ["segera", "Segera (2–3 Hari)"],
                  ["menipis", "Stok Menipis"],
                  ["aman", "Aman"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={stockFilter === key}
                  onClick={() => setStockFilter(key)}
                  className={`min-h-[38px] rounded-full border px-3.5 text-xs font-semibold transition-colors ${
                    stockFilter === key
                      ? "border-brand bg-brand text-white"
                      : "border-hairline bg-surface text-muted hover:text-ink"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {filteredIngredients.length === 0 ? (
              <div className="rounded-xl border border-hairline bg-surface p-8 text-center">
                <p className="text-base font-bold text-ink">
                  Tidak ada bahan yang cocok dengan &ldquo;{searchQuery}&rdquo;
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setStockFilter("semua");
                  }}
                  className="mt-4 inline-flex min-h-[40px] items-center rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover"
                >
                  Tampilkan Semua Bahan
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-hairline bg-surface">
                <table className="w-full min-w-[680px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-hairline bg-subtle text-xs font-semibold text-muted">
                      <th className="px-4 py-3">Bahan &amp; Kategori</th>
                      <th className="px-4 py-3">Sisa Kedaluwarsa</th>
                      <th className="px-4 py-3">Stok Saat Ini</th>
                      <th className="px-4 py-3">Harga Satuan</th>
                      <th className="px-4 py-3">Sumber</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hairline">
                    {filteredIngredients.map((item) => {
                      const isLow = item.stok < item.stokMinimum;
                      return (
                        <tr key={item.id} className="hover:bg-canvas">
                          <td className="px-4 py-3">
                            <p className="font-semibold text-ink">{item.nama}</p>
                            <p className="text-xs text-muted">{item.kategori}</p>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                item.statusKedaluwarsa === "kritis"
                                  ? "bg-danger-soft text-danger"
                                  : item.statusKedaluwarsa === "segera"
                                    ? "bg-hitl-soft text-hitl"
                                    : "bg-brand-soft text-brand"
                              }`}
                            >
                              {item.sisaHari} hari ({item.statusKedaluwarsa})
                            </span>
                          </td>
                          <td className="px-4 py-3 font-mono text-xs tabular-nums">
                            <span className="font-semibold text-ink">
                              {item.stok} {item.satuan}
                            </span>
                            {isLow && (
                              <span className="ml-2 inline-block rounded-full bg-culinary-soft px-2 py-0.5 font-sans text-xs font-semibold text-culinary">
                                Menipis (min {item.stokMinimum})
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs font-semibold text-ink tabular-nums">
                            {formatRupiah(item.hargaPerSatuan)}/{item.satuan}
                          </td>
                          <td className="px-4 py-3 text-xs text-muted">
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
          <div className="space-y-5">
            <div
              role="group"
              aria-label="Filter kategori resep"
              className="flex flex-wrap gap-2"
            >
              {(
                [
                  ["semua", `Semua Resep (${recipes.length})`],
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
                  className={`min-h-[38px] rounded-full border px-3.5 text-xs font-semibold transition-colors ${
                    recipeFilter === key
                      ? "border-brand bg-brand text-white"
                      : "border-hairline bg-surface text-muted hover:text-ink"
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
                    className={`rounded-xl border p-5 ${
                      recipe.prioritasAntiLimbah
                        ? "border-orange-200 bg-surface"
                        : "border-hairline bg-surface"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-semibold text-muted">
                            {recipe.kategori}
                          </span>
                          {recipe.prioritasAntiLimbah && (
                            <span className="rounded-full bg-culinary-soft px-2 py-0.5 text-xs font-semibold text-culinary">
                              Prioritas Anti-Limbah
                            </span>
                          )}
                        </div>
                        <h3 className="mt-1 text-lg font-bold text-ink">
                          {recipe.nama}
                        </h3>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-mono text-xs font-bold tabular-nums ${
                          margin < 38
                            ? "bg-danger-soft text-danger"
                            : "bg-brand-soft text-brand"
                        }`}
                      >
                        Margin {margin}%
                      </span>
                    </div>

                    <div className="mt-3 grid grid-cols-3 gap-2 rounded-lg border border-hairline bg-canvas p-3 text-xs">
                      <div>
                        <p className="text-muted">HPP / Porsi</p>
                        <p className="mt-0.5 font-mono font-bold text-ink tabular-nums">
                          {formatRupiah(recipe.hppPerPorsi)}
                        </p>
                      </div>
                      <div>
                        <p className="text-muted">Harga Jual</p>
                        <p className="mt-0.5 font-mono font-bold text-brand tabular-nums">
                          {formatRupiah(recipe.hargaJualSaatIni)}
                        </p>
                      </div>
                      <div>
                        <p className="text-muted">Target Porsi</p>
                        <p className="mt-0.5 font-mono font-bold text-ink tabular-nums">
                          {recipe.porsiTarget} porsi
                        </p>
                      </div>
                    </div>

                    {recipe.bahanKritisTerpakai.length > 0 && (
                      <p className="mt-3 text-xs text-muted">
                        Menyelamatkan:{" "}
                        <span className="font-semibold text-culinary">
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
                      className="mt-3 text-xs font-semibold text-ai underline underline-offset-4 hover:text-teal-900"
                    >
                      {isOpen
                        ? "Sembunyikan rincian HPP"
                        : "Lihat rincian HPP deterministik"}
                    </button>

                    {isOpen && (
                      <dl className="mt-3 divide-y divide-hairline rounded-lg border border-hairline bg-subtle px-3.5 py-1.5 text-xs">
                        {recipe.rincianHpp.map((row) => (
                          <div
                            key={row.bahan}
                            className="flex justify-between gap-2 py-2"
                          >
                            <dt className="text-ink">
                              {row.bahan}{" "}
                              <span className="text-muted">({row.takaran})</span>
                            </dt>
                            <dd className="font-mono font-semibold text-ink tabular-nums">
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
  status: GateStatus;
  timestamp?: string;
}) {
  if (status === "disetujui") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-green-200 bg-brand-soft px-3 py-1 text-xs font-semibold text-brand">
        <CheckCircle size={14} weight="fill" aria-hidden="true" />
        <span>Disetujui{timestamp ? ` · ${timestamp}` : ""}</span>
      </span>
    );
  }
  if (status === "ditolak") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-danger-soft px-3 py-1 text-xs font-semibold text-danger">
        <XCircle size={14} weight="fill" aria-hidden="true" />
        <span>Ditunda / Ditolak{timestamp ? ` · ${timestamp}` : ""}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-hitl-soft px-3 py-1 text-xs font-semibold text-hitl">
      <Clock size={14} weight="bold" aria-hidden="true" />
      <span>Menunggu Persetujuan Pemilik</span>
    </span>
  );
}
