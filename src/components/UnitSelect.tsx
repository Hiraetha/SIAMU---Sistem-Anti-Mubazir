  import { useEffect, useRef, useState } from "react";
import { CaretDown, Check } from "@phosphor-icons/react";

export const BASE_UNITS = ["gram", "ml", "pcs"] as const;

export const MARKET_UNITS = [
  "kg",
  "gram",
  "liter",
  "ml",
  "pcs",
  "ikat",
  "karung",
  "bungkus",
  "botol",
  "jerigen",
  "rak",
  "dus",
] as const;

interface UnitSelectProps {
  id: string;
  value: string;
  onChange: (next: string) => void;
  options?: readonly string[];
  className?: string;
}

export function UnitSelect({
  id,
  value,
  onChange,
  options = MARKET_UNITS,
  className = "min-h-[38px] rounded-[10px] px-2.5 text-[12px]",
}: UnitSelectProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`flex w-full items-center justify-between gap-2 border border-mint-outline bg-mint-card text-left font-medium text-mint-ink transition-colors hover:border-mint-ink focus:border-mint-ink focus:outline-none focus:ring-1 focus:ring-mint-ink ${className}`}
      >
        <span className="truncate">{value}</span>
        <CaretDown
          size={13}
          weight="bold"
          aria-hidden="true"
          className={`shrink-0 text-mint-muted transition-transform duration-150 ${
            open ? "rotate-180 text-mint-ink" : ""
          }`}
        />
      </button>

      {open && (
        <ul
          role="listbox"
          aria-labelledby={id}
          className="dash-fade absolute left-0 right-0 top-full z-40 mt-1.5 max-h-[180px] overflow-y-auto rounded-[14px] border border-mint-ink bg-mint-card p-1 shadow-[0_12px_28px_rgba(0,0,0,0.14)]"
        >
          {options.map((unit) => {
            const selected = unit === value;
            return (
              <li key={unit} role="option" aria-selected={selected}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(unit);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-[10px] px-2.5 py-1.5 text-left text-[12px] font-semibold transition-colors ${
                    selected
                      ? "bg-mint-ink text-mint-on-dark"
                      : "text-mint-ink hover:bg-mint-subtle"
                  }`}
                >
                  <span>{unit}</span>
                  {selected && (
                    <Check size={13} weight="bold" aria-hidden="true" />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
