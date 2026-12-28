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

type TooltipPlacement = "top" | "bottom" | "right" | "left";

interface AppTooltipProps {
  content: string;
  children: ReactNode;
  placement?: TooltipPlacement;
  className?: string;
  clickToToggle?: boolean;
}

const TOOLTIP_MAX_WIDTH = 250;
const EDGE_MARGIN = 12;

export function AppTooltip({
  content,
  children,
  placement = "top",
  className = "inline-flex items-center",
  clickToToggle = false,
}: AppTooltipProps) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    resolvedPlacement: TooltipPlacement;
  } | null>(null);
  const triggerRef = useRef<HTMLSpanElement>(null);
  const tooltipId = useId();

  const updatePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let resolvedPlacement: TooltipPlacement = placement;
    if (placement === "top" && rect.top < 84) {
      resolvedPlacement = "bottom";
    } else if (placement === "bottom" && vh - rect.bottom < 84) {
      resolvedPlacement = "top";
    } else if (
      placement === "right" &&
      vw - rect.right < TOOLTIP_MAX_WIDTH + EDGE_MARGIN + 10
    ) {
      resolvedPlacement = rect.left > TOOLTIP_MAX_WIDTH + EDGE_MARGIN + 10 ? "left" : "top";
    } else if (
      placement === "left" &&
      rect.left < TOOLTIP_MAX_WIDTH + EDGE_MARGIN + 10
    ) {
      resolvedPlacement = vw - rect.right > TOOLTIP_MAX_WIDTH + EDGE_MARGIN + 10 ? "right" : "top";
    }

    if (resolvedPlacement === "right") {
      setCoords({
        top: Math.min(Math.max(rect.top + rect.height / 2, 36), vh - 36),
        left: rect.right + 10,
        resolvedPlacement,
      });
      return;
    }

    if (resolvedPlacement === "left") {
      setCoords({
        top: Math.min(Math.max(rect.top + rect.height / 2, 36), vh - 36),
        left: rect.left - 10,
        resolvedPlacement,
      });
      return;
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
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        setOpen(false);
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      if (
        triggerRef.current &&
        !triggerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    window.addEventListener("scroll", updatePosition, true);
    window.addEventListener("resize", updatePosition);
    window.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("scroll", updatePosition, true);
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("keydown", onKeyDown, true);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open, updatePosition]);

  if (!content.trim()) {
    return <>{children}</>;
  }

  const getTransform = (p: TooltipPlacement) => {
    switch (p) {
      case "right":
        return "translate(0, -50%)";
      case "left":
        return "translate(-100%, -50%)";
      case "bottom":
        return "translate(-50%, 0)";
      default:
        return "translate(-50%, -100%)";
    }
  };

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
      onMouseDown={() => {
        if (!clickToToggle) setOpen(false);
      }}
      onClick={(e) => {
        if (clickToToggle) {
          e.preventDefault();
          updatePosition();
          setOpen((prev) => !prev);
        }
      }}
      onFocus={(e) => {
        if (
          e.target instanceof HTMLElement &&
          e.target.matches(":focus-visible")
        ) {
          updatePosition();
          setOpen(true);
        }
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
              transform: getTransform(coords.resolvedPlacement),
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
  placement?: TooltipPlacement;
}

export function InfoTooltip({
  content,
  label = "Informasi tambahan",
  placement = "top",
}: InfoTooltipProps) {
  return (
    <AppTooltip content={content} placement={placement} clickToToggle>
      <button
        type="button"
        aria-label={label}
        className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-mint-muted transition-colors hover:text-mint-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-mint-ink"
      >
        <Info size={13} weight="bold" aria-hidden="true" />
      </button>
    </AppTooltip>
  );
}
