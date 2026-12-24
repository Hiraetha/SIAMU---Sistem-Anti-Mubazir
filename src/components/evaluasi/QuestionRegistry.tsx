import { useState, type ReactNode } from "react";
import {
  Check,
  Clock,
  Info,
  Lock,
  Minus,
  Plus,
  Question,
  SkipForward,
} from "@phosphor-icons/react";
import type {
  DrafJawabanItem,
  NilaiJawabanTerisi,
  Pertanyaan,
  TipePertanyaan,
} from "../../lib/contracts/kontrak-evaluasi";

export interface QuestionRendererProps {
  pertanyaan: Pertanyaan;
  value: NilaiJawabanTerisi | undefined;
  disabled: boolean;
  onChange: (nilai: NilaiJawabanTerisi) => void;
}

type QuestionRendererComponent = (props: QuestionRendererProps) => ReactNode;

function buildTimePresets(min = "08:00", maks = "21:00"): string[] {
  const candidates = ["10:00", "11:30", "12:30", "14:00", "16:00", "18:30"];
  return candidates.filter((t) => t >= min && t <= maks).slice(0, 4);
}

const PilihanTunggalInput: QuestionRendererComponent = ({
  pertanyaan,
  value,
  disabled,
  onChange,
}) => {
  const opsi = pertanyaan.opsi ?? [];
  const selected = typeof value === "string" ? value : "";

  return (
    <div
      role="radiogroup"
      aria-label={pertanyaan.teks}
      className="grid grid-cols-1 gap-2 sm:grid-cols-2"
    >
      {opsi.map((opt) => {
        const isActive = selected === opt.nilai;
        return (
          <button
            key={opt.nilai}
            type="button"
            role="radio"
            aria-checked={isActive}
            disabled={disabled}
            onClick={() => onChange(opt.nilai)}
            className={`flex min-h-[48px] items-center justify-between gap-2 rounded-[16px] border px-4 py-2.5 text-left text-[14px] font-semibold transition-colors duration-150 ${
              isActive
                ? "border-mint-ink bg-spring-mint text-mint-ink"
                : "border-mint-outline bg-mint-card text-mint-ink hover:bg-mint-subtle"
            } disabled:opacity-55`}
          >
            <span className="leading-snug">{opt.label}</span>
            <span
              aria-hidden="true"
              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                isActive
                  ? "border-mint-ink bg-mint-ink text-mint-on-dark"
                  : "border-mint-outline bg-mint-card"
              }`}
            >
              {isActive && <Check size={12} weight="bold" />}
            </span>
          </button>
        );
      })}
    </div>
  );
};

const PilihanGandaInput: QuestionRendererComponent = ({
  pertanyaan,
  value,
  disabled,
  onChange,
}) => {
  const opsi = pertanyaan.opsi ?? [];
  const selectedList = Array.isArray(value) ? value : [];

  const toggleValue = (nilai: string) => {
    const exists = selectedList.includes(nilai);
    const next = exists
      ? selectedList.filter((item) => item !== nilai)
      : [...selectedList, nilai];
    onChange(next);
  };

  return (
    <div
      role="group"
      aria-label={pertanyaan.teks}
      className="flex flex-col gap-2"
    >
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {opsi.map((opt) => {
          const isActive = selectedList.includes(opt.nilai);
          return (
            <button
              key={opt.nilai}
              type="button"
              role="checkbox"
              aria-checked={isActive}
              disabled={disabled}
              onClick={() => toggleValue(opt.nilai)}
              className={`flex min-h-[48px] items-center justify-between gap-2 rounded-[16px] border px-4 py-2.5 text-left text-[14px] font-semibold transition-colors duration-150 ${
                isActive
                  ? "border-mint-ink bg-spring-mint text-mint-ink"
                  : "border-mint-outline bg-mint-card text-mint-ink hover:bg-mint-subtle"
              } disabled:opacity-55`}
            >
              <span className="leading-snug">{opt.label}</span>
              <span
                aria-hidden="true"
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-[6px] border ${
                  isActive
                    ? "border-mint-ink bg-mint-ink text-mint-on-dark"
                    : "border-mint-outline bg-mint-card"
                }`}
              >
                {isActive && <Check size={12} weight="bold" />}
              </span>
            </button>
          );
        })}
      </div>
      <span className="text-[12px] font-medium text-mint-muted">
        Bisa pilih lebih dari satu ({selectedList.length} dipilih).
      </span>
    </div>
  );
};

