import { useEffect } from "react";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import { WarungProvider } from "./context/WarungContext";
import { Navbar } from "./components/Navbar";
import { LandingPage } from "./pages/LandingPage";
import { DashboardPage } from "./pages/DashboardPage";
import { PublicMenuPage } from "./pages/PublicMenuPage";

function RouteEffects() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
    if (pathname === "/dashboard") {
      document.title = "Dashboard Demo Warung Makan Ibu Sari | SIAMU";
    } else if (pathname === "/menu-hari-ini") {
      document.title = "Menu Spesial Anti-Limbah Hari Ini | SIAMU";
    } else {
      document.title = "SIAMU | Agen AI Menu, HPP, dan Stok Anti-Limbah Warung Makan";
    }
  }, [pathname]);

  return null;
}

export function App() {
  return (
    <WarungProvider>
      <BrowserRouter>
        <RouteEffects />
        <Navbar />
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/menu-hari-ini" element={<PublicMenuPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </WarungProvider>
  );
}

export default App;
