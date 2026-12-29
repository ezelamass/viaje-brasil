import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Calendar, Check, Sun, Trophy, Undo2, Utensils, Wallet } from "lucide-react";
import { ghostExit } from "./lib/motion";
import type { Toast as ToastT } from "./state";
import Quien from "./screens/Quien";
import Hoy from "./screens/Hoy";
import Plan from "./screens/Plan";
import Gastos from "./screens/Gastos";
import Comida from "./screens/Comida";
import Equipos from "./screens/Equipos";
import Emergencia from "./screens/Emergencia";
import Previa from "./screens/Previa";
import Bienvenida, { Splash, seenWelcome } from "./screens/Bienvenida";
import { reduced } from "./lib/motion";
import { BarraPrueba, enPrueba } from "./components/Prueba";
import { useCierreAutomatico, useTrip } from "./data/hooks";
import { todayISO } from "./lib/days";
import { isPrevia } from "./lib/previa";
import { Atras } from "./components/ui";
import { useSincronizarAvisos } from "./lib/avisos";
import { useApp, type Tab } from "./state";

const NAV: { id: Tab; label: string; icon: typeof Sun }[] = [
  { id: "hoy", label: "Hoy", icon: Sun },
  { id: "plan", label: "Plan", icon: Calendar },
  { id: "gastos", label: "Gastos", icon: Wallet },
  { id: "comida", label: "Comida", icon: Utensils },
  { id: "equipos", label: "Equipos", icon: Trophy },
];

export default function App() {
  const trip = useTrip();
  const splash = useSplash(trip.data != null || trip.isError);
  const [welcomed, setWelcomed] = useState(seenWelcome);
  return (
    <div className="app">
      {welcomed && enPrueba() && <BarraPrueba />}
      {!welcomed ? <Bienvenida done={() => setWelcomed(true)} /> : <Main />}
      {splash !== "off" && <Splash leaving={splash === "out"} />}
    </div>
  );
}

/**
 * Pantalla de carga: una vez por sesión, al menos lo que tarda la marca en armarse (1,5 s)
 * y hasta que el viaje cargó, con un tope de 3 s para no trabar a nadie sin señal.
 */
function useSplash(ready: boolean) {
  const [state, setState] = useState<"on" | "out" | "off">(() => (sessionStorage.getItem("viaje.splash") ? "off" : "on"));
  const [minDone, setMinDone] = useState(false);
  const [maxDone, setMaxDone] = useState(false);
  useEffect(() => {
    if (state !== "on") return;
    const a = window.setTimeout(() => setMinDone(true), reduced() ? 400 : 1500);
    const b = window.setTimeout(() => setMaxDone(true), 3000);
    return () => {
      window.clearTimeout(a);
      window.clearTimeout(b);
    };
  }, [state]);
  useEffect(() => {
    if (state === "on" && minDone && (ready || maxDone)) {
      sessionStorage.setItem("viaje.splash", "1");
      setState("out");
    }
    if (state === "out") {
      const t = window.setTimeout(() => setState("off"), 400);
      return () => window.clearTimeout(t);
    }
  }, [state, minDone, maxDone, ready]);
  return state;
}

function Main() {
  const { me, setMe, tab, go, toast, hideToast, dentro, entrar, salir, sos, setSos } = useApp();
  const trip = useTrip();
  useSincronizarAvisos(me);
  useCierreAutomatico();
  useAbrirAviso(go, entrar, setSos);
  const antes = useRef(me);
  if (me) antes.current = me;
  // Para volver a la misma pestaña si se recarga por una versión nueva (lib/actualizar.ts).
  useEffect(() => {
    document.documentElement.dataset.tab = me && (dentro || !isPrevia(todayISO(), trip.data?.start_date)) ? tab : "";
  }, [me, dentro, tab, trip.data?.start_date]);
  const aviso = toast && <Toast key={toast.id} toast={toast} hide={hideToast} />;
  // Antes del 3 de enero se abre en la portada; desde ahí se entra a la app, que ya se usa entera menos los gastos.
  const previa = isPrevia(todayISO(), trip.data?.start_date);
  if (previa && !dentro)
    return (
      <>
        {sos ? <Emergencia back={() => setSos(false)} /> : <Previa />}
        {aviso}
      </>
    );
  const Screen = { hoy: Hoy, plan: Plan, gastos: Gastos, comida: Comida, equipos: Equipos }[tab];
  // Si estaba cambiando de persona y se arrepiente, sigue siendo quien era.
  const volver = () => {
    if (!me && antes.current) setMe(antes.current);
    else salir();
  };
  const portada = () => {
    if (!me && antes.current) setMe(antes.current);
    salir();
  };
  return (
    <>
      {previa && <Atras key="atras" close={portada} />}
      {!me ? (
        <Quien back={previa ? volver : undefined} />
      ) : (
        <>
          {sos ? <Emergencia back={() => setSos(false)} /> : <Screen key={tab} />}
          {aviso}
          <Nav
            tab={tab}
            go={(t) => {
              setSos(false);
              go(t);
            }}
          />
        </>
      )}
    </>
  );
}

