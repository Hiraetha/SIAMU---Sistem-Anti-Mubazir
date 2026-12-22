import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  CheckCircle,
  CircleNotch,
  Cpu,
  Play,
  StopCircle,
  WarningCircle,
  X,
} from "@phosphor-icons/react";
import { useAuth } from "../context/AuthContext";
import { useWarung } from "../context/WarungContext";
import { getFriendlyErrorMessage } from "../lib/apiClient";
import { agentApi, type AgentMode, type AgentRunDto } from "../lib/siamuApi";
import { getTodayJakartaIso } from "../lib/siamuAdapters";

interface AgentRunnerModalProps {
  open: boolean;
  onClose: () => void;
}

export function AgentRunnerModal({ open, onClose }: AgentRunnerModalProps) {
  const { isAuthenticated, isOwner } = useAuth();
  const { liveAgentRuns, syncFromBackend } = useWarung();

  const [tanggal, setTanggal] = useState(() => getTodayJakartaIso());
  const [tujuan, setTujuan] = useState(
    "Susun menu harian prioritas bahan hampir kedaluwarsa, hitung HPP, dan siapkan draf approval pemilik"
  );
  const [targetPorsi, setTargetPorsi] = useState("25");
  const [mode, setMode] = useState<AgentMode>("llm");
  const [fallbackOnLlmError, setFallbackOnLlmError] = useState(true);
  const [catatan, setCatatan] = useState("");

  const [running, setRunning] = useState(false);
  const [selectedRun, setSelectedRun] = useState<AgentRunDto | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const handleRunAgent = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setStatusMsg("");

    if (!isAuthenticated || !isOwner) {
      setErrorMsg("Menjalankan Agen AI khusus untuk akun Pemilik yang sudah masuk.");
      return;
    }

    setRunning(true);
    try {
      const created = await agentApi.run({
        tanggal,
        tujuan: tujuan.trim() || undefined,
        targetPorsi: Number(targetPorsi) || 20,
        mode,
        fallbackOnLlmError,
        catatan: catatan.trim() || undefined,
        async: false,
      });

      const detail = created.id
        ? await agentApi.getRun(created.id).catch(() => created)
        : created;
      setSelectedRun(detail);
      setStatusMsg(
        "Agen AI selesai dijalankan. Periksa antrean 3 Gerbang Approval untuk meninjau draf yang dibuat."
      );
      await syncFromBackend();
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err));
    } finally {
      setRunning(false);
    }
  };

  const handleInspectRun = async (runId: string) => {
    setLoadingDetail(true);
    setErrorMsg("");
    try {
      const detail = await agentApi.getRun(runId);
      setSelectedRun(detail);
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err));
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleCancelRun = async (runId: string) => {
    setErrorMsg("");
    try {
      const updated = await agentApi.cancelRun(runId);
      setSelectedRun(updated);
      setStatusMsg("Eksekusi agen dibatalkan.");
      await syncFromBackend();
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err));
    }
  };

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-agent-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-mint-ink/45 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="dash-fade flex max-h-[90dvh] w-full max-w-[820px] flex-col gap-4 overflow-hidden rounded-tl-[8px] rounded-tr-[40px] rounded-br-[40px] rounded-bl-[40px] border border-mint-ink bg-mint-card p-5 shadow-[0_24px_60px_rgba(0,0,0,0.22)] sm:p-6">
        <header className="flex items-start justify-between gap-3 border-b border-mint-outline pb-3">
          <div className="flex flex-col gap-1">
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-spring-mint px-2.5 py-0.5 text-[12px] font-bold text-mint-ink">
              <Cpu size={14} weight="bold" aria-hidden="true" />
              <span>Agen Perencana Dapur (Mastra)</span>
            </span>
            <h2
              id="modal-agent-title"
              className="font-display text-[22px] font-bold leading-tight text-mint-ink"
            >
              Jalankan Agen Menu, HPP, dan Draf Approval
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog agen AI"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-mint-outline bg-mint-subtle text-mint-ink hover:bg-mint-card"
          >
            <X size={18} weight="bold" aria-hidden="true" />
          </button>
        </header>

        {!isAuthenticated ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] border border-mint-ink bg-mint-canvas p-4 text-[13px] text-mint-ink">
            <span>
              Masuk sebagai Pemilik untuk menjalankan endpoint POST /api/v1/agent/run
              dan meninjau log toolCalls secara langsung.
            </span>
            <Link
              to="/login"
              className="inline-flex min-h-[42px] items-center rounded-full bg-mint-ink px-5 text-[13px] font-semibold text-mint-on-dark"
            >
              Masuk Akun Pemilik
            </Link>
          </div>
        ) : !isOwner ? (
          <div className="rounded-[18px] border border-mint-outline bg-mint-subtle p-4 text-[13px] font-medium text-mint-ink">
            Khusus Pemilik: akun Staf tidak memiliki izin untuk memicu Agen AI.
          </div>
        ) : null}

        {errorMsg && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-[14px] border border-mint-ink bg-mint-subtle px-3.5 py-2.5 text-[13px] font-medium text-mint-ink"
          >
            <WarningCircle
              size={18}
              weight="bold"
              aria-hidden="true"
              className="mt-0.5 shrink-0"
            />
            <span>{errorMsg}</span>
          </div>
        )}

        {statusMsg && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-[14px] border border-mint-ink bg-spring-mint/60 px-3.5 py-2.5 text-[13px] font-semibold text-mint-ink"
          >
            <CheckCircle
              size={18}
              weight="bold"
              aria-hidden="true"
              className="mt-0.5 shrink-0"
            />
            <span>{statusMsg}</span>
          </div>
        )}

        <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-y-auto pr-1 md:grid-cols-12">
          {/* Left: Trigger form */}
          <form
            onSubmit={handleRunAgent}
            className="flex flex-col gap-3 md:col-span-6"
          >
            <div className="grid grid-cols-2 gap-2.5">
              <div className="flex flex-col gap-1">
                <label
                  htmlFor="agent-tanggal"
                  className="text-[12px] font-semibold text-mint-ink"
                >
                  Tanggal Operasi
                </label>
                <input
                  id="agent-tanggal"
                  type="date"
                  value={tanggal}
                  onChange={(e) => setTanggal(e.target.value)}
                  className="min-h-[42px] rounded-[12px] border border-mint-outline bg-mint-card px-3 text-[13px]"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label
                  htmlFor="agent-porsi"
                  className="text-[12px] font-semibold text-mint-ink"
                >
                  Target Porsi
                </label>
                <input
                  id="agent-porsi"
                  type="number"
                  min={5}
                  max={500}
                  value={targetPorsi}
                  onChange={(e) => setTargetPorsi(e.target.value)}
                  className="min-h-[42px] rounded-[12px] border border-mint-outline bg-mint-card px-3 text-[13px]"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="agent-mode"
                className="text-[12px] font-semibold text-mint-ink"
              >
                Mode Perencanaan
              </label>
              <select
                id="agent-mode"
                value={mode}
                onChange={(e) => setMode(e.target.value as AgentMode)}
                className="min-h-[42px] rounded-[12px] border border-mint-outline bg-mint-card px-3 text-[13px]"
              >
                <option value="llm">LLM (dengan fallback deterministik)</option>
                <option value="aturan">Aturan Deterministik (cepat, tanpa LLM)</option>
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="agent-tujuan"
                className="text-[12px] font-semibold text-mint-ink"
              >
                Tujuan Rencana Hari Ini
              </label>
              <textarea
                id="agent-tujuan"
                rows={3}
                value={tujuan}
                onChange={(e) => setTujuan(e.target.value)}
                className="rounded-[12px] border border-mint-outline bg-mint-card p-3 text-[13px]"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="agent-catatan"
                className="text-[12px] font-semibold text-mint-ink"
              >
                Catatan Tambahan (Opsional)
              </label>
              <input
                id="agent-catatan"
                type="text"
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                placeholder="Misal: hindari menu gorengan berat"
                className="min-h-[42px] rounded-[12px] border border-mint-outline bg-mint-card px-3 text-[13px]"
              />
            </div>

            <label className="inline-flex items-center gap-2 text-[12px] font-medium text-mint-ink">
              <input
                type="checkbox"
                checked={fallbackOnLlmError}
                onChange={(e) => setFallbackOnLlmError(e.target.checked)}
              />
              <span>Otomatis fallback ke mode aturan jika LLM sedang padat</span>
            </label>

            <button
              type="submit"
              disabled={running || !isAuthenticated || !isOwner}
              className="mt-1 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-[28px] bg-mint-ink px-5 text-[14px] font-semibold text-mint-on-dark hover:bg-mint-ink-hover disabled:opacity-50"
            >
              {running ? (
                <CircleNotch
                  size={17}
                  weight="bold"
                  aria-hidden="true"
                  className="animate-spin"
                />
              ) : (
                <Play size={17} weight="bold" aria-hidden="true" />
              )}
              <span>{running ? "Menjalankan Agen..." : "Jalankan Agen Sekarang"}</span>
            </button>
          </form>

          {/* Right: Run history & toolCalls inspection */}
          <div className="flex flex-col gap-3 rounded-[20px] border border-mint-outline bg-mint-subtle p-4 md:col-span-6">
            <h3 className="font-display text-[16px] font-bold text-mint-ink">
              Riwayat &amp; Ringkasan Tool Calls
            </h3>

            {selectedRun ? (
              <div className="flex flex-col gap-2.5 rounded-[16px] border border-mint-ink bg-mint-card p-3.5 text-[12px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-mint-ink">
                    Status: {selectedRun.status ?? "selesai"} ({selectedRun.mode ?? mode})
                  </span>
                  {selectedRun.status === "running" && (
                    <button
                      type="button"
                      onClick={() => void handleCancelRun(selectedRun.id)}
                      className="inline-flex items-center gap-1 rounded-full border border-mint-ink px-2.5 py-0.5 text-[11px] font-semibold text-mint-ink"
                    >
                      <StopCircle size={13} weight="bold" aria-hidden="true" />
                      <span>Batalkan</span>
                    </button>
                  )}
                </div>

                {selectedRun.ringkasan && (
                  <p className="whitespace-pre-line leading-relaxed text-mint-ink">
                    {selectedRun.ringkasan}
                  </p>
                )}

                {selectedRun.approvalIds && selectedRun.approvalIds.length > 0 && (
                  <div className="rounded-[10px] bg-spring-mint/60 px-2.5 py-1.5 font-semibold text-mint-ink">
                    {selectedRun.approvalIds.length} draf approval masuk ke
                    Gerbang Pemilik.
                  </div>
                )}

                {selectedRun.toolCalls && selectedRun.toolCalls.length > 0 && (
                  <div className="flex flex-col gap-1.5 border-t border-mint-outline pt-2">
                    <span className="font-bold text-mint-muted">
                      Tool Calls ({selectedRun.toolCalls.length}):
                    </span>
                    <ul className="flex max-h-[160px] flex-col gap-1 overflow-y-auto">
                      {selectedRun.toolCalls.map((tc, idx) => (
                        <li
                          key={`${tc.name ?? tc.tool ?? "tool"}-${idx}`}
                          className="flex items-center justify-between gap-2 rounded-[10px] bg-mint-subtle px-2.5 py-1.5"
                        >
                          <span className="truncate font-mono text-[11px] font-semibold text-mint-ink">
                            {tc.name ?? tc.tool ?? `step-${idx + 1}`}
                          </span>
                          <span className="shrink-0 text-[11px] text-mint-muted">
                            {tc.status ?? "ok"}
                            {tc.durationMs ? ` · ${tc.durationMs}ms` : ""}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : loadingDetail ? (
              <div className="flex items-center gap-2 text-[13px] text-mint-muted">
                <CircleNotch size={16} className="animate-spin" aria-hidden="true" />
                <span>Memuat detail eksekusi...</span>
              </div>
            ) : null}

            {liveAgentRuns.length === 0 ? (
              <p className="text-[13px] text-mint-muted">
                Belum ada riwayat eksekusi agen pada sesi ini.
              </p>
            ) : (
              <ul className="flex flex-col gap-2">
                {liveAgentRuns.slice(0, 6).map((run) => (
                  <li key={run.id}>
                    <button
                      type="button"
                      onClick={() => void handleInspectRun(run.id)}
                      className={`flex w-full items-center justify-between gap-2 rounded-[14px] border px-3 py-2 text-left text-[12px] transition-colors ${
                        selectedRun?.id === run.id
                          ? "border-mint-ink bg-mint-card"
                          : "border-mint-outline bg-mint-card/70 hover:bg-mint-card"
                      }`}
                    >
                      <span className="min-w-0 truncate font-semibold text-mint-ink">
                        {run.tujuan || run.tanggal || run.id}
                      </span>
                      <span className="shrink-0 rounded-full bg-mint-subtle px-2 py-0.5 text-[11px] font-bold text-mint-ink">
                        {run.status ?? "selesai"}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
