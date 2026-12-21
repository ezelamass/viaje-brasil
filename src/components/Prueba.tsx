import { ChevronLeft, ChevronRight, Eye, X } from "lucide-react";
import { useTrip } from "../data/hooks";
import { addDays, short, todayISO } from "../lib/days";

const START = "2027-01-03";
const END = "2027-01-10";

/** ¿Estamos mirando la app en otra fecha? (`?hoy=` en la URL) */
export const enPrueba = () => typeof window !== "undefined" && new URLSearchParams(window.location.search).has("hoy");

/** Abre la app como si fuera ese día. Recarga: así todo lee la fecha nueva desde cero. */
export function irA(day: string | null) {
  const u = new URL(window.location.href);
  if (day) u.searchParams.set("hoy", day);
  else u.searchParams.delete("hoy");
  window.location.assign(u.toString());
}

/** Botón de la previa: entra a la app como si fuera el primer día del viaje. */
export function VerApp() {
  const start = useTrip().data?.start_date || START;
  return (
    <button className="btn btn-dark ver-app" onClick={() => irA(start)} type="button">
      <Eye aria-hidden="true" />
      Ver app
    </button>
  );
}

/**
 * Barra de modo prueba: arriba de todo mientras se mira la app en otra fecha.
 * Mueve el día con las flechas (de la previa al día después del viaje, para ver el Wrapped) y sale con la X.
 * Ojo: lo que se cargue acá se guarda de verdad.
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
