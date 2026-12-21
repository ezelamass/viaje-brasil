import { Calendar, Sun, Trophy, Undo2, Utensils, Wallet } from "lucide-react";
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
      {toast && (
        <div className="toast" role="status" key={toast.id}>
          <span style={{ flex: 1, fontWeight: 600, fontSize: 14 }}>{toast.text}</span>
          {toast.undo && (
            <button className="btn" style={{ height: 40, padding: "0 14px", fontSize: 14, boxShadow: "none" }} onClick={() => { toast.undo!(); hideToast(); }}>
              <Undo2 aria-hidden="true" />
              Deshacer
            </button>
          )}
          <i aria-hidden="true" />
        </div>
      )}
      <nav className="nav" aria-label="Secciones">
        {NAV.map(({ id, label, icon: I }) => (
          <button key={id} className={tab === id ? "on" : ""} aria-current={tab === id ? "page" : undefined} onClick={() => go(id)}>
            <I aria-hidden="true" />
            {label}
          </button>
        ))}
      </nav>
    </div>
  );
}
