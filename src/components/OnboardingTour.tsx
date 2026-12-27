import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  X,
} from "@phosphor-icons/react";

export interface OnboardingTourStep {
  id: string;
  target: string;
  title: string;
  description: string;
  preferredSide?: "bottom" | "top" | "left" | "right";
}

export const DASHBOARD_TOUR_STEPS: readonly OnboardingTourStep[] = [
  {
    id: "scan-nota",
    target: "scan-nota",
    title: "Scan & Impor Nota Belanja",
    description:
      "Mulai dari sini: foto nota belanja, unggah Excel/CSV, atau catat manual agar stok dapur langsung tercatat.",
    preferredSide: "bottom",
  },
  {
    id: "stok-search",
    target: "stok-search",
    title: "Cari & Pantau Stok Kritis",
    description:
      "Ini buat cari bahan cepat dan memantau stok prioritas (≤ 24 jam) supaya bahan terpakai sebelum kedaluwarsa.",
    preferredSide: "right",
  },
  {
    id: "kalkulator-hpp",
    target: "kalkulator-hpp",
    title: "Kalkulator Resep & HPP",
    description:
      "Atur jumlah porsi dan target margin di sini agar HPP modal dan saran harga jual terhitung otomatis tanpa tebakan.",
    preferredSide: "right",
  },
  {
    id: "agen-ai",
    target: "agen-ai",
    title: "Asisten Agen AI Dapur",
    description:
      "Minta Agen AI merancang menu anti-limbah harian, ide resep baru dari stok tersedia, atau riset harga pasar.",
    preferredSide: "bottom",
  },
  {
    id: "approval-gates",
    target: "approval-gates",
    title: "3 Gerbang Approval Pemilik",
    description:
      "Semua keputusan penting seperti PO supplier, ubah harga, dan publikasi menu tetap menunggu izin Pemilik di sini.",
    preferredSide: "left",
  },
  {
    id: "menu-dropdown",
    target: "menu-dropdown",
    title: "Menu Operasional & Publikasi",
    description:
      "Buka Operasional & Master Data, Evaluasi Harian, atau halaman Menu Publik siap bagikan ke WhatsApp dari sini.",
    preferredSide: "bottom",
  },
] as const;

const TOUR_STORAGE_PREFIX = "siamu_onboarding_tour_v1:";

export function getOnboardingTourStorageKey(accountKey: string): string {
  return `${TOUR_STORAGE_PREFIX}${accountKey}`;
}

export function hasCompletedOnboardingTour(accountKey: string): boolean {
  try {
    return (
      window.localStorage.getItem(getOnboardingTourStorageKey(accountKey)) ===
      "done"
    );
  } catch {
    return false;
  }
}

export function markOnboardingTourCompleted(accountKey: string): void {
  try {
    window.localStorage.setItem(
      getOnboardingTourStorageKey(accountKey),
      "done"
    );
  } catch {
    // Ignore storage quota errors in restricted browsing modes
  }
}

export function resetOnboardingTour(accountKey: string): void {
  try {
    window.localStorage.removeItem(getOnboardingTourStorageKey(accountKey));
  } catch {
    // Ignore storage errors in restricted browsing modes
  }
}

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
  radius: number;
}

type TooltipSide = "top" | "bottom" | "left" | "right" | "center";

interface TooltipLayout {
  top: number;
  left: number;
  width: number;
  side: TooltipSide;
  arrowOffset: number;
}

interface OnboardingTourProps {
  open: boolean;
  steps?: readonly OnboardingTourStep[];
  onClose: (completed: boolean) => void;
}

const SPOTLIGHT_PAD = 8;
const MOBILE_SPOTLIGHT_PAD = 6;
const VIEWPORT_MARGIN = 12;
const TOOLTIP_GAP = 12;
const MAX_TOOLTIP_WIDTH = 360;
const ESTIMATED_TOOLTIP_HEIGHT = 200;
const MOBILE_BREAKPOINT = 640;

function getViewportSize(): { vw: number; vh: number } {
  const vv = window.visualViewport;
  return {
    vw: Math.round(vv?.width ?? window.innerWidth),
    vh: Math.round(vv?.height ?? window.innerHeight),
  };
}

function clamp(value: number, min: number, max: number): number {
  if (max < min) return min;
  return Math.min(Math.max(value, min), max);
}

function getTargetElement(target: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(`[data-tour="${target}"]`);
}

