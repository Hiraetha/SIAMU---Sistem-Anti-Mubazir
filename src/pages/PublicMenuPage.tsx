import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Check,
  CheckCircle,
  Copy,
  MapPin,
  SlidersHorizontal,
  WhatsappLogo,
} from "@phosphor-icons/react";
import { useWarung } from "../context/WarungContext";
import { WARUNG_PROFILE, formatRupiah } from "../data/warungSeed";
import { Footer } from "../components/Footer";

export function PublicMenuPage() {
  const { recipes, publishGate } = useWarung();
  const [copied, setCopied] = useState(false);

  const publishedRecipes = useMemo(() => {
    return recipes.filter((r) => publishGate.selectedRecipeIds.includes(r.id));
  }, [recipes, publishGate.selectedRecipeIds]);

  const whatsappText = useMemo(() => {
    const header = `${publishGate.judulPromo || "Menu Spesial Anti-Limbah Hari Ini"} - ${WARUNG_PROFILE.nama}`;
    const lines = publishedRecipes.map(
      (r, index) =>
        `${index + 1}. ${r.nama} (${formatRupiah(r.hargaJualSaatIni)}) - ${r.deskripsiPublik}`
    );
    const footer = `\nLokasi: ${WARUNG_PROFILE.alamat}\nBuka: ${WARUNG_PROFILE.jamBuka}\nDisusun harian lewat SIAMU tanpa limbah bahan segar.`;
    return `${header}\n\n${lines.join("\n")}\n${footer}`;
  }, [publishGate.judulPromo, publishedRecipes]);

  const waShareUrl = useMemo(() => {
    return `https://wa.me/?text=${encodeURIComponent(whatsappText)}`;
  }, [whatsappText]);

  const handleCopyWhatsApp = async () => {
    try {
      await navigator.clipboard.writeText(whatsappText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2600);
    } catch {
      // Fallback copy via textarea for environments without Clipboard API permission
      const textarea = document.createElement("textarea");
      textarea.value = whatsappText;
      textarea.setAttribute("readonly", "true");
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2600);
    }
  };

  return (
    <div className="min-h-[calc(100dvh-64px)] bg-white text-black">
      {/* Public Menu Hero Band (Spring Mint) */}
      <section className="border-b border-hairline bg-canvas-mint">
        <div className="mx-auto grid max-w-[1200px] grid-cols-1 items-center gap-8 px-4 py-10 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-black bg-white px-3.5 py-1.5 text-xs font-semibold text-black">
              <CheckCircle
                size={15}
                weight="fill"
                aria-hidden="true"
                className="text-primary-ink"
              />
              <span>
                Status Gerbang 3:{" "}
                {publishGate.status === "disetujui"
                  ? `Disetujui Pemilik (${publishGate.waktuPublikasi ?? "Hari ini"})`
                  : "Draf Belum Dipublikasikan"}
              </span>
            </div>

            <h1 className="mt-4 font-display text-4xl font-bold leading-[1.08] tracking-[-0.5px] text-black sm:text-5xl">
              {publishGate.judulPromo || "Menu Spesial Anti-Limbah Hari Ini"}
            </h1>

            <p className="mt-3 text-base font-medium text-black">
              {WARUNG_PROFILE.nama}
            </p>
            <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-muted">
              <MapPin size={16} weight="bold" aria-hidden="true" />
              <span>
                {WARUNG_PROFILE.alamat} · {WARUNG_PROFILE.jamBuka}
              </span>
            </p>

            {/* Real working Copy WA & wa.me share actions */}
            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <button
                type="button"
                disabled={publishedRecipes.length === 0}
                onClick={handleCopyWhatsApp}
                className="btn-primary-pill w-full sm:w-auto"
              >
                {copied ? (
                  <>
                    <Check size={18} weight="bold" aria-hidden="true" />
                    <span>Teks WA Tersalin ke Clipboard</span>
                  </>
                ) : (
                  <>
                    <Copy size={18} weight="bold" aria-hidden="true" />
                    <span>Salin Teks WA</span>
                  </>
                )}
              </button>

              <a
                href={waShareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-mint-pill w-full sm:w-auto"
              >
                <WhatsappLogo size={19} weight="bold" aria-hidden="true" />
                <span>Bagikan ke WhatsApp (wa.me)</span>
              </a>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="overflow-hidden rounded-[24px] border border-black bg-white shadow-[0_14px_36px_rgba(0,26,14,0.08)]">
              <img
                src="/images/menu-spesial-warung.jpg"
                alt="Hidangan spesial harian Warung Makan Ibu Sari"
                width={1152}
                height={864}
                fetchPriority="high"
                className="block h-auto w-full object-cover aspect-[4/3]"
              />
            </div>
          </div>
        </div>
      </section>

      <main
        id="konten-utama"
        className="mx-auto max-w-[1200px] px-4 py-10 sm:px-6 lg:px-8"
      >
        {/* Empty State if owner unchecked all recipes in Gate 3 */}
        {publishedRecipes.length === 0 ? (
          <div className="rounded-3xl border border-hairline bg-surface-soft p-10 text-center">
            <h2 className="font-display text-2xl font-bold text-black">
              Belum ada menu yang dipilih untuk publikasi hari ini
            </h2>
            <p className="mt-2 text-sm text-muted">
              Pemilik belum mencentang menu di Gerbang 3. Buka Dashboard SIAMU
              untuk memilih hidangan yang ingin ditayangkan.
            </p>
            <Link
              to="/dashboard?tab=gerbang"
              className="btn-primary-pill mt-6"
            >
              <SlidersHorizontal size={18} weight="bold" aria-hidden="true" />
              <span>Atur di Gerbang 3 Dashboard</span>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Menu Cards */}
            <section
              aria-labelledby="daftar-menu-heading"
              className="lg:col-span-8"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2
                  id="daftar-menu-heading"
                  className="font-display text-3xl font-bold text-black"
                >
                  Daftar Hidangan Siap Saji ({publishedRecipes.length} Menu)
                </h2>
                <Link
                  to="/dashboard?tab=gerbang"
                  className="inline-flex min-h-[44px] items-center text-sm font-semibold text-primary-ink underline underline-offset-4"
                >
                  Ubah Kurasi di Gerbang 3
                </Link>
              </div>

              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {publishedRecipes.map((recipe) => (
                  <article
                    key={recipe.id}
                    className="card-asymmetric flex flex-col justify-between p-5"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="rounded-full bg-canvas-mint px-3 py-1 text-xs font-semibold text-primary-ink">
                          {recipe.kategori}
                        </span>
                        <span className="font-display text-2xl font-bold text-black tabular-nums">
                          {formatRupiah(recipe.hargaJualSaatIni)}
                        </span>
                      </div>

                      <h3 className="mt-3 font-display text-2xl font-bold text-black">
                        {recipe.nama}
                      </h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-muted">
                        {recipe.deskripsiPublik}
                      </p>
                    </div>

                    <div className="mt-4 border-t border-hairline pt-3 text-xs font-medium text-muted">
                      Tersedia {recipe.porsiTarget} porsi hari ini · Dimasak
                      dari bahan segar prioritas harian
                    </div>
                  </article>
                ))}
              </div>
            </section>

            {/* Live WhatsApp Broadcast Text Preview */}
            <aside
              aria-labelledby="pratinjau-wa-heading"
              className="lg:col-span-4"
            >
              <div className="sticky top-24 rounded-3xl border border-black bg-black p-6 text-white">
                <h2
                  id="pratinjau-wa-heading"
                  className="font-display text-2xl font-bold text-white"
                >
                  Format Siaran WhatsApp
                </h2>
                <p className="mt-1 text-xs text-white/75">
                  Teks di bawah ini otomatis menyesuaikan daftar menu dan harga
                  yang disetujui pemilik.
                </p>

                <pre className="mt-4 whitespace-pre-wrap rounded-2xl bg-[#121714] p-4 font-sans text-xs leading-relaxed text-white/95 border border-white/15">
                  {whatsappText}
                </pre>

                <div className="mt-4 flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={handleCopyWhatsApp}
                    className="btn-mint-pill w-full"
                  >
                    {copied ? "Tersalin!" : "Salin Teks Siaran WA"}
                  </button>
                  <a
                    href={waShareUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] w-full items-center justify-center rounded-full border border-white/30 px-4 text-sm font-semibold text-white hover:bg-white/10"
                  >
                    Buka WhatsApp (wa.me)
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
