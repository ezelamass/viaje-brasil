import { useEffect, useState } from "react";
import { ArrowRight, ChevronRight, ExternalLink, Plus, Sparkles, Star } from "lucide-react";
import { ClimaCard } from "../components/Clima";
import Desafios, { RetoCard } from "./Desafios";
import Wrapped from "./Wrapped";
import { wrappedOpen } from "../lib/wrapped";
import Historias, { useHistoriasAbiertas } from "../components/Historias";
import Instalar from "../components/Instalar";
import Cotizador from "../components/Cotizador";
import Dicionario from "../components/Dicionario";
import { BrandTile, Header, KindIcon, Num, OfflineBadge, Skeleton, TeamChip } from "../components/ui";
import { storeRate, useCuentas, useDays, useFolders, useMeals, usePlans, useRate, useTrip, useVoteStatus } from "../data/hooks";
import { team } from "../data/roster";
import { addDays, cap, currentBlock, long, short, todayISO } from "../lib/days";
import { dayOfBlock, durationLabel, jurors, pendingVote, PERIOD, sortPlans, votersOf } from "../lib/derive";
import { brl, pesos } from "../lib/money";
import { countdown, isPrevia, lectura, startMs } from "../lib/previa";
import { useApp } from "../state";
import type { Meal } from "../data/types";

