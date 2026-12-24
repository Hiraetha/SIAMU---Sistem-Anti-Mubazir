import { QueryClient } from "@tanstack/react-query";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      gcTime: 5 * 60_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: 0,
    },
  },
});

export const evaluasiQueryKeys = {
  all: ["evaluasi"] as const,
  aktif: () => ["evaluasi", "aktif"] as const,
  detail: (evaluasiId: string) => ["evaluasi", "detail", evaluasiId] as const,
  sesi: (sesiId: string) => ["evaluasi", "sesi", sesiId] as const,
  pengaturan: () => ["evaluasi", "pengaturan"] as const,
};
