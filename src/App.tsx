import { useEffect } from "react";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { WarungProvider } from "./context/WarungContext";
import { LandingPage } from "./pages/LandingPage";
import { DashboardPage } from "./pages/DashboardPage";
import { PublicMenuPage } from "./pages/PublicMenuPage";
import { AuthPage } from "./pages/AuthPage";
import { NotFoundPage } from "./pages/NotFoundPage";

function RouteEffects() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
    if (pathname === "/dashboard") {
      document.title = "Dashboard Demo Warung Makan Ibu Sari | SIAMU";
    } else if (pathname === "/menu-hari-ini") {
      document.title = "Menu Spesial Anti-Limbah Hari Ini | SIAMU";
    } else if (pathname === "/login") {
      document.title = "Masuk ke Dapur SIAMU | SIAMU";
    } else if (pathname === "/register") {
      document.title = "Daftar Akun | SIAMU";
    } else if (pathname === "/") {
      document.title = "SIAMU | Agen AI Menu, HPP, dan Stok Anti-Limbah Warung Makan";
    } else {
      document.title = "404 Halaman Tidak Ditemukan | SIAMU";
    }
  }, [pathname]);

  return null;
}

export function App() {
  return (
    <WarungProvider>
      <BrowserRouter>
        <RouteEffects />
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<AuthPage initialMode="login" />} />
          <Route path="/register" element={<AuthPage initialMode="register" />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/menu-hari-ini" element={<PublicMenuPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </BrowserRouter>
    </WarungProvider>
  );
}

export default App;
