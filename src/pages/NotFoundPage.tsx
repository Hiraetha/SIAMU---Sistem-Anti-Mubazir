import { Link } from "react-router-dom";
import { ArrowCircleLeft } from "@phosphor-icons/react";
import { useAuth } from "../context/AuthContext";

export function NotFoundPage() {
  const { isAuthenticated } = useAuth();
  return (
    <div
      className="relative flex min-h-[100dvh] flex-col overflow-x-clip text-mint-ink font-body antialiased selection:bg-spring-mint selection:text-mint-ink"
      style={{
        background:
          "linear-gradient(180deg, #74F2BE 0%, #B8F9DD 36%, #ECFFE0 72%, #FFFFFF 100%)",
      }}
    >
      {/* Soft atmospheric cloud mist matching reference composition in SIAMU Spring-Mint palette */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute -left-24 top-[22%] h-72 w-[420px] rounded-full bg-white/45 blur-3xl" />
        <div className="absolute right-[-10%] top-[18%] h-80 w-[460px] rounded-full bg-white/50 blur-3xl" />
        <div className="absolute left-1/2 top-[44%] h-72 w-[780px] -translate-x-1/2 rounded-full bg-white/65 blur-3xl" />
      </div>

      {/* Top Navigation Bar: SIAMU Brand Left + Masuk Pill Right */}
      <header className="relative z-20 mx-auto flex w-full max-w-[1280px] items-center justify-between gap-4 px-5 py-5 sm:px-8">
        <Link
          to="/"
          aria-label="Beranda SIAMU"
          className="inline-flex min-h-[44px] items-center gap-2.5 rounded-[28px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mint-ink"
        >
          <img
            src="/icons/logo-256.png"
            alt=""
            aria-hidden="true"
            width={38}
            height={38}
            decoding="async"
            className="h-9 w-9 shrink-0 object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.08)]"
          />
          <span className="font-display text-[22px] font-bold leading-none tracking-[-0.02em] text-mint-ink">
            SIAMU
          </span>
        </Link>

        <Link
          to={isAuthenticated ? "/dashboard" : "/login"}
          className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-mint-ink/20 bg-mint-card px-5 py-2 text-[14px] font-semibold text-mint-ink shadow-[0_4px_14px_rgba(0,0,0,0.06)] transition-[background-color,border-color,transform] duration-150 hover:border-mint-ink hover:bg-mint-subtle active:scale-[0.98] motion-reduce:transform-none"
        >
          {isAuthenticated ? "Dashboard" : "Masuk"}
        </Link>
      </header>

      {/* Main 404 Stage */}
      <main
        id="konten-utama"
        className="relative z-10 mx-auto flex w-full max-w-[1100px] flex-1 flex-col items-center justify-between px-5 pb-10 pt-2 text-center sm:justify-center sm:px-8 sm:pb-12"
      >
        {/* Giant 404 Typography + Centered Confused Panda Mascot */}
        <div className="relative flex w-full flex-1 items-center justify-center py-2 sm:flex-none sm:py-4">
          <div
            aria-hidden="true"
            className="lp-reveal select-none font-display text-[clamp(11.5rem,44vw,22rem)] font-bold leading-[0.86] tracking-[-0.04em] text-white/95 drop-shadow-[0_12px_32px_rgba(0,80,48,0.07)] sm:text-[clamp(12rem,27vw,22rem)]"
          >
            404
          </div>

          <div className="lp-logo pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <img
              src="/images/panda-404.png"
              alt="Maskot panda SIAMU menggaruk kepala sambil memegang peta dengan ekspresi bingung"
              width={706}
              height={720}
              fetchPriority="high"
              decoding="async"
              className="relative z-10 h-[clamp(215px,38vw,350px)] w-auto max-w-[82vw] object-contain drop-shadow-[0_12px_24px_rgba(0,45,26,0.12)]"
            />
          </div>
        </div>

        {/* Copy & Primary Action */}
        <div
          className="lp-reveal mt-2 flex flex-col items-center gap-2.5 sm:mt-6"
          style={{ animationDelay: "120ms" }}
        >
          <h1 className="font-display text-[clamp(1.75rem,4vw,2.65rem)] font-bold leading-[1.15] tracking-[-0.02em] text-mint-ink">
            Ups, sepertinya kita tersesat
          </h1>
          <p className="max-w-[44ch] text-pretty text-[15px] font-medium leading-relaxed text-mint-muted sm:text-[17px]">
            Halaman yang kamu cari tidak ditemukan di dapur SIAMU. Yuk kembali
            ke tempat yang dikenal.
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/"
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-[28px] border border-mint-ink bg-mint-card px-6 py-3 text-[15px] font-semibold text-mint-ink shadow-[0_6px_18px_rgba(0,0,0,0.06)] transition-[background-color,color,transform,box-shadow] duration-150 hover:-translate-y-0.5 hover:bg-mint-ink hover:text-mint-on-dark hover:shadow-[0_10px_22px_rgba(0,0,0,0.14)] active:translate-y-0 active:scale-[0.985] motion-reduce:transform-none"
            >
              <ArrowCircleLeft size={20} weight="bold" aria-hidden="true" />
              <span>Kembali ke Beranda</span>
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