const AngkaInput: QuestionRendererComponent = ({
  pertanyaan,
  value,
  disabled,
  onChange,
}) => {
  const min = pertanyaan.angka?.min ?? 0;
  const maks = pertanyaan.angka?.maks ?? 9999;
  const langkah = pertanyaan.angka?.langkah ?? 1;
  const satuan = pertanyaan.angka?.satuan;
  const numericVal = typeof value === "number" && !Number.isNaN(value) ? value : "";
  const inputId = `eval-angka-${pertanyaan.id}`;

  const clampAndSet = (next: number) => {
    const clamped = Math.min(maks, Math.max(min, next));
    onChange(clamped);
  };

  const stepDelta = (delta: number) => {
    const base =
      typeof numericVal === "number"
        ? numericVal
        : typeof pertanyaan.bawaan === "number"
          ? pertanyaan.bawaan
          : min;
    clampAndSet(base + delta);
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={disabled || (typeof numericVal === "number" && numericVal <= min)}
          onClick={() => stepDelta(-langkah)}
          aria-label={`Kurangi ${langkah}${satuan ? ` ${satuan}` : ""}`}
          className="flex h-[48px] w-[48px] shrink-0 items-center justify-center rounded-[14px] border border-mint-outline bg-mint-subtle text-mint-ink transition-colors hover:bg-mint-card disabled:opacity-45"
        >
          <Minus size={18} weight="bold" aria-hidden="true" />
        </button>

        <div className="relative flex-1">
          <label htmlFor={inputId} className="sr-only">
            {pertanyaan.teks}
          </label>
          <input
            id={inputId}
            type="number"
            inputMode="numeric"
            min={min}
            max={maks}
            step={langkah}
            disabled={disabled}
            value={numericVal}
            placeholder={
              typeof pertanyaan.bawaan === "number"
                ? String(pertanyaan.bawaan)
                : String(min)
            }
            onChange={(e) => {
              const raw = e.target.value.trim();
              if (raw === "") return;
              const parsed = Number(raw);
              if (!Number.isNaN(parsed)) {
                onChange(parsed);
              }
            }}
            className="h-[48px] w-full rounded-[14px] border border-mint-outline bg-mint-card px-4 pr-16 text-[16px] font-bold text-mint-ink focus:border-mint-ink focus:outline-none disabled:bg-mint-subtle"
          />
          {satuan && (
            <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[13px] font-semibold text-mint-muted">
              {satuan}
            </span>
          )}
        </div>

        <button
          type="button"
          disabled={disabled || (typeof numericVal === "number" && numericVal >= maks)}
          onClick={() => stepDelta(langkah)}
          aria-label={`Tambah ${langkah}${satuan ? ` ${satuan}` : ""}`}
          className="flex h-[48px] w-[48px] shrink-0 items-center justify-center rounded-[14px] border border-mint-outline bg-mint-subtle text-mint-ink transition-colors hover:bg-mint-card disabled:opacity-45"
        >
          <Plus size={18} weight="bold" aria-hidden="true" />
        </button>
      </div>

      <span className="text-[12px] font-medium text-mint-muted">
        Rentang: {min} sampai {maks}
        {satuan ? ` ${satuan}` : ""} (kelipatan {langkah}).
      </span>
    </div>
  );
};

