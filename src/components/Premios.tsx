// Premios que se pagan con los gastos: caipi, Uber, la cena. Valen plata y se descuentan al cerrar las cuentas.
import { useRef, useState } from "react";
import { Gift, WifiOff, X } from "lucide-react";
import { errorText, useAddPremio, useDeletePremio, useExpenses, usePremios, useRate, useSetPrize, useTrip, useValorPremio, useWins } from "../data/hooks";
import { MEMBER_IDS, nameOf } from "../data/roster";
import type { Expense } from "../data/types";
import { celebrate } from "../lib/confetti";
import { short, todayISO } from "../lib/days";
import { leaders, standings } from "../lib/games";
import { brl, centsToInput, parseAmount } from "../lib/money";
import { ideas, partesDe, type Premio } from "../lib/premios";
import { useApp } from "../state";
import { MemberChip, Sheet, uid } from "./ui";

/** `final`: el premio al primero del viaje, que todavía no es de nadie. `editar`: cambiar cuánto vale uno ya dado. */
type Abre = { final?: boolean; member?: string; title?: string; editar?: Premio };

export default function Premios() {
  const { me, showToast } = useApp();
  const trip = useTrip().data;
  const premios = usePremios().data ?? [];
  const gastos = useExpenses().data ?? [];
  const wins = useWins().data ?? [];
  const del = useDeletePremio();
  const [abre, setAbre] = useState<Abre | null>(null);
  const [todos, setTodos] = useState(false);
  const prize = trip?.prize;
  const cerrado = !!trip?.gastos_cerrados_at;
  // El último día, el premio grande se entrega acá (si hay empate, a cada uno).
  const cierre = !!prize && !cerrado && !!trip?.end_date && todayISO() >= trip.end_date;
  const ganadores = cierre ? leaders(standings(wins, MEMBER_IDS)).filter((r) => !premios.some((p) => p.member === r.member && p.title === prize.slice(0, 60))) : [];
  const lista = todos ? premios : premios.slice(0, 5);

  return (
    <section className="card" style={{ gap: 10 }} aria-label="Premios">
      <span className="hd" style={{ fontSize: 20 }}>Premios</span>
      <div className="row prize">
        <Gift size={18} aria-hidden="true" />
        <span style={{ flex: 1, minWidth: 0 }}>
          <b>Al primero del viaje:</b> {prize || "sin definir"}
        </span>
        {!cerrado && (
          <button className="pill" style={{ height: 34, background: "var(--sur)" }} onClick={() => setAbre({ final: true, title: prize ?? "" })}>
            {prize ? "Cambiar" : "Elegir"}
          </button>
        )}
      </div>
      {ganadores.map((r) => (
        <button key={r.member} className="btn" style={{ height: 46, fontSize: 15 }} onClick={() => setAbre({ member: r.member, title: prize!.slice(0, 60) })}>
          <Gift aria-hidden="true" />
          Dárselo a {nameOf(r.member)}
        </button>
      ))}
      {lista.length > 0 && (
        <div className="col" style={{ gap: 0 }}>
          {lista.map((p) => (
            <div key={p.id} className="li">
              <MemberChip id={p.member} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 700 }}>{p.title}</div>
                <div className="mut" style={{ fontSize: 13 }}>{nameOf(p.member)}</div>
              </div>
              {cerrado ? (
                <b style={{ whiteSpace: "nowrap" }}>{p.amount_brl_cents ? brl(p.amount_brl_cents) : "sin valor"}</b>
              ) : (
                <button className={`pill ${p.amount_brl_cents ? "" : "warn"}`} style={{ height: 34 }} aria-label={`Cambiar cuánto vale: ${p.title} de ${nameOf(p.member)}`} onClick={() => setAbre({ editar: p })}>
                  {p.amount_brl_cents ? brl(p.amount_brl_cents) : "Poner valor"}
                </button>
              )}
              {!cerrado && p.created_by === me && (
                <button
                  className="pill"
                  style={{ height: 34 }}
                  aria-label={`Borrar premio de ${nameOf(p.member)}: ${p.title}`}
                  onClick={() => del.mutate(p.id, { onSuccess: () => showToast("Premio borrado"), onError: (e) => showToast(errorText(e)) })}
                >
                  <X aria-hidden="true" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
      {premios.length > 5 && (
        <button className="pill" style={{ alignSelf: "center", height: 34 }} onClick={() => setTodos(!todos)} aria-expanded={todos}>
          {todos ? "Ver menos" : `Ver los ${premios.length}`}
        </button>
      )}
      {!cerrado && (
        <button className="btn btn-gh" style={{ height: 46, fontSize: 15 }} onClick={() => setAbre({})}>
          <Gift aria-hidden="true" />
          Dar un premio
        </button>
      )}
      <span className="mut" style={{ fontSize: 13 }}>{cerrado ? "Ya están descontados en las cuentas." : "Se descuentan solos al cerrar las cuentas: al que gana se le resta y lo cubre el resto."}</span>
      {abre && <PremioSheet init={abre} gastos={gastos} onClose={() => setAbre(null)} />}
    </section>
  );
}

function PremioSheet({ init, gastos, onClose }: { init: Abre; gastos: Expense[]; onClose: () => void }) {
  const { me, showToast } = useApp();
  const add = useAddPremio();
  const del = useDeletePremio();
  const valor = useValorPremio();
  const setPrize = useSetPrize();
  const { arsPerBrl } = useRate();
  const { final, editar } = init;
  const [member, setMember] = useState(editar?.member ?? init.member ?? "");
  const [title, setTitle] = useState(editar?.title ?? init.title ?? "");
  const [raw, setRaw] = useState(editar?.amount_brl_cents ? centsToInput(editar.amount_brl_cents) : "");
  const [err, setErr] = useState<string | null>(null);
  // Un id por contenido: reintentar lo mismo no lo da dos veces. Si se cambió algo tras un error, se da de baja
  // el intento anterior, que pudo haber llegado: si no, se descontarían los dos.
  const ids = useRef<Record<string, string>>({});
  const partes = final || !member ? [] : partesDe(gastos, member).slice(0, 6);
  const vale = parseAmount(raw);
  const busy = add.isPending || setPrize.isPending || valor.isPending;
  const elegir = (t: string, v: number | null) => {
    if (!editar) setTitle(t);
    setRaw(v ? centsToInput(v) : "");
  };

  const submit = async () => {
    setErr(null);
    if (!final && !member) return setErr("Elegí quién ganó.");
    const t = title.trim().slice(0, 60);
    if (!t) return setErr("Elegí qué gana.");
    if (!final && !vale) return setErr("Poné cuánto vale. Si no sabés, estimá: se cambia hasta el cierre.");
    if (vale && vale > 10_000_000) return setErr("Es demasiado para un premio.");
    try {
      if (final) {
        await setPrize.mutateAsync(t);
        onClose();
        return showToast("Premio del primero guardado");
      }
      if (editar) {
        await valor.mutateAsync({ id: editar.id, amount_brl_cents: vale! });
        onClose();
        return showToast(`${t}: ${brl(vale!)}`);
      }
      const id = (ids.current[`${member}|${t}|${vale}`] ??= uid());
      await add.mutateAsync({ id, member, title: t, amount_brl_cents: vale, ars_per_brl: arsPerBrl, created_by: me! });
      for (const viejo of Object.values(ids.current)) if (viejo !== id) del.mutate(viejo, { onError: () => showToast("Fijate si el premio quedó dos veces y borrá uno") });
      onClose();
      celebrate();
      showToast(`${nameOf(member)} ganó: ${t}`, () => del.mutate(id, { onError: (e) => showToast(errorText(e)) }));
    } catch (e) {
      setErr(errorText(e));
    }
  };

  const titulo = final ? "Premio al primero del viaje" : editar ? `${editar.title}, de ${nameOf(editar.member)}` : "Dar un premio";
  return (
    <Sheet as="form" label={titulo} onClose={onClose} onSubmit={submit}>
      <div className="hd" style={{ fontSize: 21 }}>{titulo}</div>
      {err && (
        <div className="err" role="alert">
          <WifiOff aria-hidden="true" />
          {err}
        </div>
      )}
      {!final && !editar && (
        <div className="col" style={{ gap: 6 }}>
          <span className="label">¿Quién ganó?</span>
          <div className="who">
            {MEMBER_IDS.map((m) => (
              <button key={m} type="button" aria-pressed={member === m} aria-label={nameOf(m)} onClick={() => setMember(m)}>
                <MemberChip id={m} off={member !== m} />
                <span aria-hidden="true">{nameOf(m)}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      {!editar && (
        <div className="col" style={{ gap: 6 }}>
          <span className="label">¿Qué se lleva?</span>
          <div className="row wrap" style={{ gap: 6 }}>
            {ideas(gastos, final).map((i) => (
              <button key={i.title} type="button" className="pill idea" aria-pressed={title === i.title} onClick={() => elegir(i.title, i.vale)}>
                {i.title}
                {i.vale ? <span style={{ opacity: 0.7, fontWeight: 500 }}>≈ {brl(i.vale)}</span> : null}
              </button>
            ))}
          </div>
          <input className="field" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="u otra cosa" aria-label="Premio" maxLength={60} enterKeyHint="done" />
        </div>
      )}
      {!final && (
        <div className="col" style={{ gap: 6 }}>
          <span className="label">¿Cuánto vale, en reales?</span>
          <label style={{ display: "flex", alignItems: "baseline", gap: 8, borderBottom: "2px solid var(--ink)", padding: "4px 2px" }}>
            <span className="hd" style={{ fontSize: 22, color: "var(--mut)" }} aria-hidden="true">R$</span>
            <input className="amount" style={{ fontSize: 28 }} inputMode="decimal" value={raw} onChange={(e) => setRaw(e.target.value)} placeholder="0" aria-label="Cuánto vale en reales" />
          </label>
          {vale ? <span className="mut" style={{ fontSize: 13 }}>Lo cubren los otros {MEMBER_IDS.length - 1}: {brl(Math.round(vale / (MEMBER_IDS.length - 1)))} cada uno.</span> : null}
        </div>
      )}
      {partes.length > 0 && (
        <div className="col" style={{ gap: 6 }}>
          <span className="label">O su parte de algo ya cargado</span>
          {partes.map(({ gasto: g, vale: v }) => (
            <button key={g.id} type="button" className="pr-g" onClick={() => elegir(`Su parte de «${g.title.slice(0, 40)}»`, v)}>
              <span style={{ flex: 1, minWidth: 0 }}>
                <b>{g.title}</b> · {short(g.spent_on)}
              </span>
              <span className="hd" style={{ fontSize: 15, whiteSpace: "nowrap" }}>{brl(v)}</span>
            </button>
          ))}
        </div>
      )}
      <button className="btn" type="submit" disabled={busy}>
        <Gift aria-hidden="true" />
        {final || editar ? "Guardar" : member ? `Dárselo a ${nameOf(member)}` : "Dar premio"}
      </button>
    </Sheet>
  );
}
