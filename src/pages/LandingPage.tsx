import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from "motion/react";
import {
  Calculator,
  CaretRight,
  CheckCircle,
  Pause,
  Play,
  Receipt,
  Scales,
  ShieldCheck,
  Storefront,
  Tag,
  WhatsappLogo,
} from "@phosphor-icons/react";
import {
  INITIAL_INGREDIENTS,
  INITIAL_RECIPES,
  INITIAL_SUPPLIERS,
  calculateMarginPercent,
  calculateSupplierTotal,
  formatRupiah,
} from "../data/warungSeed";
import { Footer } from "../components/Footer";

const TICKER_ITEMS = [
  "Dada Ayam 3,2 kg (sisa 1 hari) diprioritaskan ke Ayam Suwir Kemangi",
  "Tempe 14 papan (sisa 1 hari) diolah ke Oseng Tempe Cabai Hijau",
  "HPP Ayam Suwir Kemangi: Rp 9.450 (Margin 40,9%)",
  "Perbandingan 3 supplier: Agen Sembako Barokah hemat Rp 19.700",
  "Gerbang 1 HITL: PO Supplier terkunci sampai pemilik setuju",
  "Gerbang 2 HITL: Perubahan harga jual butuh ACC pemilik per menu",
  "Gerbang 3 HITL: Publikasi Menu WA dan Story wajib review pemilik",
];

const SHOWCASE_RECIPE_IDS = ["rec-01", "rec-02", "rec-05"];

