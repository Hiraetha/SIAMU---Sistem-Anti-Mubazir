import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  ArrowDown,
  ArrowRight,
  Calculator,
  Receipt,
  ShieldCheck,
} from "@phosphor-icons/react";
import {
  PandaGrippingPaws,
  PandaPeekHead,
} from "../components/PandaCardMascot";

const SUBHEADLINE =
  "Agen AI Menu, HPP, dan Stok Anti-Limbah untuk Warung Makan dengan Kendali Penuh Pemilik.";

const STEPS = [
  {
    num: "01",
    title: "Input Stok / Foto Nota",
    desc: "Manual, unggah CSV, atau scan foto nota belanja",
    icon: Receipt,
  },
  {
    num: "02",
    title: "Agen Susun Menu, Hitung HPP & Bandingkan Supplier",
    desc: "Kalkulasi otomatis akurat, bukan sekadar tebakan AI",
    icon: Calculator,
  },
  {
    num: "03",
    title: "Pemilik Setujui di 3 Gerbang Approval",
    desc: "PO Supplier, Perubahan Harga Jual, & Publikasi Menu WA/Story",
    icon: ShieldCheck,
  },
] as const;

export function LandingPage() {
  const { isAuthenticated } = useAuth();
  return (
    <div className="min-h-[100dvh] lg:h-[100dvh] lg:overflow-hidden bg-mint-canvas text-mint-ink font-body antialiased selection:bg-spring-mint selection:text-mint-ink flex flex-col justify-center">
      <main
        id="konten-utama"
        className="mx-auto flex w-full max-w-[1200px] flex-col items-center justify-center gap-8 px-5 py-8 sm:gap-10 sm:px-6 md:px-8 lg:gap-11 lg:py-8"
      >
        {/* Elemen 1: Judul & 1 Kalimat Nilai Utama */}
        <header className="flex flex-col items-center gap-4 text-center">
          <div className="inline-flex items-center justify-center gap-3.5 sm:gap-4">
            <img
              src="/icons/logo-256.png"
              alt="Logo SIAMU"
              width={56}
              height={56}
              fetchPriority="high"
              decoding="async"
              className="lp-logo h-12 w-12 shrink-0 object-contain drop-shadow-[0_2px_8px_rgba(0,0,0,0.08)] sm:h-14 sm:w-14"
            />
            <h1
              className="lp-reveal font-display text-[clamp(2.5rem,5vw,4rem)] font-bold leading-[1.08] tracking-[-0.02em] text-mint-ink"
              style={{ animationDelay: "40ms" }}
            >
              SIAMU-WEB
            </h1>
          </div>

          <p
            className="lp-reveal max-w-[680px] text-pretty font-body text-base font-light leading-[1.6] text-mint-ink sm:text-[18px]"
            style={{ animationDelay: "110ms" }}
          >
            {SUBHEADLINE}
          </p>
        </header>

        {/* Elemen 2: Ringkasan 3 Langkah Visual (1 -> 2 -> 3) */}
        <section aria-label="Alur kerja SIAMU" className="w-full pt-2 md:pt-8">
          <ol className="grid grid-cols-1 gap-7 md:grid-cols-3 md:gap-8 lg:gap-10">
            {STEPS.map((step, idx) => {
              const Icon = step.icon;
              const isLast = idx === STEPS.length - 1;
              const cardDelayMs = 190 + idx * 110;
              const arrowDelayMs = cardDelayMs + 75;

              return (
                <li
                  key={step.num}
                  className={`relative min-w-0 ${
                    isLast ? "group mt-16 md:mt-0" : ""
                  }`}
                >
                  {isLast && <PandaPeekHead delayMs={cardDelayMs + 90} />}
                  <article
                    className="lp-reveal relative z-10 flex h-full flex-col gap-4 rounded-tl-[8px] rounded-tr-[40px] rounded-br-[40px] rounded-bl-[40px] border border-mint-outline bg-mint-card p-5 shadow-[var(--shadow-card-float)] lg:p-6"
                    style={{ animationDelay: `${cardDelayMs}ms` }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-spring-mint font-body text-[13px] font-bold leading-none tabular-nums text-mint-ink">
                        {step.num}
                      </span>
                      <span
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-mint-subtle text-mint-ink"
                        aria-hidden="true"
                      >
                        <Icon size={20} weight="regular" />
                      </span>
                    </div>

                    <div className="flex flex-col gap-2">
                      <h2 className="text-balance font-display text-[19px] font-semibold leading-[1.3] tracking-[-0.01em] text-mint-ink lg:text-[20px]">
                        {step.title}
                      </h2>
                      <p className="text-pretty font-body text-[14px] font-medium leading-[1.45] text-mint-muted">
                        {step.desc}
                      </p>
                    </div>
                  </article>
                  {isLast && <PandaGrippingPaws delayMs={cardDelayMs + 110} />}

                  {!isLast && (
                    <>
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute -bottom-[22px] left-1/2 -translate-x-1/2 text-mint-ink md:hidden"
                      >
                        <ArrowDown
                          size={16}
                          weight="regular"
                          className="lp-arrow-y"
                          style={{ animationDelay: `${arrowDelayMs}ms` }}
                        />
                      </span>
                      <span
                        aria-hidden="true"
                        className="pointer-events-none hidden md:flex items-center justify-center absolute top-1/2 -translate-y-1/2 md:-right-[26px] lg:-right-[30px] text-mint-ink"
                      >
                        <ArrowRight
                          size={20}
                          weight="regular"
                          className="lp-arrow-x"
                          style={{ animationDelay: `${arrowDelayMs}ms` }}
                        />
                      </span>
                    </>
                  )}
                </li>
              );
            })}
          </ol>
        </section>

        {/* Elemen 3 & 4: Primary CTA & Secondary CTA */}
        <div
          className="lp-reveal flex w-full flex-col items-stretch justify-center gap-3.5 sm:w-auto sm:flex-row sm:items-center sm:gap-4"
          style={{ animationDelay: "520ms" }}
        >
          <Link
            to={isAuthenticated ? "/dashboard" : "/login"}
            className="group inline-flex min-h-[54px] w-full items-center justify-center gap-2.5 rounded-[28px] bg-mint-ink px-7 py-4 font-body text-[16px] font-semibold leading-none text-mint-on-dark transition-[background-color,transform,box-shadow] duration-150 ease-out hover:-translate-y-0.5 hover:bg-mint-ink-hover hover:shadow-[0_6px_18px_rgba(0,0,0,0.16)] active:translate-y-0 active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-mint-ink motion-reduce:transform-none motion-reduce:transition-none sm:w-auto sm:px-10"
          >
            <span>
              {isAuthenticated ? "Buka Dashboard" : "Masuk Untuk Melanjutkan"}
            </span>
            <ArrowRight
              size={18}
              weight="bold"
              aria-hidden="true"
              className="shrink-0 transition-transform duration-150 ease-out group-hover:translate-x-1 motion-reduce:transform-none motion-reduce:transition-none"
            />
          </Link>

          <Link
            to="/menu-hari-ini"
            className="inline-flex min-h-[54px] w-full items-center justify-center rounded-[36px] border border-mint-ink bg-spring-mint px-7 py-4 font-body text-[16px] font-semibold leading-none text-mint-ink transition-[background-color,transform,box-shadow] duration-150 ease-out hover:-translate-y-0.5 hover:bg-spring-mint-hover hover:shadow-[0_6px_16px_rgba(0,0,0,0.08)] active:translate-y-0 active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-mint-ink motion-reduce:transform-none motion-reduce:transition-none sm:w-auto sm:px-8"
          >
            Lihat Contoh Menu Publik Hari Ini
          </Link>
        </div>
      </main>
    </div>
  );
}
