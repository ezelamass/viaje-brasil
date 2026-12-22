import { useEffect, useRef, useState } from "react";
import { BedDouble, Car, Clock, House, Info as InfoIcon, Luggage, MapPin, ExternalLink, Plane, Sun, Utensils, Wallet, type LucideIcon } from "lucide-react";
import { BrandTile, Header, KindIcon, OfflineBadge, Skeleton } from "../components/ui";
import { ClimaChip } from "../components/Clima";
import { useDays, useInfo, usePlans, useTrip } from "../data/hooks";
import { long, todayISO } from "../lib/days";
import { dayOfBlock, sortPlans } from "../lib/derive";
import { countdown, historiasDesde, startMs } from "../lib/previa";
import { useApp } from "../state";
import Casa from "./Casa";
import Quien from "./Quien";
import Funciones from "../components/Funciones";
import Historias from "../components/Historias";
import Planes from "../components/Planes";
import { PlanMini } from "../components/PlanFotos";
import { Pills } from "./Plan";
import { Previsualizar, enPrueba } from "../components/Prueba";
import { DescargarArq } from "../components/Tienda";
import Instalar from "../components/Instalar";
import { useAtras } from "../lib/atras";
import type { Historia, Plan } from "../data/types";

/** Qué estaba por hacer cuando se le preguntó quién es, para seguir justo ahí. */
type Pide = { t: "plan"; plan?: string } | { t: "historia"; de?: Historia } | { t: "avisos" } | { t: "cambio"; era: string };

// Ícono de cada dato clave: se elige por nombre desde la base (viaje.info.icon).
const ICONS: Record<string, LucideIcon> = { plane: Plane, home: BedDouble, clock: Clock, luggage: Luggage, wallet: Wallet, car: Car, sun: Sun, food: Utensils, map: MapPin, info: InfoIcon };

/** Antes del 3 de enero la app es solo esto: cuenta regresiva, chat del Airbnb, datos clave e itinerario. */
export default function Previa() {
  const { online, me, setMe } = useApp();
  const [casa, setCasa] = useState(false);
  // Mirar no pide nada; recién al cargar algo se pregunta quién sos, y al volver sigue donde estaba.
  const [pide, setPide] = useState<Pide | null>(null);
  const antes = useRef(me);
  useEffect(() => {
    if (antes.current && !me) setPide({ t: "cambio", era: antes.current }); // tocó su cara en el encabezado
    antes.current = me;
  }, [me]);
  const listo = () => setPide(null);
  const trip = useTrip();
  const days = useDays();
  const plans = usePlans();
  const info = useInfo();
  // Cuenta hasta que despega el vuelo; si no está cargado, hasta la medianoche del primer día.
  const target = trip.data?.departs_at ? Date.parse(trip.data.departs_at) : startMs(trip.data?.start_date);
  const today = todayISO();
  const historias = useYa(trip.data ? historiasDesde(target) : null);

  const d = days.data ?? [];
  const list = plans.data ?? [];
  const blocks = [...d].sort((a, b) => a.block - b.block).map((x) => ({ ...x, plans: sortPlans(list.filter((p) => p.block === x.block)) }));
  const ideas = sortPlans(list.filter((p) => p.block == null));

  if (pide && !me)
    return (
      <Elegir
        back={() => {
          if (pide.t === "cambio") setMe(pide.era); // se arrepintió: sigue siendo quien era
          listo();
        }}
      />
    );
  if (casa) return <Casa back={() => setCasa(false)} />;

  return (
    <>
      <Header kicker={long(today)} title="Floripa" mark />
      <main className="body stg previa">
        {historias && <Historias inicio={pide?.t === "historia" ? pide : null} pedir={(de) => setPide({ t: "historia", de })} listo={listo} />}
        {/* En compu son dos columnas; en el celu las dos se disuelven en una sola tira (ver .pv). */}
        <div className="pv">
        <div className="pv-a">
        {!online && <OfflineBadge at={days.dataUpdatedAt} />}
        <Countdown target={target} flight={!!trip.data?.departs_at} />
        {!enPrueba() && <Previsualizar />}
        <section className="card chat" aria-label="La casa">
          <div className="row" style={{ gap: 12 }}>
            <BrandTile brand="airbnb" size={46} />
            <span style={{ flex: 1, minWidth: 0 }}>
              <span className="hd" style={{ fontSize: 17, display: "block" }}>La casa en Airbnb</span>
              <span style={{ fontSize: 13, opacity: 0.9 }}>Unite al viaje para ver el check-in y los mensajes, o mirá acá las fotos y las reglas.</span>
            </span>
          </div>
          <div className="chat-btns">
            <button className="btn chat-ver" type="button" onClick={() => setCasa(true)}>
              <House aria-hidden="true" />
              Ver detalles de la casa
            </button>
            {trip.data?.chat_url && (
              <a className="btn btn-gh" href={trip.data.chat_url} target="_blank" rel="noreferrer">
                Unirme al viaje
                <ExternalLink aria-hidden="true" />
              </a>
            )}
          </div>
        </section>
        <Planes inicio={pide?.t === "plan" ? pide : null} pedir={(plan) => setPide({ t: "plan", plan })} listo={listo} />
        {!enPrueba() && <Instalar pedir={() => setPide({ t: "avisos" })} />}
        </div>
        {(info.data ?? []).length > 0 && (
          <section className="col pv-info" style={{ gap: 10 }} aria-label="Datos clave">
            <h2 className="hd sec">Lo importante</h2>
            {info.data!.map((x) => {
              const I = ICONS[x.icon] ?? InfoIcon;
              return (
                <div className="card" key={x.id} style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
                  <span className="kic" aria-hidden="true">
                    <I size={20} />
                  </span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 800 }}>{x.title}</div>
                    <div style={{ fontSize: 14, color: "var(--mut)", whiteSpace: "pre-line", lineHeight: 1.4 }}>{x.body}</div>
                    {/\bARQ\b/.test(x.body) && <DescargarArq />}
                  </div>
                </div>
              );
            })}
          </section>
        )}
        </div>
        <div className="pv">
        <Funciones />
        <section className="col pv-it" style={{ gap: 10 }} aria-label="Itinerario">
          <h2 className="hd sec">Itinerario</h2>
          <div className="pv-dias">
          {!days.data && days.isPending ? (
            <Skeleton blocks={[90, 90, 90]} />
          ) : (
            <>
              {blocks.map((b) => (
                <div className="card" key={b.block} style={{ gap: 10 }}>
                  <div className="row between">
                    <span className="hd" style={{ fontSize: 17 }}>Día {b.block}</span>
                    <span className="row" style={{ gap: 6 }}>
                      <ClimaChip day={dayOfBlock(d, b.block) ?? b.day} />
                      <span className="pill">{long(dayOfBlock(d, b.block) ?? b.day)}</span>
                    </span>
                  </div>
                  {b.plans.length ? b.plans.map((p) => <PlanRow key={p.id} p={p} />) : <span style={{ color: "var(--mut)", fontSize: 14 }}>Libre: se arma allá.</span>}
                </div>
              ))}
              {ideas.length > 0 && (
                <div className="card" style={{ gap: 10 }}>
                  <span className="hd" style={{ fontSize: 17 }}>Ideas sin día</span>
                  {ideas.map((p) => <PlanRow key={p.id} p={p} />)}
                </div>
              )}
            </>
          )}
          </div>
        </section>
        </div>
      </main>
    </>
  );
}

