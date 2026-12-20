import { Link } from "react-router-dom";
import { BrandLogo } from "./BrandLogo";

export function Footer() {
  return (
    <footer className="border-t border-hairline bg-white">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
        <div className="flex flex-col gap-2">
          <BrandLogo />
          <p className="text-sm text-muted max-w-[48ch]">
            Asisten AI menu anti-limbah, HPP deterministik, dan 3 gerbang persetujuan pemilik untuk warung makan. Data demo: Warung Makan Ibu Sari.
          </p>
        </div>

        <nav
          aria-label="Navigasi bawah"
          className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm font-semibold text-black"
        >
          <Link
            to="/"
            className="inline-flex min-h-[44px] items-center hover:text-primary-ink"
          >
            Beranda
          </Link>
          <Link
            to="/dashboard"
            className="inline-flex min-h-[44px] items-center hover:text-primary-ink"
          >
            Demo Dashboard
          </Link>
          <Link
            to="/menu-hari-ini"
            className="inline-flex min-h-[44px] items-center hover:text-primary-ink"
          >
            Menu Publik Hari Ini
          </Link>
        </nav>
      </div>
    </footer>
  );
}
