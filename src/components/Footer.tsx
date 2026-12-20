import { Link } from "react-router-dom";
import { BrandLogo } from "./BrandLogo";

export function Footer() {
  return (
    <footer className="border-t border-hairline bg-surface">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <BrandLogo />
          <span className="text-xs text-muted">
            Agen AI Menu, HPP, &amp; Stok Anti-Limbah · Demo Warung Makan Ibu Sari
          </span>
        </div>

        <nav
          aria-label="Navigasi bawah"
          className="flex items-center gap-5 text-xs font-semibold text-muted"
        >
          <Link to="/" className="hover:text-brand transition-colors">
            Beranda
          </Link>
          <Link to="/dashboard" className="hover:text-brand transition-colors">
            Dashboard Demo
          </Link>
          <Link to="/menu-hari-ini" className="hover:text-brand transition-colors">
            Menu Publik
          </Link>
        </nav>
      </div>
    </footer>
  );
}
