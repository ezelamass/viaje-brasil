import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { createSyncStoragePersister } from "@tanstack/query-sync-storage-persister";
import { registerSW } from "virtual:pwa-register";
import { RETO_FOTO } from "./data/hooks";
import App from "./App";
import { AppProvider } from "./state";
import "./index.css";
import "./motion.css";
import "./brand.css";

const WEEK = 7 * 24 * 60 * 60 * 1000;

const qc = new QueryClient({
  defaultOptions: {
    queries: {
      // Sin Realtime: 15 s con la app a la vista, y al volver a abrirla (brief §3).
      refetchInterval: 15_000,
      refetchOnWindowFocus: true,
      refetchOnReconnect: true,
      staleTime: 5_000,
      gcTime: WEEK,
      retry: 1,
      // Sin señal, mostrar lo que hay en caché en vez de quedarse cargando.
      networkMode: "offlineFirst",
    },
  },
});

const persister = createSyncStoragePersister({ storage: window.localStorage, key: "viaje.cache" });

registerSW({ immediate: true });

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <PersistQueryClientProvider client={qc} persistOptions={{ persister, maxAge: WEEK, buster: "v1", dehydrateOptions: { shouldDehydrateQuery: (q) => q.state.status === "success" && q.queryKey[0] !== RETO_FOTO } }}>
      <AppProvider>
        <App />
      </AppProvider>
    </PersistQueryClientProvider>
  </StrictMode>,
);
