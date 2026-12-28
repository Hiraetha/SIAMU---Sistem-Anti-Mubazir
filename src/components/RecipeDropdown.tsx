import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { CaretDown, Check } from "@phosphor-icons/react";
import { formatRupiah, type RecipeItem } from "../data/warungSeed";

interface RecipeDropdownProps {
  recipes: RecipeItem[];
  activeRecipe: RecipeItem;
  onSelect: (recipeId: string) => void;
}

export function RecipeDropdown({
  recipes,
  activeRecipe,
  onSelect,
}: RecipeDropdownProps) {
  const [open, setOpen] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState<number>(() =>
    Math.max(
      0,
      recipes.findIndex((r) => r.id === activeRecipe.id)
    )
  );
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    if (!open) return;

    const activeIdx = Math.max(
      0,
      recipes.findIndex((r) => r.id === activeRecipe.id)
    );
    setHighlightedIdx(activeIdx);

    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleGlobalKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleGlobalKey);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleGlobalKey);
    };
  }, [open, recipes, activeRecipe.id]);

  useEffect(() => {
    if (open) {
      optionRefs.current[highlightedIdx]?.scrollIntoView({ block: "nearest" });
    }
  }, [open, highlightedIdx]);

  const handleSelect = (recipeId: string) => {
    onSelect(recipeId);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
    }
  };

  const handleListKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setHighlightedIdx((prev) => (prev + 1) % recipes.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setHighlightedIdx((prev) => (prev - 1 + recipes.length) % recipes.length);
    } else if (event.key === "Home") {
      event.preventDefault();
      setHighlightedIdx(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setHighlightedIdx(recipes.length - 1);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      const target = recipes[highlightedIdx];
      if (target) handleSelect(target.id);
    }
  };

  return (
    <div ref={containerRef} className="relative z-30 shrink-0">
      <button
        ref={triggerRef}
        id="select-all-recipes"
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls="recipe-listbox"
        aria-label={`Pilih resep warung, saat ini ${activeRecipe.nama}`}
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={handleTriggerKeyDown}
        className={`flex min-h-[42px] w-full items-center justify-between gap-2.5 rounded-[18px] border px-3.5 py-1.5 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mint-ink ${
          open
            ? "border-mint-ink bg-mint-card shadow-[0_4px_14px_rgba(0,26,14,0.08)]"
            : "border-mint-ink/25 bg-mint-subtle hover:border-mint-ink hover:bg-mint-card"
        }`}
      >
        <span className="flex min-w-0 flex-1 items-center gap-2">
          <span className="min-w-0 truncate font-display text-[15px] font-bold text-mint-ink">
            {activeRecipe.nama}
          </span>
        </span>

        <span className="flex shrink-0 items-center gap-2">
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
              activeRecipe.prioritasAntiLimbah
                ? "bg-spring-mint text-mint-ink"
                : "border border-mint-outline bg-mint-card text-mint-muted"
            }`}
          >
            {activeRecipe.prioritasAntiLimbah ? "Prioritas" : "Reguler"}
          </span>
          <CaretDown
            size={16}
            weight="bold"
            aria-hidden="true"
            className={`text-mint-ink transition-transform duration-150 motion-reduce:transition-none ${
              open ? "rotate-180" : ""
            }`}
          />
        </span>
      </button>

      {open && (
        <div
          id="recipe-listbox"
          role="listbox"
          aria-label={`Daftar ${recipes.length} resep warung`}
          tabIndex={-1}
          onKeyDown={handleListKeyDown}
          className="dash-fade absolute inset-x-0 top-full mt-1.5 max-h-[256px] overflow-y-auto rounded-[22px] border border-mint-ink bg-mint-card p-1.5 shadow-[0_16px_36px_rgba(0,26,14,0.14)]"
        >
          {recipes.map((recipe, idx) => {
            const isSelected = recipe.id === activeRecipe.id;
            const isHighlighted = idx === highlightedIdx;
            return (
              <button
                key={recipe.id}
                ref={(el) => {
                  optionRefs.current[idx] = el;
                }}
                type="button"
                role="option"
                aria-selected={isSelected}
                onMouseEnter={() => setHighlightedIdx(idx)}
                onClick={() => handleSelect(recipe.id)}
                className={`flex min-h-[40px] w-full items-center justify-between gap-2 rounded-[14px] px-3 py-2 text-left transition-colors duration-100 ${
                  isSelected
                    ? "bg-mint-ink text-mint-on-dark"
                    : isHighlighted
                      ? "bg-mint-canvas text-mint-ink"
                      : "text-mint-ink hover:bg-mint-canvas"
                }`}
              >
                <span className="flex min-w-0 flex-1 items-center gap-2">
                  <span className="truncate text-[13px] font-semibold">
                    {recipe.nama}
                  </span>
                  {recipe.prioritasAntiLimbah && (
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        isSelected
                          ? "bg-spring-mint text-mint-ink"
                          : "bg-spring-mint/85 text-mint-ink"
                      }`}
                    >
                      Prioritas
                    </span>
                  )}
                </span>

                <span className="flex shrink-0 items-center gap-2">
                  <span
                    className={`text-[11px] font-semibold tabular-nums ${
                      isSelected ? "text-mint-on-dark/80" : "text-mint-muted"
                    }`}
                  >
                    HPP {formatRupiah(recipe.hppPerPorsi)}
                  </span>
                  {isSelected && (
                    <Check
                      size={15}
                      weight="bold"
                      aria-hidden="true"
                      className="text-spring-mint"
                    />
                  )}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
