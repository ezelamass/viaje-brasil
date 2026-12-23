import { ChefHat, ChevronRight, Plane } from "lucide-react";
import { ClimaChip } from "./Clima";
import { Yo } from "./ui";
import { useMeals, useTrip } from "../data/hooks";
import { team, teamCls } from "../data/roster";
import { fechaHora } from "../lib/days";
import { useApp } from "../state";
import foto from "../assets/floripa-cel.webp";

type Props = {
  kicker: string;
  title: string;
  /** Día del viaje que es hoy; null antes y después. */
  hoy: string | null;
  previa: boolean;
  casa: () => void;
};

/** Encabezado de Hoy: Floripa de fondo, en qué día del viaje estamos, el clima y quién cocina. */
export default function Cabecera({ kicker, title, hoy, previa, casa }: Props) {
  const { salir } = useApp();
  const vuelo = useTrip().data?.departs_at;
  return (
    <header className="hdr cab">
      <img className="cab-f" src={foto} alt="" draggable={false} />
      <div className="row between" style={{ alignItems: "flex-start", gap: 12 }}>
        <div style={{ minWidth: 0 }}>
          <div className="kick">{kicker}</div>
          <h1 className="hd ttl">
            {previa ? (
              <button type="button" className="cab-t" onClick={salir} aria-label={`${title}. Volver a la portada`}>
                {title}
                <ChevronRight size={22} strokeWidth={3} aria-hidden="true" />
              </button>
            ) : (
              title
            )}
          </h1>
        </div>
        <Yo />
      </div>
      <div className="cab-p">
        {previa && vuelo && (
          <span className="pill" aria-label={`Vuelo: ${fechaHora(vuelo)}`}>
            <Plane aria-hidden="true" />
            {fechaHora(vuelo)}
          </span>
        )}
        <ClimaChip day={hoy} />
        {hoy && <Cocina day={hoy} />}
        <button type="button" className="pill cab-casa" onClick={casa}>
          La casa
        </button>
      </div>
    </header>
  );
}

/** Un gorro de cocina del color del equipo. Si al mediodía y a la noche cocinan distintos, uno por comida. */
function Cocina({ day }: { day: string }) {
  const { go } = useApp();
  const meals = useMeals();
  const de = (slot: "almuerzo" | "cena") => (meals.data ?? []).find((m) => m.day === day && m.slot === slot)?.team_id;
  const [a, c] = [de("almuerzo"), de("cena")];
  const gorros = a === c ? [{ id: a, t: "", l: "hoy" }] : [{ id: a, t: "Alm.", l: "el almuerzo" }, { id: c, t: "Cena", l: "la cena" }];
  return gorros.map(
    ({ id, t, l }) =>
      id && (
        <button key={l} type="button" className={`pill cab-c ${teamCls(id)}`} onClick={() => go("comida")} aria-label={`Cocina ${l}: equipo ${team(id)?.name}`}>
          <ChefHat aria-hidden="true" />
          {t}
        </button>
      ),
  );
}
