import { useEffect, useMemo, useState } from "react";
import { Calendar, ChevronDown, Lock, Plus, RefreshCw, Trash2, Wallet, WifiOff } from "lucide-react";
import { Empty, ErrorState, Face, Header, MemberChip, OfflineBadge, Sheet, Skeleton, uid } from "../components/ui";
import { Pagos, TusCuentas } from "../components/Cierre";
import { errorText, useCuentas, useDeleteExpense, useExpenses, useRate, useSaveExpense, useTrip } from "../data/hooks";
import { MEMBERS, MEMBER_IDS, TEAMS, membersOf, nameOf, teamCls, teamOf } from "../data/roster";
import type { Expense } from "../data/types";
import { parte, toBrlCents } from "../lib/balances";
import { cap, long, short, todayISO } from "../lib/days";
import { DEFAULT_START, isPrevia } from "../lib/previa";
import { ars, brl, centsToInput, parseAmount, pesos, rateLabel } from "../lib/money";
import { useApp } from "../state";

type Open = { t: "form"; e?: Expense } | { t: "ver"; e: Expense } | null;

export default function Gastos() {
  const { intent, clearIntent, online, showToast } = useApp();
  const q = useExpenses();
  const del = useDeleteExpense();
  const { cerrado, reabierto, pagos } = useCuentas();
  const [open, setOpen] = useState<Open>(null);
  const today = todayISO();
  // Los gastos se cargan desde el primer día (la base también lo exige: db/viaje-gastos-desde.sql).
  const start = useTrip().data?.start_date || DEFAULT_START;
  const previa = isPrevia(today, start);

  useEffect(() => {
    if (intent === "new" && !cerrado && !previa) setOpen({ t: "form" });
    if (intent) clearIntent();
  }, [intent, clearIntent, cerrado, previa]);

  const list = useMemo(() => q.data ?? [], [q.data]);
  const groups = useMemo(() => {
    const g = new Map<string, Expense[]>();
    for (const e of list) g.set(e.spent_on, [...(g.get(e.spent_on) ?? []), e]);
    return [...g.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [list]);

  const remove = async (e: Expense) => {
    setOpen(null);
    try {
      await del.mutateAsync({ id: e.id });
      showToast(`Borraste «${e.title}»`, () => del.mutate({ id: e.id, restore: true }));
    } catch (err) {
      showToast(errorText(err));
    }
  };

  let content;
  if (!q.data && q.isPending) content = <Skeleton blocks={[170, 24, 130, 24, 130]} />;
  else if (!q.data && q.isError) content = <ErrorState retry={() => q.refetch()} />;
  else if (previa && !list.length)
    content = (
      <Empty icon={Lock} title={`Se abren el ${long(start).toLowerCase()}`} action={<span className="mut">Ahí van a poder cargar lo que paga cada uno.</span>} />
    );
  else if (!list.length && !cerrado && !reabierto && !pagos.length)
    content = (
      <Empty
        icon={Wallet}
        title="Nadie debe nada"
        action={
          <button className="btn" onClick={() => setOpen({ t: "form" })}>
            <Plus aria-hidden="true" />
            Cargar gasto
          </button>
        }
      />
    );
  else
    content = (
      <>
        {cerrado && <Pagos />}
        <TusCuentas />
        {cerrado && (
          <div className="row mut" style={{ fontSize: 13, gap: 6, justifyContent: "center" }}>
            <Lock size={14} aria-hidden="true" />
            Los gastos ya no se cambian
          </div>
        )}
        {groups.map(([day, items]) => (
          <section key={day} className="col" style={{ gap: 8 }} aria-label={long(day)}>
            <div className="label">{day === today ? `Hoy · ${short(day)}` : cap(short(day))}</div>
            <div className="card" style={{ padding: "2px 14px", gap: 0 }}>
              {items.map((e) => (
                <ExpenseRow key={e.id} e={e} onOpen={() => setOpen({ t: cerrado || previa ? "ver" : "form", e })} />
              ))}
            </div>
          </section>
        ))}
      </>
    );

  return (
    <>
      <Header kicker={long(today)} title="Gastos" />
      <main className="body stg">
        {!online && <OfflineBadge at={q.dataUpdatedAt} />}
        {content}
      </main>
      {!cerrado && !previa && (list.length > 0 || reabierto || pagos.length > 0) && (
        <button className="fab" aria-label="Agregar gasto" onClick={() => setOpen({ t: "form" })}>
          <Plus aria-hidden="true" />
        </button>
      )}
      {open?.t === "form" && <ExpenseForm e={open.e} onClose={() => setOpen(null)} onDelete={open.e ? () => remove(open.e!) : undefined} />}
      {open?.t === "ver" && <Detalle e={open.e} onClose={() => setOpen(null)} />}
    </>
  );
}

function ExpenseRow({ e, onOpen }: { e: Expense; onOpen: () => void }) {
  const { me } = useApp();
  const mia = parte(e, me);
  const t = e.kind === "transfer";
  const n = new Set(e.split).size;
  const sub = t
    ? "Pago"
    : e.currency === "ARS"
      ? `${nameOf(e.payer)} · ${ars(e.amount_cents)} ARS`
      : `${nameOf(e.payer)} · ${n === 12 ? "entre 12" : n === 1 ? `para ${nameOf(e.split[0])}` : `entre ${n}`}`;
  return (
    <button className="li" onClick={onOpen} style={{ width: "100%", background: "none", border: 0, borderBottom: "1.5px dashed var(--dash)", font: "inherit", color: "inherit", textAlign: "left", cursor: "pointer", padding: "6px 0" }}>
      <MemberChip id={e.payer} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t ? `${nameOf(e.payer)} → ${nameOf(e.split[0])}` : e.title}</div>
        <div className="mut" style={{ fontSize: 13 }}>{sub}</div>
      </div>
      <div style={{ textAlign: "right", whiteSpace: "nowrap" }}>
        <div className="hd" style={{ fontSize: 16, color: t ? "var(--mut)" : undefined }}>{brl(e.amount_brl_cents)}</div>
        {!t && <div className="mut" style={{ fontSize: 13 }}>{mia ? `Tu parte ${brl(mia)}` : "No entrás"}</div>}
      </div>
    </button>
  );
}

/** Con las cuentas cerradas un gasto se mira, no se edita. */
function Detalle({ e, onClose }: { e: Expense; onClose: () => void }) {
  const entre = [...new Set(e.split)];
  return (
    <Sheet label={e.title} onClose={onClose}>
      <div className="row between">
        <span className="hd" style={{ fontSize: 21, minWidth: 0 }}>{e.title}</span>
        <span className="pill">{cap(short(e.spent_on))}</span>
      </div>
      <div>
        Pagó <b>{nameOf(e.payer)}</b>: <b>{brl(e.amount_brl_cents)}</b>
        {e.currency === "ARS" && ` (${ars(e.amount_cents)})`}
        {e.ars_per_brl && <div className="mut" style={{ fontSize: 13 }}>1 R$ = {rateLabel(e.ars_per_brl)} cuando se cargó</div>}
      </div>
      <div className="label">{entre.length === 1 ? `Para ${nameOf(entre[0])}` : `Entre ${entre.length}, ${brl(Math.round(e.amount_brl_cents / entre.length))} cada uno`}</div>
      <div className="row wrap" style={{ gap: 6 }}>{entre.map((id) => <span key={id} className="pill">{nameOf(id)}</span>)}</div>
    </Sheet>
  );
}

const SHORTCUTS: [string, string[]][] = [
  ["Todos", MEMBER_IDS],
  ...TEAMS.map((t) => [t.id === "amarillo" ? "Amar." : t.name, membersOf(t.id).map((m) => m.id)] as [string, string[]]),
];

function ExpenseForm({ e, onClose, onDelete }: { e?: Expense; onClose: () => void; onDelete?: () => void }) {
  const { me } = useApp();
  const save = useSaveExpense();
  const { arsPerBrl } = useRate();
  // El id nace al abrir el formulario: si el guardado falla y se reintenta, es el mismo gasto.
  const [id] = useState(() => e?.id ?? uid());
  const transfer = e?.kind === "transfer";
  const [cur, setCur] = useState<"BRL" | "ARS">(e?.currency ?? "BRL");
  const [raw, setRaw] = useState(e ? centsToInput(e.amount_cents) : "");
  const [title, setTitle] = useState(e?.title ?? "");
  const [payer, setPayer] = useState(e?.payer ?? me!);
  const [split, setSplit] = useState<string[]>(e?.split ?? MEMBER_IDS);
  const [day, setDay] = useState(e?.spent_on ?? todayISO());
  const [err, setErr] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  // Queda fija la cotización del momento en que se carga: editarlo después no la cambia.
  const rate = e?.ars_per_brl ?? arsPerBrl;
  const cents = parseAmount(raw);
  const brlCents = cents && (cur === "BRL" || rate) ? toBrlCents(cents, cur, rate ?? null) : null;
  const each = brlCents && split.length ? brlCents / split.length : 0;
  const same = (ids: string[]) => ids.length === split.length && ids.every((x) => split.includes(x));
  const toggle = (id: string) => setSplit((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const submit = async () => {
    setErr(null);
    if (!cents) return setErr("Poné un monto.");
    if (!title.trim()) return setErr("¿Qué fue?");
    if (!split.length) return setErr("Elegí entre quiénes.");
    if (cur === "ARS" && !rate) return setErr("Sin cotización: cargalo en reales.");
    if (transfer && (split.length !== 1 || split[0] === payer)) return setErr("Un pago va de una persona a otra.");
    try {
      await save.mutateAsync({
        id,
        kind: e?.kind ?? "expense",
        title: title.trim().slice(0, 80),
        amount_cents: cents,
        currency: cur,
        ars_per_brl: rate ?? null,
        amount_brl_cents: brlCents!,
        payer,
        split: [...new Set(split)],
        spent_on: day,
        created_by: e?.created_by ?? me!,
      });
      onClose();
    } catch (x) {
      setFailed(true);
      setErr(errorText(x));
    }
  };

  return (
    <Sheet as="form" label={e ? "Editar gasto" : "Nuevo gasto"} onClose={onClose} onSubmit={submit}>
      {err && (
        <div className="err" role="alert">
          <WifiOff aria-hidden="true" />
          <span style={{ flex: 1 }}>{failed ? `${err} Tus datos siguen acá.` : err}</span>
        </div>
      )}
      {!transfer && (
        <div className="seg" role="radiogroup" aria-label="Moneda">
          <button type="button" role="radio" aria-checked={cur === "BRL"} className={cur === "BRL" ? "on" : ""} onClick={() => setCur("BRL")}>
            R$ reales
          </button>
          <button type="button" role="radio" aria-checked={cur === "ARS"} className={cur === "ARS" ? "on" : ""} onClick={() => rate && setCur("ARS")} disabled={!rate} style={!rate ? { opacity: 0.4 } : undefined}>
            $ pesos
          </button>
        </div>
      )}
      <label style={{ display: "flex", alignItems: "baseline", gap: 8, borderBottom: "2px solid var(--ink)", padding: "4px 2px" }}>
        <span className="hd" style={{ fontSize: 26, color: "var(--mut)" }} aria-hidden="true">{cur === "BRL" ? "R$" : "$"}</span>
        <input className="amount" inputMode="decimal" value={raw} onChange={(x) => setRaw(x.target.value)} placeholder="0" aria-label={cur === "BRL" ? "Monto en reales" : "Monto en pesos"} autoFocus={!e} />
      </label>
      <input className="field" value={title} onChange={(x) => setTitle(x.target.value)} placeholder="¿Qué fue?" aria-label="Qué fue" maxLength={80} enterKeyHint="done" />
      <div className="row between">
        <span className="label">{transfer ? "Pagó" : "Pagó"}</span>
        <label className="pill" style={{ height: 44, position: "relative", gap: 8 }}>
          <span className={`chip xs ${teamCls(teamOf(payer))}`} aria-hidden="true"><Face id={payer} /></span>
          {payer === me ? "Yo" : nameOf(payer)}
          <ChevronDown aria-hidden="true" />
          <select aria-label="Quién pagó" value={payer} onChange={(x) => setPayer(x.target.value)} style={{ position: "absolute", inset: 0, opacity: 0, width: "100%" }}>
            {MEMBERS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.id === me ? `${m.name} (yo)` : m.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {!transfer && (
        <>
          <div className="row between">
            <span className="label">Entre</span>
            <div className="row" style={{ gap: 6 }}>
              {SHORTCUTS.map(([l, ids]) => (
                <button key={l} type="button" className="pill" aria-pressed={same(ids)} style={{ height: 36 }} onClick={() => setSplit(ids)}>
                  {l}
                </button>
              ))}
            </div>
          </div>
          <div className="who">
            {MEMBERS.map((m) => (
              <button key={m.id} type="button" aria-pressed={split.includes(m.id)} aria-label={m.name} onClick={() => toggle(m.id)}>
                <MemberChip id={m.id} off={!split.includes(m.id)} />
                <span aria-hidden="true">{m.name}</span>
              </button>
            ))}
          </div>
        </>
      )}
      <div className="row between" style={{ fontSize: 13, gap: 8 }}>
        {cur === "ARS" && brlCents ? (
          <span className="pill" style={{ background: "var(--accs)" }}>= {brl(brlCents)}</span>
        ) : (
          <span className="mut">{transfer ? `Para ${nameOf(split[0])}` : `${split.length} ${split.length === 1 ? "persona" : "personas"}${each ? ` · ${brl(Math.round(each))} c/u` : ""}${each && rate ? ` (${pesos((each * rate) / 100)})` : ""}`}</span>
        )}
        <label className="pill" style={{ height: 36, position: "relative" }}>
          <Calendar aria-hidden="true" />
          {day === todayISO() ? "Hoy" : cap(short(day))}
          <input type="date" aria-label="Fecha" value={day} onChange={(x) => x.target.value && setDay(x.target.value)} style={{ position: "absolute", inset: 0, opacity: 0, width: "100%" }} />
        </label>
      </div>
      {!!rate && <div className="mut" style={{ fontSize: 12 }}>{e ? "Cotización de cuando se cargó" : "Queda fija la cotización de ahora"}: 1 R$ = {rateLabel(rate)}</div>}
      {e && e.created_by !== e.payer && <div className="mut" style={{ fontSize: 12 }}>Lo cargó {nameOf(e.created_by)}</div>}
      <div className="row" style={{ gap: 8 }}>
        <button className="btn" type="submit" style={{ flex: 1 }} disabled={save.isPending}>
          {failed ? <RefreshCw aria-hidden="true" /> : null}
          {failed ? "Reintentar" : "Guardar"}
        </button>
        {onDelete && (
          <button className="btn btn-gh" type="button" style={{ width: 54, padding: 0 }} aria-label="Borrar gasto" onClick={onDelete}>
            <Trash2 aria-hidden="true" />
          </button>
        )}
      </div>
    </Sheet>
  );
}
