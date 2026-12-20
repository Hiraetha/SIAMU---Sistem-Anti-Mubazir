import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  Check,
  CheckCircle,
  Copy,
  MapPin,
  SlidersHorizontal,
  WhatsappLogo,
} from "@phosphor-icons/react";
import { useWarung } from "../context/WarungContext";
import { WARUNG_PROFILE, formatRupiah } from "../data/warungSeed";
import { BrandLogo } from "../components/BrandLogo";
import { Footer } from "../components/Footer";

export function PublicMenuPage() {
  const { recipes, publishGate } = useWarung();
  const [copied, setCopied] = useState(false);

  const publishedRecipes = useMemo(
    () => recipes.filter((r) => publishGate.selectedRecipeIds.includes(r.id)),
    [recipes, publishGate.selectedRecipeIds]
  );

  const whatsappText = useMemo(() => {
    const header = `${publishGate.judulPromo || "Menu Spesial Anti-Limbah Hari Ini"} - ${WARUNG_PROFILE.nama}`;
    const lines = publishedRecipes.map(
      (r, index) =>
        `${index + 1}. ${r.nama} (${formatRupiah(r.hargaJualSaatIni)}) - ${r.deskripsiPublik}`
    );
    const footer = `\nLokasi: ${WARUNG_PROFILE.alamat}\nBuka: ${WARUNG_PROFILE.jamBuka}\nDisusun harian lewat SIAMU tanpa limbah bahan segar.`;
    return `${header}\n\n${lines.join("\n")}\n${footer}`;
  }, [publishGate.judulPromo, publishedRecipes]);

  const waShareUrl = useMemo(
    () => `https://wa.me/?text=${encodeURIComponent(whatsappText)}`,
    [whatsappText]
  );

  const handleCopyWhatsApp = async () => {
    try {
      await navigator.clipboard.writeText(whatsappText);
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
    window.setTimeout(() => setCopied(false), 2400);
  };

  return (
    <div className="min-h-[100dvh] bg-canvas text-ink flex flex-col">
      {/* Public Header Band (Pandan Green) */}
      <header className="bg-brand text-white">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link to="/" aria-label="Kembali ke Beranda SIAMU">
              <BrandLogo inverted />
            </Link>
            <Link
              to="/dashboard?tab=gerbang"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3 text-xs font-semibold text-white hover:bg-white/20 transition-colors"
            >
              <ArrowLeft size={14} weight="bold" aria-hidden="true" />
              <span>Buka Dashboard Demo</span>
            </Link>
          </div>

          <div className="mt-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white">
                <CheckCircle size={14} weight="fill" aria-hidden="true" />
                <span>
                  {publishGate.status === "disetujui"
                    ? `Disetujui Pemilik · ${publishGate.waktuPublikasi ?? "Hari ini"}`
                    : "Draf Belum Dipublikasikan"}
                </span>
              </span>
              <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
                {publishGate.judulPromo || "Menu Spesial Anti-Limbah Hari Ini"}
              </h1>
              <p className="mt-1.5 text-sm font-semibold text-white/95">
                {WARUNG_PROFILE.nama}
              </p>
              <p className="mt-0.5 inline-flex items-center gap-1.5 text-xs text-white/80">
                <MapPin size={14} weight="bold" aria-hidden="true" />
                <span>
                  {WARUNG_PROFILE.alamat} · {WARUNG_PROFILE.jamBuka}
                </span>
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                disabled={publishedRecipes.length === 0}
                onClick={handleCopyWhatsApp}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-white px-4 text-sm font-bold text-brand hover:bg-brand-soft disabled:opacity-50 transition-colors"
              >
                {copied ? (
                  <>
                    <Check size={17} weight="bold" aria-hidden="true" />
                    <span>Tersalin!</span>
                  </>
                ) : (
                  <>
                    <Copy size={17} weight="bold" aria-hidden="true" />
                    <span>Salin Teks WA</span>
                  </>
                )}
              </button>

              <a
                href={waShareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-culinary px-4 text-sm font-bold text-white hover:bg-orange-700 transition-colors"
              >
                <WhatsappLogo size={18} weight="bold" aria-hidden="true" />
                <span>Bagikan ke WhatsApp</span>
              </a>
            </div>
          </div>
        </div>
      </header>

      <main
        id="konten-utama"
        className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-8"
      >
        {publishedRecipes.length === 0 ? (
          <div className="rounded-xl border border-hairline bg-surface p-10 text-center">
            <h2 className="text-xl font-bold text-ink">
              Belum ada menu yang dipilih untuk publikasi hari ini
            </h2>
            <p className="mt-1.5 text-sm text-muted">
              Pilih menu di Gerbang 3 Dashboard SIAMU untuk menayangkannya di
              halaman publik ini.
            </p>
            <Link
              to="/dashboard?tab=gerbang"
              className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover"
            >
              <SlidersHorizontal size={16} weight="bold" aria-hidden="true" />
              <span>Atur di Gerbang 3 Dashboard</span>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Daftar Menu */}
            <section
              aria-labelledby="daftar-menu-heading"
              className="lg:col-span-8"
            >
              <div className="flex items-center justify-between gap-3">
                <h2
                  id="daftar-menu-heading"
                  className="text-xl font-bold text-ink"
                >
                  Hidangan Siap Saji ({publishedRecipes.length} Menu)
                </h2>
                <Link
                  to="/dashboard?tab=gerbang"
                  className="text-xs font-semibold text-brand underline underline-offset-4"
                >
                  Ubah di Gerbang 3
                </Link>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {publishedRecipes.map((recipe) => (
                  <article
                    key={recipe.id}
                    className="flex flex-col justify-between rounded-xl border border-hairline bg-surface p-5 shadow-xs"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap gap-1.5">
                          <span className="rounded-full bg-subtle px-2.5 py-0.5 text-xs font-semibold text-muted">
                            {recipe.kategori}
                          </span>
                          {recipe.prioritasAntiLimbah && (
                            <span className="rounded-full bg-culinary-soft px-2.5 py-0.5 text-xs font-semibold text-culinary">
                              Anti-Limbah · Bahan Segar
                            </span>
                          )}
                        </div>
                        <span className="font-mono text-lg font-bold text-brand tabular-nums whitespace-nowrap">
                          {formatRupiah(recipe.hargaJualSaatIni)}
                        </span>
                      </div>

                      <h3 className="mt-2.5 text-lg font-bold text-ink">
                        {recipe.nama}
                      </h3>
                      <p className="mt-1 text-sm leading-relaxed text-muted">
                        {recipe.deskripsiPublik}
                      </p>
                    </div>

                    <p className="mt-4 border-t border-hairline pt-2.5 text-xs text-muted">
                      Tersedia <strong className="text-ink">{recipe.porsiTarget} porsi</strong>{" "}
                      hari ini
                    </p>
                  </article>
                ))}
              </div>
            </section>

            {/* Preview Teks Siaran WhatsApp */}
            <aside
              aria-labelledby="pratinjau-wa-heading"
              className="lg:col-span-4"
            >
              <div className="sticky top-6 rounded-xl border border-hairline bg-surface p-5 shadow-xs">
                <h2
                  id="pratinjau-wa-heading"
                  className="text-base font-bold text-ink"
                >
                  Siap Kirim ke WhatsApp &amp; Story
                </h2>
                <p className="mt-1 text-xs text-muted">
                  Teks otomatis mengikuti menu &amp; harga final yang disetujui
                  pemilik.
                </p>

                <pre className="mt-3 whitespace-pre-wrap rounded-lg border border-hairline bg-subtle p-3.5 font-sans text-xs leading-relaxed text-ink">
                  {whatsappText}
                </pre>

                <div className="mt-4 flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={handleCopyWhatsApp}
                    className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover transition-colors"
                  >
                    {copied ? "Tersalin ke Clipboard!" : "Salin Teks Siaran WA"}
                  </button>
                  <a
                    href={waShareUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg border border-hairline bg-surface px-4 text-xs font-semibold text-ink hover:bg-subtle transition-colors"
                  >
                    <WhatsappLogo size={16} weight="bold" aria-hidden="true" />
                    <span>Buka WhatsApp (wa.me)</span>
                  </a>
                </div>
              </div>
            </aside>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