function isRectVisible(rect: DOMRect): boolean {
  return rect.width > 0 && rect.height > 0;
}

function computeTooltipLayout(
  spotlight: SpotlightRect | null,
  preferredSide: OnboardingTourStep["preferredSide"],
  tooltipHeight: number
): TooltipLayout {
  const { vw, vh } = getViewportSize();
  const isMobile = vw < MOBILE_BREAKPOINT;
  const width = isMobile
    ? Math.min(380, vw - VIEWPORT_MARGIN * 2)
    : Math.min(MAX_TOOLTIP_WIDTH, vw - VIEWPORT_MARGIN * 2);
  const height = Math.max(tooltipHeight, 152);

  if (!spotlight) {
    return {
      top: Math.max(VIEWPORT_MARGIN, (vh - height) / 2),
      left: Math.max(VIEWPORT_MARGIN, (vw - width) / 2),
      width,
      side: "center",
      arrowOffset: width / 2,
    };
  }

  const spaceBottom = vh - (spotlight.top + spotlight.height) - VIEWPORT_MARGIN;
  const spaceTop = spotlight.top - VIEWPORT_MARGIN;
  const spaceRight = vw - (spotlight.left + spotlight.width) - VIEWPORT_MARGIN;
  const spaceLeft = spotlight.left - VIEWPORT_MARGIN;

  // On mobile viewports (<640px), only use vertical placement (bottom/top) or bottom dock
  const candidateSides: Array<"bottom" | "top" | "right" | "left"> = isMobile
    ? ["bottom", "top"]
    : ["bottom", "top", "right", "left"];

  const order: Array<"bottom" | "top" | "right" | "left"> = [];
  if (preferredSide && candidateSides.includes(preferredSide)) {
    order.push(preferredSide);
  }
  candidateSides.forEach((s) => {
    if (!order.includes(s)) order.push(s);
  });

  const fits = (side: "bottom" | "top" | "right" | "left"): boolean => {
    if (side === "bottom") return spaceBottom >= height + TOOLTIP_GAP;
    if (side === "top") return spaceTop >= height + TOOLTIP_GAP;
    if (side === "right") return spaceRight >= width + TOOLTIP_GAP;
    return spaceLeft >= width + TOOLTIP_GAP;
  };

  // On mobile, if target is tall (> 45% viewport height), dock cleanly at bottom
  const isTallOnMobile = isMobile && spotlight.height > vh * 0.45;
  const chosen: TooltipSide = isTallOnMobile
    ? "center"
    : (order.find(fits) ?? "center");
  const targetCenterX = spotlight.left + spotlight.width / 2;
  const targetCenterY = spotlight.top + spotlight.height / 2;

  if (chosen === "bottom") {
    const left = clamp(
      targetCenterX - width / 2,
      VIEWPORT_MARGIN,
      vw - width - VIEWPORT_MARGIN
    );
    const top = clamp(
      spotlight.top + spotlight.height + TOOLTIP_GAP,
      VIEWPORT_MARGIN,
      vh - height - VIEWPORT_MARGIN
    );
    return {
      top,
      left,
      width,
      side: "bottom",
      arrowOffset: clamp(targetCenterX - left, 22, width - 22),
    };
  }

  if (chosen === "top") {
    const left = clamp(
      targetCenterX - width / 2,
      VIEWPORT_MARGIN,
      vw - width - VIEWPORT_MARGIN
    );
    const top = clamp(
      spotlight.top - height - TOOLTIP_GAP,
      VIEWPORT_MARGIN,
      vh - height - VIEWPORT_MARGIN
    );
    return {
      top,
      left,
      width,
      side: "top",
      arrowOffset: clamp(targetCenterX - left, 22, width - 22),
    };
  }

  if (chosen === "right") {
    const left = clamp(
      spotlight.left + spotlight.width + TOOLTIP_GAP,
      VIEWPORT_MARGIN,
      vw - width - VIEWPORT_MARGIN
    );
    const top = clamp(
      targetCenterY - height / 2,
      VIEWPORT_MARGIN,
      vh - height - VIEWPORT_MARGIN
    );
    return {
      top,
      left,
      width,
      side: "right",
      arrowOffset: clamp(targetCenterY - top, 24, height - 24),
    };
  }

  if (chosen === "left") {
    const left = clamp(
      spotlight.left - width - TOOLTIP_GAP,
      VIEWPORT_MARGIN,
      vw - width - VIEWPORT_MARGIN
    );
    const top = clamp(
      targetCenterY - height / 2,
      VIEWPORT_MARGIN,
      vh - height - VIEWPORT_MARGIN
    );
    return {
      top,
      left,
      width,
      side: "left",
      arrowOffset: clamp(targetCenterY - top, 24, height - 24),
    };
  }

  // Fallback for tall elements on small screens: dock cleanly at bottom with safe margin
  return {
    top: clamp(vh - height - VIEWPORT_MARGIN, VIEWPORT_MARGIN, vh - height - VIEWPORT_MARGIN),
    left: clamp(
      (vw - width) / 2,
      VIEWPORT_MARGIN,
      vw - width - VIEWPORT_MARGIN
    ),
    width,
    side: "center",
    arrowOffset: width / 2,
  };
}

