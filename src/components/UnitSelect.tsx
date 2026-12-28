import { AppSelect } from "./AppSelect";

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
  return (
    <AppSelect
      id={id}
      value={value}
      onChange={onChange}
      options={options.map((u) => ({ value: u, label: u }))}
      className={className}
    />
  );
}
