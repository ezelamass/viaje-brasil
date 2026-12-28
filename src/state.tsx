// Estado de la app que no vive en la base: quién sos (por celular), en qué
// pestaña estás, y el aviso de "Deshacer".
import { haptic } from "./lib/motion";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

export type Tab = "hoy" | "plan" | "gastos" | "comida" | "equipos";
export type Toast = { id: number; text: string; undo?: () => void };

type Ctx = {
  me: string | null;
  setMe: (id: string | null) => void;
  tab: Tab;
  go: (t: Tab, intent?: string) => void;
  intent: string | null;
  clearIntent: () => void;
  toast: Toast | null;
  showToast: (text: string, undo?: () => void) => void;
  hideToast: () => void;
  online: boolean;
  /** Antes del viaje: ¿pasó de la portada a la app? */
  dentro: boolean;
  entrar: () => void;
  salir: () => void;
  /** ¿Está abierta la información de emergencia? */
  sos: boolean;
  setSos: (v: boolean) => void;
};

const AppCtx = createContext<Ctx | null>(null);
const ME_KEY = "viaje.me";

export function AppProvider({ children }: { children: ReactNode }) {
  const [me, setMeState] = useState<string | null>(() => localStorage.getItem(ME_KEY));
  const [tab, setTab] = useState<Tab>("hoy");
  const [intent, setIntent] = useState<string | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [online, setOnline] = useState(() => navigator.onLine);
  const [dentro, setDentro] = useState(false);
  const [sos, setSos] = useState(false);
  const timer = useRef<number>();

  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    return () => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
    };
  }, []);

  const setMe = useCallback((id: string | null) => {
    if (id) localStorage.setItem(ME_KEY, id);
    else localStorage.removeItem(ME_KEY);
    setMeState(id);
  }, []);

  const go = useCallback((t: Tab, i?: string) => {
    setTab(t);
    setIntent(i ?? null);
  }, []);

  const entrar = useCallback(() => setDentro(true), []);
  const salir = useCallback(() => setDentro(false), []);

  const showToast = useCallback((text: string, undo?: () => void) => {
    window.clearTimeout(timer.current);
    haptic();
    setToast({ id: Date.now(), text, undo });
    // "Deshacer" dura 5 segundos (brief §4).
    timer.current = window.setTimeout(() => setToast(null), 5200);
  }, []);

  const hideToast = useCallback(() => {
    window.clearTimeout(timer.current);
    setToast(null);
  }, []);

  return (
    <AppCtx.Provider value={{ me, setMe, tab, go, intent, clearIntent: () => setIntent(null), toast, showToast, hideToast, online, dentro, entrar, salir, sos, setSos }}>
      {children}
    </AppCtx.Provider>
  );
}

export function useApp() {
  const c = useContext(AppCtx);
  if (!c) throw new Error("useApp fuera de AppProvider");
  return c;
}

/** Tildes de la valija: solo en este celular (brief §6.2). */
export function useLocalSet(key: string) {
  const [set, setSet] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(key) || "[]");
    } catch {
      return [];
    }
  });
  const toggle = (id: string) =>
    setSet((s) => {
      const next = s.includes(id) ? s.filter((x) => x !== id) : [...s, id];
      localStorage.setItem(key, JSON.stringify(next));
      return next;
    });
  return [set, toggle] as const;
}
