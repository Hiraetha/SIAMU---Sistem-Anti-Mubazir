import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  Check,
  CheckCircle,
  Clock,
  Copy,
  ForkKnife,
  Leaf,
  MapPin,
  SlidersHorizontal,
  SquaresFour,
  WhatsappLogo,
} from "@phosphor-icons/react";
import { useAuth } from "../context/AuthContext";
import { useWarung } from "../context/WarungContext";
import { getFriendlyErrorMessage } from "../lib/apiClient";
import { formatRupiah } from "../data/warungSeed";

export function PublicMenuPage() {
  const { isOwner } = useAuth();
  const {
    dataSource,
    isInitialLiveLoading,
    warungProfile,
    recipes,
    publishGate,
    liveDashboard,
    publishedKonten,
    markKontenTerbit,
  } = useWarung();
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [copied, setCopied] = useState(false);
  const [terbitBusy, setTerbitBusy] = useState(false);
  const [terbitNotice, setTerbitNotice] = useState("");

  const publishedRecipes = useMemo(() => {
    const liveDailyItems = liveDashboard?.menuHariIni?.items;
    if (dataSource === "live") {
      if (liveDailyItems && liveDailyItems.length > 0) {
        const liveIds = new Set(liveDailyItems.map((i) => i.menuId));
        const matched = recipes.filter((r) => liveIds.has(r.id));
        if (matched.length > 0) return matched;
      }
      return recipes;
    }
    return recipes.filter((r) => publishGate.selectedRecipeIds.includes(r.id));
  }, [dataSource, liveDashboard?.menuHariIni?.items, recipes, publishGate.selectedRecipeIds]);

  const categories = useMemo(() => {
    const seen = new Set<string>();
    publishedRecipes.forEach((r) => seen.add(r.kategori));
    return Array.from(seen);
  }, [publishedRecipes]);

  const filteredRecipes = useMemo(() => {
    if (activeCategory === "all") return publishedRecipes;
    return publishedRecipes.filter((r) => r.kategori === activeCategory);
  }, [publishedRecipes, activeCategory]);

  const isPublished =
    Boolean(publishedKonten?.teksSiapSalin) ||
    publishGate.status === "disetujui";

  const whatsappText = useMemo(() => {
    if (publishedKonten?.teksSiapSalin) {
      return publishedKonten.teksSiapSalin;
    }
    const title = publishGate.judulPromo || "Menu Spesial Anti-Limbah Hari Ini";
    const lines = publishedRecipes.map(
      (r, idx) =>
        `${idx + 1}. ${r.nama} : ${formatRupiah(r.hargaJualSaatIni)} (${r.porsiTarget} porsi)`
    );
    const hasAlamat =
      Boolean(warungProfile.alamat) &&
      !warungProfile.alamat.toLowerCase().includes("belum diatur");
    const hasJamBuka =
      Boolean(warungProfile.jamBuka) &&
      !warungProfile.jamBuka.toLowerCase().includes("belum diatur");
    const infoLines = [
      hasAlamat ? `Alamat: ${warungProfile.alamat}` : "",
      hasJamBuka ? `Buka: ${warungProfile.jamBuka}` : "",
    ]
      .filter(Boolean)
      .join("\n");
    return `${title}\n${warungProfile.nama}\n\n${lines.join("\n")}${infoLines ? `\n\n${infoLines}` : ""}`;
  }, [
    publishedKonten?.teksSiapSalin,
    publishGate.judulPromo,
    publishedRecipes,
    warungProfile.alamat,
    warungProfile.jamBuka,
    warungProfile.nama,
  ]);

  const handleMarkTerbit = async () => {
    if (!publishedKonten?.kontenId || !isOwner) return;
    setTerbitBusy(true);
    setTerbitNotice("");
    try {
      await markKontenTerbit(publishedKonten.kontenId);
      setTerbitNotice("Status terbit dikonfirmasi ke backend.");
    } catch (err) {
      setTerbitNotice(getFriendlyErrorMessage(err));
    } finally {
      setTerbitBusy(false);
    }
  };

  const waShareUrl = useMemo(
    () => `https://wa.me/?text=${encodeURIComponent(whatsappText)}`,
    [whatsappText]
  );

  const handleCopyWhatsApp = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(whatsappText);
      } else {
        throw new Error("Clipboard API unavailable");
      }
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = whatsappText;
      textarea.setAttribute("readonly", "true");
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2200);
  };

  return (
    <div className="min-h-[100dvh] bg-mint-canvas text-mint-ink font-body antialiased selection:bg-spring-mint selection:text-mint-ink">
      <div className="mx-auto flex min-h-[100dvh] max-w-[1280px] flex-col gap-6 px-4 py-5 sm:px-6 lg:py-6">
        {/* 1. Top Contextual Header */}
        <header className="lp-reveal flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/"
              className="inline-flex min-h-[44px] items-center gap-2.5 rounded-[28px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mint-ink"
            >
              <img
                src="/icons/logo-256.png"
                alt="Logo SIAMU"
                width={38}
                height={38}
                fetchPriority="high"
                decoding="async"
                className="h-9 w-9 shrink-0 object-contain"
              />
              <span className="font-display text-[22px] font-bold leading-none tracking-[-0.02em] text-mint-ink">
                SIAMU
              </span>
            </Link>

            <span className="inline-flex items-center gap-2 rounded-full border border-mint-outline bg-mint-card px-3.5 py-1.5 text-[13px] font-semibold text-mint-ink">
              <span>
                Menu Publik ·{" "}
                {isInitialLiveLoading ? "Memuat..." : warungProfile.nama}
              </span>
            </span>
          </div>

          <nav
            aria-label="Navigasi Utama"
            className="flex flex-wrap items-center gap-2"
          >
            <Link
              to="/"
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[28px] border border-mint-outline bg-mint-card px-4 py-2 text-[14px] font-semibold text-mint-ink transition-colors duration-150 hover:bg-mint-subtle active:scale-[0.985] motion-reduce:transform-none"
            >
              <ArrowLeft size={16} weight="bold" aria-hidden="true" />
              <span>Beranda</span>
            </Link>
            <Link
              to="/dashboard"
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[28px] border border-mint-outline bg-mint-card px-4 py-2 text-[14px] font-semibold text-mint-ink transition-colors duration-150 hover:bg-mint-subtle active:scale-[0.985] motion-reduce:transform-none"
            >
              <SquaresFour size={16} weight="bold" aria-hidden="true" />
              <span>
                {dataSource === "live"
                  ? "Kembali ke Dashboard"
                  : "Buka Dashboard Demo"}
              </span>
            </Link>
          </nav>
        </header>

        {/* 2. Compact Warung Hero Header Card */}
        <section
          aria-label="Informasi Warung dan Filter Menu"
          className="lp-reveal flex flex-col gap-5 rounded-tl-[8px] rounded-tr-[40px] rounded-br-[40px] rounded-bl-[40px] border border-mint-outline bg-mint-card p-5 shadow-[var(--shadow-card-float)] sm:p-6 lg:flex-row lg:items-center lg:justify-between lg:p-7"
          style={{ animationDelay: "70ms" }}
        >
          <div className="flex flex-col gap-2.5">
            <div>
              {isPublished ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-spring-mint px-3 py-1 text-[13px] font-bold text-mint-ink">
                  <CheckCircle size={15} weight="bold" aria-hidden="true" />
                  <span>
                    {publishedKonten?.terbitConfirmed
                      ? `Sudah Terbit · ${publishedKonten.waktuPublikasi ?? "Hari ini"}`
                      : `Disetujui Pemilik · ${publishedKonten?.waktuPublikasi ?? publishGate.waktuPublikasi ?? "07:15 WIB"}`}
                  </span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-mint-outline bg-mint-subtle px-3 py-1 text-[13px] font-bold text-mint-muted">
                  <Clock size={15} weight="bold" aria-hidden="true" />
                  <span>Draf Belum Dipublikasikan</span>
                </span>
              )}
            </div>

            <h1 className="font-display text-[clamp(1.75rem,3.2vw,2.25rem)] font-bold leading-[1.15] tracking-[-0.015em] text-mint-ink">
              {publishGate.judulPromo || "Menu Spesial Anti-Limbah Hari Ini"}
            </h1>

            <p className="inline-flex flex-wrap items-center gap-1.5 text-[14px] font-medium text-mint-muted">
              <MapPin
                size={17}
                weight="bold"
                aria-hidden="true"
                className="shrink-0 text-mint-ink"
              />
              <span>
                {[
                  warungProfile.nama,
                  warungProfile.alamat,
                  warungProfile.jamBuka
                    ? warungProfile.jamBuka.toLowerCase().includes("belum diatur")
                      ? warungProfile.jamBuka
                      : `Buka ${warungProfile.jamBuka}`
                    : "",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </p>
          </div>

          {/* Quick Category Filter Pills */}
          {publishedRecipes.length > 0 && (
            <div
              role="tablist"
              aria-label="Filter Kategori Menu"
              className="flex shrink-0 flex-wrap items-center gap-1 self-start rounded-full border border-mint-outline bg-mint-subtle p-1.5 lg:self-center"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeCategory === "all"}
                onClick={() => setActiveCategory("all")}
                className={`min-h-[42px] rounded-full px-4 py-1.5 text-[14px] font-semibold transition-colors duration-150 ${
                  activeCategory === "all"
                    ? "bg-mint-ink text-mint-on-dark"
                    : "text-mint-muted hover:text-mint-ink"
                }`}
              >
                Semua ({publishedRecipes.length})
              </button>
              {categories.map((cat) => {
                const active = activeCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveCategory(cat)}
                    className={`min-h-[42px] rounded-full px-4 py-1.5 text-[14px] font-semibold transition-colors duration-150 ${
                      active
                        ? "bg-mint-ink text-mint-on-dark"
                        : "text-mint-muted hover:text-mint-ink"
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* 3. Main 2-Column Content Grid */}
        <main id="konten-utama" className="flex-1">
          {isInitialLiveLoading ? (
            <div
              aria-busy="true"
              aria-label="Memuat menu publik"
              className="grid grid-cols-1 items-start gap-6 animate-pulse motion-reduce:animate-none lg:grid-cols-12"
            >
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:col-span-8">
                {[0, 1, 2, 3].map((idx) => (
                  <div
                    key={idx}
                    className="flex h-44 flex-col justify-between rounded-tl-[8px] rounded-tr-[40px] rounded-br-[40px] rounded-bl-[40px] border border-mint-outline bg-mint-card p-5"
                  >
                    <div className="flex justify-between gap-3">
                      <div className="h-5 w-24 rounded-full bg-mint-subtle" />
                      <div className="h-6 w-20 rounded-full bg-mint-outline" />
                    </div>
                    <div className="h-5 w-3/4 rounded-full bg-mint-outline" />
                    <div className="h-3.5 w-full rounded-full bg-mint-subtle" />
                  </div>
                ))}
              </div>
              <div className="flex h-64 flex-col gap-3 rounded-tl-[8px] rounded-tr-[40px] rounded-br-[40px] rounded-bl-[40px] border border-mint-outline bg-mint-card p-5 lg:col-span-4">
                <div className="h-5 w-44 rounded-full bg-mint-outline" />
                <div className="h-28 w-full rounded-[18px] bg-mint-subtle" />
                <div className="h-11 w-full rounded-[28px] bg-mint-outline/80" />
              </div>
            </div>
          ) : publishedRecipes.length === 0 ? (
            <div className="lp-reveal flex flex-col items-center justify-center gap-3 rounded-tl-[8px] rounded-tr-[40px] rounded-br-[40px] rounded-bl-[40px] border border-mint-outline bg-mint-card p-10 text-center shadow-[var(--shadow-card-float)]">
              <h2 className="font-display text-[22px] font-bold text-mint-ink">
                Belum ada menu yang dipilih untuk publikasi hari ini
              </h2>
              <p className="max-w-[46ch] text-[14px] font-medium text-mint-muted">
                Pilih menu dan setujui publikasi di Gerbang 3 Dashboard SIAMU
                untuk menayangkannya di halaman publik ini.
              </p>
              <Link
                to="/dashboard"
                className="mt-2 inline-flex min-h-[48px] items-center gap-2 rounded-[28px] bg-mint-ink px-6 py-3 text-[14px] font-semibold text-mint-on-dark transition-colors hover:bg-mint-ink-hover"
              >
                <SlidersHorizontal size={17} weight="bold" aria-hidden="true" />
                <span>
                  {dataSource === "live"
                    ? "Atur di Dashboard"
                    : "Atur di Dashboard Demo"}
                </span>
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
              {/* LEFT COLUMN (8/12): Hidangan Siap Saji */}
              <section
                aria-labelledby="heading-menu-list"
                className="lp-reveal flex flex-col gap-4 lg:col-span-8"
                style={{ animationDelay: "140ms" }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2
                    id="heading-menu-list"
                    className="font-display text-[20px] font-bold text-mint-ink"
                  >
                    Hidangan Siap Saji ({filteredRecipes.length} Menu)
                  </h2>
                  <span className="text-[14px] font-medium text-mint-muted">
                    Harga final per porsi
                  </span>
                </div>

                <div
                  key={activeCategory}
                  className="dash-fade grid grid-cols-1 gap-4 md:grid-cols-2"
                >
                  {filteredRecipes.map((recipe) => {
                    const isVegetable = recipe.kategori === "Sayur";
                    return (
                      <article
                        key={recipe.id}
                        className="flex flex-col gap-4 rounded-tl-[8px] rounded-tr-[40px] rounded-br-[40px] rounded-bl-[40px] border border-mint-outline bg-mint-card p-5 shadow-[var(--shadow-card-float)]"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded-full bg-mint-subtle px-2.5 py-1 text-[12px] font-semibold text-mint-ink">
                              {recipe.kategori}
                            </span>
                            {recipe.prioritasAntiLimbah && (
                              <span className="rounded-full bg-spring-mint px-2.5 py-1 text-[12px] font-bold text-mint-ink">
                                Anti-Limbah · Bahan Segar
                              </span>
                            )}
                          </div>
                          <span className="shrink-0 font-display text-[20px] font-bold tabular-nums text-mint-ink">
                            {formatRupiah(recipe.hargaJualSaatIni)}
                          </span>
                        </div>

                        <div className="flex flex-1 flex-col gap-1.5">
                          <h3 className="font-display text-[18px] font-bold leading-snug text-mint-ink">
                            {recipe.nama}
                          </h3>
                          <p className="text-[14px] leading-relaxed text-mint-muted">
                            {recipe.deskripsiPublik}
                          </p>
                        </div>

                        <div className="flex items-center justify-between border-t border-mint-outline pt-3 text-[13px] text-mint-muted">
                          <span>
                            Tersedia{" "}
                            <strong className="font-semibold tabular-nums text-mint-ink">
                              {recipe.porsiTarget} porsi
                            </strong>{" "}
                            hari ini
                          </span>
                          {isVegetable ? (
                            <Leaf
                              size={16}
                              weight="bold"
                              aria-hidden="true"
                              className="text-mint-ink"
                            />
                          ) : (
                            <ForkKnife
                              size={16}
                              weight="bold"
                              aria-hidden="true"
                              className="text-mint-ink"
                            />
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>

              {/* RIGHT COLUMN (4/12): Sticky WhatsApp & Story Broadcast Panel */}
              <aside
                aria-labelledby="pratinjau-wa-heading"
                className="lp-reveal lg:sticky lg:top-6 lg:col-span-4"
                style={{ animationDelay: "210ms" }}
              >
                <article className="flex flex-col gap-4 rounded-tl-[8px] rounded-tr-[40px] rounded-br-[40px] rounded-bl-[40px] border border-mint-outline bg-mint-card p-5 shadow-[var(--shadow-card-float)] sm:p-6">
                  <header className="flex flex-col gap-1">
                    <h2
                      id="pratinjau-wa-heading"
                      className="font-display text-[20px] font-bold text-mint-ink"
                    >
                      Siap Kirim ke WhatsApp &amp; Story
                    </h2>
                    <p className="text-[13px] font-medium text-mint-muted">
                      Teks otomatis mengikuti menu &amp; harga final yang
                      disetujui pemilik.
                    </p>
                  </header>

                  <pre className="whitespace-pre-line rounded-[18px] border border-mint-outline bg-mint-subtle p-4 font-body text-[13px] leading-relaxed text-mint-ink">
                    {whatsappText}
                  </pre>

                  <div className="flex flex-col gap-2.5">
                    <a
                      href={waShareUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[28px] bg-mint-ink px-5 py-3 text-[14px] font-semibold text-mint-on-dark transition-[background-color,transform] duration-150 hover:-translate-y-0.5 hover:bg-mint-ink-hover active:translate-y-0 active:scale-[0.985] motion-reduce:transform-none motion-reduce:transition-none"
                    >
                      <WhatsappLogo
                        size={18}
                        weight="bold"
                        aria-hidden="true"
                      />
                      <span>Bagikan ke WhatsApp</span>
                    </a>

                    <button
                      type="button"
                      onClick={handleCopyWhatsApp}
                      aria-live="polite"
                      className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[36px] border border-mint-ink bg-spring-mint px-5 py-3 text-[14px] font-semibold text-mint-ink transition-[background-color,transform] duration-150 hover:-translate-y-0.5 hover:bg-spring-mint-hover active:translate-y-0 active:scale-[0.985] motion-reduce:transform-none motion-reduce:transition-none"
                    >
                      {copied ? (
                        <>
                          <Check
                            size={18}
                            weight="bold"
                            aria-hidden="true"
                            className="dash-pop"
                          />
                          <span>Teks Siaran Disalin!</span>
                        </>
                      ) : (
                        <>
                          <Copy size={18} weight="bold" aria-hidden="true" />
                          <span>Salin Teks Siaran WA</span>
                        </>
                      )}
                    </button>

                    {isOwner &&
                      publishedKonten?.kontenId &&
                      !publishedKonten.terbitConfirmed && (
                        <button
                          type="button"
                          disabled={terbitBusy}
                          onClick={() => void handleMarkTerbit()}
                          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[28px] border border-mint-outline bg-mint-card px-4 py-2 text-[13px] font-semibold text-mint-ink hover:bg-mint-subtle disabled:opacity-60"
                        >
                          <CheckCircle size={16} weight="bold" aria-hidden="true" />
                          <span>
                            {terbitBusy
                              ? "Menyimpan..."
                              : "Konfirmasi Sudah Terbit di WA/Story"}
                          </span>
                        </button>
                      )}

                    {terbitNotice && (
                      <p role="status" className="text-center text-[12px] font-semibold text-mint-ink">
                        {terbitNotice}
                      </p>
                    )}
                  </div>
                </article>
              </aside>
            </div>
          )}
        </main>

        {/* 4. Minimal Footer */}
        <footer className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[13px] font-medium text-mint-muted">
          <span>SIAMU · Menu Publik Harian Anti-Limbah</span>
          <span>Disusun harian dari stok segar {warungProfile.nama}</span>
        </footer>
      </div>
    </div>
  );
}
