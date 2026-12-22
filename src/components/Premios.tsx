// Premios que se pagan con los gastos: caipi, Uber, la cena. El que ganó no pone y lo cubre el resto.
import { useRef, useState } from "react";
import { Check, Gift, WifiOff, X } from "lucide-react";
import { errorText, useAddPremio, useDeletePremio, useDescontar, useExpenses, usePremios, useSetPrize, useTrip, useWins } from "../data/hooks";
import { MEMBER_IDS, nameOf } from "../data/roster";
import type { Expense } from "../data/types";
import { celebrate } from "../lib/confetti";
import { short, todayISO } from "../lib/days";
import { leaders, standings } from "../lib/games";
import { brl } from "../lib/money";
import { descontables, descuento, ideas, usadoEn } from "../lib/premios";
import { useApp } from "../state";
import { MemberChip, Sheet, uid } from "./ui";

type Abre = { final: boolean; member?: string; title?: string };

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
  // El último día, el premio grande se entrega acá (si hay empate, a cada uno).
  const cierre = !!prize && !!trip?.end_date && todayISO() >= trip.end_date;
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
        <button className="pill" style={{ height: 34, background: "var(--sur)" }} onClick={() => setAbre({ final: true, title: prize ?? "" })}>
          {prize ? "Cambiar" : "Elegir"}
        </button>
      </div>
      {ganadores.map((r) => (
        <button key={r.member} className="btn" style={{ height: 46, fontSize: 15 }} onClick={() => setAbre({ final: false, member: r.member, title: prize!.slice(0, 60) })}>
          <Gift aria-hidden="true" />
          Dárselo a {nameOf(r.member)}
        </button>
      ))}
      {lista.length > 0 && (
        <div className="col" style={{ gap: 0 }}>
          {lista.map((p) => {
            const en = usadoEn(p.id, gastos);
            return (
              <div key={p.id} className="li">
                <MemberChip id={p.member} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 700 }}>{p.title}</div>
                  <div className="mut" style={{ fontSize: 13 }}>
                    {nameOf(p.member)} · {en ? `usado en «${en.title}»` : "sin usar"}
                  </div>
                </div>
                {en ? (
                  <Check size={20} style={{ color: "var(--acc)" }} aria-hidden="true" />
                ) : (
                  p.created_by === me && (
                    <button
                      className="pill"
                      style={{ height: 34 }}
                      aria-label={`Borrar premio de ${nameOf(p.member)}: ${p.title}`}
                      onClick={() => del.mutate(p.id, { onSuccess: () => showToast("Premio borrado"), onError: (e) => showToast(errorText(e)) })}
                    >
                      <X aria-hidden="true" />
                    </button>
                  )
                )}
              </div>
            );
          })}
        </div>
      )}
      {premios.length > 5 && (
        <button className="pill" style={{ alignSelf: "center", height: 34 }} onClick={() => setTodos(!todos)} aria-expanded={todos}>
          {todos ? "Ver menos" : `Ver los ${premios.length}`}
        </button>
      )}
      <button className="btn btn-gh" style={{ height: 46, fontSize: 15 }} onClick={() => setAbre({ final: false })}>
        <Gift aria-hidden="true" />
        Dar un premio
      </button>
      {!premios.length && <span className="mut" style={{ fontSize: 13 }}>El que gana no pone y lo cubre el resto. La cuenta se hace sola.</span>}
      {abre && <PremioSheet init={abre} gastos={gastos} onClose={() => setAbre(null)} />}
    </section>
  );
}

