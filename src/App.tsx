import { useLayoutEffect, useRef } from "react";
import { Calendar, Check, Sun, Trophy, Undo2, Utensils, Wallet } from "lucide-react";
import { ghostExit } from "./lib/motion";
import type { Toast as ToastT } from "./state";
import Quien from "./screens/Quien";
import Hoy from "./screens/Hoy";
import Plan from "./screens/Plan";
import Gastos from "./screens/Gastos";
import Comida from "./screens/Comida";
import Equipos from "./screens/Equipos";
import Previa from "./screens/Previa";
import { useTrip } from "./data/hooks";
import { todayISO } from "./lib/days";
import { isPrevia } from "./lib/previa";
import { useApp, type Tab } from "./state";

const NAV: { id: Tab; label: string; icon: typeof Sun }[] = [
  { id: "hoy", label: "Hoy", icon: Sun },
  { id: "plan", label: "Plan", icon: Calendar },
  { id: "gastos", label: "Gastos", icon: Wallet },
  { id: "comida", label: "Comida", icon: Utensils },
  { id: "equipos", label: "Equipos", icon: Trophy },
];

export default function App() {
  const { me, tab, go, toast, hideToast } = useApp();
  const trip = useTrip();
  // Antes del 3 de enero no hay nada que cargar: solo la previa, sin "quién sos" ni pestañas.
  if (isPrevia(todayISO(), trip.data?.start_date)) return <div className="app"><Previa /></div>;
  if (!me) return <div className="app"><Quien /></div>;
  const Screen = { hoy: Hoy, plan: Plan, gastos: Gastos, comida: Comida, equipos: Equipos }[tab];
  return (
    <div className="app">
      <Screen key={tab} />
      {toast && <Toast key={toast.id} toast={toast} hide={hideToast} />}
      <Nav tab={tab} go={go} />
    </div>
  );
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
