import { useEffect, useMemo, useState } from "react";
import { ArrowLeftRight, ArrowRight, Calendar, Check, ChevronDown, Plus, RefreshCw, Trash2, Wallet, WifiOff } from "lucide-react";
import { Empty, ErrorState, Face, Header, MemberChip, OfflineBadge, Sheet, Skeleton, uid } from "../components/ui";
import { errorText, useDeleteExpense, useExpenses, useRate, useSaveExpense } from "../data/hooks";
import { MEMBERS, MEMBER_IDS, TEAMS, membersOf, nameOf, teamCls, teamOf } from "../data/roster";
import type { Expense } from "../data/types";
import { balances, settle, toBrlCents, type Transfer } from "../lib/balances";
import { cap, long, short, todayISO } from "../lib/days";
import { ars, brl, centsToInput, parseAmount, rateLabel } from "../lib/money";
import { useApp } from "../state";

type Open = { t: "form"; e?: Expense } | { t: "settle" } | null;

export default function Gastos() {
  const { me, intent, clearIntent, online, showToast } = useApp();
  const q = useExpenses();
  const del = useDeleteExpense();
  const { arsPerBrl } = useRate();
  const [open, setOpen] = useState<Open>(null);
  const today = todayISO();

  useEffect(() => {
    if (intent === "new") setOpen({ t: "form" });
    if (intent) clearIntent();
  }, [intent, clearIntent]);

  const list = useMemo(() => q.data ?? [], [q.data]);
  const bal = useMemo(() => balances(list, MEMBER_IDS), [list]);
  const mine = me ? bal[me] ?? 0 : 0;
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
  else if (!list.length)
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
        <section className="card" style={{ alignItems: "center", padding: "18px 14px 16px", gap: 4 }} aria-label="Tu saldo">
          <span className="label">{mine > 0 ? "Te deben" : mine < 0 ? "Debés" : "Estás al día"}</span>
          <span className="big" aria-live="polite">{brl(Math.abs(mine))}</span>
          {arsPerBrl && mine !== 0 && <span className="mut" style={{ fontSize: 13 }}>≈ {ars(Math.abs(mine) * arsPerBrl)}</span>}
          <div className="row" style={{ gap: 8, marginTop: 10 }}>
            <button className="btn" style={{ height: 44, fontSize: 14 }} onClick={() => setOpen({ t: "settle" })}>
              <ArrowLeftRight aria-hidden="true" />
              Saldar
            </button>
            {arsPerBrl && <span className="pill" style={{ height: 44, padding: "0 14px" }}>1 R$ = {rateLabel(arsPerBrl)}</span>}
          </div>
        </section>
        {groups.map(([day, items]) => (
          <section key={day} className="col" style={{ gap: 8 }} aria-label={long(day)}>
            <div className="label">{day === today ? `Hoy · ${short(day)}` : cap(short(day))}</div>
            <div className="card" style={{ padding: "2px 14px", gap: 0 }}>
              {items.map((e) => (
                <ExpenseRow key={e.id} e={e} onOpen={() => setOpen({ t: "form", e })} />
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
      {list.length > 0 && (
        <button className="fab" aria-label="Agregar gasto" onClick={() => setOpen({ t: "form" })}>
          <Plus aria-hidden="true" />
        </button>
      )}
      {open?.t === "form" && <ExpenseForm e={open.e} onClose={() => setOpen(null)} onDelete={open.e ? () => remove(open.e!) : undefined} />}
      {open?.t === "settle" && <SettleSheet bal={bal} onClose={() => setOpen(null)} />}
    </>
  );
}

function ExpenseRow({ e, onOpen }: { e: Expense; onOpen: () => void }) {
  const t = e.kind === "transfer";
  const n = new Set(e.split).size;
  const sub = t
    ? "Pago"
    : e.currency === "ARS"
      ? `${nameOf(e.payer)} · ${ars(e.amount_cents)} ARS`
      : `${nameOf(e.payer)} · ${n === 12 ? "entre 12" : n === 1 ? `para ${nameOf(e.split[0])}` : `entre ${n}`}${n > 1 ? ` · ${brl(Math.round(e.amount_brl_cents / n))} c/u` : ""}`;
  return (
    <button className="li" onClick={onOpen} style={{ width: "100%", background: "none", border: 0, borderBottom: "1.5px dashed var(--dash)", font: "inherit", color: "inherit", textAlign: "left", cursor: "pointer", padding: "6px 0" }}>
      <MemberChip id={e.payer} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t ? `${nameOf(e.payer)} → ${nameOf(e.split[0])}` : e.title}</div>
        <div className="mut" style={{ fontSize: 13 }}>{sub}</div>
      </div>
      <div className="hd" style={{ fontSize: 16, color: t ? "var(--mut)" : undefined, whiteSpace: "nowrap" }}>{brl(e.amount_brl_cents)}</div>
    </button>
  );
}

function SettleSheet({ bal, onClose }: { bal: Record<string, number>; onClose: () => void }) {
  const { me } = useApp();
  const save = useSaveExpense();
  const [done, setDone] = useState<string[]>([]);
  const [err, setErr] = useState<string | null>(null);
  // Se congela al abrir: si no, la fila "Listo" desaparece apenas se refresca el saldo.
  const [list] = useState(() => settle(bal));
  const key = (t: Transfer) => `${t.from}>${t.to}>${t.amount}`;
  // Un id fijo por transferencia: si "Pagado" se guardó pero el celular vio un timeout, reintentar no la duplica.
  const [ids] = useState(() => new Map(list.map((t) => [key(t), uid()])));
  const pay = async (t: Transfer) => {
    setErr(null);
    try {
      await save.mutateAsync({
        id: ids.get(key(t))!,
        kind: "transfer",
        title: `${nameOf(t.from)} → ${nameOf(t.to)}`,
        amount_cents: t.amount,
        currency: "BRL",
        ars_per_brl: null,
        amount_brl_cents: t.amount,
        payer: t.from,
        split: [t.to],
        spent_on: todayISO(),
        created_by: me!,
      });
      setDone((d) => [...d, key(t)]);
    } catch (e) {
      setErr(errorText(e));
    }
  };
  const mineL = list.filter((t) => t.from === me || t.to === me);
  const rest = list.filter((t) => t.from !== me && t.to !== me);
  const Row = (t: Transfer) => (
    <div className="li" key={key(t)}>
      <MemberChip id={t.from} />
      <ArrowRight size={18} className="mut" aria-label="le paga a" />
      <MemberChip id={t.to} />
      <span className="hd" style={{ flex: 1, fontSize: 16 }}>{brl(t.amount)}</span>
      {done.includes(key(t)) ? (
        <span className="pill pop" style={{ height: 40, background: "var(--accs)" }}>
          <Check aria-hidden="true" />
          Listo
        </span>
      ) : (
        <button className="btn btn-gh" style={{ height: 40, fontSize: 13, padding: "0 14px", boxShadow: "3px 3px 0 var(--ink)" }} onClick={() => pay(t)} disabled={save.isPending}>
          Pagado
        </button>
      )}
    </div>
  );
  return (
    <Sheet label="Saldar" onClose={onClose}>
      <div className="row between">
        <span className="hd" style={{ fontSize: 21 }}>Saldar</span>
        <span className="pill">{list.length} pagos</span>
      </div>
      {err && (
        <div className="err" role="alert">
          <WifiOff aria-hidden="true" />
          {err}
        </div>
      )}
      {!list.length && <div className="mut" style={{ padding: "12px 0" }}>Todos al día.</div>}
      {mineL.length > 0 && (
        <>
          <div className="label">Los tuyos</div>
          <div className="col" style={{ gap: 0 }}>{mineL.map(Row)}</div>
        </>
      )}
      {rest.length > 0 && (
        <>
          <div className="label">Del resto</div>
          <div className="col" style={{ gap: 0 }}>{rest.map(Row)}</div>
        </>
      )}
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

  // Un gasto editado conserva la cotización con la que se creó.
  const rate = e?.currency === "ARS" ? e.ars_per_brl : arsPerBrl;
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
        ars_per_brl: cur === "ARS" ? rate! : null,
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
          <div style={{ display: "grid", gridTemplateColumns: "repeat(6,minmax(0,1fr))", gap: 8, justifyItems: "center" }}>
            {MEMBERS.map((m) => (
              <button key={m.id} type="button" className={`chip s ${teamCls(m.team_id)} ${split.includes(m.id) ? "" : "off"}`} aria-pressed={split.includes(m.id)} aria-label={m.name} onClick={() => toggle(m.id)} style={{ width: 44, height: 44, borderRadius: 22 }}>
                <Face id={m.id} />
              </button>
            ))}
          </div>
        </>
      )}
      <div className="row between" style={{ fontSize: 13, gap: 8 }}>
        {cur === "ARS" && brlCents ? (
          <span className="pill" style={{ background: "var(--accs)" }}>= {brl(brlCents)} · 1 R$ = {rateLabel(rate!)}</span>
        ) : (
          <span className="mut">{transfer ? `Para ${nameOf(split[0])}` : `${split.length} ${split.length === 1 ? "persona" : "personas"}${each ? ` · ${brl(Math.round(each))} c/u` : ""}`}</span>
        )}
        <label className="pill" style={{ height: 36, position: "relative" }}>
          <Calendar aria-hidden="true" />
          {day === todayISO() ? "Hoy" : cap(short(day))}
          <input type="date" aria-label="Fecha" value={day} onChange={(x) => x.target.value && setDay(x.target.value)} style={{ position: "absolute", inset: 0, opacity: 0, width: "100%" }} />
        </label>
      </div>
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