/** Tocar un aviso lleva a su pestaña: por la URL si la app estaba cerrada, por mensaje si estaba abierta. */
function useAbrirAviso(go: (t: Tab, intent?: string) => void, entrar: () => void, setSos: (v: boolean) => void) {
  useEffect(() => {
    const ir = (v: unknown) => {
      // "gastos", o "hoy:chat:<historia>" para abrir algo puntual.
      const [id, ...resto] = String(v ?? "").split(":");
      const t = NAV.find((x) => x.id === id);
      if (!t) return;
      setSos(false);
      go(t.id, resto.join(":") || undefined);
      entrar();
    };
    const u = new URL(window.location.href);
    if (u.searchParams.has("ir")) {
      ir(u.searchParams.get("ir"));
      u.searchParams.delete("ir");
      history.replaceState(history.state, "", u);
    }
    const on = (e: MessageEvent) => ir(e.data?.ir);
    navigator.serviceWorker?.addEventListener("message", on);
    return () => navigator.serviceWorker?.removeEventListener("message", on);
  }, [go, entrar, setSos]);
}

/** Barra de abajo. Un solo indicador que se desliza a la pestaña elegida (en vez de aparecer en cada una). */
function Nav({ tab, go }: { tab: Tab; go: (t: Tab) => void }) {
  const nav = useRef<HTMLElement>(null);
  const ind = useRef<HTMLSpanElement>(null);
  const first = useRef(true);
  useLayoutEffect(() => {
    const place = () => {
      const b = nav.current?.querySelector<HTMLElement>("button.on");
      if (b && ind.current) ind.current.style.transform = `translateX(${b.offsetLeft + (b.offsetWidth - 52) / 2}px)`;
    };
    // La primera vez aparece en su lugar; después se desliza.
    if (first.current && ind.current) {
      ind.current.style.transition = "none";
      place();
      void ind.current.offsetWidth;
      ind.current.style.transition = "";
      first.current = false;
    } else place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [tab]);
  return (
      <nav className="nav" aria-label="Secciones" ref={nav}>
        <span className="nav-ind" ref={ind} aria-hidden="true" />
        {NAV.map(({ id, label, icon: I }) => (
          <button key={id} className={tab === id ? "on" : ""} aria-current={tab === id ? "page" : undefined} onClick={() => go(id)}>
            <I aria-hidden="true" />
            {label}
          </button>
        ))}
      </nav>
  );
}

function Toast({ toast, hide }: { toast: ToastT; hide: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const node = ref.current;
    return () => ghostExit(node, 200);
  }, []);
  return (
    <div className="toast" role="status" ref={ref}>
      <span className="ok" aria-hidden="true">
        <Check strokeWidth={3} />
      </span>
      <span style={{ flex: 1, fontWeight: 600, fontSize: 14 }}>{toast.text}</span>
      {toast.undo && (
        <button className="btn" style={{ height: 40, padding: "0 14px", fontSize: 14, boxShadow: "none" }} onClick={() => { toast.undo!(); hide(); }}>
          <Undo2 aria-hidden="true" />
          Deshacer
        </button>
      )}
      <i aria-hidden="true" />
    </div>
  );
}
