import { useEffect } from "react";
import { Link } from "react-router-dom";
import {
  ArrowCounterClockwise,
  ArrowRight,
  Calculator,
  CheckCircle,
  Cpu,
  Question,
  Receipt,
  WhatsappLogo,
  X,
} from "@phosphor-icons/react";

export interface QuickGuideProgress {
  hasImportedNota: boolean;
  hasAdjustedCalculator: boolean;
  hasApprovedGate: boolean;
  hasPublishedMenu: boolean;
}

interface QuickGuideModalProps {
  open: boolean;
  onClose: () => void;
  progress: QuickGuideProgress;
  isLiveMode: boolean;
  onOpenNotaImport: () => void;
  onFocusCalculator: () => void;
  onOpenAgentRunner: () => void;
  onStartTour?: () => void;
}

export function QuickGuideModal({
  open,
  onClose,
  progress,
  isLiveMode,
  onOpenNotaImport,
  onFocusCalculator,
  onOpenAgentRunner,
  onStartTour,
}: QuickGuideModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const steps = [
    {
      num: "01",
      title: "Impor / Scan Nota Belanja",
      desc: "Masukkan bahan dari foto nota, teks, CSV, atau simulasi cepat agar stok kritis (≤ 24 jam) langsung diprioritaskan di Kolom 01.",
      done: progress.hasImportedNota,
      icon: Receipt,
      actionLabel: "Coba Scan Nota",
      onAction: () => {
        onClose();
        onOpenNotaImport();
      },
    },
    {
      num: "02",
      title: "Hitung HPP & Margin Real-Time",
      desc: "Pilih resep lalu geser slider Porsi atau Margin di Kolom 02. HPP modal dan saran harga jual dihitung deterministik tanpa tebakan AI.",
      done: progress.hasAdjustedCalculator,
      icon: Calculator,
      actionLabel: "Coba Kalkulator",
      onAction: () => {
        onClose();
        onFocusCalculator();
      },
    },
    {
      num: "03",
      title: "Jalankan Agen AI & ACC Pemilik",
      desc: "Klik Agen AI untuk menyusun rekomendasi, lalu tinjau dan klik Approve di 3 Gerbang Pemilik (Kolom 03). Tidak ada aksi tanpa izin Anda.",
      done: progress.hasApprovedGate,
      icon: Cpu,
      actionLabel: "Buka Agen AI",
      onAction: () => {
        onClose();
        onOpenAgentRunner();
      },
    },
    {
      num: "04",
      title: "Bagikan Menu Publik ke WhatsApp",
      desc: "Setelah Gerbang 3 disetujui, buka halaman Menu Publik untuk menyalin atau membagikan daftar menu anti-limbah hari ini ke WA & Story.",
      done: progress.hasPublishedMenu,
      icon: WhatsappLogo,
      actionLabel: "Buka Menu Publik",
      to: "/menu-hari-ini",
    },
  ] as const;

  const completedCount = steps.filter((s) => s.done).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-mint-ink/45 p-4 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-guide-title"
        className="dash-fade flex max-h-[90dvh] w-full max-w-[640px] flex-col overflow-hidden rounded-tl-[8px] rounded-tr-[40px] rounded-br-[40px] rounded-bl-[40px] border border-mint-outline bg-mint-card shadow-[0_16px_48px_rgba(0,0,0,0.16)]"
      >
        {/* Modal Header */}
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-mint-outline px-6 py-5">
          <div className="flex items-start gap-3">
            <span
              aria-hidden="true"
              className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-spring-mint text-mint-ink"
            >
              <Question size={22} weight="bold" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  id="quick-guide-title"
                  className="font-display text-[22px] font-bold leading-tight text-mint-ink"
                >
                  Panduan Cepat 60 Detik
                </h2>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[12px] font-bold tabular-nums ${
                    completedCount === 4
                      ? "border border-mint-ink bg-spring-mint text-mint-ink"
                      : "border border-mint-outline bg-mint-subtle text-mint-ink"
                  }`}
                >
                  {completedCount} / 4 dicoba
                </span>
              </div>
              <p className="mt-1 text-[13px] font-medium text-mint-muted">
                Ikuti 4 langkah singkat ini untuk melihat alur lengkap SIAMU
                dari stok dapur hingga siaran menu WhatsApp.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panduan cara pakai"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-mint-outline bg-mint-subtle text-mint-ink transition-colors hover:bg-mint-card"
          >
            <X size={18} weight="bold" aria-hidden="true" />
          </button>
        </header>

        {/* 4 Interactive Guided Steps */}
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
          <ol className="flex flex-col gap-3">
            {steps.map((step) => {
              const Icon = step.icon;
              return (
                <li
                  key={step.num}
                  className={`flex flex-col gap-3 rounded-[22px] border p-4 sm:flex-row sm:items-center sm:justify-between ${
                    step.done
                      ? "border-mint-ink bg-spring-mint/20"
                      : "border-mint-outline bg-mint-subtle"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={`mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[12px] font-bold tabular-nums ${
                        step.done
                          ? "bg-spring-mint text-mint-ink"
                          : "bg-mint-ink text-mint-on-dark"
                      }`}
                    >
                      {step.done ? (
                        <CheckCircle
                          size={18}
                          weight="bold"
                          aria-label="Selesai"
                        />
                      ) : (
                        step.num
                      )}
                    </span>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <Icon
                          size={15}
                          weight="bold"
                          aria-hidden="true"
                          className="shrink-0 text-mint-ink"
                        />
                        <h3 className="font-display text-[16px] font-bold leading-snug text-mint-ink">
                          {step.title}
                        </h3>
                      </div>
                      <p className="mt-0.5 text-[13px] leading-relaxed text-mint-muted">
                        {step.desc}
                      </p>
                    </div>
                  </div>

                  {"to" in step ? (
                    <Link
                      to={step.to}
                      onClick={onClose}
                      className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-[28px] border border-mint-ink bg-spring-mint px-4 py-2 text-[13px] font-semibold text-mint-ink transition-colors hover:bg-spring-mint-hover"
                    >
                      <span>{step.actionLabel}</span>
                      <ArrowRight size={14} weight="bold" aria-hidden="true" />
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={step.onAction}
                      className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-[28px] border border-mint-outline bg-mint-card px-4 py-2 text-[13px] font-semibold text-mint-ink transition-colors hover:border-mint-ink hover:bg-mint-subtle"
                    >
                      <span>{step.actionLabel}</span>
                      <ArrowRight size={14} weight="bold" aria-hidden="true" />
                    </button>
                  )}
                </li>
              );
            })}
          </ol>
        </div>

        {/* Modal Footer */}
        <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-mint-outline bg-mint-subtle/70 px-6 py-4">
          <p className="text-[12px] font-medium text-mint-muted">
            {isLiveMode
              ? "Mode Live API aktif: seluruh perubahan tersimpan langsung ke server backend."
              : "Mode Demo aktif: semua tombol aman dicoba dengan data simulasi Warung Makan Ibu Sari."}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {onStartTour && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onStartTour();
                }}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-[28px] border border-mint-ink bg-spring-mint px-4 py-2 text-[13px] font-semibold text-mint-ink transition-colors hover:bg-spring-mint-hover"
              >
                <ArrowCounterClockwise
                  size={15}
                  weight="bold"
                  aria-hidden="true"
                />
                <span>Mulai Tur Interaktif</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[42px] items-center justify-center rounded-[28px] bg-mint-ink px-5 py-2 text-[13px] font-semibold text-mint-on-dark transition-colors hover:bg-mint-ink-hover"
            >
              Mengerti, Mulai Coba
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
