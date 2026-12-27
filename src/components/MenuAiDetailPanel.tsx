import { useEffect, useState } from "react";
import { CircleNotch, CookingPot } from "@phosphor-icons/react";
import { getFriendlyErrorMessage } from "../lib/apiClient";
import {
  normalizeLangkahMasak,
  type NormalizedLangkahStep,
} from "../lib/langkahMasak";
import { agentApi, type MenuDto } from "../lib/siamuApi";

interface MenuAiDetailPanelProps {
  menu: MenuDto | null;
  isDemoMode: boolean;
  canUseOwnerControls: boolean;
  onRefreshMenus: () => Promise<void>;
  onNotifySuccess: (msg: string) => void;
  onNotifyError: (msg: string) => void;
}

export function MenuAiDetailPanel({
  menu,
  isDemoMode,
  canUseOwnerControls,
  onRefreshMenus,
  onNotifySuccess,
  onNotifyError,
}: MenuAiDetailPanelProps) {
  const [generatingSteps, setGeneratingSteps] = useState(false);

  const [localDeskripsi, setLocalDeskripsi] = useState<string>("");
  const [localEstimasi, setLocalEstimasi] = useState<number | null>(null);
  const [localSteps, setLocalSteps] = useState<NormalizedLangkahStep[]>([]);

  useEffect(() => {
    setLocalDeskripsi(menu?.deskripsi ?? "");
    setLocalEstimasi(menu?.estimasiMenit ?? null);
    setLocalSteps(normalizeLangkahMasak(menu?.langkahMasak));
  }, [menu]);

  const handleGenerateLangkahMasak = async () => {
    if (!menu) return;
    if (isDemoMode) {
      setLocalDeskripsi(
        `Sajian rumahan khas ${menu.nama} dengan bumbu segar pilihan.`
      );
      setLocalEstimasi(20);
      setLocalSteps(
        normalizeLangkahMasak([
          "Siapkan bahan sesuai komposisi resep dan cuci bersih.",
          "Panaskan minyak secukupnya, tumis bumbu hingga harum.",
          "Masukkan bahan utama, masak hingga matang merata dan bumbu meresap.",
          "Koreksi rasa, angkat, dan sajikan hangat untuk pelanggan.",
        ])
      );
      onNotifySuccess("Panduan memasak demo berhasil dibuat.");
      return;
    }

    setGeneratingSteps(true);
    try {
      const res = await agentApi.generateLangkahMasak(menu.id);
      const nextSteps = normalizeLangkahMasak(
        res.langkahMasak ?? res.menu?.langkahMasak
      );
      const nextDesk = res.deskripsi ?? res.menu?.deskripsi ?? "";
      const nextMenit = res.estimasiMenit ?? res.menu?.estimasiMenit ?? null;
      setLocalSteps(nextSteps);
      setLocalDeskripsi(nextDesk);
      setLocalEstimasi(nextMenit);
      await onRefreshMenus();
      onNotifySuccess(
        `Panduan memasak untuk "${menu.nama}" berhasil dibuat dan disimpan.`
      );
    } catch (err) {
      onNotifyError(getFriendlyErrorMessage(err));
    } finally {
      setGeneratingSteps(false);
    }
  };

  if (!menu) return null;

  return (
    <div className="mt-1 flex flex-col gap-3 rounded-[18px] border border-mint-outline bg-mint-subtle p-3.5 text-[12px]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-display text-[14px] font-bold text-mint-ink">
          Panduan Masak AI: {menu.nama}
        </span>
        {localEstimasi ? (
          <span className="rounded-full bg-mint-card px-2 py-0.5 text-[11px] font-semibold text-mint-ink">
            ~{localEstimasi} menit
          </span>
        ) : null}
      </div>

      <button
        type="button"
        disabled={generatingSteps || (!isDemoMode && !canUseOwnerControls)}
        onClick={() => void handleGenerateLangkahMasak()}
        className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-full border border-mint-ink bg-spring-mint px-4 text-[12px] font-semibold text-mint-ink hover:bg-spring-mint-hover disabled:opacity-50"
      >
        {generatingSteps ? (
          <CircleNotch
            size={14}
            weight="bold"
            className="animate-spin"
            aria-hidden="true"
          />
        ) : (
          <CookingPot size={14} weight="bold" aria-hidden="true" />
        )}
        <span>Buat Panduan Masak</span>
      </button>

      {(localDeskripsi || localSteps.length > 0) && (
        <div className="flex flex-col gap-1.5 rounded-[12px] border border-mint-outline bg-mint-card p-3">
          {localDeskripsi && (
            <p className="text-[12px] leading-relaxed text-mint-muted">
              {localDeskripsi}
            </p>
          )}
          {localSteps.length > 0 && (
            <ol className="flex flex-col gap-2 text-[12px] leading-relaxed text-mint-ink">
              {localSteps.map((step, idx) => (
                <li
                  key={`${step.langkahKe}-${idx}`}
                  className="rounded-[10px] bg-mint-subtle p-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <span className="font-bold text-mint-ink">
                      {step.langkahKe}.{" "}
                      {step.judul ?? `Langkah ${step.langkahKe}`}
                    </span>
                    {step.durasiMenit ? (
                      <span className="rounded-full bg-mint-card px-2 py-0.5 text-[10px] font-semibold text-mint-muted">
                        ~{step.durasiMenit} mnt
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-0.5 text-mint-ink">{step.instruksi}</p>
                  {step.tips && (
                    <p className="mt-0.5 text-[11px] text-mint-muted">
                      Tips: {step.tips}
                    </p>
                  )}
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </div>
  );
}
