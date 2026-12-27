import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  INITIAL_INGREDIENTS,
  INITIAL_PO_GATE,
  INITIAL_PRICE_PROPOSALS,
  INITIAL_PUBLISH_GATE,
  INITIAL_RECIPES,
  INITIAL_SUPPLIERS,
  WARUNG_PROFILE,
  type GateStatus,
  type IngredientItem,
  type MenuPublishGateState,
  type PoGateState,
  type PriceProposalItem,
  type RecipeItem,
  type SupplierOption,
} from "../data/warungSeed";
import { getFriendlyErrorMessage } from "../lib/apiClient";
import {
  agentApi,
  approvalApi,
  bahanApi,
  dashboardApi,
  hppApi,
  kontenMenuApi,
  menuApi,
  pengaturanApi,
  stokApi,
  supplierApi,
  type AgentRunDto,
  type ApprovalDecision,
  type ApprovalDto,
  type BahanDto,
  type DashboardSummaryDto,
  type HppCalcItemDto,
  type HppMethod,
  type MenuDto,
  type StokBatchDto,
  type SupplierDto,
} from "../lib/siamuApi";
import {
  adaptLiveIngredients,
  adaptLiveRecipes,
  adaptLiveSuppliers,
  extractArray,
  getTodayJakartaIso,
} from "../lib/siamuAdapters";
import { useAuth } from "./AuthContext";

const STORAGE_KEY = "siamu_demo_state_v1";
const PUBLISHED_KONTEN_KEY = "siamu_published_konten_v1";

interface PersistedState {
  ingredients: IngredientItem[];
  recipes: RecipeItem[];
  poGate: PoGateState;
  priceProposals: PriceProposalItem[];
  publishGate: MenuPublishGateState;
}

export interface PublishedKontenState {
  kontenId?: string;
  menuHarianId?: string;
  kanal?: "wa" | "story";
  teksSiapSalin?: string;
  waktuPublikasi?: string;
  terbitConfirmed?: boolean;
}

export interface WarungProfileInfo {
  nama: string;
  alamat: string;
  jamBuka: string;
}

interface WarungContextValue {
  /** Active data mode: live backend when authenticated & reachable, demo seed otherwise */
  dataSource: "live" | "demo";
  loadingLive: boolean;
  /** True from the very first render after login/reload until initial live sync completes */
  isInitialLiveLoading: boolean;
  liveError: string;
  lastSyncedAt: string | null;
  warungProfile: WarungProfileInfo;

  /** Unified UI collections (adapted from live backend or demo seed) */
  ingredients: IngredientItem[];
  recipes: RecipeItem[];
  suppliers: SupplierOption[];
  poGate: PoGateState;
  priceProposals: PriceProposalItem[];
  publishGate: MenuPublishGateState;

  /** Raw live backend collections for modals & Operations page */
  liveDashboard: DashboardSummaryDto | null;
  liveBatches: StokBatchDto[];
  liveApprovals: ApprovalDto[];
  liveBahan: BahanDto[];
  liveMenus: MenuDto[];
  liveSuppliers: SupplierDto[];
  liveAgentRuns: AgentRunDto[];
  liveHppMap: Record<string, HppCalcItemDto>;
  liveHppMethod: HppMethod;
  publishedKonten: PublishedKontenState | null;

  /** Live backend actions */
  syncFromBackend: () => Promise<void>;
  calculateLiveHpp: (menuIds: string[], metode?: HppMethod) => Promise<HppCalcItemDto[]>;
  decideAndExecuteApproval: (
    approvalId: string,
    putusan: ApprovalDecision,
    catatan?: string
  ) => Promise<{
    decided: ApprovalDto;
    executed: Record<string, unknown> | null;
    message: string;
  }>;
  setPublishedKonten: (next: PublishedKontenState | null) => void;
  markKontenTerbit: (kontenId: string) => Promise<void>;

