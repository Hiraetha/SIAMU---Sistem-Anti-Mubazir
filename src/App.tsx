import { useEffect } from "react";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "./context/AuthContext";
import { WarungProvider } from "./context/WarungContext";
import { queryClient } from "./lib/queryClient";
import { LandingPage } from "./pages/LandingPage";
import { DashboardPage } from "./pages/DashboardPage";
import { PublicMenuPage } from "./pages/PublicMenuPage";
import { AuthPage } from "./pages/AuthPage";
import { OperationsPage } from "./pages/OperationsPage";
import { EvaluasiPage } from "./pages/EvaluasiPage";
import { NotFoundPage } from "./pages/NotFoundPage";

function RouteEffects() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
    if (pathname === "/dashboard") {
      document.title = "Dashboard Dapur Warung | SIAMU";
    } else if (pathname === "/operasional") {
      document.title = "Operasional, Master Data & Audit | SIAMU";
    } else if (pathname === "/evaluasi") {
      document.title = "Evaluasi Harian Adaptif | SIAMU";
    } else if (pathname === "/menu-hari-ini") {
      document.title = "Menu Spesial Anti-Limbah Hari Ini | SIAMU";
    } else if (pathname === "/login") {
      document.title = "Masuk ke Dapur SIAMU | SIAMU";
    } else if (pathname === "/register") {
      document.title = "Daftar Akun | SIAMU";
    } else if (pathname === "/") {
      document.title =
        "SIAMU | Agen AI Menu, HPP, dan Stok Anti-Limbah Warung Makan";
    } else {
      document.title = "404 Halaman Tidak Ditemukan | SIAMU";
    }
  }, [pathname]);

  return null;
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <WarungProvider>
          <BrowserRouter>
            <RouteEffects />
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<AuthPage initialMode="login" />} />
              <Route
                path="/register"
                element={<AuthPage initialMode="register" />}
              />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/operasional" element={<OperationsPage />} />
              <Route path="/evaluasi" element={<EvaluasiPage />} />
              <Route path="/menu-hari-ini" element={<PublicMenuPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </BrowserRouter>
        </WarungProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