function PremioSheet({ init, gastos, onClose }: { init: Abre; gastos: Expense[]; onClose: () => void }) {
  const { me, showToast } = useApp();
  const add = useAddPremio();
  const del = useDeletePremio();
  const descontar = useDescontar();
  const setPrize = useSetPrize();
  const { final } = init;
  const [member, setMember] = useState(init.member ?? "");
  const [title, setTitle] = useState(init.title ?? "");
  const [gasto, setGasto] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  // Un id por contenido: reintentar lo mismo no lo da dos veces, y cambiar algo es otro premio.
  const ids = useRef<Record<string, string>>({});
  const cargados = final || !member ? [] : descontables(gastos, member).slice(0, 6);
  const elegido = cargados.find((g) => g.id === gasto);
  const busy = add.isPending || descontar.isPending || setPrize.isPending;

  const submit = async () => {
    setErr(null);
    if (!final && !member) return setErr("Elegí quién ganó.");
    const t = (title.trim() || (elegido ? `«${elegido.title.slice(0, 50)}» gratis` : "")).slice(0, 60);
    if (!t) return setErr("Elegí qué gana.");
    try {
      if (final) {
        await setPrize.mutateAsync(t);
        onClose();
        return showToast("Premio del primero guardado");
      }
      const id = (ids.current[`${member}|${t}`] ??= uid());
      await add.mutateAsync({ id, member, title: t, created_by: me! });
      if (elegido) {
        const antes = { id: elegido.id, split: elegido.split, premios: elegido.premios ?? [] };
        try {
          await descontar.mutateAsync({ id: elegido.id, split: elegido.split.filter((x) => x !== member), premios: [...antes.premios, id] });
        } catch {
          onClose();
          return showToast(`El premio quedó anotado, pero no se descontó. Ponelo editando «${elegido.title}».`);
        }
        onClose();
        celebrate();
        return showToast(`${nameOf(member)} no paga «${elegido.title}»`, () => {
          descontar.mutateAsync(antes).then(() => del.mutateAsync(id)).catch((e) => showToast(errorText(e)));
        });
      }
      onClose();
      celebrate();
      showToast(`${nameOf(member)} ganó: ${t}`, () => del.mutate(id, { onError: (e) => showToast(errorText(e)) }));
    } catch (e) {
      setErr(errorText(e));
    }
  };

  return (
    <Sheet as="form" label={final ? "Premio al primero" : "Dar un premio"} onClose={onClose} onSubmit={submit}>
      <div className="hd" style={{ fontSize: 21 }}>{final ? "Premio al primero del viaje" : "Dar un premio"}</div>
      {err && (
        <div className="err" role="alert">
          <WifiOff aria-hidden="true" />
          {err}
        </div>
      )}
      {!final && (
        <div className="col" style={{ gap: 6 }}>
          <span className="label">¿Quién ganó?</span>
          <div className="who">
            {MEMBER_IDS.map((m) => (
              <button key={m} type="button" aria-pressed={member === m} aria-label={nameOf(m)} onClick={() => { setMember(m); setGasto(null); }}>
                <MemberChip id={m} off={member !== m} />
                <span aria-hidden="true">{nameOf(m)}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="col" style={{ gap: 6 }}>
        <span className="label">{final ? "¿Qué se lleva?" : "Para la próxima compra"}</span>
        <div className="row wrap" style={{ gap: 6 }}>
          {ideas(gastos, final).map((i) => (
            <button key={i.title} type="button" className="pill idea" aria-pressed={title === i.title} onClick={() => { setTitle(i.title); setGasto(null); }}>
              {i.title}
              {i.vale ? <span style={{ opacity: 0.7, fontWeight: 500 }}>≈ {brl(i.vale)}</span> : null}
            </button>
          ))}
        </div>
        <input className="field" value={title} onChange={(e) => { setTitle(e.target.value); setGasto(null); }} placeholder="u otra cosa" aria-label="Premio" maxLength={60} enterKeyHint="done" />
      </div>
      {cargados.length > 0 && (
        <div className="col" style={{ gap: 6 }}>
          <span className="label">O algo ya cargado</span>
          {cargados.map((g) => {
            const d = descuento(g);
            return (
              <button key={g.id} type="button" className="pr-g" aria-pressed={gasto === g.id} onClick={() => { setGasto(gasto === g.id ? null : g.id); setTitle(init.title ?? ""); }}>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <b>{g.title}</b> <span>· {short(g.spent_on)}</span>
                  <small>El resto pone {brl(d.suma)} más cada uno</small>
                </span>
                <span className="hd" style={{ fontSize: 15, whiteSpace: "nowrap" }}>−{brl(d.ahorra)}</span>
              </button>
            );
          })}
        </div>
      )}
      <button className="btn" type="submit" disabled={busy}>
        <Gift aria-hidden="true" />
        {final ? "Guardar" : member ? `Dárselo a ${nameOf(member)}` : "Dar premio"}
      </button>
    </Sheet>
  );
}