const YaTidakInput: QuestionRendererComponent = ({
  pertanyaan,
  value,
  disabled,
  onChange,
}) => {
  const isYes = value === true;
  const isNo = value === false;

  return (
    <div
      role="radiogroup"
      aria-label={pertanyaan.teks}
      className="grid grid-cols-2 gap-2.5"
    >
      <button
        type="button"
        role="radio"
        aria-checked={isYes}
        disabled={disabled}
        onClick={() => onChange(true)}
        className={`flex min-h-[50px] items-center justify-center gap-2 rounded-[16px] border px-4 py-2.5 text-[15px] font-bold transition-colors ${
          isYes
            ? "border-mint-ink bg-spring-mint text-mint-ink"
            : "border-mint-outline bg-mint-card text-mint-ink hover:bg-mint-subtle"
        } disabled:opacity-55`}
      >
        {isYes && <Check size={16} weight="bold" aria-hidden="true" />}
        <span>Ya</span>
      </button>

      <button
        type="button"
        role="radio"
        aria-checked={isNo}
        disabled={disabled}
        onClick={() => onChange(false)}
        className={`flex min-h-[50px] items-center justify-center gap-2 rounded-[16px] border px-4 py-2.5 text-[15px] font-bold transition-colors ${
          isNo
            ? "border-mint-ink bg-mint-ink text-mint-on-dark"
            : "border-mint-outline bg-mint-card text-mint-ink hover:bg-mint-subtle"
        } disabled:opacity-55`}
      >
        {isNo && <Check size={16} weight="bold" aria-hidden="true" />}
        <span>Tidak</span>
      </button>
    </div>
  );
};

