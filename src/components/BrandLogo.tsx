interface BrandLogoProps {
  inverted?: boolean;
}

export function BrandLogo({ inverted = false }: BrandLogoProps) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        width="32"
        height="32"
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          width="32"
          height="32"
          rx="10"
          fill={inverted ? "#FFFFFF" : "#15803D"}
        />
        <rect
          x="7"
          y="9"
          width="18"
          height="3"
          rx="1.5"
          fill={inverted ? "#15803D" : "#FAFAF7"}
        />
        <rect
          x="7"
          y="14.5"
          width="12"
          height="3"
          rx="1.5"
          fill={inverted ? "#15803D" : "#FAFAF7"}
        />
        <circle cx="23.5" cy="16" r="2" fill="#EA580C" />
        <rect
          x="7"
          y="20"
          width="18"
          height="3"
          rx="1.5"
          fill={inverted ? "#15803D" : "#FAFAF7"}
        />
      </svg>
      <span
        className={`text-xl font-extrabold tracking-tight leading-none ${
          inverted ? "text-white" : "text-ink"
        }`}
      >
        SIAMU
      </span>
    </span>
  );
}
