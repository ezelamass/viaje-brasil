// El desafío del día arranca tapado: cada uno lo desbloquea en su celular. La dupla y el objeto
// ya están decididos por la fecha (lib/retos); acá solo se guarda si esta persona ya los vio.
import { useSyncExternalStore } from "react";

const key = (day: string, me: string) => `viaje.reto.${day}.${me}`;
const seen = new Set<string>();
const subs = new Set<() => void>();
const enPrueba = () => typeof window !== "undefined" && new URLSearchParams(window.location.search).has("hoy");

export function abierto(day: string, me: string): boolean {
  const k = key(day, me);
  if (seen.has(k)) return true;
  if (enPrueba()) return false;
  try {
    return localStorage.getItem(k) === "1";
  } catch {
    return false;
  }
}

export function abrir(day: string, me: string) {
  const k = key(day, me);
  seen.add(k);
  // En modo prueba queda solo en memoria: si no, probar hoy arruina la sorpresa del día real.
  if (!enPrueba()) {
    try {
      localStorage.setItem(k, "1");
    } catch {
      /* sin almacenamiento: queda abierto hasta recargar */
    }
  }
  subs.forEach((f) => f());
}

export function useAbierto(day: string, me: string | null) {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => !!me && abierto(day, me),
  );
}

// ---------- Ruleta ----------

/** Lo que va mostrando la ruleta: `n` cosas al azar, sin repetir dos seguidas, y termina en `target`. */
export function pasos<T>(pool: readonly T[], target: T, n: number, rand: () => number = Math.random): T[] {
  const out: T[] = [target];
  while (out.length < n) {
    const opts = pool.filter((x) => x !== out[0]);
    if (!opts.length) break;
    out.unshift(opts[Math.floor(rand() * opts.length)]);
  }
  return out;
}

/** Cuánto dura cada paso: arranca rápido y va frenando. */
export const frenado = (i: number, n: number) => Math.round(55 + 265 * Math.pow(i / Math.max(1, n - 1), 3));
