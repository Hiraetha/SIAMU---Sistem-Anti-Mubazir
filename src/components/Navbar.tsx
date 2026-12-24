import { Link, useLocation } from "react-router-dom";
import { ArrowCounterClockwise, ArrowUpRight } from "@phosphor-icons/react";
import { useWarung } from "../context/WarungContext";
import { BrandLogo } from "./BrandLogo";

export function Navbar() {
  const { pathname } = useLocation();
  const { resetDemoData } = useWarung();

  // Halaman /, /login, /register, /dashboard, /evaluasi, dan /menu-hari-ini punya header sendiri
  if (
    pathname === "/" ||
    pathname === "/login" ||
    pathname === "/register" ||
    pathname === "/dashboard" ||
    pathname === "/evaluasi" ||
    pathname === "/menu-hari-ini"
  ) {
    return null;
  }

  return (
    <header className="sticky top-0 z-40 border-b border-hairline bg-surface/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3 min-w-0">
          <Link to="/" aria-label="Beranda SIAMU" className="shrink-0">
            <BrandLogo />
          </Link>
          <span className="hidden sm:inline-flex items-center rounded-full border border-hairline bg-subtle px-2.5 py-0.5 text-xs font-medium text-muted truncate">
            Warung Makan Ibu Sari (Demo)
          </span>
        </div>

        <nav
          aria-label="Navigasi utama"
          className="flex items-center gap-2 sm:gap-3"
        >
          <Link
            to="/menu-hari-ini"
            className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-hairline bg-surface px-3 text-xs sm:text-sm font-semibold text-ink hover:bg-subtle transition-colors"
          >
            <span>Menu Publik</span>
            <ArrowUpRight size={15} weight="bold" aria-hidden="true" />
          </Link>

          <button
            type="button"
            onClick={resetDemoData}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-hairline bg-subtle px-3 text-xs sm:text-sm font-semibold text-muted hover:text-ink hover:border-stone-300 transition-colors"
          >
            <ArrowCounterClockwise size={15} weight="bold" aria-hidden="true" />
            <span className="hidden sm:inline">Reset Demo</span>
          </button>
        </nav>
      </div>
    </header>
  );
}
