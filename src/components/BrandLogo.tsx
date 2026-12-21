interface BrandLogoProps {
  inverted?: boolean;
}

export function BrandLogo({ inverted = false }: BrandLogoProps) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <img
        src="/icons/logo-256.png"
        alt=""
        aria-hidden="true"
        width={32}
        height={32}
        decoding="async"
        className={`h-8 w-8 shrink-0 object-contain ${
          inverted ? "rounded-[8px] ring-1 ring-white/40" : ""
        }`}
      />
      <span
        className={`font-display text-xl font-bold tracking-tight leading-none ${
          inverted ? "text-white" : "text-ink"
        }`}
      >
        SIAMU
      </span>
    </span>
  );
}
