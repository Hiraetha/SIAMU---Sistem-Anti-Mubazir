import { useEffect, useRef, useState } from "react";
import {
  Camera,
  CircleNotch,
  CookingPot,
  ImageSquare,
} from "@phosphor-icons/react";
import { apiFetchBlob, getFriendlyErrorMessage } from "../lib/apiClient";
import {
  normalizeLangkahMasak,
  type NormalizedLangkahStep,
} from "../lib/langkahMasak";
import {
  agentApi,
  menuApi,
  type GayaFotoMenu,
  type MenuDto,
} from "../lib/siamuApi";

interface MenuAiDetailPanelProps {
  menu: MenuDto | null;
  isDemoMode: boolean;
  canUseOwnerControls: boolean;
  onRefreshMenus: () => Promise<void>;
  onNotifySuccess: (msg: string) => void;
  onNotifyError: (msg: string) => void;
}

function extractMenus(payload: unknown): MenuDto[] {
  if (Array.isArray(payload)) return payload as MenuDto[];
  if (payload && typeof payload === "object") {
    const obj = payload as { items?: MenuDto[]; data?: MenuDto[] };
    if (Array.isArray(obj.items)) return obj.items;
    if (Array.isArray(obj.data)) return obj.data;
  }
  return [];
}

export function MenuAiDetailPanel({
  menu,
  isDemoMode,
  canUseOwnerControls,
  onRefreshMenus,
  onNotifySuccess,
  onNotifyError,
}: MenuAiDetailPanelProps) {
  const [gayaFoto, setGayaFoto] = useState<GayaFotoMenu>("warung_modern");
  const [catatanVisual, setCatatanVisual] = useState("");

  const [generatingSteps, setGeneratingSteps] = useState(false);
  const [generatingPhoto, setGeneratingPhoto] = useState(false);
  const [pollingFoto, setPollingFoto] = useState(false);

  const [localDeskripsi, setLocalDeskripsi] = useState<string>("");
  const [localEstimasi, setLocalEstimasi] = useState<number | null>(null);
  const [localSteps, setLocalSteps] = useState<NormalizedLangkahStep[]>([]);
  const [localFotoUrl, setLocalFotoUrl] = useState<string | null>(null);
  const [localFotoStatus, setLocalFotoStatus] = useState<string | null>(null);

  const [photoBlobUrl, setPhotoBlobUrl] = useState<string | null>(null);
  const [loadingPhotoBlob, setLoadingPhotoBlob] = useState(false);

  const pollTimerRef = useRef<number | null>(null);

  const clearPollTimer = () => {
    if (pollTimerRef.current !== null) {
      window.clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  useEffect(() => {
    clearPollTimer();
    setPollingFoto(false);
    setLocalDeskripsi(menu?.deskripsi ?? "");
    setLocalEstimasi(menu?.estimasiMenit ?? null);
    setLocalSteps(normalizeLangkahMasak(menu?.langkahMasak));
    setLocalFotoUrl(menu?.fotoUrl ?? null);
    setLocalFotoStatus(menu?.fotoStatus ?? null);
  }, [menu]);

  useEffect(() => {
    return () => {
      clearPollTimer();
    };
  }, []);

  // Load protected menu image (/api/v1/storage/menu/:date/:filename) with Bearer JWT
  useEffect(() => {
    if (!localFotoUrl || isDemoMode) {
      setPhotoBlobUrl(null);
      return;
    }
    let cancelled = false;
    let createdUrl: string | null = null;
    setLoadingPhotoBlob(true);

    apiFetchBlob(localFotoUrl)
      .then((blob) => {
        if (cancelled) return;
        createdUrl = URL.createObjectURL(blob);
        setPhotoBlobUrl(createdUrl);
      })
      .catch(() => {
        if (!cancelled) setPhotoBlobUrl(null);
      })
      .finally(() => {
        if (!cancelled) setLoadingPhotoBlob(false);
      });

    return () => {
      cancelled = true;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [localFotoUrl, isDemoMode]);

  const startPollingMenuPhoto = (menuId: string, attempt = 0) => {
    clearPollTimer();
    if (attempt >= 30) {
      setPollingFoto(false);
      onNotifyError(
        "Pembuatan foto masih diproses di server. Coba muat ulang halaman beberapa saat lagi."
      );
      return;
    }

    setPollingFoto(true);
    pollTimerRef.current = window.setTimeout(async () => {
      try {
        const res = await menuApi.list({ limit: 100 });
        const found = extractMenus(res).find((m) => m.id === menuId);
        if (found?.fotoStatus === "selesai" && found.fotoUrl) {
          setLocalFotoStatus("selesai");
          setLocalFotoUrl(found.fotoUrl);
          setPollingFoto(false);
          await onRefreshMenus();
          onNotifySuccess(`Foto AI untuk "${found.nama}" selesai dibuat.`);
          return;
        }
        if (found?.fotoStatus === "gagal") {
          setLocalFotoStatus("gagal");
          setPollingFoto(false);
          onNotifyError("Pembuatan foto menu gagal diproses oleh server.");
          return;
        }
        startPollingMenuPhoto(menuId, attempt + 1);
      } catch {
        startPollingMenuPhoto(menuId, attempt + 1);
      }
    }, 3000);
  };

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

  const handleGenerateFoto = async () => {
    if (!menu) return;
    if (isDemoMode) {
      onNotifySuccess(
        "Simulasi buat foto menu aktif. Masuk sebagai Pemilik untuk menghasilkan foto menu AI live."
      );
      return;
    }

    setGeneratingPhoto(true);
    try {
      const res = await agentApi.generateFotoMenu(
        menu.id,
        {
          gayaFoto,
          catatanVisual: catatanVisual.trim() || undefined,
        },
        { async: true }
      );
      const status = res.fotoStatus ?? res.menu?.fotoStatus ?? "diproses";
      const url = res.fotoUrl ?? res.menu?.fotoUrl ?? null;
      setLocalFotoStatus(status);
      if (status === "selesai" && url) {
        setLocalFotoUrl(url);
        await onRefreshMenus();
        onNotifySuccess(`Foto menu "${menu.nama}" selesai dibuat.`);
      } else {
        onNotifySuccess(
          `Foto menu "${menu.nama}" sedang diproses (async). Tampilan akan diperbarui otomatis.`
        );
        startPollingMenuPhoto(menu.id, 0);
      }
    } catch (err) {
      onNotifyError(getFriendlyErrorMessage(err));
    } finally {
      setGeneratingPhoto(false);
    }
  };

  if (!menu) return null;

  return (
    <div className="mt-1 flex flex-col gap-3 rounded-[18px] border border-mint-outline bg-mint-subtle p-3.5 text-[12px]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-display text-[14px] font-bold text-mint-ink">
          Detail AI: {menu.nama}
        </span>
        {localEstimasi ? (
          <span className="rounded-full bg-mint-card px-2 py-0.5 text-[11px] font-semibold text-mint-ink">
            ~{localEstimasi} menit
          </span>
        ) : null}
      </div>

      {/* Preview Foto Menu (Authenticated Blob) */}
      <div className="flex items-center gap-3 rounded-[14px] border border-mint-outline bg-mint-card p-2.5">
        {photoBlobUrl ? (
          <img
            src={photoBlobUrl}
            alt={`Foto menu ${menu.nama}`}
            className="h-16 w-16 shrink-0 rounded-[10px] border border-mint-outline object-cover"
          />
        ) : (
          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[10px] bg-mint-subtle text-mint-muted">
            {pollingFoto || loadingPhotoBlob ? (
              <CircleNotch
                size={22}
                weight="bold"
                className="animate-spin text-mint-ink"
                aria-hidden="true"
              />
            ) : (
              <ImageSquare size={22} weight="bold" aria-hidden="true" />
            )}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <div className="font-semibold text-mint-ink">
            {pollingFoto
              ? "Sedang membuat foto menu AI..."
              : photoBlobUrl
                ? "Foto menu siap tampil"
                : localFotoStatus === "gagal"
                  ? "Pembuatan foto gagal, coba lagi"
                  : "Belum ada foto menu AI"}
          </div>
          <p className="text-[11px] text-mint-muted">
            Pilih gaya foto lalu klik Buat Foto Menu AI.
          </p>
        </div>
      </div>

      {/* Feature 3: Generate Foto Menu AI */}
      <div className="flex flex-col gap-2">
        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          <select
            aria-label="Gaya foto menu AI"
            value={gayaFoto}
            onChange={(e) => setGayaFoto(e.target.value as GayaFotoMenu)}
            className="min-h-[36px] rounded-[10px] border border-mint-outline bg-mint-card px-2.5 text-[12px]"
          >
            <option value="warung_modern">Warung Modern</option>
            <option value="studio_cerah">Studio Cerah</option>
            <option value="flat_lay">Flat Lay (Atas)</option>
          </select>
          <input
            aria-label="Catatan visual foto menu"
            type="text"
            value={catatanVisual}
            onChange={(e) => setCatatanVisual(e.target.value)}
            placeholder="Catatan visual (opsional)"
            className="min-h-[36px] rounded-[10px] border border-mint-outline bg-mint-card px-2.5 text-[12px]"
          />
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            disabled={
              generatingSteps || (!isDemoMode && !canUseOwnerControls)
            }
            onClick={() => void handleGenerateLangkahMasak()}
            className="inline-flex min-h-[36px] items-center justify-center gap-1 rounded-full border border-mint-ink bg-mint-card px-3 text-[11px] font-semibold text-mint-ink hover:bg-mint-canvas disabled:opacity-50"
          >
            {generatingSteps ? (
              <CircleNotch
                size={13}
                weight="bold"
                className="animate-spin"
                aria-hidden="true"
              />
            ) : (
              <CookingPot size={13} weight="bold" aria-hidden="true" />
            )}
            <span>Buat Panduan Masak</span>
          </button>
          <button
            type="button"
            disabled={
              generatingPhoto ||
              pollingFoto ||
              (!isDemoMode && !canUseOwnerControls)
            }
            onClick={() => void handleGenerateFoto()}
            className="inline-flex min-h-[36px] items-center justify-center gap-1 rounded-full border border-mint-ink bg-spring-mint px-3 text-[11px] font-semibold text-mint-ink hover:bg-spring-mint-hover disabled:opacity-50"
          >
            {generatingPhoto || pollingFoto ? (
              <CircleNotch
                size={13}
                weight="bold"
                className="animate-spin"
                aria-hidden="true"
              />
            ) : (
              <Camera size={13} weight="bold" aria-hidden="true" />
            )}
            <span>{pollingFoto ? "Memproses..." : "Buat Foto Menu AI"}</span>
          </button>
        </div>
      </div>

      {/* Feature 2 Output: Deskripsi & Langkah Memasak */}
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
