// Avisos push del celular. La base decide a quién le toca cada uno (db/viaje-avisos.sql).
// En iPhone solo existen con la app instalada: desde la pestaña del navegador no están ni las APIs.
import { useEffect, useSyncExternalStore } from "react";
import { db, unwrap } from "../data/supabase";

/** Clave pública VAPID. La privada vive solo como secret de la función `viaje-push`. */
const PUBLICA = "BETiOvCQGGDEOgcaSJYnUzoeVyK5x5-trBE0gkcTHo0EZiIXT9lC7oW8-aRD4qgEfTerT4bB5KS4O0BfziG-_og";
const KEY = "viaje.avisos";
export type Estado = "no" | "bloqueado" | "apagado" | "prendido";

export const bytes = (b64: string) => Uint8Array.from(atob(b64.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(b64.length / 4) * 4, "=")), (c) => c.charCodeAt(0));

const oyen = new Set<() => void>();
const cambio = () => oyen.forEach((f) => f());
const prueba = () => new URLSearchParams(window.location.search).has("hoy");

function estado(): Estado {
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "no";
  if (Notification.permission === "denied") return "bloqueado";
  return Notification.permission === "granted" && localStorage.getItem(KEY) ? "prendido" : "apagado";
}

export const useAvisos = () =>
  useSyncExternalStore((f) => {
    oyen.add(f);
    // El permiso se puede cambiar desde los ajustes del celular con la app en segundo plano.
    document.addEventListener("visibilitychange", f);
    return () => {
      oyen.delete(f);
      document.removeEventListener("visibilitychange", f);
    };
  }, estado);

const sw = () =>
  Promise.race([navigator.serviceWorker.ready, new Promise<never>((_, no) => window.setTimeout(() => no(new Error("sw_timeout")), 10_000))]);

async function anotar(me: string) {
  const reg = await sw();
  const s = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(PUBLICA) }));
  const { endpoint, keys } = s.toJSON();
  await unwrap(db.rpc("push_alta", { p_member: me, p_endpoint: endpoint, p_p256dh: keys?.p256dh, p_auth: keys?.auth }));
}

/** Hay que llamarla directo desde un toque: iPhone no muestra el permiso si no. Devuelve si quedaron prendidos. */
export async function prenderAvisos(me: string): Promise<boolean> {
  if (prueba()) throw new Error("modo_prueba");
  const p = await Notification.requestPermission();
  try {
    if (p !== "granted") return false;
    await anotar(me);
    localStorage.setItem(KEY, "1");
    return true;
  } finally {
    cambio();
  }
}

export async function apagarAvisos() {
  if (prueba()) throw new Error("modo_prueba");
  const s = await (await sw()).pushManager.getSubscription();
  if (s) {
    // Sin señal alcanza con darlo de baja en el celular: el servidor lo borra solo al primer aviso que rebota.
    await unwrap(db.rpc("push_baja", { p_endpoint: s.endpoint })).catch(() => {});
    await s.unsubscribe();
  }
  localStorage.removeItem(KEY);
  cambio();
}

/** Al abrir, o si cambia quién sos, vuelve a anotar el celular: el navegador puede renovar la suscripción sin avisar. */
export function useSincronizarAvisos(me: string | null) {
  useEffect(() => {
    if (me && !prueba() && estado() === "prendido") anotar(me).catch(() => {});
  }, [me]);
}