  /** Demo / local state actions */
  addIngredient: (item: Omit<IngredientItem, "id">) => void;
  importSimulatedNota: () => IngredientItem[];
  selectSupplierForPo: (supplierId: string) => void;
  decidePoGate: (status: GateStatus, catatan: string) => void;
  decidePriceProposal: (recipeId: string, status: GateStatus) => void;
  toggleMenuForPublish: (recipeId: string) => void;
  updatePublishTitle: (title: string) => void;
  decidePublishGate: (status: GateStatus) => void;
  resetDemoData: () => void;
}

const WarungContext = createContext<WarungContextValue | null>(null);

function loadInitialState(): PersistedState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        ingredients: INITIAL_INGREDIENTS,
        recipes: INITIAL_RECIPES,
        poGate: INITIAL_PO_GATE,
        priceProposals: INITIAL_PRICE_PROPOSALS,
        publishGate: INITIAL_PUBLISH_GATE,
      };
    }
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    if (!Array.isArray(parsed.ingredients) || !Array.isArray(parsed.recipes)) {
      throw new Error("Invalid persisted seed");
    }
    return {
      ingredients: parsed.ingredients,
      recipes: parsed.recipes,
      poGate: parsed.poGate ?? INITIAL_PO_GATE,
      priceProposals: parsed.priceProposals ?? INITIAL_PRICE_PROPOSALS,
      publishGate: parsed.publishGate ?? INITIAL_PUBLISH_GATE,
    };
  } catch {
    return {
      ingredients: INITIAL_INGREDIENTS,
      recipes: INITIAL_RECIPES,
      poGate: INITIAL_PO_GATE,
      priceProposals: INITIAL_PRICE_PROPOSALS,
      publishGate: INITIAL_PUBLISH_GATE,
    };
  }
}

