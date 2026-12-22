import { useEffect, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Eye, X } from "lucide-react";
import { useTrip } from "../data/hooks";
import { addDays, short, todayISO } from "../lib/days";
import { isPrevia } from "../lib/previa";
import { useApp, type Tab } from "../state";

const START = "2027-01-03";
const END = "2027-01-10";

/** ¿Estamos mirando la app en otra fecha? (`?hoy=` en la URL) */
export const enPrueba = () => typeof window !== "undefined" && new URLSearchParams(window.location.search).has("hoy");

/** ¿Es la vista previa? (`&vista=1`) Se ven las pantallas del primer día, pero no se puede tocar nada. */
export const enVista = () => enPrueba() && new URLSearchParams(window.location.search).has("vista");

/** Abre la app como si fuera ese día. Recarga: así todo lee la fecha nueva desde cero. */
export function irA(day: string | null, vista = false) {
  const u = new URL(window.location.href);
  if (day) u.searchParams.set("hoy", day);
  else u.searchParams.delete("hoy");
  if (vista) u.searchParams.set("vista", "1");
  else u.searchParams.delete("vista");
  window.location.assign(u.toString());
}

/** Botón de la previa: muestra cómo va a ser la app, sin poder usarla todavía. */
export function Previsualizar() {
  const start = useTrip().data?.start_date || START;
  return (
    <button className="btn btn-dark ver-app" onClick={() => irA(start, true)} type="button">
      <Eye aria-hidden="true" />
      Previsualizar la app
    </button>
  );
}

/**
 * Barra de modo prueba: arriba de todo mientras se mira la app en otra fecha (`?hoy=` a mano en la URL).
 * Mueve el día con las flechas (de la previa al día después del viaje, para ver el Wrapped) y sale con la X.
 */
export function BarraPrueba() {
  const trip = useTrip().data;
  const start = trip?.start_date || START;
  const end = trip?.end_date || END;
  const hoy = todayISO();
  const min = addDays(start, -1);
  const max = addDays(end, 1);
  const n = Math.round((Date.parse(hoy) - Date.parse(start)) / 864e5) + 1;
  const label = hoy < start ? "Previa" : hoy > end ? "Después" : `Día ${n}`;
  return (
    <div className="prueba" role="region" aria-label="Modo prueba">
      <span className="prueba-k" title="Se ve todo, no se guarda nada">Prueba · no guarda</span>
      <button type="button" onClick={() => irA(addDays(hoy, -1))} disabled={hoy <= min} aria-label="Día anterior">
        <ChevronLeft />
      </button>
      <span className="prueba-d">
        {label} · {short(hoy)}
      </span>
      <button type="button" onClick={() => irA(addDays(hoy, 1))} disabled={hoy >= max} aria-label="Día siguiente">
        <ChevronRight />
      </button>
      <button type="button" className="prueba-x" onClick={() => irA(null)} aria-label="Salir del modo prueba">
        <X />
      </button>
    </div>
  );
}

const PANTALLAS: [Tab, string][] = [["hoy", "Hoy"], ["plan", "Plan"], ["gastos", "Gastos"], ["comida", "Comida"], ["equipos", "Equipos"]];

/** Barra de la vista previa: lo único que se toca. Las flechas pasan de pantalla y la X vuelve a la cuenta regresiva. */
export function BarraVista() {
  const { tab, go } = useApp();
  const start = useTrip().data?.start_date || START;
  // Si el viaje ya arrancó (quedó abierta de antes), a la app de verdad.
  useEffect(() => {
    if (!isPrevia(todayISO(new Date()), start)) irA(null);
  }, [start]);
  const i = PANTALLAS.findIndex(([t]) => t === tab);
  return (
    <div className="prueba" role="region" aria-label="Vista previa">
      <span className="prueba-k">Vista previa</span>
      <button type="button" onClick={() => go(PANTALLAS[i - 1][0])} disabled={i <= 0} aria-label="Pantalla anterior">
        <ChevronLeft />
      </button>
      <span className="prueba-d" aria-live="polite">
        {PANTALLAS[i][1]} · {i + 1} de {PANTALLAS.length}
      </span>
      <button type="button" onClick={() => go(PANTALLAS[i + 1][0])} disabled={i >= PANTALLAS.length - 1} aria-label="Pantalla siguiente">
        <ChevronRight />
      </button>
      <button type="button" className="prueba-x" onClick={() => irA(null)} aria-label="Salir de la vista previa">
        <X />
      </button>
    </div>
  );
}

/** Lo de adentro se mira y se desliza, pero ningún botón, link ni campo responde. */
export function SoloMirar({ children }: { children: ReactNode }) {
  const { toast, showToast } = useApp();
  return (
    <div
      className="vista"
      onClickCapture={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!toast) showToast("Por ahora es solo para mirar. Se usa desde el 3 de enero.");
      }}
      onFocusCapture={(e) => e.target.blur()}
    >
      {children}
    </div>
  );
}
