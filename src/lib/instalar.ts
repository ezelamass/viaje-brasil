// Instalar la app. En Android el navegador deja que un botón abra la instalación
// (beforeinstallprompt). En iPhone Apple no lo permite en ningún navegador: van los pasos.
import { useSyncExternalStore } from "react";
import { os } from "./plataforma";

type Aviso = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
export type Navegador = "safari" | "chrome-ios" | "otro-ios" | "chrome" | "samsung" | "firefox" | "dentro";

/** ¿Desde qué navegador entró? Los pasos cambian en cada uno. «dentro» es el navegador de otra app. */
export function navegador(ua: string, o = os(ua)): Navegador {
  if (/instagram|fban|fbav|fb_iab|messenger|line\/|tiktok|musical_ly|bytedance|snapchat|twitter|linkedinapp|gsa\/|; wv\)/i.test(ua)) return "dentro";
  if (o === "ios") {
    if (/crios/i.test(ua)) return "chrome-ios";
    return /version\/[\d.]+.*safari/i.test(ua) && !/fxios|edgios|opt\/|opios|duckduckgo|brave/i.test(ua) ? "safari" : "otro-ios";
  }
  if (/samsungbrowser/i.test(ua)) return "samsung";
  if (/firefox/i.test(ua)) return "firefox";
  return "chrome";
}

export const instalada = () =>
  window.matchMedia?.("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

let evento: Aviso | null = null;
let recien = false;
const oyen = new Set<() => void>();
const cambio = () => oyen.forEach((f) => f());

/** Se llama al arrancar: el navegador avisa una sola vez y puede ser antes de que se dibuje la pantalla. */
export function escucharInstalacion() {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    evento = e as Aviso;
    cambio();
  });
  window.addEventListener("appinstalled", () => {
    evento = null;
    recien = true;
    cambio();
  });
}

const sub = (f: () => void) => {
  oyen.add(f);
  return () => void oyen.delete(f);
};
/** `directo`: el botón puede abrir la instalación ya mismo. `recien`: se acaba de instalar. */
export function useInstalar() {
  const directo = useSyncExternalStore(sub, () => evento !== null);
  const lista = useSyncExternalStore(sub, () => recien);
  return { directo, recien: lista };
}

/** Abre la instalación del navegador. `false` si no se puede y hay que mostrar los pasos. */
export async function instalar(): Promise<boolean> {
  const e = evento;
  if (!e) return false;
  evento = null; // sirve una sola vez; si dice que no, el navegador manda otro más adelante
  try {
    await e.prompt();
    await e.userChoice;
    return true;
  } catch {
    return false;
  } finally {
    cambio();
  }
}
