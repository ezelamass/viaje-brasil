import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { createSyncStoragePersister } from "@tanstack/query-sync-storage-persister";
import { PESADAS } from "./data/hooks";
import { mantenerAlDia } from "./lib/actualizar";
import { mandarFallas } from "./lib/fallas";
import { escucharInstalacion } from "./lib/instalar";
import App from "./App";
import { AppProvider } from "./state";
import "./index.css";
import "./motion.css";
import "./brand.css";
import "./social.css";
import "./juegos.css";
import "./rondas.css";

// Hubo una vista previa de solo mirar (`&vista=1`): quien la tenga abierta o guardada va a la app de verdad.
const url = new URL(window.location.href);
if (url.searchParams.has("vista")) {
  url.searchParams.delete("vista");
  url.searchParams.delete("hoy");
  history.replaceState(null, "", url);
}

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

mantenerAlDia(() => qc.isMutating() > 0);
void mandarFallas();
escucharInstalacion();

// Alto real de la pantalla. En algunos Android (app instalada o Chrome con la barra escondida)
// 100dvh cuenta ~56 px de más y la barra de abajo queda tapada por la del sistema;
// innerHeight es lo que de verdad se ve.
let ancho = 0;
const fit = () => {
  // Escribiendo sobre una foto el teclado no achica la app (lib/teclado.ts). Girar el celu sí.
  if ("quieto" in document.documentElement.dataset && window.innerWidth === ancho) return;
  ancho = window.innerWidth;
  document.documentElement.style.setProperty("--app-h", `${window.innerHeight}px`);
};
fit();
window.addEventListener("resize", fit);
window.visualViewport?.addEventListener("resize", fit);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <PersistQueryClientProvider client={qc} persistOptions={{ persister, maxAge: WEEK, buster: "v1", dehydrateOptions: { shouldDehydrateQuery: (q) => q.state.status === "success" && !PESADAS.includes(q.queryKey[0]) } }}>
      <AppProvider>
        <App />
      </AppProvider>
    </PersistQueryClientProvider>
  </StrictMode>,
);