export function OnboardingTour({
  open,
  steps = DASHBOARD_TOUR_STEPS,
  onClose,
}: OnboardingTourProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const [availableSteps, setAvailableSteps] = useState<OnboardingTourStep[]>(
    () => [...steps]
  );
  const [spotlight, setSpotlight] = useState<SpotlightRect | null>(null);
  const [tooltipHeight, setTooltipHeight] = useState(ESTIMATED_TOOLTIP_HEIGHT);
  const tooltipRef = useRef<HTMLDivElement>(null);

  // Filter to steps whose target element is currently mounted & visible
  useEffect(() => {
    if (!open) return;
    const mounted = steps.filter((step) => {
      const el = getTargetElement(step.target);
      return Boolean(el && isRectVisible(el.getBoundingClientRect()));
    });
    if (mounted.length === 0) {
      onClose(false);
      return;
    }
    setAvailableSteps(mounted);
    setStepIndex(0);
  }, [open, steps, onClose]);

  const currentStep = availableSteps[stepIndex] ?? null;

  const measureCurrentTarget = useCallback(() => {
    if (!open || !currentStep) return;
    const el = getTargetElement(currentStep.target);
    if (!el) {
      setSpotlight(null);
      return;
    }
    const rect = el.getBoundingClientRect();
    if (!isRectVisible(rect)) {
      setSpotlight(null);
      return;
    }

    const { vw, vh } = getViewportSize();
    const isMobile = vw < MOBILE_BREAKPOINT;
    const pad = isMobile ? MOBILE_SPOTLIGHT_PAD : SPOTLIGHT_PAD;

    const computedRadius = Number.parseFloat(
      window.getComputedStyle(el).borderTopRightRadius || "20"
    );
    const radius = Number.isFinite(computedRadius)
      ? Math.min(isMobile ? 28 : 40, Math.max(14, computedRadius + 4))
      : 20;

    // True viewport-clamped intersection so partially scrolled tall cards never distort the spotlight
    const top = Math.max(4, rect.top - pad);
    const bottom = Math.min(vh - 4, rect.bottom + pad);
    const left = Math.max(4, rect.left - pad);
    const right = Math.min(vw - 4, rect.right + pad);
    const width = Math.max(0, right - left);
    const height = Math.max(0, bottom - top);

    if (width === 0 || height === 0) {
      setSpotlight(null);
      return;
    }

    setSpotlight({
      top,
      left,
      width,
      height,
      radius,
    });
  }, [open, currentStep]);

  // Scroll target smoothly into view on step change, then measure
  useEffect(() => {
    if (!open || !currentStep) return;
    const el = getTargetElement(currentStep.target);
    if (el) {
      const rect = el.getBoundingClientRect();
      const { vw, vh } = getViewportSize();
      const isMobile = vw < MOBILE_BREAKPOINT;
      const reducedMotion = window.matchMedia?.(
        "(prefers-reduced-motion: reduce)"
      ).matches;
      const behavior: ScrollBehavior = reducedMotion ? "auto" : "smooth";

      if (isMobile && rect.height > vh * 0.45) {
        // Align top of tall mobile card cleanly near top of screen so bottom tooltip stays unobstructed
        const targetTopY = Math.max(0, window.scrollY + rect.top - 16);
        window.scrollTo({ top: targetTopY, behavior });
      } else {
        const bottomSafe = isMobile ? vh - 210 : vh - 16;
        const outOfView =
          rect.top < 16 ||
          rect.bottom > bottomSafe ||
          rect.left < 8 ||
          rect.right > vw - 8;
        if (outOfView) {
          el.scrollIntoView({
            behavior,
            block: isMobile ? "start" : "center",
            inline: "nearest",
          });
        }
      }
    }

    measureCurrentTarget();
    const t1 = window.setTimeout(measureCurrentTarget, 140);
    const t2 = window.setTimeout(measureCurrentTarget, 340);
    const t3 = window.setTimeout(measureCurrentTarget, 560);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [open, currentStep, measureCurrentTarget]);

  // Re-measure on resize, scroll, and mobile visualViewport changes with rAF throttling
  useEffect(() => {
    if (!open) return;
    let frameId = 0;
    const scheduleMeasure = () => {
      if (frameId) return;
      frameId = window.requestAnimationFrame(() => {
        frameId = 0;
        measureCurrentTarget();
      });
    };

    const vv = window.visualViewport;
    window.addEventListener("resize", scheduleMeasure, { passive: true });
    window.addEventListener("scroll", scheduleMeasure, {
      passive: true,
      capture: true,
    });
    vv?.addEventListener("resize", scheduleMeasure, { passive: true });
    vv?.addEventListener("scroll", scheduleMeasure, { passive: true });
    return () => {
      if (frameId) window.cancelAnimationFrame(frameId);
      window.removeEventListener("resize", scheduleMeasure);
      window.removeEventListener("scroll", scheduleMeasure, true);
      vv?.removeEventListener("resize", scheduleMeasure);
      vv?.removeEventListener("scroll", scheduleMeasure);
    };
  }, [open, measureCurrentTarget]);

  // Measure rendered tooltip height for crisp vertical positioning
  useEffect(() => {
    if (!open || !tooltipRef.current) return;
    const nextH = tooltipRef.current.offsetHeight;
    if (nextH > 0) setTooltipHeight(nextH);
  }, [open, stepIndex, currentStep]);

  const totalSteps = availableSteps.length;
  const isFirst = stepIndex === 0;
  const isLast = stepIndex >= totalSteps - 1;

  const handleNext = useCallback(() => {
    if (isLast) {
      onClose(true);
    } else {
      setStepIndex((prev) => Math.min(totalSteps - 1, prev + 1));
    }
  }, [isLast, onClose, totalSteps]);

  const handlePrev = useCallback(() => {
    setStepIndex((prev) => Math.max(0, prev - 1));
  }, []);

  // Keyboard navigation: Escape, ArrowRight/Enter, ArrowLeft
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose(false);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        handleNext();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        handlePrev();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, handleNext, handlePrev, onClose]);

  const layout = useMemo(
    () =>
      computeTooltipLayout(
        spotlight,
        currentStep?.preferredSide,
        tooltipHeight
      ),
    [spotlight, currentStep?.preferredSide, tooltipHeight]
  );

  if (!open || !currentStep || typeof document === "undefined") {
    return null;
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[70]"
      role="presentation"
      aria-live="polite"
    >
      {/* Click-outside scrim catcher */}
      <button
        type="button"
        tabIndex={-1}
        aria-label="Tutup tur panduan"
        onClick={() => onClose(false)}
        className="fixed inset-0 cursor-default bg-transparent"
      />

      {/* Coach Mark Spotlight Cutout (single GPU-light box-shadow ring) */}
      {spotlight ? (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed border-2 border-spring-mint transition-[top,left,width,height,border-radius] duration-200 ease-out motion-reduce:transition-none"
          style={{
            top: spotlight.top,
            left: spotlight.left,
            width: spotlight.width,
            height: spotlight.height,
            borderRadius: spotlight.radius,
            boxShadow:
              "0 0 0 9999px rgba(0, 0, 0, 0.58), 0 0 0 4px rgba(0, 240, 160, 0.25)",
          }}
        />
      ) : (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 bg-mint-ink/55"
        />
      )}

      {/* Tooltip Tour Balloon */}
      <div
        ref={tooltipRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="onboarding-tour-title"
        aria-describedby="onboarding-tour-desc"
        className="fixed z-[71] flex flex-col gap-2.5 rounded-tl-[8px] rounded-tr-[24px] rounded-br-[24px] rounded-bl-[24px] border border-mint-ink bg-mint-card p-3.5 text-mint-ink shadow-[0_18px_42px_rgba(0,0,0,0.22)] transition-[top,left] duration-200 ease-out motion-reduce:transition-none sm:gap-3 sm:p-4"
        style={{
          top: layout.top,
          left: layout.left,
          width: layout.width,
        }}
      >
        {/* Directional Pointer Arrow */}
        {layout.side === "bottom" && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-[7px] h-3 w-3 rotate-45 border-l border-t border-mint-ink bg-mint-card"
            style={{ left: layout.arrowOffset - 6 }}
          />
        )}
        {layout.side === "top" && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-[7px] h-3 w-3 rotate-45 border-b border-r border-mint-ink bg-mint-card"
            style={{ left: layout.arrowOffset - 6 }}
          />
        )}
        {layout.side === "right" && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -left-[7px] h-3 w-3 rotate-45 border-b border-l border-mint-ink bg-mint-card"
            style={{ top: layout.arrowOffset - 6 }}
          />
        )}
        {layout.side === "left" && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-[7px] h-3 w-3 rotate-45 border-r border-t border-mint-ink bg-mint-card"
            style={{ top: layout.arrowOffset - 6 }}
          />
        )}

        {/* Header Row */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center rounded-full bg-spring-mint px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-mint-ink">
              {stepIndex + 1} / {totalSteps}
            </span>
            <div className="flex items-center gap-1" aria-hidden="true">
              {availableSteps.map((s, idx) => (
                <span
                  key={s.id}
                  className={`h-1.5 rounded-full transition-all duration-150 motion-reduce:transition-none ${
                    idx === stepIndex
                      ? "w-4 bg-mint-ink"
                      : idx < stepIndex
                        ? "w-1.5 bg-spring-mint"
                        : "w-1.5 bg-mint-outline"
                  }`}
                />
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onClose(false)}
            aria-label="Lewati tur panduan"
            className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-mint-outline bg-mint-subtle text-mint-muted transition-colors hover:border-mint-ink hover:text-mint-ink"
          >
            <X size={14} weight="bold" aria-hidden="true" />
          </button>
        </div>

        {/* Copy + Mascot Panda */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          <img
            src="/images/panda-tour.webp"
            alt="Maskot Panda SIAMU"
            width={68}
            height={72}
            decoding="async"
            className="h-14 w-[52px] shrink-0 object-contain drop-shadow-[0_3px_8px_rgba(0,0,0,0.08)] sm:h-[72px] sm:w-[68px]"
          />
          <div className="flex min-w-0 flex-1 flex-col gap-0.5 sm:gap-1">
            <h2
              id="onboarding-tour-title"
              className="font-display text-[15px] font-bold leading-snug text-mint-ink sm:text-[17px]"
            >
              {currentStep.title}
            </h2>
            <p
              id="onboarding-tour-desc"
              className="text-[12.5px] leading-relaxed text-mint-muted sm:text-[13px]"
            >
              {currentStep.description}
            </p>
          </div>
        </div>

        {/* Footer Controls */}
        <div className="flex items-center justify-between gap-2 pt-0.5 sm:pt-1">
          <button
            type="button"
            onClick={() => onClose(false)}
            className="min-h-[40px] whitespace-nowrap rounded-full px-2.5 text-[12px] font-semibold text-mint-muted transition-colors hover:bg-mint-subtle hover:text-mint-ink sm:min-h-[36px]"
          >
            Lewati
          </button>

          <div className="flex items-center gap-1.5">
            {!isFirst && (
              <button
                type="button"
                onClick={handlePrev}
                className="inline-flex min-h-[40px] items-center gap-1 whitespace-nowrap rounded-[28px] border border-mint-outline bg-mint-card px-3 text-[12px] font-semibold text-mint-ink transition-colors hover:border-mint-ink hover:bg-mint-subtle sm:min-h-[36px]"
              >
                <ArrowLeft size={13} weight="bold" aria-hidden="true" />
                <span>Kembali</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleNext}
              className={`inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-[28px] px-4 text-[12px] font-semibold transition-colors sm:min-h-[36px] ${
                isLast
                  ? "border border-mint-ink bg-spring-mint text-mint-ink hover:bg-spring-mint-hover"
                  : "bg-mint-ink text-mint-on-dark hover:bg-mint-ink-hover"
              }`}
            >
              <span>{isLast ? "Selesai" : "Lanjut"}</span>
              {isLast ? (
                <Check size={14} weight="bold" aria-hidden="true" />
              ) : (
                <ArrowRight size={13} weight="bold" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
