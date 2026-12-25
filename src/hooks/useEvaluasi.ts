import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../context/AuthContext";
import { useWarung } from "../context/WarungContext";
import { ApiError, getFriendlyErrorMessage } from "../lib/apiClient";
import {
  advanceSimulasiAfterSubmit,
  createSimulasiRonde1,
  type SimulasiEvaluasiState,
  type SimulasiLogEntry,
} from "../lib/evaluasiSimulator";
import { evaluasiQueryKeys } from "../lib/queryClient";
import {
  evaluasiApi,
  type DrafJawabanItem,
  type Evaluasi,
  type JawabanItem,
  type KandidatAgentEvaluasi,
  type KejadianStream,
  type MulaiEvaluasiRequest,
  type SesiPertanyaan,
} from "../lib/siamuApi";

export type StreamConnectionState =
  | "idle"
  | "connecting"
  | "connected"
  | "reconnecting"
  | "closed";

function formatNowClock(): string {
  return new Date().toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function describeStreamEvent(ev: KejadianStream): {
  ringkasan: string;
  status: "OK" | "INFO" | "GALAT";
} | null {
  switch (ev.event) {
    case "ping":
      return null;
    case "run.mulai":
      return {
        ringkasan: ev.data.simulasi
          ? "Run evaluasi simulasi dimulai."
          : "Agen evaluasi harian mulai bekerja.",
        status: "INFO",
      };
    case "langkah.mulai":
      return {
        ringkasan: ev.data.label || `Menjalankan langkah #${ev.data.urutan}`,
        status: "INFO",
      };
    case "langkah.selesai":
      return {
        ringkasan:
          ev.data.hasilRingkas ||
          `Langkah #${ev.data.urutan} selesai (${ev.data.latensiMs} ms).`,
        status: ev.data.status === "OK" ? "OK" : "GALAT",
      };
    case "pertanyaan.diajukan":
      return {
        ringkasan: `Ronde ${ev.data.ronde}/${ev.data.maksRonde}: ${ev.data.jumlah} pertanyaan siap dijawab.`,
        status: "OK",
      };
    case "evaluasi.diperbarui":
      return {
        ringkasan: "Perhitungan evaluasi deterministik diperbarui.",
        status: "OK",
      };
    case "saran.dibuat":
      return {
        ringkasan:
          ev.data.jenis === "HARGA"
            ? "Saran penyesuaian harga dibuat dan dikirim ke Approval Center."
            : "Saran penyesuaian porsi (kuantitas) siap ditinjau.",
        status: "OK",
      };
    case "approval.dibuat":
      return {
        ringkasan: `Draf approval dibuat: ${ev.data.ringkasan}`,
        status: "OK",
      };
    case "run.akhir":
      return {
        ringkasan: `Proses agen selesai (status: ${ev.data.status}).`,
        status: ev.data.status === "GAGAL" ? "GALAT" : "OK",
      };
    case "run.gagal":
      return {
        ringkasan: ev.data.pesan || "Run evaluasi gagal dijalankan.",
        status: "GALAT",
      };
    default:
      return null;
  }
}

export function useEvaluasi() {
  const queryClient = useQueryClient();
  const { isAuthenticated } = useAuth();
  const { recipes, syncFromBackend } = useWarung();

  const [simState, setSimState] = useState<SimulasiEvaluasiState | null>(null);
  const [trackedEvaluasiId, setTrackedEvaluasiId] = useState<string | null>(
    null
  );
  const [trackedSesiId, setTrackedSesiId] = useState<string | null>(null);
  const [trackedRunId, setTrackedRunId] = useState<string | null>(null);
  const [streamStatus, setStreamStatus] =
    useState<StreamConnectionState>("idle");
  const [lastPingAt, setLastPingAt] = useState<string | null>(null);
  const [liveLogs, setLiveLogs] = useState<SimulasiLogEntry[]>([]);
  const [streamError, setStreamError] = useState<string>("");
  const [selectedEvaluasiId, setSelectedEvaluasiId] = useState<string | null>(
    null
  );
  const [startingRunUntil, setStartingRunUntil] = useState<number>(0);
  const [submittedSesiId, setSubmittedSesiId] = useState<string | null>(null);
  const [awaitingAnswerUntil, setAwaitingAnswerUntil] = useState<number>(0);

  const lastEventIdRef = useRef<string | undefined>(undefined);

  const isPollingPending =
    startingRunUntil > Date.now() || awaitingAnswerUntil > Date.now();

  // 1. Recovery otomatis lewat GET /api/v1/evaluasi/aktif saat halaman dibuka/refresh
  const aktifQuery = useQuery({
    queryKey: evaluasiQueryKeys.aktif(),
    queryFn: evaluasiApi.getAktif,
    enabled: isAuthenticated && !simState,
    refetchInterval: () =>
      startingRunUntil > Date.now() || awaitingAnswerUntil > Date.now()
        ? 2000
        : false,
  });

  // 1b. Daftar riwayat evaluasi (GET /api/v1/evaluasi)
  const riwayatQuery = useQuery({
    queryKey: [...evaluasiQueryKeys.all, "list"] as const,
    queryFn: evaluasiApi.list,
    enabled: isAuthenticated,
  });

  const riwayatEvaluasi: Evaluasi[] = useMemo(() => {
    const raw = riwayatQuery.data;
    if (!raw) return [];
    if (Array.isArray(raw)) return raw;
    if (Array.isArray(raw.items)) return raw.items;
    if (Array.isArray(raw.data)) return raw.data;
    return [];
  }, [riwayatQuery.data]);

  // 1c. Daftar kandidat rencana menu dari log Agen AI (GET /api/v1/evaluasi/kandidat-agent)
  const kandidatAgentQuery = useQuery({
    queryKey: [...evaluasiQueryKeys.all, "kandidat-agent"] as const,
    queryFn: evaluasiApi.listKandidatAgent,
    enabled: isAuthenticated,
  });

  const kandidatAgent: KandidatAgentEvaluasi[] = useMemo(() => {
    const raw = kandidatAgentQuery.data;
    if (!raw) return [];
    if (Array.isArray(raw)) return raw;
    if (Array.isArray(raw.items)) return raw.items;
    if (Array.isArray(raw.kandidat)) return raw.kandidat;
    return [];
  }, [kandidatAgentQuery.data]);

  // Simpan ID evaluasi aktif di memori sesi saat ini agar ketika status berubah
  // menjadi SELESAI (dan /aktif jadi null), hasil langsung tetap tampil;
  // tetapi saat halaman di-refresh, tampilan awal kembali bersih (riwayat dibuka via klik).
  useEffect(() => {
    const activeId = aktifQuery.data?.evaluasi?.id;
    if (activeId) {
      setTrackedEvaluasiId(activeId);
    }
    if (aktifQuery.data?.sesiAktif) {
      setStartingRunUntil(0);
    }
  }, [aktifQuery.data?.evaluasi?.id, aktifQuery.data?.sesiAktif]);

  const liveEvaluasiId =
    selectedEvaluasiId ??
    aktifQuery.data?.evaluasi?.id ??
    trackedEvaluasiId ??
    null;

  const detailQuery = useQuery({
    queryKey: evaluasiQueryKeys.detail(liveEvaluasiId ?? ""),
    queryFn: () => evaluasiApi.getDetail(liveEvaluasiId!),
    enabled: isAuthenticated && !simState && Boolean(liveEvaluasiId),
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      if (
        isPollingPending ||
        (status === "BERJALAN" && streamStatus !== "connected")
      ) {
        return 2000;
      }
      return false;
    },
  });

  const liveEvaluasi: Evaluasi | null =
    detailQuery.data ?? aktifQuery.data?.evaluasi ?? null;

  // Hentikan loading/polling otomatis begitu ronde baru muncul atau evaluasi selesai
  useEffect(() => {
    if (awaitingAnswerUntil <= Date.now()) return;
    const nextSesiId = aktifQuery.data?.sesiAktif?.id ?? null;
    const status = liveEvaluasi?.status;
    const hasNewRound = Boolean(nextSesiId && nextSesiId !== submittedSesiId);
    const isTerminal =
      status === "SELESAI" || status === "DATA_KURANG" || status === "GAGAL";

    if (hasNewRound || isTerminal) {
      setAwaitingAnswerUntil(0);
      setSubmittedSesiId(null);
      void queryClient.invalidateQueries({
        queryKey: [...evaluasiQueryKeys.all, "list"],
      });
    }
  }, [
    aktifQuery.data?.sesiAktif?.id,
    awaitingAnswerUntil,
    liveEvaluasi?.status,
    queryClient,
    submittedSesiId,
  ]);

  const liveSesiId =
    trackedSesiId ??
    aktifQuery.data?.sesiAktif?.id ??
    liveEvaluasi?.sesiAktifId ??
    null;

  const sesiQuery = useQuery({
    queryKey: evaluasiQueryKeys.sesi(liveSesiId ?? ""),
    queryFn: () => evaluasiApi.getSesi(liveSesiId!),
    enabled:
      isAuthenticated &&
      !simState &&
      Boolean(liveSesiId) &&
      (liveEvaluasi?.status === "MENUNGGU_JAWABAN" ||
        aktifQuery.data?.sesiAktif?.id === liveSesiId),
    initialData:
      aktifQuery.data?.sesiAktif && aktifQuery.data.sesiAktif.id === liveSesiId
        ? aktifQuery.data.sesiAktif
        : undefined,
  });

  const activeRunId = trackedRunId ?? liveEvaluasi?.runId ?? null;
  const shouldStream =
    isAuthenticated &&
    !simState &&
    Boolean(activeRunId) &&
    (!liveEvaluasi ||
      liveEvaluasi.status === "BERJALAN" ||
      liveEvaluasi.status === "MENUNGGU_JAWABAN");

  const pushLiveLog = useCallback(
    (event: string, ringkasan: string, status: "OK" | "INFO" | "GALAT") => {
      setLiveLogs((prev) => [
        ...prev.slice(-24),
        {
          id: `sse-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          waktu: formatNowClock(),
          event,
          ringkasan,
          status,
        },
      ]);
    },
    []
  );

  // 2. SSE Stream (fetch + Authorization Bearer + Last-Event-ID + TanStack invalidateQueries)
  useEffect(() => {
    if (!shouldStream || !activeRunId) {
      setStreamStatus("idle");
      return;
    }

    setStreamStatus("connecting");
    setStreamError("");

    const unsubscribe = evaluasiApi.subscribeRunEvents(activeRunId, {
      lastEventId: lastEventIdRef.current,
      onOpen: () => {
        setStreamStatus("connected");
        setStreamError("");
      },
      onEvent: (ev, rawFrame) => {
        if (rawFrame.id) {
          lastEventIdRef.current = rawFrame.id;
        }

        if (ev.event === "ping") {
          setLastPingAt(ev.data.waktuServer || formatNowClock());
          return;
        }

        const desc = describeStreamEvent(ev);
        if (desc) {
          pushLiveLog(ev.event, desc.ringkasan, desc.status);
        }

        if (ev.event === "pertanyaan.diajukan") {
          setTrackedSesiId(ev.data.sesiId);
          void queryClient.invalidateQueries({
            queryKey: evaluasiQueryKeys.sesi(ev.data.sesiId),
          });
          void queryClient.invalidateQueries({
            queryKey: evaluasiQueryKeys.aktif(),
          });
        } else if (ev.event === "evaluasi.diperbarui") {
          setTrackedEvaluasiId(ev.data.evaluasiId);
          void queryClient.invalidateQueries({
            queryKey: evaluasiQueryKeys.detail(ev.data.evaluasiId),
          });
          void queryClient.invalidateQueries({
            queryKey: evaluasiQueryKeys.aktif(),
          });
        } else if (ev.event === "saran.dibuat") {
          if (liveEvaluasiId) {
            void queryClient.invalidateQueries({
              queryKey: evaluasiQueryKeys.detail(liveEvaluasiId),
            });
          }
          void queryClient.invalidateQueries({
            queryKey: evaluasiQueryKeys.aktif(),
          });
          if (ev.data.jenis === "HARGA" || ev.data.approvalId) {
            void syncFromBackend();
          }
        } else if (ev.event === "approval.dibuat") {
          void syncFromBackend();
        } else if (ev.event === "run.akhir") {
          if (liveEvaluasiId) {
            void queryClient.invalidateQueries({
              queryKey: evaluasiQueryKeys.detail(liveEvaluasiId),
            });
          }
          void queryClient.invalidateQueries({
            queryKey: evaluasiQueryKeys.aktif(),
          });
          void syncFromBackend();
          setStreamStatus("closed");
        } else if (ev.event === "run.gagal") {
          setStreamError(
            ev.data.pesan || "Agen evaluasi gagal menyelesaikan proses."
          );
          if (liveEvaluasiId) {
            void queryClient.invalidateQueries({
              queryKey: evaluasiQueryKeys.detail(liveEvaluasiId),
            });
          }
          setStreamStatus("closed");
        }
      },
      onError: (_err, willRetry) => {
        setStreamStatus(willRetry ? "reconnecting" : "closed");
        if (!willRetry) {
          setStreamError(
            "Koneksi live SSE terputus; halaman tetap menyinkronkan data secara otomatis."
          );
        }
      },
      onClose: () => {
        setStreamStatus((prev) =>
          prev === "reconnecting" ? "reconnecting" : "closed"
        );
      },
    });

    return () => {
      unsubscribe();
    };
  }, [
    activeRunId,
    liveEvaluasiId,
    pushLiveLog,
    queryClient,
    shouldStream,
    syncFromBackend,
  ]);

  // 3. Mutations
  const mulaiMutation = useMutation({
    mutationFn: async (
      payload: MulaiEvaluasiRequest & { forceSimulasi?: boolean }
    ) => {
      const { forceSimulasi, ...req } = payload;
      if (!isAuthenticated || forceSimulasi || req.modeDemo) {
        const nextSim = createSimulasiRonde1(
          req.tanggal,
          req.tipeHari ?? "KERJA",
          recipes
        );
        setSimState(nextSim);
        setStreamError("");
        return {
          evaluasiId: nextSim.evaluasi.id,
          runId: nextSim.evaluasi.runId,
          simulasi: true,
        };
      }

      setSimState(null);
      setSelectedEvaluasiId(null);
      lastEventIdRef.current = undefined;
      setLiveLogs([]);
      setStreamError("");
      const created = await evaluasiApi.mulai(req);
      setTrackedEvaluasiId(created.evaluasiId);
      setTrackedRunId(created.runId);
      setTrackedSesiId(null);
      setStartingRunUntil(Date.now() + 25_000);
      await queryClient.invalidateQueries({
        queryKey: evaluasiQueryKeys.all,
      });
      return { ...created, simulasi: false };
    },
  });

  const simpanDrafMutation = useMutation({
    mutationFn: async (args: {
      sesiId: string;
      versi?: number;
      jawaban: JawabanItem[];
    }) => {
      if (simState) {
        const nextDraf: Record<string, DrafJawabanItem> = {};
        for (const item of args.jawaban) {
          nextDraf[item.pertanyaanId] =
            item.status === "DIJAWAB"
              ? { status: "DIJAWAB", nilai: item.nilai }
              : { status: item.status };
        }
        setSimState((prev) =>
          prev && prev.sesiAktif
            ? {
                ...prev,
                sesiAktif: {
                  ...prev.sesiAktif,
                  draf: nextDraf,
                },
              }
            : prev
        );
        return simState.sesiAktif;
      }

      try {
        const updated = await evaluasiApi.simpanDraf(args.sesiId, {
          versi: args.versi,
          jawaban: args.jawaban,
        });
        queryClient.setQueryData(
          evaluasiQueryKeys.sesi(args.sesiId),
          updated
        );
        return updated;
      } catch (err) {
        if (err instanceof ApiError && err.code === "KONFLIK_VERSI") {
          void queryClient.invalidateQueries({
            queryKey: evaluasiQueryKeys.sesi(args.sesiId),
          });
        }
        throw err;
      }
    },
  });

  const kirimJawabanMutation = useMutation({
    mutationFn: async (args: {
      sesiId: string;
      versi?: number;
      jawaban: JawabanItem[];
      idempotencyKey?: string;
    }) => {
      if (simState) {
        await new Promise((resolve) => window.setTimeout(resolve, 260));
        setSimState((prev) =>
          prev ? advanceSimulasiAfterSubmit(prev, args.jawaban, recipes) : prev
        );
        return { simulasi: true };
      }

      try {
        const res = await evaluasiApi.kirimJawaban(
          args.sesiId,
          {
            versi: args.versi,
            jawaban: args.jawaban,
          },
          args.idempotencyKey
        );
        const resolvedEvalId = res?.evaluasi?.id ?? liveEvaluasiId;
        if (resolvedEvalId) {
          setTrackedEvaluasiId(resolvedEvalId);
        }
        setTrackedSesiId(null);
        setSubmittedSesiId(args.sesiId);
        const immediateStatus = res?.evaluasi?.status;
        const alreadyDone =
          immediateStatus === "SELESAI" ||
          immediateStatus === "DATA_KURANG" ||
          immediateStatus === "GAGAL";
        if (!alreadyDone) {
          setAwaitingAnswerUntil(Date.now() + 25_000);
        } else {
          setAwaitingAnswerUntil(0);
        }
        if (res?.evaluasi && resolvedEvalId) {
          queryClient.setQueryData(
            evaluasiQueryKeys.detail(resolvedEvalId),
            res.evaluasi
          );
        }
        await Promise.all([
          queryClient.invalidateQueries({
            queryKey: evaluasiQueryKeys.aktif(),
          }),
          resolvedEvalId
            ? queryClient.invalidateQueries({
                queryKey: evaluasiQueryKeys.detail(resolvedEvalId),
              })
            : Promise.resolve(),
          queryClient.invalidateQueries({
            queryKey: [...evaluasiQueryKeys.all, "list"],
          }),
        ]);
        return res;
      } catch (err) {
        if (
          err instanceof ApiError &&
          (err.code === "KONFLIK_VERSI" || err.code === "SESI_KEDALUWARSA")
        ) {
          void queryClient.invalidateQueries({
            queryKey: evaluasiQueryKeys.sesi(args.sesiId),
          });
          void queryClient.invalidateQueries({
            queryKey: evaluasiQueryKeys.aktif(),
          });
        }
        throw err;
      }
    },
  });

  const terapkanSaranMutation = useMutation({
    mutationFn: async (saranId: string) => {
      if (simState) {
        setSimState((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            evaluasi: {
              ...prev.evaluasi,
              saran: prev.evaluasi.saran.map((s) =>
                s.id === saranId ? { ...s, status: "DITERAPKAN" } : s
              ),
            },
            logs: [
              ...prev.logs,
              {
                id: `log-terapkan-${Date.now()}`,
                waktu: formatNowClock(),
                event: "saran.diterapkan",
                ringkasan: "Target porsi besok diperbarui (Simulasi).",
                status: "OK",
              },
            ],
          };
        });
        return;
      }

      await evaluasiApi.terapkanSaran(saranId);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: evaluasiQueryKeys.aktif() }),
        liveEvaluasiId
          ? queryClient.invalidateQueries({
              queryKey: evaluasiQueryKeys.detail(liveEvaluasiId),
            })
          : Promise.resolve(),
        syncFromBackend(),
      ]);
    },
  });

  const abaikanSaranMutation = useMutation({
    mutationFn: async (saranId: string) => {
      if (simState) {
        setSimState((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            evaluasi: {
              ...prev.evaluasi,
              saran: prev.evaluasi.saran.map((s) =>
                s.id === saranId ? { ...s, status: "DIABAIKAN" } : s
              ),
            },
          };
        });
        return;
      }

      await evaluasiApi.abaikanSaran(saranId);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: evaluasiQueryKeys.aktif() }),
        liveEvaluasiId
          ? queryClient.invalidateQueries({
              queryKey: evaluasiQueryKeys.detail(liveEvaluasiId),
            })
          : Promise.resolve(),
      ]);
    },
  });

  const exitSimulasi = useCallback(() => {
    setSimState(null);
    setStreamError("");
    if (isAuthenticated) {
      void queryClient.invalidateQueries({
        queryKey: evaluasiQueryKeys.aktif(),
      });
    }
  }, [isAuthenticated, queryClient]);

  const refreshLive = useCallback(async () => {
    if (!isAuthenticated) return;
    setSimState(null);
    await queryClient.invalidateQueries({ queryKey: evaluasiQueryKeys.all });
  }, [isAuthenticated, queryClient]);

  const activeEvaluasi: Evaluasi | null = simState
    ? simState.evaluasi
    : liveEvaluasi;

  const activeSesi: SesiPertanyaan | null = useMemo(() => {
    if (simState) return simState.sesiAktif;
    if (sesiQuery.data) return sesiQuery.data;
    return aktifQuery.data?.sesiAktif ?? null;
  }, [aktifQuery.data?.sesiAktif, sesiQuery.data, simState]);

  const isSimulasi = Boolean(simState || activeEvaluasi?.simulasi);
  const logs = simState ? simState.logs : liveLogs;

  const selectEvaluasiById = useCallback((id: string) => {
    setSimState(null);
    setSelectedEvaluasiId(id);
    setTrackedEvaluasiId(id);
  }, []);

  const isProcessingAnswer =
    !simState &&
    (awaitingAnswerUntil > Date.now() || startingRunUntil > Date.now());

  return {
    evaluasi: activeEvaluasi,
    sesiAktif: activeSesi,
    riwayatEvaluasi,
    selectEvaluasiById,
    kandidatAgent,
    isLoadingKandidat: isAuthenticated && kandidatAgentQuery.isLoading,
    isProcessingAnswer,
    isSimulasi,
    isLoadingInitial:
      isAuthenticated && !simState && (aktifQuery.isLoading || detailQuery.isLoading),
    initialError:
      isAuthenticated && !simState && aktifQuery.error
        ? getFriendlyErrorMessage(aktifQuery.error)
        : "",
    streamStatus: simState ? ("connected" as StreamConnectionState) : streamStatus,
    lastPingAt,
    streamError,
    logs,
    mulaiMutation,
    simpanDrafMutation,
    kirimJawabanMutation,
    terapkanSaranMutation,
    abaikanSaranMutation,
    exitSimulasi,
    refreshLive,
  };
}