export default function Hoy() {
  const { me, go, online, salir } = useApp();
  const trip = useTrip();
  const days = useDays();
  const plans = usePlans();
  const cuentas = useCuentas();
  const meals = useMeals();
  const status = useVoteStatus();
  const folder = useFolders().data?.[me ?? ""];
  const { live } = useRate();
  const today = todayISO();
  const [view, setView] = useState<"main" | "retos" | "wrapped">("main");

  // Deja la cotización en la base para quien abra sin señal.
  useEffect(() => {
    if (live && trip.data && Math.abs((trip.data.ars_per_brl ?? 0) - live.arsPerBrl) >= 0.05) storeRate(live.arsPerBrl).catch(() => {});
  }, [live, trip.data]);

  const d = days.data ?? [];
  const block = currentBlock(d, today);
  const day = dayOfBlock(d, block);
  const inTrip = d.some((x) => x.day === today);
  const previa = isPrevia(today, trip.data?.start_date);
  const historias = useHistoriasAbiertas();
  const kicker = inTrip && day ? `${long(today)} · Día ${block}` : long(today);
  const { falta, grande } = lectura(countdown(trip.data?.departs_at ? Date.parse(trip.data.departs_at) : startMs(trip.data?.start_date), Date.now()));

  const todays = sortPlans((plans.data ?? []).filter((p) => p.block === block));
  // En pesos, que es como se devuelve. Sin cotización guardada, en reales.
  const enArs = me ? cuentas.pesos?.[me] : undefined;
  const saldo = enArs ?? (me ? cuentas.filas[me]?.saldo : 0) ?? 0;
  const cierraManana = !cuentas.cerrado && !!cuentas.cierran && addDays(today, 1) === cuentas.cierran;
  const cook = (meals.data ?? []).filter((m) => m.day === (inTrip ? today : day));
  const vote = me ? pendingVote(meals.data ?? [], status.data ?? [], me, today) : null;
  const loading = !days.data && days.isPending;
  const showWrapped = wrappedOpen(today, trip.data?.end_date);

  if (view === "retos") return <Desafios back={() => setView("main")} />;

  return (
    <>
      <Header kicker={kicker} title="Hoje" mark />
      <main className="body stg">
        {!online && <OfflineBadge at={days.dataUpdatedAt} />}
        {historias && <Historias />}
        {previa && (
          <button className="card" style={{ flexDirection: "row", alignItems: "center", background: "var(--amar)" }} onClick={salir}>
            <span style={{ flex: 1, textAlign: "left" }}>
              <span className="hd" style={{ fontSize: 18, display: "block" }}>{falta} {grande.n} {grande.u}</span>
              <span style={{ fontSize: 13 }}>Volver a la portada: la casa y los datos del viaje</span>
            </span>
            <ChevronRight size={20} aria-hidden="true" />
          </button>
        )}
        <Cotizador />
        <Dicionario />
        {loading ? (
          <Skeleton blocks={[140, 92, 72]} />
        ) : (
          <>
            {showWrapped && (
              <button className="card wr-card" onClick={() => setView("wrapped")}>
                <Sparkles size={26} aria-hidden="true" />
                <div style={{ flex: 1 }}>
                  <div className="hd" style={{ fontSize: 18 }}>Tu viaje en números</div>
                  <div style={{ fontSize: 13, opacity: 0.9 }}>El resumen de Floripa: plata, planes, juegos y desafíos.</div>
                </div>
                <ChevronRight size={22} aria-hidden="true" />
              </button>
            )}
            {inTrip && <ClimaCard day={today} title="Hoy en Floripa" />}
            {inTrip && <RetoCard onOpen={() => setView("retos")} />}
            <button className="card" onClick={() => go("plan", `block:${block}`)}>
              <div className="row between" style={{ width: "100%" }}>
                <span className="hd" style={{ fontSize: 18 }}>{inTrip ? "Plan de hoy" : `Día ${block}${day ? ` · ${short(day)}` : ""}`}</span>
                <ChevronRight size={20} aria-hidden="true" />
              </div>
              {todays.length ? (
                todays.slice(0, 3).map((p) => (
                  <div className="row" key={p.id} style={{ width: "100%" }}>
                    <KindIcon kind={p.kind} />
                    <span style={{ flex: 1, fontWeight: 700 }}>{p.title}</span>
                    {p.period !== "dia" ? <span className="pill">{PERIOD[p.period]}</span> : durationLabel(p) && <span className="pill">{durationLabel(p)}</span>}
                  </div>
                ))
              ) : (
                <span className="mut">Día libre</span>
              )}
            </button>

            {!previa && <div className="row" style={{ gap: 10, alignItems: "stretch" }}>
              <button className="card" style={{ flex: 1, gap: 2 }} onClick={() => go("gastos")}>
                <span className="label">{saldo > 0 ? (cuentas.cerrado ? "Te falta cobrar" : "Te deben") : saldo < 0 ? (cuentas.cerrado ? "Te falta pagar" : "Debés") : "Al día"}</span>
                <span className="hd" style={{ fontSize: 21, whiteSpace: "nowrap" }}><Num value={Math.abs(saldo)} format={(n) => (enArs != null ? pesos : brl)(Math.round(n))} /></span>
                {cierraManana ? <span style={{ fontSize: 12, fontWeight: 700 }}>Mañana cierran las cuentas</span> : me && !cuentas.cerrado && <span className="mut" style={{ fontSize: 12 }}>Gastaste {brl(cuentas.filas[me]?.toca ?? 0)}</span>}
              </button>
              {cuentas.cerrado ? (
                <button className="btn" onClick={() => go("gastos")} style={{ flex: 1, height: "auto", flexDirection: "column", gap: 4, borderRadius: 22 }}>
                  <ArrowRight size={30} strokeWidth={2.5} aria-hidden="true" style={{ width: 30, height: 30 }} />
                  Ver pagos
                </button>
              ) : (
                <button className="btn" onClick={() => go("gastos", "new")} style={{ flex: 1, height: "auto", flexDirection: "column", gap: 4, borderRadius: 22 }}>
                  <Plus size={30} strokeWidth={2.5} aria-hidden="true" style={{ width: 30, height: 30 }} />
                  Gasto
                </button>
              )}
            </div>}

            <CookCard meals={cook} onOpen={() => go("comida")} />

            {folder && (
              <a className="card" href={folder} target="_blank" rel="noreferrer" style={{ flexDirection: "row", alignItems: "center" }}>
                <BrandTile brand="drive" />
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700 }}>Drive del viaje</div>
                  <div className="mut" style={{ fontSize: 13 }}>Suban acá sus fotos del viaje, no sean giles</div>
                </div>
                <ExternalLink size={20} aria-hidden="true" />
              </a>
            )}

            {vote && (
              <button className="card" style={{ flexDirection: "row", alignItems: "center" }} onClick={() => go("equipos", `vote:${vote.id}`)}>
                <div className="ic" style={{ color: "var(--acc)" }}>
                  <Star aria-hidden="true" />
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700 }}>
                    Votá {vote.slot === "cena" ? "la cena" : "el almuerzo"} {vote.day === today ? "de hoy" : vote.day === addDays(today, -1) ? "de ayer" : `del ${cap(short(vote.day))}`}
                  </div>
                  <div className="mut" style={{ fontSize: 13 }}>
                    {vote.dish || "Sin plato"} · {team(vote.team_id)?.name}
                  </div>
                </div>
                <span className="pill">
                  {votersOf(status.data ?? [], vote.id)}/{jurors(vote.team_id!)}
                </span>
              </button>
            )}
            <Instalar />
          </>
        )}
      </main>
      {view === "wrapped" && <Wrapped onClose={() => setView("main")} />}
    </>
  );
}

export function CookCard({ meals, onOpen }: { meals: Meal[]; onOpen: () => void }) {
  const slot = (s: Meal["slot"]) => meals.find((m) => m.slot === s);
  return (
    <button className="card" style={{ flexDirection: "row", gap: 0, padding: "12px 14px" }} onClick={onOpen} aria-label="Quién cocina">
      {(["almuerzo", "cena"] as const).map((s) => {
        const m = slot(s);
        return (
          <div className="row" style={{ flex: 1, minWidth: 0 }} key={s}>
            {m?.team_id ? <TeamChip id={m.team_id} /> : <span className="chip s" style={{ borderStyle: "dashed", background: "none", color: "var(--mut)" }} aria-hidden="true">?</span>}
            <div style={{ minWidth: 0 }}>
              <div className="label">{s === "almuerzo" ? "Almuerzo" : "Cena"}</div>
              <div style={{ fontWeight: 700, fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m?.dish || (m?.team_id ? "Sin plato" : "Sin asignar")}</div>
            </div>
          </div>
        );
      })}
    </button>
  );
}
