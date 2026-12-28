import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  BookOpenText,
  CircleNotch,
  Clock,
  CookingPot,
  X,
} from "@phosphor-icons/react";
import { getFriendlyErrorMessage } from "../lib/apiClient";
import {
  normalizeLangkahMasak,
  type NormalizedLangkahStep,
} from "../lib/langkahMasak";
import { agentApi, type MenuDto } from "../lib/siamuApi";
import { AppTooltip } from "./AppTooltip";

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
  const [modalOpen, setModalOpen] = useState(false);

  const [localDeskripsi, setLocalDeskripsi] = useState<string>("");
  const [localEstimasi, setLocalEstimasi] = useState<number | null>(null);
  const [localSteps, setLocalSteps] = useState<NormalizedLangkahStep[]>([]);

  useEffect(() => {
    setLocalDeskripsi(menu?.deskripsi ?? "");
    setLocalEstimasi(menu?.estimasiMenit ?? null);
    setLocalSteps(normalizeLangkahMasak(menu?.langkahMasak));
  }, [menu?.id, menu?.deskripsi, menu?.estimasiMenit, menu?.langkahMasak]);

  useEffect(() => {
    setModalOpen(false);
  }, [menu?.id]);

  useEffect(() => {
    if (!modalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setModalOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [modalOpen]);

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
      setModalOpen(true);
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
      setModalOpen(true);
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

  const hasGuide = Boolean(localDeskripsi || localSteps.length > 0);

  return (
    <>
      <div className="mt-1 flex flex-col gap-2.5 rounded-[18px] border border-mint-outline bg-mint-subtle p-3.5 text-[12px]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-display text-[14px] font-bold text-mint-ink">
            Panduan Masak AI: {menu.nama}
          </span>
          {(localEstimasi || localSteps.length > 0) && (
            <span className="rounded-full bg-mint-card px-2.5 py-0.5 text-[11px] font-semibold text-mint-ink">
              {localEstimasi ? `~${localEstimasi} mnt` : ""}
              {localEstimasi && localSteps.length > 0 ? " · " : ""}
              {localSteps.length > 0 ? `${localSteps.length} langkah` : ""}
            </span>
          )}
        </div>

        {localDeskripsi ? (
          <p className="line-clamp-2 text-[11px] leading-relaxed text-mint-muted">
            {localDeskripsi}
          </p>
        ) : (
          <p className="text-[11px] text-mint-muted">
            Buat panduan langkah memasak otomatis untuk staf dapur.
          </p>
        )}

        <div className={hasGuide ? "grid grid-cols-2 gap-2" : "flex"}>
          <button
            type="button"
            disabled={generatingSteps || (!isDemoMode && !canUseOwnerControls)}
            onClick={() => void handleGenerateLangkahMasak()}
            className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-full border border-mint-ink bg-spring-mint px-3.5 text-[12px] font-semibold text-mint-ink hover:bg-spring-mint-hover disabled:opacity-50"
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
            <span>
              {hasGuide ? "Buat Ulang" : "Buat Panduan Masak"}
            </span>
          </button>

          {hasGuide && (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-full bg-mint-ink px-3.5 text-[12px] font-semibold text-mint-on-dark hover:bg-mint-ink-hover"
            >
              <BookOpenText size={14} weight="bold" aria-hidden="true" />
              <span>Lihat Panduan</span>
            </button>
          )}
        </div>
      </div>

      {/* Pop-up Modal Panduan Memasak (Portal ke document.body agar selalu menempel di viewport) */}
      {modalOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-panduan-masak-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-mint-ink/45 p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) setModalOpen(false);
            }}
          >
          <div className="dash-fade flex max-h-[85dvh] w-full max-w-[640px] flex-col gap-4 overflow-hidden rounded-tl-[8px] rounded-tr-[36px] rounded-br-[36px] rounded-bl-[36px] border border-mint-ink bg-mint-card p-5 shadow-[0_24px_60px_rgba(0,0,0,0.22)] sm:p-6">
            <header className="flex items-start justify-between gap-3 border-b border-mint-outline pb-3">
              <div className="flex flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-spring-mint px-2.5 py-0.5 text-[11px] font-bold text-mint-ink">
                    <CookingPot size={13} weight="bold" aria-hidden="true" />
                    <span>Panduan Masak AI</span>
                  </span>
                  {localEstimasi ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-mint-outline bg-mint-subtle px-2.5 py-0.5 text-[11px] font-semibold text-mint-ink">
                      <Clock size={12} weight="bold" aria-hidden="true" />
                      <span>~{localEstimasi} menit</span>
                    </span>
                  ) : null}
                </div>
                <h3
                  id="modal-panduan-masak-title"
                  className="font-display text-[20px] font-bold leading-tight text-mint-ink"
                >
                  {menu.nama}
                </h3>
              </div>

              <AppTooltip content="Tutup jendela (Esc)">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label="Tutup panduan masak"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-mint-outline bg-mint-subtle text-mint-ink hover:bg-mint-card"
                >
                  <X size={16} weight="bold" aria-hidden="true" />
                </button>
              </AppTooltip>
            </header>

            <div className="flex flex-1 flex-col gap-3 overflow-y-auto pr-1">
              {localDeskripsi && (
                <p className="rounded-[14px] border border-mint-outline bg-mint-canvas/70 p-3 text-[13px] leading-relaxed text-mint-ink">
                  {localDeskripsi}
                </p>
              )}

              {localSteps.length > 0 && (
                <ol className="flex flex-col gap-2.5 text-[13px] leading-relaxed text-mint-ink">
                  {localSteps.map((step, idx) => (
                    <li
                      key={`${step.langkahKe}-${idx}`}
                      className="rounded-[16px] border border-mint-outline bg-mint-subtle p-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-display text-[14px] font-bold text-mint-ink">
                          {step.langkahKe}.{" "}
                          {step.judul ?? `Langkah ${step.langkahKe}`}
                        </span>
                        {step.durasiMenit ? (
                          <span className="rounded-full bg-mint-card px-2.5 py-0.5 text-[11px] font-semibold text-mint-muted">
                            ~{step.durasiMenit} mnt
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1 text-mint-ink">{step.instruksi}</p>
                      {step.tips && (
                        <p className="mt-1.5 rounded-[10px] bg-mint-card px-2.5 py-1.5 text-[12px] text-mint-muted">
                          <strong className="text-mint-ink">Tips:</strong>{" "}
                          {step.tips}
                        </p>
                      )}
                    </li>
                  ))}
                </ol>
              )}
            </div>

            <footer className="flex items-center justify-end gap-2 border-t border-mint-outline pt-3">
              <button
                type="button"
                disabled={
                  generatingSteps || (!isDemoMode && !canUseOwnerControls)
                }
                onClick={() => void handleGenerateLangkahMasak()}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-mint-outline bg-mint-subtle px-4 text-[13px] font-semibold text-mint-ink hover:bg-mint-card disabled:opacity-50"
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
                <span>Perbarui Panduan</span>
              </button>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="min-h-[40px] rounded-full bg-mint-ink px-5 text-[13px] font-semibold text-mint-on-dark hover:bg-mint-ink-hover"
              >
                Tutup
              </button>
            </footer>
          </div>
        </div>,
          document.body
        )}
    </>
  );
}