function loadPublishedKonten(): PublishedKontenState | null {
  try {
    const raw = window.localStorage.getItem(PUBLISHED_KONTEN_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as PublishedKontenState;
  } catch {
    return null;
  }
}

function getCurrentTimeLabel(): string {
  return (
    new Intl.DateTimeFormat("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date()) + " WIB"
  );
}

const EMPTY_LIVE_WARUNG_PROFILE: WarungProfileInfo = {
  nama: "Warung Anda",
  alamat: "Alamat warung belum diatur",
  jamBuka: "Jam buka belum diatur",
};

export function WarungProvider({ children }: { children: ReactNode }) {
  const { user, isAuthenticated, isOwner } = useAuth();
  const userId = user?.id ?? null;
  const prevUserIdRef = useRef<string | null>(userId);
  const [state, setState] = useState<PersistedState>(() => loadInitialState());
  const [publishedKonten, setPublishedKontenState] =
    useState<PublishedKontenState | null>(() => loadPublishedKonten());

  const [dataSource, setDataSource] = useState<"live" | "demo">("demo");
  const [loadingLive, setLoadingLive] = useState(false);
  const [syncedUserId, setSyncedUserId] = useState<string | null>(null);
  const [liveError, setLiveError] = useState("");
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const isInitialLiveLoading = isAuthenticated && syncedUserId !== userId;

  const [liveDashboard, setLiveDashboard] =
    useState<DashboardSummaryDto | null>(null);
  const [liveBatches, setLiveBatches] = useState<StokBatchDto[]>([]);
  const [liveApprovals, setLiveApprovals] = useState<ApprovalDto[]>([]);
  const [liveBahan, setLiveBahan] = useState<BahanDto[]>([]);
  const [liveMenus, setLiveMenus] = useState<MenuDto[]>([]);
  const [liveSuppliers, setLiveSuppliers] = useState<SupplierDto[]>([]);
  const [liveAgentRuns, setLiveAgentRuns] = useState<AgentRunDto[]>([]);
  const [liveHppMap, setLiveHppMap] = useState<Record<string, HppCalcItemDto>>(
    {}
  );
  const [liveHppMethod, setLiveHppMethod] = useState<HppMethod>("FEFO_BATCH");
  const [liveWarungProfile, setLiveWarungProfile] =
    useState<WarungProfileInfo | null>(null);

  const [liveIngredientsAdapted, setLiveIngredientsAdapted] = useState<
    IngredientItem[]
  >([]);
  const [liveRecipesAdapted, setLiveRecipesAdapted] = useState<RecipeItem[]>(
    []
  );
  const [liveSuppliersAdapted, setLiveSuppliersAdapted] = useState<
    SupplierOption[]
  >([]);

  const setPublishedKonten = useCallback((next: PublishedKontenState | null) => {
    setPublishedKontenState(next);
    try {
      if (next) {
        window.localStorage.setItem(PUBLISHED_KONTEN_KEY, JSON.stringify(next));
      } else {
        window.localStorage.removeItem(PUBLISHED_KONTEN_KEY);
      }
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors in private browsing mode
    }
  }, [state]);

  const syncFromBackend = useCallback(async () => {
    if (!isAuthenticated) {
      setDataSource("demo");
      setLiveError("");
      return;
    }

    setLoadingLive(true);
    setLiveError("");
    const today = getTodayJakartaIso();

    try {
      const [
        dashRes,
        stokRes,
        batchRes,
        bahanRes,
        menuRes,
        supplierRes,
        approvalRes,
        agentRes,
        pengaturanRes,
      ] = await Promise.allSettled([
        dashboardApi.getSummary(today),
        stokApi.summary(today),
        stokApi.batches(30),
        bahanApi.list({ limit: 100 }),
        menuApi.list({ limit: 100 }),
        supplierApi.list({ limit: 100 }),
        approvalApi.list("menunggu"),
        isOwner ? agentApi.listRuns(15) : Promise.resolve([]),
        pengaturanApi.getAll(),
      ]);

      const anySuccess = [
        dashRes,
        stokRes,
        batchRes,
        bahanRes,
        menuRes,
        supplierRes,
      ].some((r) => r.status === "fulfilled");

      if (!anySuccess) {
        const firstErr =
          dashRes.status === "rejected"
            ? dashRes.reason
            : new Error("Server API tidak merespons.");
        setLiveError(getFriendlyErrorMessage(firstErr));
        setDataSource("demo");
        return;
      }

      const dashboard =
        dashRes.status === "fulfilled" ? dashRes.value : null;
      const stokItems =
        stokRes.status === "fulfilled" ? extractArray(stokRes.value) : [];
      const batches =
        batchRes.status === "fulfilled" ? extractArray(batchRes.value) : [];
      const bahanList =
        bahanRes.status === "fulfilled" ? extractArray(bahanRes.value) : [];
      const menuList =
        menuRes.status === "fulfilled" ? extractArray(menuRes.value) : [];
      const supplierList =
        supplierRes.status === "fulfilled"
          ? extractArray(supplierRes.value)
          : [];
      const approvalsFromEndpoint =
        approvalRes.status === "fulfilled"
          ? extractArray(approvalRes.value)
          : [];
      let approvals =
        approvalsFromEndpoint.length > 0
          ? approvalsFromEndpoint
          : (dashboard?.approval?.menungguList ?? []);

      // Fallback bila backend menyimpan status dengan kapitalisasi berbeda (mis. "MENUNGGU")
      if (approvals.length === 0) {
        try {
          const allRes = await approvalApi.list();
          const allList = extractArray(allRes);
          approvals = allList.filter((item) =>
            String(item.status ?? "")
              .toLowerCase()
              .includes("menunggu")
          );
        } catch {
          // Biarkan kosong jika endpoint list tanpa filter tidak tersedia
        }
      }
      const runs =
        agentRes.status === "fulfilled"
          ? extractArray(agentRes.value)
          : dashboard?.recentAgentRuns ?? [];

      // Calculate deterministic HPP for live menus if available
      const nextHppMap = new Map<string, HppCalcItemDto>();
      if (menuList.length > 0) {
        try {
          const hppRes = await hppApi.hitung({
            menuIds: menuList.slice(0, 20).map((m) => m.id),
            metode: liveHppMethod,
            allowIncomplete: true,
            persistSnapshot: false,
          });
          extractArray(hppRes).forEach((item) => {
            if (item.menuId) nextHppMap.set(item.menuId, item);
          });
        } catch {
          // Keep menu list usable even if HPP pricing incomplete
        }
      }

      const hppRecord: Record<string, HppCalcItemDto> = {};
      nextHppMap.forEach((v, k) => {
        hppRecord[k] = v;
      });

      setLiveDashboard(dashboard);
      setLiveBatches(batches);
      setLiveBahan(bahanList);
      setLiveMenus(menuList);
      setLiveSuppliers(supplierList);
      setLiveApprovals(approvals);
      setLiveAgentRuns(runs);
      setLiveHppMap(hppRecord);

      if (pengaturanRes.status === "fulfilled" && pengaturanRes.value) {
        const cfg = pengaturanRes.value as Record<string, unknown>;
        const nama = String(cfg.namaWarung ?? cfg.nama ?? "").trim();
        const alamat = String(cfg.alamatWarung ?? cfg.alamat ?? "").trim();
        const jamBuka = String(cfg.jamBuka ?? "").trim();
        setLiveWarungProfile({
          nama: nama || EMPTY_LIVE_WARUNG_PROFILE.nama,
          alamat: alamat || EMPTY_LIVE_WARUNG_PROFILE.alamat,
          jamBuka: jamBuka || EMPTY_LIVE_WARUNG_PROFILE.jamBuka,
        });
      } else {
        setLiveWarungProfile(EMPTY_LIVE_WARUNG_PROFILE);
      }

      setLiveIngredientsAdapted(
        adaptLiveIngredients(stokItems, batches, bahanList)
      );
      setLiveRecipesAdapted(
        adaptLiveRecipes(menuList, nextHppMap, dashboard, bahanList)
      );
      setLiveSuppliersAdapted(adaptLiveSuppliers(supplierList));

      setDataSource("live");
      setLastSyncedAt(getCurrentTimeLabel());
    } catch (err) {
      setLiveError(getFriendlyErrorMessage(err));
      setDataSource("demo");
    } finally {
      if (userId) {
        setSyncedUserId(userId);
      }
      setLoadingLive(false);
    }
  }, [isAuthenticated, isOwner, liveHppMethod, userId]);

  useEffect(() => {
    const accountChanged = prevUserIdRef.current !== userId;
    prevUserIdRef.current = userId;

    if (accountChanged || !isAuthenticated) {
      setLiveDashboard(null);
      setLiveBatches([]);
      setLiveApprovals([]);
      setLiveBahan([]);
      setLiveMenus([]);
      setLiveSuppliers([]);
      setLiveAgentRuns([]);
      setLiveHppMap({});
      setLiveWarungProfile(null);
      setLiveIngredientsAdapted([]);
      setLiveRecipesAdapted([]);
      setLiveSuppliersAdapted([]);
      setLiveError("");
      setLastSyncedAt(null);
      if (accountChanged) {
        setPublishedKonten(null);
      }
    }

    if (isAuthenticated) {
      void syncFromBackend();
    } else {
      setSyncedUserId(null);
      setDataSource("demo");
    }
  }, [isAuthenticated, userId, setPublishedKonten, syncFromBackend]);

  const calculateLiveHpp = useCallback(
    async (menuIds: string[], metode: HppMethod = liveHppMethod) => {
      setLiveHppMethod(metode);
      const res = await hppApi.hitung({
        menuIds,
        metode,
        allowIncomplete: true,
        persistSnapshot: true,
      });
      const list = extractArray(res);
      setLiveHppMap((prev) => {
        const merged = { ...prev };
        list.forEach((item) => {
          if (item.menuId) merged[item.menuId] = item;
        });
        const map = new Map(Object.entries(merged));
        setLiveRecipesAdapted(
          adaptLiveRecipes(liveMenus, map, liveDashboard, liveBahan)
        );
        return merged;
      });
      return list;
    },
    [liveBahan, liveDashboard, liveHppMethod, liveMenus]
  );

  const decideAndExecuteApproval = useCallback(
    async (
      approvalId: string,
      putusan: ApprovalDecision,
      catatan?: string
    ) => {
      // Stage 1: Owner decision (POST /approval/:id/putusan)
      const decided = await approvalApi.putusan(approvalId, {
        putusan,
        catatan: catatan?.trim() || undefined,
      });

      let executed: Record<string, unknown> | null = null;
      let message =
        putusan === "setujui"
          ? "Approval disetujui oleh pemilik."
          : putusan === "revisi"
            ? "Approval dikembalikan untuk revisi."
            : "Approval ditolak oleh pemilik.";

      // Stage 2: Execute approved R2 action (POST /agent/approval/:id/eksekusi)
      if (putusan === "setujui") {
        executed = await agentApi.eksekusiApproval(approvalId);
        message = "Approval disetujui dan langsung dieksekusi.";

        const teksSiapSalin =
          typeof executed?.teksSiapSalin === "string"
            ? executed.teksSiapSalin
            : typeof (executed?.result as Record<string, unknown> | undefined)
                  ?.teksSiapSalin === "string"
              ? String(
                  (executed.result as Record<string, unknown>).teksSiapSalin
                )
              : undefined;

        const kontenId =
          typeof executed?.id === "string"
            ? executed.id
            : typeof (executed?.result as Record<string, unknown> | undefined)
                  ?.id === "string"
              ? String((executed.result as Record<string, unknown>).id)
              : (decided.targetId ?? decided.entitasId);

        if (teksSiapSalin) {
          setPublishedKonten({
            kontenId,
            menuHarianId: liveDashboard?.menuHariIni?.id,
            kanal: "wa",
            teksSiapSalin,
            waktuPublikasi: getCurrentTimeLabel(),
            terbitConfirmed: false,
          });
        }
      }

      await syncFromBackend();
      return { decided, executed, message };
    },
    [liveDashboard?.menuHariIni?.id, setPublishedKonten, syncFromBackend]
  );

  const markKontenTerbit = useCallback(
    async (kontenId: string) => {
      await kontenMenuApi.tandaiTerbit(kontenId);
      setPublishedKonten({
        ...(publishedKonten ?? {}),
        kontenId,
        terbitConfirmed: true,
        waktuPublikasi: publishedKonten?.waktuPublikasi ?? getCurrentTimeLabel(),
      });
    },
    [publishedKonten, setPublishedKonten]
  );

  const useLiveCollections = dataSource === "live" || isInitialLiveLoading;

  const effectiveIngredients = useLiveCollections
    ? liveIngredientsAdapted
    : state.ingredients;

  const effectiveRecipes = useLiveCollections
    ? liveRecipesAdapted
    : state.recipes;

  const effectiveSuppliers = useLiveCollections
    ? liveSuppliersAdapted
    : INITIAL_SUPPLIERS;

  const value = useMemo<WarungContextValue>(() => {
    return {
      dataSource,
      loadingLive,
      isInitialLiveLoading,
      liveError,
      lastSyncedAt,
      warungProfile: useLiveCollections
        ? (liveWarungProfile ?? EMPTY_LIVE_WARUNG_PROFILE)
        : WARUNG_PROFILE,
      ingredients: effectiveIngredients,
      recipes: effectiveRecipes,
      suppliers: effectiveSuppliers,
      poGate: state.poGate,
      priceProposals: state.priceProposals,
      publishGate: state.publishGate,
      liveDashboard,
      liveBatches,
      liveApprovals,
      liveBahan,
      liveMenus,
      liveSuppliers,
      liveAgentRuns,
      liveHppMap,
      liveHppMethod,
      publishedKonten,
      syncFromBackend,
      calculateLiveHpp,
      decideAndExecuteApproval,
      setPublishedKonten,
      markKontenTerbit,
      addIngredient: (item) => {
        const nextItem: IngredientItem = {
          ...item,
          id: `ing-${Date.now()}`,
        };
        setState((prev) => ({
          ...prev,
          ingredients: [nextItem, ...prev.ingredients],
        }));
      },
      importSimulatedNota: () => {
        const scanned: IngredientItem[] = [
          {
            id: `ing-scan-${Date.now()}-1`,
            nama: "Labu Siam Segar (Nota Pagi)",
            kategori: "Sayuran",
            stok: 2.5,
            satuan: "kg",
            stokMinimum: 1,
            sisaHari: 2,
            statusKedaluwarsa: "segera",
            hargaPerSatuan: 12000,
            sumberInput: "Scan Nota",
          },
          {
            id: `ing-scan-${Date.now()}-2`,
            nama: "Santan Kelapa Segar (Nota Pagi)",
            kategori: "Pokok",
            stok: 1.5,
            satuan: "liter",
            stokMinimum: 1,
            sisaHari: 1,
            statusKedaluwarsa: "kritis",
            hargaPerSatuan: 18000,
            sumberInput: "Scan Nota",
          },
        ];
        setState((prev) => ({
          ...prev,
          ingredients: [...scanned, ...prev.ingredients],
        }));
        return scanned;
      },
      selectSupplierForPo: (supplierId) => {
        setState((prev) => ({
          ...prev,
          poGate: {
            ...prev.poGate,
            selectedSupplierId: supplierId,
            status: "menunggu",
          },
        }));
      },
      decidePoGate: (status, catatan) => {
        setState((prev) => ({
          ...prev,
          poGate: {
            ...prev.poGate,
            status,
            catatanPemilik: catatan,
            waktuKeputusan: getCurrentTimeLabel(),
          },
        }));
      },
      decidePriceProposal: (recipeId, status) => {
        setState((prev) => {
          const proposal = prev.priceProposals.find(
            (p) => p.recipeId === recipeId
          );
          const nextProposals = prev.priceProposals.map((p) =>
            p.recipeId === recipeId ? { ...p, keputusan: status } : p
          );
          const nextRecipes = prev.recipes.map((r) => {
            if (r.id !== recipeId || !proposal) return r;
            return {
              ...r,
              hargaJualSaatIni:
                status === "disetujui"
                  ? proposal.hargaUsulan
                  : proposal.hargaLama,
            };
          });
          return {
            ...prev,
            priceProposals: nextProposals,
            recipes: nextRecipes,
          };
        });
      },
      toggleMenuForPublish: (recipeId) => {
        setState((prev) => {
          const exists = prev.publishGate.selectedRecipeIds.includes(recipeId);
          const nextIds = exists
            ? prev.publishGate.selectedRecipeIds.filter((id) => id !== recipeId)
            : [...prev.publishGate.selectedRecipeIds, recipeId];
          return {
            ...prev,
            publishGate: {
              ...prev.publishGate,
              selectedRecipeIds: nextIds,
              status: "menunggu",
            },
          };
        });
      },
      updatePublishTitle: (title) => {
        setState((prev) => ({
          ...prev,
          publishGate: {
            ...prev.publishGate,
            judulPromo: title,
            status: "menunggu",
          },
        }));
      },
      decidePublishGate: (status) => {
        setState((prev) => ({
          ...prev,
          publishGate: {
            ...prev.publishGate,
            status,
            waktuPublikasi: getCurrentTimeLabel(),
          },
        }));
      },
      resetDemoData: () => {
        window.localStorage.removeItem(STORAGE_KEY);
        setState({
          ingredients: INITIAL_INGREDIENTS,
          recipes: INITIAL_RECIPES,
          poGate: INITIAL_PO_GATE,
          priceProposals: INITIAL_PRICE_PROPOSALS,
          publishGate: INITIAL_PUBLISH_GATE,
        });
      },
    };
  }, [
    calculateLiveHpp,
    dataSource,
    decideAndExecuteApproval,
    effectiveIngredients,
    effectiveRecipes,
    effectiveSuppliers,
    isInitialLiveLoading,
    lastSyncedAt,
    liveAgentRuns,
    liveApprovals,
    liveBahan,
    liveBatches,
    liveDashboard,
    liveError,
    liveHppMap,
    liveHppMethod,
    liveMenus,
    liveSuppliers,
    liveWarungProfile,
    loadingLive,
    markKontenTerbit,
    publishedKonten,
    setPublishedKonten,
    state,
    syncFromBackend,
    useLiveCollections,
  ]);

  return (
    <WarungContext.Provider value={value}>{children}</WarungContext.Provider>
  );
}

export function useWarung(): WarungContextValue {
  const ctx = useContext(WarungContext);
  if (!ctx) {
    throw new Error("useWarung must be used inside WarungProvider");
  }
  return ctx;
}
