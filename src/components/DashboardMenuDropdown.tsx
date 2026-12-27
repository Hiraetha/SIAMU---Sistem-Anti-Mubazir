import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowCounterClockwise,
  ArrowLeft,
  ArrowsClockwise,
  CaretDown,
  ClipboardText,
  ForkKnife,
  List,
  SignIn,
  SignOut,
  SlidersHorizontal,
} from "@phosphor-icons/react";

interface DashboardMenuDropdownProps {
  pendingEvalCount: number;
  isAuthenticated: boolean;
  loadingLive: boolean;
  onSync: () => void;
  onLogout: () => void;
  onResetDemo: () => void;
}

export function DashboardMenuDropdown({
  pendingEvalCount,
  isAuthenticated,
  loadingLive,
  onSync,
  onLogout,
  onResetDemo,
}: DashboardMenuDropdownProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    const handleMouseDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleMouseDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleMouseDown);
    };
  }, [open]);

  const closeMenu = () => setOpen(false);

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        data-tour="menu-dropdown"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-[28px] border px-3.5 py-1.5 text-[13px] font-semibold transition-colors duration-150 ${
          open
            ? "border-mint-ink bg-mint-subtle text-mint-ink"
            : "border-mint-outline bg-mint-card text-mint-ink hover:border-mint-ink hover:bg-mint-subtle"
        }`}
      >
        <List size={15} weight="bold" aria-hidden="true" />
        <span>Menu</span>
        {pendingEvalCount > 0 && (
          <span
            aria-label={`${pendingEvalCount} evaluasi menunggu`}
            className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-spring-mint px-1.5 text-[11px] font-bold tabular-nums text-mint-ink"
          >
            {pendingEvalCount}
          </span>
        )}
        <CaretDown
          size={13}
          weight="bold"
          aria-hidden="true"
          className={`transition-transform duration-150 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Menu navigasi dan akun"
          className="dash-fade absolute right-0 top-[calc(100%+8px)] z-50 w-[272px] rounded-tl-[8px] rounded-tr-[24px] rounded-br-[24px] rounded-bl-[24px] border border-mint-outline bg-mint-card p-2 shadow-[0_14px_36px_rgba(0,0,0,0.12)]"
        >
          {/* Section 1: Halaman & Fitur */}
          <div className="px-2.5 pb-1 pt-1.5 text-[11px] font-bold uppercase tracking-wide text-mint-muted">
            Halaman &amp; Fitur
          </div>

          <div className="flex flex-col gap-0.5">
            <Link
              to="/operasional"
              role="menuitem"
              onClick={closeMenu}
              className="flex min-h-[44px] items-center gap-2.5 rounded-[14px] px-2.5 py-2 text-left transition-colors hover:bg-mint-subtle"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-mint-subtle text-mint-ink">
                <SlidersHorizontal size={16} weight="bold" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-semibold text-mint-ink">
                  Operasional
                </span>
                <span className="block truncate text-[11px] text-mint-muted">
                  Mutasi stok, PO &amp; master data
                </span>
              </span>
            </Link>

            <Link
              to="/evaluasi"
              role="menuitem"
              onClick={closeMenu}
              className="flex min-h-[44px] items-center gap-2.5 rounded-[14px] px-2.5 py-2 text-left transition-colors hover:bg-mint-subtle"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-mint-subtle text-mint-ink">
                <ClipboardText size={16} weight="bold" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-semibold text-mint-ink">
                  Evaluasi
                </span>
                <span className="block truncate text-[11px] text-mint-muted">
                  Tinjau hasil &amp; realisasi harian
                </span>
              </span>
              {pendingEvalCount > 0 && (
                <span className="inline-flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full bg-spring-mint px-1.5 text-[11px] font-bold tabular-nums text-mint-ink">
                  {pendingEvalCount}
                </span>
              )}
            </Link>

            <Link
              to="/menu-hari-ini"
              role="menuitem"
              onClick={closeMenu}
              className="flex min-h-[44px] items-center gap-2.5 rounded-[14px] px-2.5 py-2 text-left transition-colors hover:bg-mint-subtle"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-mint-subtle text-mint-ink">
                <ForkKnife size={16} weight="bold" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-semibold text-mint-ink">
                  Menu Publik
                </span>
                <span className="block truncate text-[11px] text-mint-muted">
                  Pratinjau &amp; bagikan ke WhatsApp
                </span>
              </span>
            </Link>

            <Link
              to="/"
              role="menuitem"
              onClick={closeMenu}
              className="flex min-h-[44px] items-center gap-2.5 rounded-[14px] px-2.5 py-2 text-left transition-colors hover:bg-mint-subtle"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-mint-subtle text-mint-ink">
                <ArrowLeft size={15} weight="bold" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-semibold text-mint-ink">
                  Beranda
                </span>
                <span className="block truncate text-[11px] text-mint-muted">
                  Kembali ke halaman awal SIAMU
                </span>
              </span>
            </Link>
          </div>

          <div className="my-1.5 border-t border-mint-outline" />

          {/* Section 2: Akun & Data */}
          <div className="px-2.5 pb-1 pt-0.5 text-[11px] font-bold uppercase tracking-wide text-mint-muted">
            Akun &amp; Data
          </div>

          <div className="flex flex-col gap-0.5">
            {isAuthenticated ? (
              <>
                <button
                  type="button"
                  role="menuitem"
                  disabled={loadingLive}
                  onClick={() => {
                    onSync();
                    closeMenu();
                  }}
                  className="flex min-h-[42px] w-full items-center gap-2.5 rounded-[14px] px-2.5 py-2 text-left text-[13px] font-semibold text-mint-ink transition-colors hover:bg-mint-subtle disabled:opacity-50"
                >
                  <ArrowsClockwise
                    size={16}
                    weight="bold"
                    aria-hidden="true"
                    className={loadingLive ? "animate-spin" : ""}
                  />
                  <span>Muat Ulang Data API</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    closeMenu();
                    onLogout();
                  }}
                  className="flex min-h-[42px] w-full items-center gap-2.5 rounded-[14px] px-2.5 py-2 text-left text-[13px] font-semibold text-mint-muted transition-colors hover:bg-red-50 hover:text-red-600"
                >
                  <SignOut size={16} weight="bold" aria-hidden="true" />
                  <span>Keluar dari Akun</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onResetDemo();
                    closeMenu();
                  }}
                  className="flex min-h-[42px] w-full items-center gap-2.5 rounded-[14px] px-2.5 py-2 text-left text-[13px] font-semibold text-mint-muted transition-colors hover:bg-red-50 hover:text-red-600"
                >
                  <ArrowCounterClockwise
                    size={16}
                    weight="bold"
                    aria-hidden="true"
                  />
                  <span>Reset Data Demo</span>
                </button>
                <Link
                  to="/login"
                  role="menuitem"
                  onClick={closeMenu}
                  className="flex min-h-[42px] w-full items-center gap-2.5 rounded-[14px] px-2.5 py-2 text-left text-[13px] font-semibold text-mint-ink transition-colors hover:bg-mint-subtle"
                >
                  <SignIn size={16} weight="bold" aria-hidden="true" />
                  <span>Masuk Akun</span>
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
