import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { List, X } from "@phosphor-icons/react";
import { BrandLogo } from "./BrandLogo";

export function Navbar() {
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const isLanding = location.pathname === "/";

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname, location.hash]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileOpen(false);
        triggerRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  return (
    <header className="sticky top-0 z-40 h-16 bg-white/95 border-b border-hairline backdrop-blur-sm">
      <a
        href="#konten-utama"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-xl focus:bg-black focus:px-4 focus:py-2 focus:text-white"
      >
        Lewati ke konten utama
      </a>

      <div className="mx-auto flex h-full max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          to="/"
          aria-label="Beranda SIAMU"
          className="inline-flex min-h-[44px] items-center rounded-xl px-1"
        >
          <BrandLogo />
        </Link>

        {/* Desktop navigation: strictly real destinations (R-24) */}
        <nav
          aria-label="Navigasi utama"
          className="hidden md:flex items-center gap-6 text-sm font-semibold text-black"
        >
          {isLanding ? (
            <>
              <a
                href="#alur-kerja"
                className="inline-flex min-h-[44px] items-center hover:text-primary-ink transition-colors"
              >
                Alur Kerja
              </a>
              <a
                href="#kalkulasi-hpp"
                className="inline-flex min-h-[44px] items-center hover:text-primary-ink transition-colors"
              >
                HPP &amp; Supplier
              </a>
              <a
                href="#gerbang-hitl"
                className="inline-flex min-h-[44px] items-center hover:text-primary-ink transition-colors"
              >
                3 Gerbang HITL
              </a>
            </>
          ) : (
            <Link
              to="/"
              className="inline-flex min-h-[44px] items-center hover:text-primary-ink transition-colors"
            >
              Beranda
            </Link>
          )}

          <Link
            to="/menu-hari-ini"
            className={`inline-flex min-h-[44px] items-center transition-colors ${
              location.pathname === "/menu-hari-ini"
                ? "text-primary-ink underline decoration-2 underline-offset-8"
                : "hover:text-primary-ink"
            }`}
          >
            Menu Publik
          </Link>
        </nav>

        <div className="flex items-center gap-2.5">
          {location.pathname !== "/dashboard" ? (
            <Link
              to="/dashboard"
              className="inline-flex min-h-[44px] items-center justify-center rounded-[18px] bg-black px-4 py-2 text-sm font-semibold text-white whitespace-nowrap transition-transform hover:bg-[#1c2420] active:scale-[0.98]"
            >
              Masuk Demo
            </Link>
          ) : (
            <Link
              to="/menu-hari-ini"
              className="inline-flex min-h-[44px] items-center justify-center rounded-[18px] border border-black bg-primary px-4 py-2 text-sm font-semibold text-black whitespace-nowrap transition-transform hover:bg-[#1cf7ae] active:scale-[0.98]"
            >
              Lihat Menu Publik
            </Link>
          )}

          {/* Mobile menu button with visible text label (antislop-layoutmobile: no bare hamburger) */}
          <button
            ref={triggerRef}
            type="button"
            aria-expanded={mobileOpen}
            aria-controls="navigasi-mobile"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex md:hidden min-h-[44px] min-w-[44px] items-center gap-1.5 rounded-xl border border-black px-3 text-sm font-semibold text-black hover:bg-surface-soft"
          >
            {mobileOpen ? (
              <>
                <X size={18} weight="bold" aria-hidden="true" />
                <span>Tutup</span>
              </>
            ) : (
              <>
                <List size={18} weight="bold" aria-hidden="true" />
                <span>Menu</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Mobile navigation panel */}
      {mobileOpen && (
        <nav
          id="navigasi-mobile"
          aria-label="Navigasi seluler"
          className="md:hidden border-b border-hairline bg-white px-4 py-4 shadow-lg"
        >
          <div className="flex flex-col gap-2">
            {isLanding ? (
              <>
                <a
                  href="#alur-kerja"
                  onClick={() => setMobileOpen(false)}
                  className="flex min-h-[44px] items-center rounded-xl px-3 text-base font-semibold text-black hover:bg-canvas-mint"
                >
                  Alur Kerja
                </a>
                <a
                  href="#kalkulasi-hpp"
                  onClick={() => setMobileOpen(false)}
                  className="flex min-h-[44px] items-center rounded-xl px-3 text-base font-semibold text-black hover:bg-canvas-mint"
                >
                  HPP &amp; Supplier
                </a>
                <a
                  href="#gerbang-hitl"
                  onClick={() => setMobileOpen(false)}
                  className="flex min-h-[44px] items-center rounded-xl px-3 text-base font-semibold text-black hover:bg-canvas-mint"
                >
                  3 Gerbang HITL
                </a>
              </>
            ) : (
              <Link
                to="/"
                onClick={() => setMobileOpen(false)}
                className="flex min-h-[44px] items-center rounded-xl px-3 text-base font-semibold text-black hover:bg-canvas-mint"
              >
                Beranda SIAMU
              </Link>
            )}
            <Link
              to="/dashboard"
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[44px] items-center rounded-xl px-3 text-base font-semibold text-black hover:bg-canvas-mint"
            >
              Demo Dashboard Warung
            </Link>
            <Link
              to="/menu-hari-ini"
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[44px] items-center rounded-xl px-3 text-base font-semibold text-black hover:bg-canvas-mint"
            >
              Menu Publik Hari Ini
            </Link>
          </div>
        </nav>
      )}
    </header>
  );
}
