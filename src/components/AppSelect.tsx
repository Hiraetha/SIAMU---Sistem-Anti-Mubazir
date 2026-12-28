import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CaretDown, Check } from "@phosphor-icons/react";
import { AppTooltip } from "./AppTooltip";

export interface AppSelectOption {
  value: string;
  label: string;
}

interface AppSelectProps {
  id?: string;
  ariaLabel?: string;
  value: string;
  onChange: (next: string) => void;
  options: readonly AppSelectOption[];
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  wrapperClassName?: string;
}

export function AppSelect({
  id,
  ariaLabel,
  value,
  onChange,
  options,
  placeholder = "Pilih opsi",
  disabled = false,
  className = "min-h-[40px] rounded-[12px] px-3 text-[13px]",
  wrapperClassName = "",
}: AppSelectProps) {
  const [open, setOpen] = useState(false);
  const [isTruncated, setIsTruncated] = useState(false);
  const [menuPos, setMenuPos] = useState<{
    top: number;
    left: number;
    width: number;
    maxHeight: number;
  } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listboxRef = useRef<HTMLUListElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);

  const updateMenuPosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (rect.width === 0 || rect.bottom < 0 || rect.top > vh) {
      setOpen(false);
      return;
    }
    const width = Math.min(Math.max(rect.width, 140), vw - 24);
    const left = Math.min(Math.max(rect.left, 12), vw - width - 12);
    const top = rect.bottom + 6;
    const availableBelow = Math.max(120, Math.min(220, vh - top - 12));
    setMenuPos({ top, left, width, maxHeight: availableBelow });
  }, []);

  useEffect(() => {
    if (!open) return;
    updateMenuPosition();
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        rootRef.current &&
        !rootRef.current.contains(target) &&
        (!listboxRef.current || !listboxRef.current.contains(target))
      ) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    const onScrollOrResize = () => updateMenuPosition();
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("scroll", onScrollOrResize, true);
    window.addEventListener("resize", onScrollOrResize);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("scroll", onScrollOrResize, true);
      window.removeEventListener("resize", onScrollOrResize);
    };
  }, [open, updateMenuPosition]);

  const selectedOption = options.find((opt) => opt.value === value);
  const displayLabel = selectedOption?.label ?? placeholder;
  const isPlaceholder = !selectedOption || selectedOption.value === "";

  const checkTruncated = () => {
    const el = labelRef.current;
    setIsTruncated(Boolean(el && el.scrollWidth > el.clientWidth + 1));
  };

  return (
    <div ref={rootRef} className={`relative ${wrapperClassName}`}>
      <AppTooltip
        content={!open && isTruncated ? displayLabel : ""}
        className="block w-full"
      >
        <button
          ref={triggerRef}
          id={id}
          type="button"
          disabled={disabled}
          aria-label={ariaLabel}
          aria-haspopup="listbox"
          aria-expanded={open}
          onMouseEnter={checkTruncated}
          onFocus={checkTruncated}
          onClick={() => {
            if (!disabled) {
              updateMenuPosition();
              setOpen((prev) => !prev);
            }
          }}
          className={`flex w-full items-center justify-between gap-2 border border-mint-outline bg-mint-card text-left font-medium transition-colors hover:border-mint-ink focus:border-mint-ink focus:outline-none focus:ring-1 focus:ring-mint-ink disabled:cursor-not-allowed disabled:opacity-50 ${
            isPlaceholder ? "text-mint-muted" : "text-mint-ink"
          } ${className}`}
        >
          <span ref={labelRef} className="min-w-0 flex-1 truncate">
            {displayLabel}
          </span>
          <CaretDown
            size={13}
            weight="bold"
            aria-hidden="true"
            className={`shrink-0 text-mint-muted transition-transform duration-150 ${
              open ? "rotate-180 text-mint-ink" : ""
            }`}
          />
        </button>
      </AppTooltip>

      {open &&
        menuPos &&
        typeof document !== "undefined" &&
        createPortal(
          <ul
            ref={listboxRef}
            role="listbox"
            aria-labelledby={id}
            style={{
              top: menuPos.top,
              left: menuPos.left,
              width: menuPos.width,
              maxHeight: menuPos.maxHeight,
            }}
            className="dash-fade fixed z-[75] overflow-y-auto rounded-[14px] border border-mint-ink bg-mint-card p-1 shadow-[0_12px_28px_rgba(0,0,0,0.16)]"
          >
            {options.length === 0 ? (
              <li className="px-2.5 py-2 text-[12px] text-mint-muted">
                Belum ada pilihan
              </li>
            ) : (
              options.map((opt) => {
                const selected = opt.value === value;
                return (
                  <li
                    key={`${opt.value}-${opt.label}`}
                    role="option"
                    aria-selected={selected}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onChange(opt.value);
                        setOpen(false);
                      }}
                      className={`flex w-full items-center justify-between gap-2 rounded-[10px] px-2.5 py-1.5 text-left text-[12px] font-semibold leading-snug transition-colors ${
                        selected
                          ? "bg-mint-ink text-mint-on-dark"
                          : "text-mint-ink hover:bg-mint-subtle"
                      }`}
                    >
                      <span className="min-w-0 flex-1 break-words">
                        {opt.label}
                      </span>
                      {selected && (
                        <Check
                          size={13}
                          weight="bold"
                          aria-hidden="true"
                          className="shrink-0"
                        />
                      )}
                    </button>
                  </li>
                );
              })
            )}
          </ul>,
          document.body
        )}
    </div>
  );
}