const WaktuInput: QuestionRendererComponent = ({
  pertanyaan,
  value,
  disabled,
  onChange,
}) => {
  const min = pertanyaan.waktu?.min ?? "06:00";
  const maks = pertanyaan.waktu?.maks ?? "22:00";
  const current = typeof value === "string" ? value : "";
  const presets = buildTimePresets(min, maks);
  const inputId = `eval-waktu-${pertanyaan.id}`;

  return (
    <div className="flex flex-col gap-2.5">
      <div className="relative">
        <label htmlFor={inputId} className="sr-only">
          {pertanyaan.teks}
        </label>
        <Clock
          size={18}
          weight="bold"
          aria-hidden="true"
          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-mint-muted"
        />
        <input
          id={inputId}
          type="time"
          min={min}
          max={maks}
          disabled={disabled}
          value={current}
          onChange={(e) => {
            if (e.target.value) onChange(e.target.value);
          }}
          className="h-[48px] w-full rounded-[14px] border border-mint-outline bg-mint-card pl-10 pr-4 text-[16px] font-bold text-mint-ink focus:border-mint-ink focus:outline-none disabled:bg-mint-subtle"
        />
      </div>

      {presets.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[12px] font-medium text-mint-muted">
            Pilihan cepat:
          </span>
          {presets.map((preset) => {
            const active = current === preset;
            return (
              <button
                key={preset}
                type="button"
                disabled={disabled}
                onClick={() => onChange(preset)}
                className={`min-h-[38px] rounded-full border px-3 text-[13px] font-semibold transition-colors ${
                  active
                    ? "border-mint-ink bg-spring-mint text-mint-ink"
                    : "border-mint-outline bg-mint-subtle text-mint-ink hover:bg-mint-card"
                } disabled:opacity-50`}
              >
                {preset}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

const SkalaInput: QuestionRendererComponent = ({
  pertanyaan,
  value,
  disabled,
  onChange,
}) => {
  const min = pertanyaan.skala?.min ?? 1;
  const maks = pertanyaan.skala?.maks ?? 5;
  const labels = pertanyaan.skala?.labels;
  const selected = typeof value === "number" ? value : null;

  const points: number[] = [];
  for (let n = min; n <= maks; n += 1) {
    points.push(n);
  }

  return (
    <div className="flex flex-col gap-2">
      <div
        role="radiogroup"
        aria-label={pertanyaan.teks}
        className="grid gap-2"
        style={{
          gridTemplateColumns: `repeat(${Math.min(points.length, 6)}, minmax(0, 1fr))`,
        }}
      >
        {points.map((point) => {
          const isActive = selected === point;
          const pointLabel = labels?.[point];
          return (
            <button
              key={point}
              type="button"
              role="radio"
              aria-checked={isActive}
              aria-label={pointLabel ? `${point}: ${pointLabel}` : String(point)}
              disabled={disabled}
              onClick={() => onChange(point)}
              className={`flex min-h-[52px] flex-col items-center justify-center rounded-[14px] border px-2 py-2 text-center transition-colors ${
                isActive
                  ? "border-mint-ink bg-spring-mint text-mint-ink"
                  : "border-mint-outline bg-mint-card text-mint-ink hover:bg-mint-subtle"
              } disabled:opacity-55`}
            >
              <span className="text-[16px] font-bold leading-none">{point}</span>
              {pointLabel && (
                <span className="mt-1 line-clamp-1 text-[11px] font-semibold text-mint-ink/80">
                  {pointLabel}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {(pertanyaan.skala?.labelMin || pertanyaan.skala?.labelMaks) && (
        <div className="flex items-center justify-between text-[12px] font-medium text-mint-muted">
          <span>
            {min}: {pertanyaan.skala?.labelMin ?? ""}
          </span>
          <span>
            {maks}: {pertanyaan.skala?.labelMaks ?? ""}
          </span>
        </div>
      )}
    </div>
  );
};

const TeksPendekInput: QuestionRendererComponent = ({
  pertanyaan,
  value,
  disabled,
  onChange,
}) => {
  const maxLength = pertanyaan.teksPendek?.maxLength ?? 140;
  const placeholder =
    pertanyaan.teksPendek?.placeholder ?? "Tulis catatan singkat di sini...";
  const current = typeof value === "string" ? value : "";
  const inputId = `eval-teks-${pertanyaan.id}`;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="sr-only">
        {pertanyaan.teks}
      </label>
      <textarea
        id={inputId}
        rows={2}
        maxLength={maxLength}
        disabled={disabled}
        value={current}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="w-full resize-none rounded-[14px] border border-mint-outline bg-mint-card px-3.5 py-2.5 text-[14px] font-medium text-mint-ink placeholder:text-mint-muted focus:border-mint-ink focus:outline-none disabled:bg-mint-subtle"
      />
      <div className="flex justify-end text-[12px] font-medium text-mint-muted">
        <span>
          {current.length}/{maxLength} karakter
        </span>
      </div>
    </div>
  );
};

export const QUESTION_REGISTRY: Record<
  TipePertanyaan,
  QuestionRendererComponent
> = {
  PILIHAN_TUNGGAL: PilihanTunggalInput,
  PILIHAN_GANDA: PilihanGandaInput,
  ANGKA: AngkaInput,
  YA_TIDAK: YaTidakInput,
  WAKTU: WaktuInput,
  SKALA: SkalaInput,
  TEKS_PENDEK: TeksPendekInput,
};

export interface QuestionCardProps {
  index: number;
  pertanyaan: Pertanyaan;
  answer: DrafJawabanItem | undefined;
  isOwner: boolean;
  isDemoMode: boolean;
  validationMessage?: string;
  onAnswerChange: (next: DrafJawabanItem) => void;
}

export function QuestionCard({
  index,
  pertanyaan,
  answer,
  isOwner,
  isDemoMode,
  validationMessage,
  onAnswerChange,
}: QuestionCardProps) {
  const [showReason, setShowReason] = useState(false);

  const Renderer = QUESTION_REGISTRY[pertanyaan.tipe];
  if (!Renderer) {
    return null;
  }

  const roleRestricted =
    !isDemoMode && pertanyaan.peran === "PEMILIK" && !isOwner;
  const currentStatus = answer?.status;
  const currentValue =
    answer?.status === "DIJAWAB" ? answer.nilai : undefined;

  return (
    <article
      className={`dash-fade flex flex-col gap-3.5 rounded-[24px] border bg-mint-card p-4 sm:p-5 ${
        validationMessage
          ? "border-danger bg-danger-soft/30"
          : currentStatus === "DIJAWAB"
            ? "border-mint-ink"
            : "border-mint-outline"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex h-6 min-w-[24px] items-center justify-center rounded-full bg-mint-ink px-2 text-[11px] font-bold text-mint-on-dark">
              {index + 1}
            </span>
            {pertanyaan.wajib ? (
              <span className="rounded-full bg-spring-mint px-2.5 py-0.5 text-[11px] font-bold text-mint-ink">
                Prioritas
              </span>
            ) : (
              <span className="rounded-full bg-mint-subtle px-2.5 py-0.5 text-[11px] font-semibold text-mint-muted">
                Opsional
              </span>
            )}
            {pertanyaan.peran === "PEMILIK" && (
              <span className="inline-flex items-center gap-1 rounded-full border border-mint-outline bg-mint-subtle px-2.5 py-0.5 text-[11px] font-semibold text-mint-ink">
                <Lock size={11} weight="bold" aria-hidden="true" />
                <span>Khusus Pemilik</span>
              </span>
            )}
            {currentStatus === "TIDAK_TAHU" && (
              <span className="rounded-full border border-mint-ink bg-mint-canvas px-2.5 py-0.5 text-[11px] font-bold text-mint-ink">
                Ditandai: Tidak tahu
              </span>
            )}
            {currentStatus === "LEWATI" && (
              <span className="rounded-full border border-mint-outline bg-mint-subtle px-2.5 py-0.5 text-[11px] font-semibold text-mint-muted">
                Dilewati
              </span>
            )}
          </div>

          <h3 className="font-display text-[17px] font-bold leading-snug text-mint-ink sm:text-[18px]">
            {pertanyaan.teks}
          </h3>
        </div>

        <button
          type="button"
          aria-expanded={showReason}
          onClick={() => setShowReason((prev) => !prev)}
          className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-full border border-mint-outline bg-mint-subtle px-2.5 text-[12px] font-semibold text-mint-ink transition-colors hover:bg-mint-card"
        >
          <Info size={14} weight="bold" aria-hidden="true" />
          <span className="hidden sm:inline">Kenapa ditanya?</span>
        </button>
      </div>

      {showReason && (
        <p className="rounded-[14px] border border-mint-outline bg-mint-canvas px-3.5 py-2.5 text-[13px] leading-relaxed text-mint-ink">
          <strong className="font-semibold">Alasan agen:</strong>{" "}
          {pertanyaan.alasan}
        </p>
      )}

      {roleRestricted && (
        <p className="rounded-[14px] border border-mint-ink bg-mint-subtle px-3.5 py-2.5 text-[13px] font-medium text-mint-ink">
          Pertanyaan ini khusus akun Pemilik warung. Anda sebagai Staf dapat
          memilih <strong>Lewati</strong> agar dilanjutkan Pemilik.
        </p>
      )}

      <div className={currentStatus === "TIDAK_TAHU" || currentStatus === "LEWATI" ? "opacity-65" : ""}>
        <Renderer
          pertanyaan={pertanyaan}
          value={currentValue}
          disabled={roleRestricted}
          onChange={(nilai) => onAnswerChange({ status: "DIJAWAB", nilai })}
        />
      </div>

      {validationMessage && (
        <p role="alert" className="text-[13px] font-semibold text-danger">
          {validationMessage}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-mint-outline pt-3">
        <span className="text-[12px] font-medium text-mint-muted">
          Tidak sempat catat atau belum yakin?
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={roleRestricted}
            aria-pressed={currentStatus === "TIDAK_TAHU"}
            onClick={() => onAnswerChange({ status: "TIDAK_TAHU" })}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-semibold transition-colors ${
              currentStatus === "TIDAK_TAHU"
                ? "border-mint-ink bg-mint-ink text-mint-on-dark"
                : "border-mint-outline bg-mint-subtle text-mint-ink hover:bg-mint-card"
            } disabled:opacity-45`}
          >
            <Question size={15} weight="bold" aria-hidden="true" />
            <span>Tidak tahu</span>
          </button>

          <button
            type="button"
            aria-pressed={currentStatus === "LEWATI"}
            onClick={() => onAnswerChange({ status: "LEWATI" })}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-semibold transition-colors ${
              currentStatus === "LEWATI"
                ? "border-mint-ink bg-mint-ink text-mint-on-dark"
                : "border-mint-outline bg-mint-subtle text-mint-ink hover:bg-mint-card"
            }`}
          >
            <SkipForward size={15} weight="bold" aria-hidden="true" />
            <span>Lewati</span>
          </button>
        </div>
      </div>
    </article>
  );
}