export function LandingPage() {
  const prefersReducedMotion = useReducedMotion();
  const [tickerPaused, setTickerPaused] = useState(false);
  const [notaTab, setNotaTab] = useState<"kritis" | "nota">("kritis");
  const [selectedRecipeId, setSelectedRecipeId] = useState("rec-01");

  // Parallax scroll refs (hardware-accelerated transform only, no React state scroll listeners)
  const heroRef = useRef<HTMLElement>(null);
  const workflowRef = useRef<HTMLElement>(null);
  const hppRef = useRef<HTMLElement>(null);
  const gatesRef = useRef<HTMLElement>(null);

  const { scrollYProgress: heroScroll } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });
  const heroPhotoY = useTransform(
    heroScroll,
    [0, 1],
    prefersReducedMotion ? [0, 0] : [0, 42]
  );
  const heroBadgeY = useTransform(
    heroScroll,
    [0, 1],
    prefersReducedMotion ? [0, 0] : [0, -22]
  );

  const { scrollYProgress: workflowScroll } = useScroll({
    target: workflowRef,
    offset: ["start end", "end start"],
  });
  const dishPhotoY = useTransform(
    workflowScroll,
    [0, 1],
    prefersReducedMotion ? [0, 0] : [36, -36]
  );
  const floatCardY = useTransform(
    workflowScroll,
    [0, 1],
    prefersReducedMotion ? [0, 0] : [-24, 40]
  );

  const { scrollYProgress: hppScroll } = useScroll({
    target: hppRef,
    offset: ["start end", "end start"],
  });
  const hppLeftY = useTransform(
    hppScroll,
    [0, 1],
    prefersReducedMotion ? [0, 0] : [26, -20]
  );
  const hppRightY = useTransform(
    hppScroll,
    [0, 1],
    prefersReducedMotion ? [0, 0] : [48, -32]
  );

  const { scrollYProgress: gatesScroll } = useScroll({
    target: gatesRef,
    offset: ["start end", "end start"],
  });
  const gatesCardsY = useTransform(
    gatesScroll,
    [0, 1],
    prefersReducedMotion ? [0, 0] : [28, -28]
  );

  const criticalIngredients = INITIAL_INGREDIENTS.filter(
    (item) => item.statusKedaluwarsa === "kritis"
  ).slice(0, 4);

  const notaItems = INITIAL_INGREDIENTS.filter(
    (item) => item.sumberInput === "Scan Nota"
  ).slice(0, 4);

  const activeRecipe =
    INITIAL_RECIPES.find((r) => r.id === selectedRecipeId) ?? INITIAL_RECIPES[0];

  const supplierComparisons = INITIAL_SUPPLIERS.map((sup) => ({
    supplier: sup,
    summary: calculateSupplierTotal(sup),
  })).sort((a, b) => a.summary.total - b.summary.total);

  const cheapestTotal = supplierComparisons[0].summary.total;
  const highestTotal =
    supplierComparisons[supplierComparisons.length - 1].summary.total;

  return (
    <div className="overflow-x-clip bg-white text-black">
      <main id="konten-utama">
        {/* BAND 1: ABOVE-THE-FOLD HERO (Spring-Mint Band, fits 4 PRD elements cleanly in 1280x720 & 1440x900) */}
        <section
          ref={heroRef}
          className="relative bg-canvas-mint border-b border-hairline"
        >
          <div className="mx-auto flex min-h-[calc(100dvh-64px)] max-w-[1200px] flex-col justify-center gap-6 px-4 py-7 sm:px-6 lg:gap-7 lg:px-8 lg:py-8">
            <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12 lg:gap-8">
              {/* Left: Elemen 1 (Headline + 1 sentence value prop) & Elemen 3-4 (Primary + Secondary CTA) */}
              <div className="lg:col-span-7 flex flex-col items-start gap-4 lg:gap-5">
                <h1 className="font-display text-5xl font-bold leading-[1.03] tracking-[-1px] text-black sm:text-6xl lg:text-[72px]">
                  SIAMU
                </h1>

                <p className="max-w-[44ch] text-lg font-normal leading-relaxed text-black sm:text-xl">
                  Agen AI Menu, HPP, dan Stok Anti-Limbah untuk Warung Makan
                  dengan Kendali Penuh Pemilik.
                </p>

                <div className="flex w-full flex-col gap-3 pt-1 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
                  <Link
                    to="/dashboard"
                    className="btn-primary-pill w-full text-center sm:w-auto sm:whitespace-nowrap"
                  >
                    <span>Masuk Demo Langsung (Tanpa Login)</span>
                  </Link>

                  <Link
                    to="/menu-hari-ini"
                    className="btn-outline-pill w-full whitespace-nowrap sm:w-auto"
                  >
                    <span>Lihat Contoh Menu Publik Hari Ini</span>
                  </Link>
                </div>
              </div>

              {/* Right: Hero Editorial Photography with scroll-driven parallax depth */}
              <div className="lg:col-span-5 relative">
                <motion.div
                  style={{ y: heroPhotoY }}
                  className="overflow-hidden rounded-[20px] border border-black bg-white shadow-[0_14px_36px_rgba(0,26,14,0.08)] will-change-transform"
                >
                  <img
                    src="/images/hero-warung-prep.jpg"
                    alt="Bahan segar dapur warung makan: tempe, tahu, bayam, cabai merah, bawang, telur, timbangan digital, dan nota belanja pasar"
                    width={1344}
                    height={756}
                    fetchPriority="high"
                    className="block h-auto w-full object-cover aspect-[16/10]"
                  />
                </motion.div>

                <motion.div
                  style={{ y: heroBadgeY }}
                  className="mt-3 sm:mt-0 sm:absolute sm:-bottom-4 sm:left-4 sm:right-4 flex items-center gap-2.5 rounded-2xl border border-black bg-white px-4 py-2.5 text-xs font-semibold text-black shadow-[0_8px_20px_rgba(0,26,14,0.08)] will-change-transform"
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full bg-primary border border-black shrink-0"
                    aria-hidden="true"
                  />
                  <span className="leading-snug sm:truncate">
                    Seed Siap Uji: Warung Ibu Sari · 18 bahan · 12 resep · 3
                    supplier
                  </span>
                </motion.div>
              </div>
            </div>

            {/* Elemen 2 (PRD): 3-Step Horizontal Flow visible inside first viewport */}
            <div className="pt-2 lg:pt-3">
              <ol
                aria-label="Tiga langkah kerja SIAMU"
                className="grid grid-cols-1 gap-3 md:grid-cols-3 lg:gap-4"
              >
                <li className="relative flex items-start gap-3.5 rounded-[20px] border border-black/15 bg-white p-4 shadow-[0_6px_18px_rgba(0,26,14,0.04)]">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-black text-primary">
                    <Receipt size={20} weight="bold" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-primary-ink">
                      Langkah 1
                    </p>
                    <h2 className="font-display text-lg font-bold leading-snug text-black">
                      Input Stok / Foto Nota
                    </h2>
                    <p className="mt-0.5 text-sm leading-snug text-muted">
                      Manual, unggah CSV, atau scan foto nota belanja
                    </p>
                  </div>
                  <CaretRight
                    size={18}
                    weight="bold"
                    aria-hidden="true"
                    className="hidden md:block absolute -right-3 top-1/2 -translate-y-1/2 z-10 rounded-full bg-canvas-mint text-black"
                  />
                </li>

                <li className="relative flex items-start gap-3.5 rounded-[20px] border border-black/15 bg-white p-4 shadow-[0_6px_18px_rgba(0,26,14,0.04)]">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-black text-primary">
                    <Calculator size={20} weight="bold" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-primary-ink">
                      Langkah 2
                    </p>
                    <h2 className="font-display text-lg font-bold leading-snug text-black">
                      Agen Susun Menu, Hitung HPP &amp; Bandingkan Supplier
                    </h2>
                    <p className="mt-0.5 text-sm leading-snug text-muted">
                      Kalkulasi deterministik, bukan tebakan LLM
                    </p>
                  </div>
                  <CaretRight
                    size={18}
                    weight="bold"
                    aria-hidden="true"
                    className="hidden md:block absolute -right-3 top-1/2 -translate-y-1/2 z-10 rounded-full bg-canvas-mint text-black"
                  />
                </li>

                <li className="flex items-start gap-3.5 rounded-[20px] border border-black bg-white p-4 shadow-[0_6px_18px_rgba(0,26,14,0.06)]">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-black border border-black">
                    <ShieldCheck size={20} weight="bold" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-primary-ink">
                      Langkah 3
                    </p>
                    <h2 className="font-display text-lg font-bold leading-snug text-black">
                      Pemilik Approve di 3 Gerbang HITL
                    </h2>
                    <p className="mt-0.5 text-sm leading-snug text-muted">
                      PO Supplier, Perubahan Harga Jual, &amp; Publikasi Menu
                      WA/Story
                    </p>
                  </div>
                </li>
              </ol>
            </div>
          </div>
        </section>

        {/* BAND 2: FULL-BLACK CONTINUOUS TICKER WITH PAUSE CONTROL (Jobright signature rhythm + R-39) */}
        <section
          aria-label="Aliran kerja operasional harian SIAMU"
          className="bg-black text-white border-y border-black"
        >
          <div className="mx-auto flex max-w-[1440px] items-center gap-3 px-4 py-3 sm:px-6">
            <button
              type="button"
              aria-pressed={tickerPaused}
              aria-label={
                tickerPaused
                  ? "Putar ulang pita informasi operasional"
                  : "Jeda pita informasi operasional"
              }
              onClick={() => setTickerPaused((prev) => !prev)}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border border-white/30 bg-white/10 px-3.5 text-xs font-semibold text-white hover:bg-white/20"
            >
              {tickerPaused ? (
                <>
                  <Play size={14} weight="fill" aria-hidden="true" />
                  <span>Putar</span>
                </>
              ) : (
                <>
                  <Pause size={14} weight="fill" aria-hidden="true" />
                  <span>Jeda</span>
                </>
              )}
            </button>

            <div className="relative flex-1 overflow-hidden">
              <div
                className={`siamu-marquee-track items-center gap-8 ${
                  tickerPaused ? "is-paused" : ""
                }`}
              >
                {[...TICKER_ITEMS, ...TICKER_ITEMS].map((text, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-3 whitespace-nowrap text-sm font-medium text-white"
                  >
                    <span
                      className="h-2 w-2 rounded-full bg-primary shrink-0"
                      aria-hidden="true"
                    />
                    <span>{text}</span>
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* BAND 3: PARALLAX DUAL-LAYER SHOWCASE (White Canvas) */}
        <section
          id="alur-kerja"
          ref={workflowRef}
          className="bg-white py-16 md:py-24"
        >
          <div className="mx-auto grid max-w-[1200px] grid-cols-1 items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8">
            {/* Left: Parallax layered photo + interactive 40px asymmetric card */}
            <div className="lg:col-span-6 relative">
              <motion.div
                style={{ y: dishPhotoY }}
                className="overflow-hidden rounded-[24px] border border-hairline will-change-transform"
              >
                <img
                  src="/images/menu-spesial-warung.jpg"
                  alt="Hidangan warung makan anti-limbah: Ayam Suwir Kemangi, Oseng Tempe Cabai Hijau, Telur Balado, dan Tumis Kangkung"
                  width={1152}
                  height={864}
                  loading="lazy"
                  className="block h-auto w-full object-cover aspect-[4/3]"
                />
              </motion.div>

              <motion.div
                style={{ y: floatCardY }}
                className="card-asymmetric relative z-10 -mt-12 mx-2 p-5 sm:mx-6 sm:p-6 will-change-transform"
              >
                <div
                  role="tablist"
                  aria-label="Pratinjau data dapur"
                  className="flex flex-wrap gap-2 border-b border-hairline pb-3"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={notaTab === "kritis"}
                    onClick={() => setNotaTab("kritis")}
                    className={`min-h-[44px] rounded-full px-4 text-sm font-semibold transition-colors ${
                      notaTab === "kritis"
                        ? "bg-black text-white"
                        : "bg-surface-soft text-black hover:bg-canvas-mint"
                    }`}
                  >
                    Bahan Kritis (&lt;= 24 Jam)
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={notaTab === "nota"}
                    onClick={() => setNotaTab("nota")}
                    className={`min-h-[44px] rounded-full px-4 text-sm font-semibold transition-colors ${
                      notaTab === "nota"
                        ? "bg-black text-white"
                        : "bg-surface-soft text-black hover:bg-canvas-mint"
                    }`}
                  >
                    Hasil Scan Nota Pagi
                  </button>
                </div>

                <ul className="mt-4 divide-y divide-hairline">
                  {(notaTab === "kritis" ? criticalIngredients : notaItems).map(
                    (item) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between gap-3 py-2.5 text-sm"
                      >
                        <div>
                          <p className="font-semibold text-black">
                            {item.nama}
                          </p>
                          <p className="text-xs text-muted">
                            {item.stok} {item.satuan} · Sumber:{" "}
                            {item.sumberInput}
                          </p>
                        </div>
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap ${
                            item.statusKedaluwarsa === "kritis"
                              ? "bg-[#fdecec] text-danger-ink"
                              : "bg-canvas-mint text-primary-ink"
                          }`}
                        >
                          Sisa {item.sisaHari} hari
                        </span>
                      </li>
                    )
                  )}
                </ul>
              </motion.div>
            </div>

            {/* Right: Narrative explanation */}
            <div className="lg:col-span-6 flex flex-col items-start gap-5">
              <h2 className="font-display text-4xl font-bold leading-[1.12] tracking-[-0.5px] text-black sm:text-5xl">
                Bahan hampir kedaluwarsa langsung jadi prioritas menu hari ini
              </h2>
              <p className="max-w-[54ch] text-lg font-light leading-relaxed text-muted">
                Pemilik cukup foto nota pasar, unggah file CSV, atau ubah stok
                manual. SIAMU memetakan bahan yang tersisa 1 hingga 2 hari ke
                daftar resep warung sebelum menyarankan belanja baru.
              </p>

              <ul className="flex flex-col gap-3 text-base text-black">
                <li className="flex items-start gap-3">
                  <CheckCircle
                    size={22}
                    weight="fill"
                    aria-hidden="true"
                    className="mt-0.5 shrink-0 text-primary-ink"
                  />
                  <span>
                    5 bahan kritis di Warung Makan Ibu Sari langsung terpetakan
                    ke 4 menu spesial harian.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <CheckCircle
                    size={22}
                    weight="fill"
                    aria-hidden="true"
                    className="mt-0.5 shrink-0 text-primary-ink"
                  />
                  <span>
                    Stok menipis terdeteksi otomatis dan disusun menjadi draf PO
                    tanpa langsung memesan.
                  </span>
                </li>
              </ul>

              <div className="pt-2">
                <Link to="/dashboard?tab=stok" className="btn-primary-pill">
                  <span>Coba Input Stok &amp; Scan Nota</span>
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* BAND 4: FULL-WIDTH INTERACTIVE HPP & 3-SUPPLIER COMPARATOR (Spring-Mint Canvas, RHYTHM 3) */}
        <section
          id="kalkulasi-hpp"
          ref={hppRef}
          className="bg-canvas-mint py-16 md:py-24 border-y border-hairline"
        >
          <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
            <div className="max-w-[68ch]">
              <h2 className="font-display text-4xl font-bold leading-[1.12] tracking-[-0.5px] text-black sm:text-5xl">
                Hitungan HPP deterministik dan perbandingan 3 supplier secara
                transparan
              </h2>
              <p className="mt-4 text-lg font-light leading-relaxed text-black/80">
                Bukan perkiraan kasar. Setiap biaya bahan, alokasi gas, margin
                porsi, dan ongkos kirim supplier dihitung dengan rumus pasti
                dari data stok warung.
              </p>
            </div>

            {/* Interactive recipe switcher */}
            <div
              role="tablist"
              aria-label="Pilih resep untuk melihat rincian HPP"
              className="mt-8 flex flex-wrap gap-2.5"
            >
              {SHOWCASE_RECIPE_IDS.map((id) => {
                const recipe = INITIAL_RECIPES.find((r) => r.id === id);
                if (!recipe) return null;
                const active = recipe.id === activeRecipe.id;
                return (
                  <button
                    key={recipe.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelectedRecipeId(recipe.id)}
                    className={`min-h-[44px] rounded-full border px-5 text-sm font-semibold transition-colors ${
                      active
                        ? "border-black bg-black text-white"
                        : "border-black/25 bg-white text-black hover:border-black"
                    }`}
                  >
                    {recipe.nama}
                  </button>
                );
              })}
            </div>

            <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
              {/* Left asymmetric 40px card: Deterministic HPP breakdown */}
              <motion.div
                style={{ y: hppLeftY }}
                className="card-asymmetric p-6 sm:p-8 lg:col-span-7 will-change-transform"
              >
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-hairline pb-5">
                  <div>
                    <p className="text-xs font-semibold text-primary-ink">
                      Kalkulasi HPP per Porsi (Data Seed)
                    </p>
                    <h3 className="mt-1 font-display text-3xl font-bold text-black">
                      {activeRecipe.nama}
                    </h3>
                  </div>
                  <div className="flex h-16 w-16 flex-col items-center justify-center rounded-full border-2 border-black bg-canvas-mint text-center">
                    <span className="font-display text-lg font-bold leading-none text-black">
                      {calculateMarginPercent(
                        activeRecipe.hppPerPorsi,
                        activeRecipe.hargaJualSaatIni
                      )}
                      %
                    </span>
                    <span className="text-[11px] font-semibold text-primary-ink">
                      Margin
                    </span>
                  </div>
                </div>

                <dl className="mt-5 divide-y divide-hairline">
                  {activeRecipe.rincianHpp.map((row) => (
                    <div
                      key={row.bahan}
                      className="flex items-center justify-between gap-4 py-3 text-sm"
                    >
                      <div>
                        <dt className="font-semibold text-black">{row.bahan}</dt>
                        <dd className="text-xs text-muted">{row.takaran}</dd>
                      </div>
                      <dd className="font-semibold text-black tabular-nums">
                        {formatRupiah(row.biaya)}
                      </dd>
                    </div>
                  ))}
                </dl>

                <div className="mt-5 grid grid-cols-2 gap-4 rounded-2xl bg-surface-soft p-4">
                  <div>
                    <p className="text-xs font-medium text-muted">
                      Total HPP Deterministik
                    </p>
                    <p className="font-display text-2xl font-bold text-black tabular-nums">
                      {formatRupiah(activeRecipe.hppPerPorsi)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-muted">
                      Harga Jual Saat Ini
                    </p>
                    <p className="font-display text-2xl font-bold text-primary-ink tabular-nums">
                      {formatRupiah(activeRecipe.hargaJualSaatIni)}
                    </p>
                  </div>
                </div>
              </motion.div>

              {/* Right opposing asymmetric 40px card: 3-Supplier comparator */}
              <motion.div
                style={{ y: hppRightY }}
                className="card-asymmetric-alt p-6 sm:p-8 lg:col-span-5 will-change-transform"
              >
                <div className="flex items-center gap-3 border-b border-hairline pb-4">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-black text-primary">
                    <Scales size={20} weight="bold" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-primary-ink">
                      Restok 4 Bahan Menipis
                    </p>
                    <h3 className="font-display text-2xl font-bold text-black">
                      Perbandingan 3 Supplier
                    </h3>
                  </div>
                </div>

                <ul className="mt-5 flex flex-col gap-4">
                  {supplierComparisons.map(({ supplier, summary }, index) => {
                    const isBest = index === 0;
                    const diffFromBest = summary.total - cheapestTotal;
                    const barWidth = Math.round(
                      (summary.total / highestTotal) * 100
                    );

                    return (
                      <li
                        key={supplier.id}
                        className={`rounded-2xl border p-4 ${
                          isBest
                            ? "border-black bg-canvas-mint/60"
                            : "border-hairline bg-white"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-semibold text-sm text-black">
                              {supplier.nama}
                            </p>
                            <p className="text-xs text-muted">
                              Antar {supplier.jamAntar} · Ongkir{" "}
                              {summary.ongkir === 0
                                ? "Gratis"
                                : formatRupiah(summary.ongkir)}
                            </p>
                          </div>
                          {isBest && (
                            <span className="rounded-full border border-black bg-primary px-2.5 py-0.5 text-xs font-semibold text-black whitespace-nowrap">
                              Termurah
                            </span>
                          )}
                        </div>

                        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-surface-soft">
                          <div
                            className={`h-full rounded-full ${
                              isBest ? "bg-black" : "bg-muted/60"
                            }`}
                            style={{ width: `${barWidth}%` }}
                          />
                        </div>

                        <div className="mt-2 flex items-center justify-between text-xs font-semibold">
                          <span className="text-black tabular-nums text-sm">
                            {formatRupiah(summary.total)}
                          </span>
                          <span className="text-muted">
                            {isBest
                              ? `Hemat ${formatRupiah(
                                  highestTotal - cheapestTotal
                                )} dari termahal`
                              : `+${formatRupiah(diffFromBest)} lebih tinggi`}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </motion.div>
            </div>
          </div>
        </section>

        {/* BAND 5: STICKY MANIFESTO + SCROLLING PARALLAX 3 HITL GATES (Full-Black Band) */}
        <section
          id="gerbang-hitl"
          ref={gatesRef}
          className="bg-black py-16 text-white md:py-24"
        >
          <div className="mx-auto grid max-w-[1200px] grid-cols-1 gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8">
            <div className="lg:col-span-5 lg:sticky lg:top-28 lg:self-start">
              <h2 className="font-display text-4xl font-bold leading-[1.08] tracking-[-0.5px] text-white sm:text-5xl">
                AI menghitung. Pemilik yang memutuskan.
              </h2>
              <p className="mt-5 text-lg font-light leading-relaxed text-white/80">
                SIAMU tidak pernah memesan barang, menaikkan harga menu, atau
                mengumumkan menu harian secara sepihak. Ketiga tindakan penting
                tetap terkunci sampai pemilik menekan tombol setujui.
              </p>
              <div className="mt-8">
                <Link
                  to="/dashboard?tab=gerbang"
                  className="btn-mint-pill w-full sm:w-auto"
                >
                  <span>Uji 3 Gerbang Approval di Demo</span>
                </Link>
              </div>
            </div>

            <motion.div
              style={{ y: gatesCardsY }}
              className="lg:col-span-7 flex flex-col gap-6 will-change-transform"
            >
              <article className="rounded-[32px] rounded-tl-none border border-white/20 bg-[#111513] p-6 sm:p-8">
                <div className="flex items-center justify-between gap-4">
                  <span className="inline-flex items-center gap-2 text-sm font-semibold text-primary">
                    <Storefront size={20} weight="bold" aria-hidden="true" />
                    <span>Gerbang 1: PO Supplier</span>
                  </span>
                  <span className="rounded-full border border-white/25 px-3 py-1 text-xs font-semibold text-white">
                    Wajib ACC Pemilik
                  </span>
                </div>
                <h3 className="mt-3 font-display text-2xl font-bold text-white sm:text-3xl">
                  Belanja bahan menipis hanya dikirim setelah pemasok dipilih
                </h3>
                <p className="mt-2 text-base font-light leading-relaxed text-white/80">
                  Pemilik membandingkan total harga plus ongkir dari 3 supplier
                  lokal, menambahkan catatan pengiriman, lalu menyetujui atau
                  menunda PO secara langsung.
                </p>
              </article>

              <article className="rounded-[32px] rounded-tr-none border border-white/20 bg-[#111513] p-6 sm:p-8">
                <div className="flex items-center justify-between gap-4">
                  <span className="inline-flex items-center gap-2 text-sm font-semibold text-primary">
                    <Tag size={20} weight="bold" aria-hidden="true" />
                    <span>Gerbang 2: Perubahan Harga Jual</span>
                  </span>
                  <span className="rounded-full border border-white/25 px-3 py-1 text-xs font-semibold text-white">
                    Wajib ACC Pemilik
                  </span>
                </div>
                <h3 className="mt-3 font-display text-2xl font-bold text-white sm:text-3xl">
                  Kenaikan harga bahan terlihat dampaknya sebelum harga diubah
                </h3>
                <p className="mt-2 text-base font-light leading-relaxed text-white/80">
                  Saat cabai merah atau telur naik di nota belanja, SIAMU
                  menampilkan margin lama vs margin baru dan memberi kendali
                  penuh untuk menerima atau menolak revisi per menu.
                </p>
              </article>

              <article className="rounded-[32px] rounded-tl-none border border-primary/60 bg-[#111513] p-6 sm:p-8">
                <div className="flex items-center justify-between gap-4">
                  <span className="inline-flex items-center gap-2 text-sm font-semibold text-primary">
                    <WhatsappLogo size={20} weight="bold" aria-hidden="true" />
                    <span>Gerbang 3: Publikasi Menu WA / Story</span>
                  </span>
                  <span className="rounded-full bg-primary px-3 py-1 text-xs font-semibold text-black">
                    Terhubung ke Menu Publik
                  </span>
                </div>
                <h3 className="mt-3 font-display text-2xl font-bold text-white sm:text-3xl">
                  Menu spesial anti-limbah tayang ke pelanggan dalam satu klik
                </h3>
                <p className="mt-2 text-base font-light leading-relaxed text-white/80">
                  Setelah pemilik memilih daftar menu hari ini dan menyetujui
                  publikasi, halaman publik langsung terbarui lengkap dengan
                  salinan pesan WhatsApp siap sebar.
                </p>
              </article>
            </motion.div>
          </div>
        </section>

        {/* BAND 6: CLOSING SIGNATURE CTA BAND (Mint Canvas + Signature Spring-Mint Pill) */}
        <section className="bg-canvas-mint py-16 md:py-24">
          <div className="mx-auto flex max-w-[1200px] flex-col items-start justify-between gap-8 px-4 sm:px-6 lg:flex-row lg:items-center lg:px-8">
            <div className="max-w-[54ch]">
              <h2 className="font-display text-4xl font-bold leading-[1.1] tracking-[-0.5px] text-black sm:text-5xl">
                Langsung uji demo Warung Makan Ibu Sari tanpa daftar akun
              </h2>
              <p className="mt-3 text-lg font-light text-black/80">
                Semua data seed 18 bahan, 12 resep HPP, 3 supplier, dan 3
                gerbang persetujuan sudah siap dipakai sekarang.
              </p>
            </div>

            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
              <Link
                to="/dashboard"
                className="btn-mint-pill w-full whitespace-nowrap sm:w-auto"
              >
                <span>Masuk Demo Langsung (Tanpa Login)</span>
              </Link>
              <Link
                to="/menu-hari-ini"
                className="btn-outline-pill w-full whitespace-nowrap sm:w-auto"
              >
                <span>Lihat Contoh Menu Publik Hari Ini</span>
              </Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
