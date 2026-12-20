import {
  createContext,
  useContext,
  useEffect,
  useMemo,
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
  type GateStatus,
  type IngredientItem,
  type MenuPublishGateState,
  type PoGateState,
  type PriceProposalItem,
  type RecipeItem,
  type SupplierOption,
} from "../data/warungSeed";

const STORAGE_KEY = "siamu_demo_state_v1";

interface PersistedState {
  ingredients: IngredientItem[];
  recipes: RecipeItem[];
  poGate: PoGateState;
  priceProposals: PriceProposalItem[];
  publishGate: MenuPublishGateState;
}

interface WarungContextValue {
  ingredients: IngredientItem[];
  recipes: RecipeItem[];
  suppliers: SupplierOption[];
  poGate: PoGateState;
  priceProposals: PriceProposalItem[];
  publishGate: MenuPublishGateState;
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

function getCurrentTimeLabel(): string {
  return new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date()) + " WIB";
}

export function WarungProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PersistedState>(() => loadInitialState());

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors in private browsing mode
    }
  }, [state]);

  const value = useMemo<WarungContextValue>(() => {
    return {
      ingredients: state.ingredients,
      recipes: state.recipes,
      suppliers: INITIAL_SUPPLIERS,
      poGate: state.poGate,
      priceProposals: state.priceProposals,
      publishGate: state.publishGate,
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
          const proposal = prev.priceProposals.find((p) => p.recipeId === recipeId);
          const nextProposals = prev.priceProposals.map((p) =>
            p.recipeId === recipeId ? { ...p, keputusan: status } : p
          );
          const nextRecipes = prev.recipes.map((r) => {
            if (r.id !== recipeId || !proposal) return r;
            return {
              ...r,
              hargaJualSaatIni:
                status === "disetujui" ? proposal.hargaUsulan : proposal.hargaLama,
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
  }, [state]);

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
