import { useEffect } from "react";
import { BrowserRouter, useLocation } from "react-router-dom";
import { AppRoutes } from "./router";
import { I18nextProvider } from "react-i18next";
import i18n from "./i18n";
import { CartProvider } from "@/hooks/useCart";
import { AuthProvider } from "@/hooks/useAuth";
import { BrandProvider } from "@/hooks/useBrand";
import supabase from "@/lib/supabase";
import { initTrackingFromSettings, trackPageView } from "@/lib/tracking";

function RouteTracker() {
  const location = useLocation();
  useEffect(() => {
    trackPageView();
  }, [location.pathname, location.search]);
  return null;
}

function App() {
  useEffect(() => {
    let cancelled = false;
    // Carrega os IDs dos pixels salvos nas Configurações e inicializa o rastreamento
    supabase
      .from("settings")
      .select("key,value")
      .then(({ data }) => {
        if (cancelled || !data) return;
        const map: Record<string, string> = {};
        data.forEach((row) => {
          map[String(row.key)] = String(row.value ?? "");
        });
        initTrackingFromSettings(map);
      })
      .catch(() => {
        // Sem rastreamento se as configurações não carregarem
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <I18nextProvider i18n={i18n}>
      <AuthProvider>
        <BrandProvider>
          <CartProvider>
            <BrowserRouter basename={__BASE_PATH__}>
              <RouteTracker />
              <AppRoutes />
            </BrowserRouter>
          </CartProvider>
        </BrandProvider>
      </AuthProvider>
    </I18nextProvider>
  );
}

export default App;