function Elegir({ back }: { back: () => void }) {
  useAtras(back);
  return <Quien back={back} />;
}

function PlanRow({ p }: { p: Plan }) {
  return (
    <div className="row" style={{ alignItems: "flex-start", gap: 10 }}>
      <KindIcon kind={p.kind} />
      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 6, paddingTop: 2 }}>
        <span style={{ fontWeight: 700, lineHeight: 1.25 }}>{p.title}</span>
        <Pills p={p} />
      </div>
      <PlanMini planId={p.id} />
    </div>
  );
}

/** ¿Ya pasó ese momento? Cambia solo, sin recargar. */
function useYa(ms: number | null) {
  const [, tic] = useState(0);
  useEffect(() => {
    const falta = ms == null ? 0 : ms - Date.now();
    if (falta <= 0) return;
    // De a una hora como mucho: el celular dormido atrasa los relojes largos.
    const t = setInterval(() => tic((n) => n + 1), Math.min(falta + 50, 3_600_000));
    const v = () => !document.hidden && tic((n) => n + 1);
    document.addEventListener("visibilitychange", v);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", v);
    };
  });
  return ms != null && Date.now() >= ms;
}

function Countdown({ target, flight }: { target: number; flight: boolean }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const c = countdown(target, now);
  const cells: [number, string][] = [
    [c.d, c.d === 1 ? "día" : "días"],
    [c.h, "horas"],
    [c.m, "min"],
    [c.s, "seg"],
  ];
  return (
    <section className="card cd" aria-label={`Faltan ${c.d} días, ${c.h} horas y ${c.m} minutos`}>
      <span className="cd-k">Rumo a Floripa</span>
      <div className="cd-row" aria-hidden="true">
        {cells.map(([n, l], i) => (
          <div className="cd-c" key={l}>
            <span className="cd-n" key={i === 3 ? n : undefined}>{String(n).padStart(2, "0")}</span>
            <span className="cd-l">{l}</span>
          </div>
        ))}
      </div>
      <span className="cd-f">{flight ? "Hasta que despega el vuelo · dom 3, 5:29" : "3 al 10 de enero · Florianópolis"}</span>
    </section>
  );
}
