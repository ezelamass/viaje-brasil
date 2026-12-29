// Siempre la última versión: se busca al abrir la app y cada vez que se vuelve a ella, y se recarga sola.
// Si hay algo a medio hacer (una hoja, el chat, una foto, una subida), espera a que termine: nunca borra nada.
import { registerSW } from "virtual:pwa-register";

let eligiendo = 0; // hasta cuándo se espera una foto de la galería o la cámara: ahí no hay nada abierto que lo delate

/** ¿Recargar ahora haría perder algo? `data-ocupada`: una partida. `data-borrador`: un campo suelto con algo escrito. */
export const ocupada = (d: Document = document) => Date.now() < eligiendo || !!d.querySelector('[role="dialog"],[data-ocupada],input:focus,textarea:focus,[contenteditable]:focus') || [...d.querySelectorAll<HTMLInputElement>("[data-borrador]")].some((i) => i.value.trim());

export function cuidarArchivos(d: Document = document) {
  const de = (e: Event) => e.target instanceof HTMLInputElement && e.target.type === "file";
  d.addEventListener("click", (e) => de(e) && (eligiendo = Date.now() + 5 * 60_000), true);
  d.addEventListener("cancel", (e) => de(e) && (eligiendo = 0), true);
  // Ya la eligió: unos segundos para prepararla, hasta que aparece en pantalla.
  d.addEventListener("change", (e) => de(e) && (eligiendo = Date.now() + 20_000), true);
}

export function mantenerAlDia(subiendo: () => boolean) {
  cuidarArchivos();
  let reloj = 0;
  const probar = () => {
    if (document.hidden || ocupada() || subiendo()) return;
    window.clearInterval(reloj);
    const tab = document.documentElement.dataset.tab;
    // Vuelve a la pestaña donde estaba; desde la portada, a la portada. El resto de la URL queda: sin el `?hoy=` del
    // modo prueba, lo que se cargara después iría a la base de verdad.
    const u = new URL(window.location.href);
    if (tab) u.searchParams.set("ir", tab);
    window.location.replace(u);
  };
  registerSW({
    immediate: true,
    onNeedReload: () => {
      window.clearInterval(reloj);
      reloj = window.setInterval(probar, 1000);
      probar();
    },
    onRegisteredSW: (_url, r) => {
      if (!r) return;
      let ultima = 0;
      const buscar = () => {
        if (document.hidden || Date.now() - ultima < 5000) return;
        ultima = Date.now();
        r.update().catch(() => {}); // sin señal: la próxima
      };
      buscar();
      document.addEventListener("visibilitychange", buscar);
      window.addEventListener("pageshow", buscar); // iPhone a veces la despierta sin avisar que volvió
      window.addEventListener("online", buscar);
      window.setInterval(buscar, 10 * 60_000);
    },
  });
}
