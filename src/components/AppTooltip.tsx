import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Info } from "@phosphor-icons/react";

interface AppTooltipProps {
  content: string;
  children: ReactNode;
  placement?: "top" | "bottom";
  className?: string;
}

const TOOLTIP_MAX_WIDTH = 250;
const EDGE_MARGIN = 12;

export function AppTooltip({
  content,
  children,
  placement = "top",
  className = "inline-flex items-center",
}: AppTooltipProps) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    resolvedPlacement: "top" | "bottom";
  } | null>(null);
  const triggerRef = useRef<HTMLSpanElement>(null);
  const tooltipId = useId();

  const updatePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let resolvedPlacement = placement;
    if (placement === "top" && rect.top < 84) {
      resolvedPlacement = "bottom";
    } else if (placement === "bottom" && vh - rect.bottom < 84) {
      resolvedPlacement = "top";
    }

    const centerX = rect.left + rect.width / 2;
    const halfWidth = TOOLTIP_MAX_WIDTH / 2;
    const clampedLeft = Math.min(
      Math.max(centerX, EDGE_MARGIN + halfWidth),
      vw - EDGE_MARGIN - halfWidth
    );

    setCoords({
      top: resolvedPlacement === "top" ? rect.top - 8 : rect.bottom + 8,
      left: clampedLeft,
      resolvedPlacement,
    });
  }, [placement]);

  useEffect(() => {
    if (!open) return;
    updatePosition();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("scroll", updatePosition, true);
    window.addEventListener("resize", updatePosition);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("scroll", updatePosition, true);
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, updatePosition]);

  if (!content.trim()) {
    return <>{children}</>;
  }

  return (
    <span
      ref={triggerRef}
      className={className}
      aria-describedby={open ? tooltipId : undefined}
      onMouseEnter={() => {
        updatePosition();
        setOpen(true);
      }}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => {
        updatePosition();
        setOpen(true);
      }}
      onBlur={() => setOpen(false)}
    >
      {children}
      {open &&
        coords &&
        typeof document !== "undefined" &&
        createPortal(
          <span
            id={tooltipId}
            role="tooltip"
            style={{
              top: coords.top,
              left: coords.left,
              maxWidth: TOOLTIP_MAX_WIDTH,
              transform:
                coords.resolvedPlacement === "top"
                  ? "translate(-50%, -100%)"
                  : "translate(-50%, 0)",
            }}
            className="pointer-events-none fixed z-[80]"
          >
            <span className="dash-fade flex items-start gap-2 rounded-tl-[6px] rounded-tr-[16px] rounded-br-[16px] rounded-bl-[16px] border border-mint-ink bg-mint-card px-3 py-2 text-[12px] font-medium leading-snug text-mint-ink shadow-[0_14px_32px_rgba(0,0,0,0.18)]">
              <span
                aria-hidden="true"
                className="mt-1 h-2 w-2 shrink-0 rounded-full border border-mint-ink bg-spring-mint"
              />
              <span>{content}</span>
            </span>
          </span>,
          document.body
        )}
    </span>
  );
}

interface InfoTooltipProps {
  content: string;
  label?: string;
  placement?: "top" | "bottom";
}

export function InfoTooltip({
  content,
  label = "Informasi tambahan",
  placement = "top",
}: InfoTooltipProps) {
  return (
    <AppTooltip content={content} placement={placement}>
      <button
        type="button"
        aria-label={label}
        onClick={(e) => e.preventDefault()}
        className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-mint-muted transition-colors hover:text-mint-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-mint-ink"
      >
        <Info size={13} weight="bold" aria-hidden="true" />
      </button>
    </AppTooltip>
  );
}
