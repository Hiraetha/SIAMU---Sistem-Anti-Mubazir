interface BrandLogoProps {
  inverted?: boolean;
}

export function BrandLogo({ inverted = false }: BrandLogoProps) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      {/* Geometric monogram: 3-gate architectural bar in Spring Mint + Ink */}
      <svg
        width="32"
        height="32"
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          x="1"
          y="1"
          width="30"
          height="30"
          rx="10"
          fill={inverted ? "#00F0A0" : "#000000"}
          stroke={inverted ? "#00F0A0" : "#000000"}
          strokeWidth="2"
        />
        <rect
          x="7"
          y="8"
          width="18"
          height="3.5"
          rx="1.75"
          fill={inverted ? "#000000" : "#00F0A0"}
        />
        <rect
          x="7"
          y="14.25"
          width="13"
          height="3.5"
          rx="1.75"
          fill={inverted ? "#000000" : "#FFFFFF"}
        />
        <rect
          x="7"
          y="20.5"
          width="18"
          height="3.5"
          rx="1.75"
          fill={inverted ? "#000000" : "#00F0A0"}
        />
      </svg>
      <span
        className={`font-display text-2xl font-bold tracking-tight leading-none ${
          inverted ? "text-white" : "text-black"
        }`}
      >
        SIAMU
      </span>
    </span>
  );
}
