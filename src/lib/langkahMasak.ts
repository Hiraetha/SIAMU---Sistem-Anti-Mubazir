export interface LangkahMasakStepDto {
  langkahKe?: number;
  judul?: string;
  instruksi?: string;
  durasiMenit?: number;
  tips?: string;
}

export type LangkahMasakRaw =
  | Array<LangkahMasakStepDto | string | Record<string, unknown>>
  | string
  | null
  | undefined;

export interface NormalizedLangkahStep {
  langkahKe: number;
  judul?: string;
  instruksi: string;
  durasiMenit?: number;
  tips?: string;
}

function readOptionalText(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function readOptionalMinutes(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    return value;
  }
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return undefined;
}

/**
 * Normalizes backend `langkahMasak` payloads — which may be an array of
 * structured objects `{ langkahKe, judul, instruksi, durasiMenit, tips }`,
 * an array of strings, or a newline-delimited string — into safe display items
 * that never render `[object Object]`.
 */
export function normalizeLangkahMasak(
  raw: LangkahMasakRaw
): NormalizedLangkahStep[] {
  if (!raw) return [];

  if (typeof raw === "string") {
    return raw
      .split(/\r?\n/)
      .map((line) => line.replace(/^\d+[.)]\s*/, "").trim())
      .filter(Boolean)
      .map((instruksi, idx) => ({
        langkahKe: idx + 1,
        instruksi,
      }));
  }

  if (!Array.isArray(raw)) return [];

  const result: NormalizedLangkahStep[] = [];

  for (let idx = 0; idx < raw.length; idx += 1) {
    const item = raw[idx];
    if (typeof item === "string") {
      const text = item.replace(/^\d+[.)]\s*/, "").trim();
      if (text) {
        result.push({ langkahKe: result.length + 1, instruksi: text });
      }
      continue;
    }

    if (item && typeof item === "object") {
      const obj = item as Record<string, unknown>;
      const judul = readOptionalText(obj.judul ?? obj.title);
      const instruksi =
        readOptionalText(
          obj.instruksi ?? obj.deskripsi ?? obj.step ?? obj.teks ?? obj.text
        ) ?? judul;
      if (!instruksi) continue;

      const rawNum = obj.langkahKe ?? obj.urutan ?? obj.nomor;
      const langkahKe =
        typeof rawNum === "number" && Number.isFinite(rawNum) && rawNum > 0
          ? rawNum
          : result.length + 1;

      result.push({
        langkahKe,
        judul: judul && judul !== instruksi ? judul : undefined,
        instruksi,
        durasiMenit: readOptionalMinutes(obj.durasiMenit ?? obj.estimasiMenit),
        tips: readOptionalText(obj.tips ?? obj.catatan),
      });
    }
  }

  return result;
}

/**
 * Converts normalized steps into the structured payload expected by
 * `POST /api/v1/menu` (`langkahMasak`).
 */
export function toLangkahMasakPayload(
  raw: LangkahMasakRaw
): LangkahMasakStepDto[] {
  return normalizeLangkahMasak(raw).map((step, idx) => ({
    langkahKe: step.langkahKe || idx + 1,
    judul: step.judul ?? `Langkah ${idx + 1}`,
    instruksi: step.instruksi,
    ...(step.durasiMenit !== undefined ? { durasiMenit: step.durasiMenit } : {}),
    ...(step.tips ? { tips: step.tips } : {}),
  }));
}
