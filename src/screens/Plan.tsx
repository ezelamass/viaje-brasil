import { useEffect, useState, type ReactNode } from "react";
import { ClimaChip, ClimaCard } from "../components/Clima";
import { ArrowLeftRight, Calendar, Check, ChevronDown, Clock, ExternalLink, Lightbulb, Luggage, Pencil, Plus, RefreshCw, Trash2, TriangleAlert, WifiOff } from "lucide-react";
import { BrandGlyph, Empty, ErrorState, Header, KIND, KindIcon, OfflineBadge, Sheet, Skeleton, uid } from "../components/ui";
import { FotosInput, PlanGaleria, PlanMini, useFotosPlan } from "../components/PlanFotos";
import { errorText, useDeletePlan, useGuardarPlanFotos, useDays, useMeals, usePlans, useSavePlan, useSwapDays, type PlanInput } from "../data/hooks";
import { BRANDS, brandOf } from "../data/brands";
import type { Difficulty, Kind, Period, Plan as PlanT, TripDay } from "../data/types";
import { cap, currentBlock, dayNum, dow, long, short, todayISO } from "../lib/days";
import { dayOfBlock, DIFF, durationLabel, PERIOD, sortPlans } from "../lib/derive";
import { brl, centsToInput, parseAmount } from "../lib/money";
import { useVivo } from "../lib/vivo";
import { useApp, useLocalSet } from "../state";
import { CookCard } from "./Hoy";

type Sel = number | "ideas";
type Open = { t: "detail"; id: string } | { t: "form"; plan?: PlanT } | { t: "swap" } | { t: "assign"; id: string } | null;

const VALIJA = [
  "Adaptadores, todos los que haya",
  "Bolsa de tela, mínimo 1 por persona",
  "Líquidos de menos de 100 ml",
  "Pastillas para mosquitos",
  "Mate y termo · Fausti y Luana",
];

export default function Plan() {
  const { intent, clearIntent, online, go } = useApp();
  const days = useDays();
  const plans = usePlans();
  const meals = useMeals();
  const today = todayISO();
  const d = days.data ?? [];
  const [sel, setSel] = useState<Sel>(() => currentBlock(d, today));
  const [open, setOpen] = useState<Open>(null);

  useEffect(() => {
    if (intent?.startsWith("block:")) setSel(Number(intent.slice(6)));
    if (intent) clearIntent();
  }, [intent, clearIntent]);

  const day = sel === "ideas" ? null : dayOfBlock(d, sel);
  const list = sortPlans((plans.data ?? []).filter((p) => (sel === "ideas" ? p.block == null : p.block === sel)));
  const current = open && "id" in open ? (plans.data ?? []).find((p) => p.id === open.id) : undefined;

  let content;
  if (!plans.data && plans.isPending) content = <Skeleton blocks={[100, 70, 70]} />;
  else if (!plans.data && plans.isError) content = <ErrorState retry={() => plans.refetch()} />;
  else if (sel === "ideas")
    content = (
      <>
        <Valija />
        {list.map((p) => (
          <PlanCard key={p.id} p={p} onOpen={() => setOpen({ t: "detail", id: p.id })} />
        ))}
        {!list.length && <Empty icon={Lightbulb} title="Sin ideas sueltas" />}
      </>
    );
  else
    content = (
      <>
        <div className="row between">
          <span className="hd" style={{ fontSize: 21 }}>
            Día {sel}
            {day ? ` · ${short(day)}` : ""}
          </span>
          <ClimaChip day={day} />
          <span style={{ flex: 1 }} />
          <button className="pill" style={{ height: 44 }} onClick={() => setOpen({ t: "swap" })}>
            <ArrowLeftRight aria-hidden="true" />
            Fecha
          </button>
        </div>
        {day && <ClimaCard day={day} title="Pronóstico" />}
        {list.map((p) => (
          <PlanCard key={p.id} p={p} onOpen={() => setOpen({ t: "detail", id: p.id })} />
        ))}
        {!list.length && (
          <Empty
            icon={Calendar}
            title="Día libre"
            action={
              <button className="btn btn-gh" onClick={() => setOpen({ t: "form" })}>
                <Plus aria-hidden="true" />
                Agregar plan
              </button>
            }
          />
        )}
        {day && (
          <>
            <div className="label" style={{ marginTop: 4 }}>Cocinan</div>
            <CookCard meals={(meals.data ?? []).filter((m) => m.day === day)} onOpen={() => go("comida")} />
          </>
        )}
      </>
    );

  return (
    <>
      <Header kicker={sel === "ideas" ? "Sin fecha" : day ? long(day) : "Plan"} title="Plan" />
      <main className="body">
        {!online && <OfflineBadge at={plans.dataUpdatedAt} />}
        <DayTabs days={d} sel={sel} today={today} onSel={setSel} />
        <div className="col stg" style={{ gap: 12 }} key={String(sel)}>
          {content}
        </div>
      </main>
      <button className="fab" aria-label={sel === "ideas" ? "Agregar idea" : "Agregar plan"} onClick={() => setOpen({ t: "form" })}>
        <Plus aria-hidden="true" />
      </button>

      {open?.t === "detail" && current && (
        <PlanDetail
          p={current}
          days={d}
          onClose={() => setOpen(null)}
          onEdit={() => setOpen({ t: "form", plan: current })}
          onAssign={() => setOpen({ t: "assign", id: current.id })}
        />
      )}
      {open?.t === "form" && <PlanForm plan={open.plan} days={d} defaultBlock={sel === "ideas" ? null : sel} onClose={() => setOpen(null)} />}
      {open?.t === "swap" && sel !== "ideas" && <SwapSheet days={d} block={sel} onClose={() => setOpen(null)} />}
      {open?.t === "assign" && current && <AssignSheet p={current} days={d} onClose={() => setOpen({ t: "detail", id: current.id })} />}
    </>
  );
}

function DayTabs({ days, sel, today, onSel }: { days: TripDay[]; sel: Sel; today: string; onSel: (s: Sel) => void }) {
  return (
    <div className="tabs" role="tablist" aria-label="Días">
      {days.map((x) => (
        <button
          key={x.block}
          role="tab"
          aria-selected={sel === x.block}
          aria-label={`Día ${x.block}, ${short(x.day)}`}
          className={`tab ${sel === x.block ? "on" : ""} ${x.day === today ? "today" : ""}`}
          onClick={() => onSel(x.block)}
        >
          <b>{x.block}</b>
          <span>{dow(x.day)}</span>
          <span>{dayNum(x.day)}</span>
        </button>
      ))}
      <button role="tab" aria-selected={sel === "ideas"} className={`tab ${sel === "ideas" ? "on" : ""}`} onClick={() => onSel("ideas")} style={{ width: 56 }}>
        <Lightbulb aria-hidden="true" />
        <span>Ideas</span>
      </button>
    </div>
  );
}

export function Pills({ p }: { p: PlanT }) {
  const dur = durationLabel(p);
  const items = [
    dur && (
      <span className="pill" key="d">
        <Clock aria-hidden="true" />
        {dur}
      </span>
    ),
    p.cost_brl_cents != null && (
      <span className="pill" key="c">
        {brl(p.cost_brl_cents)} c/u
      </span>
    ),
    p.difficulty && (
      <span className="pill" key="f">
        {DIFF[p.difficulty]}
      </span>
    ),
    p.period !== "dia" && (
      <span className="pill" key="p">
        {PERIOD[p.period]}
      </span>
    ),
    /reservar ya/i.test(p.notes ?? "") && (
      <span className="pill warn" key="r">
        Reservar ya
      </span>
    ),
  ].filter(Boolean);
  return items.length ? <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>{items}</div> : null;
}

function PlanCard({ p, onOpen }: { p: PlanT; onOpen: () => void }) {
  return (
    <button className="card" onClick={onOpen}>
      <div className="row" style={{ width: "100%", alignItems: "flex-start" }}>
        <KindIcon kind={p.kind} />
        <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 6, paddingTop: 2 }}>
          <span style={{ fontWeight: 700, lineHeight: 1.25 }}>{p.title}</span>
          <Pills p={p} />
        </div>
        <PlanMini planId={p.id} />
        {!p.confirmed && (
          <span style={{ color: "#B5651D", display: "flex" }} role="img" aria-label="Sin confirmar">
            <TriangleAlert size={18} aria-hidden="true" />
          </span>
        )}
      </div>
    </button>
  );
}

function Valija() {
  const [done, toggle] = useLocalSet("viaje.valija");
  return (
    <section className="card" style={{ gap: 0, padding: "10px 14px" }} aria-label="Valija">
      <div className="row between" style={{ paddingBottom: 4 }}>
        <span className="row hd" style={{ fontSize: 18, gap: 8 }}>
          <Luggage size={20} aria-hidden="true" />
          Valija
        </span>
        <span className="pill">
          {done.filter((x) => VALIJA.includes(x)).length}/{VALIJA.length}
        </span>
      </div>
      {VALIJA.map((t) => {
        const on = done.includes(t);
        return (
          <div className="li" style={{ minHeight: 50 }} key={t}>
            <button className={`check ${on ? "on" : ""}`} role="checkbox" aria-checked={on} aria-label={t} onClick={() => toggle(t)}>
              {on && <Check strokeWidth={3} aria-hidden="true" />}
            </button>
            <span style={on ? { flex: 1, textDecoration: "line-through", color: "var(--mut)" } : { flex: 1, fontWeight: 600 }}>{t}</span>
          </div>
        );
      })}
    </section>
  );
}

function Sec({ t, children }: { t: string; children: ReactNode }) {
  return (
    <div className="col" style={{ gap: 2 }}>
      <span className="label">{t}</span>
      <span style={{ lineHeight: 1.45, whiteSpace: "pre-wrap" }}>{children}</span>
    </div>
  );
}

/** Dominio de un link, o null si no es un link. Un link roto no puede tirar abajo la pantalla. */
function hostOf(url: string): string | null {
  try {
    const h = new URL(url).hostname;
    return h.includes(".") ? h.replace(/^www\./, "") : null;
  } catch {
    return null;
  }
}

/** Todo lo que se cargó de un plan, con sus fotos. Lo usan la hoja del viaje y el historial de la previa. */
export function PlanInfo({ p }: { p: PlanT }) {
  const q = encodeURIComponent(`${p.place || p.title}, Florianópolis`);
  const host = p.source_url ? (hostOf(p.source_url) ?? p.source_url) : null;
  return (
    <>
      <PlanGaleria planId={p.id} titulo={p.title} />
      <Pills p={{ ...p, notes: null }} />
      {p.how_to_get && <Sec t="Cómo llegar">{p.how_to_get}</Sec>}
      {p.bring && <Sec t="Qué llevar">{p.bring}</Sec>}
      {p.notes && <Sec t="Notas">{p.notes}</Sec>}
      {p.source_url && (
        <Sec t="Fuente">
          <a href={p.source_url} target="_blank" rel="noreferrer" className="src-link">
            {brandOf(p.source_url) && <BrandGlyph brand={brandOf(p.source_url)!} size={18} />}
            <span>{brandOf(p.source_url) ? `Ver en ${BRANDS[brandOf(p.source_url)!].name}` : host}</span>
            <ExternalLink size={14} aria-hidden="true" />
          </a>
        </Sec>
      )}
      <a className="btn" href={`https://www.google.com/maps/search/?api=1&query=${q}`} target="_blank" rel="noreferrer">
        <span className="brand-dot" aria-hidden="true">
          <BrandGlyph brand="maps" size={16} />
        </span>
        Ver en Google Maps
      </a>
    </>
  );
}

function PlanDetail({ p, days, onClose, onEdit, onAssign }: { p: PlanT; days: TripDay[]; onClose: () => void; onEdit: () => void; onAssign: () => void }) {
  const del = useDeletePlan();
  const { showToast } = useApp();
  const day = dayOfBlock(days, p.block);
  const remove = async () => {
    onClose();
    try {
      await del.mutateAsync({ id: p.id });
      showToast(`Borraste «${p.title}»`, () => del.mutate({ id: p.id, restore: true }));
    } catch (e) {
      showToast(errorText(e));
    }
  };
  return (
    <Sheet label={p.title} onClose={onClose}>
      <div className="row" style={{ alignItems: "flex-start" }}>
        <KindIcon kind={p.kind} />
        <div className="hd" style={{ fontSize: 21, lineHeight: 1.15, flex: 1 }}>{p.title}</div>
      </div>
      <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
        <span className="pill">{p.block ? `Día ${p.block}${day ? ` · ${short(day)}` : ""}` : "Idea"}</span>
        {!p.confirmed && (
          <span className="pill warn">
            <TriangleAlert aria-hidden="true" />
            Sin confirmar
          </span>
        )}
      </div>
      <PlanInfo p={p} />
      <div className="row" style={{ gap: 8 }}>
        <button className="btn btn-gh" style={{ flex: 1, height: 48 }} onClick={onEdit}>
          <Pencil aria-hidden="true" />
          Editar
        </button>
        <button className="btn btn-gh" style={{ flex: 1, height: 48 }} onClick={onAssign}>
          <Calendar aria-hidden="true" />
          Día
        </button>
        <button className="btn btn-gh" style={{ width: 48, height: 48, padding: 0 }} aria-label="Borrar" onClick={remove}>
          <Trash2 aria-hidden="true" />
        </button>
      </div>
    </Sheet>
  );
}

function AssignSheet({ p, days, onClose }: { p: PlanT; days: TripDay[]; onClose: () => void }) {
  const save = useSavePlan();
  const { showToast } = useApp();
  const pick = async (block: number | null) => {
    try {
      await save.mutateAsync({ ...strip(p), block });
      onClose();
    } catch (e) {
      showToast(errorText(e));
    }
  };
  return (
    <Sheet label="Asignar día" onClose={onClose}>
      <div className="hd" style={{ fontSize: 21 }}>¿Qué día?</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4,minmax(0,1fr))", gap: 10 }}>
        {days.map((x) => (
          <DayButton key={x.block} x={x} on={p.block === x.block} onClick={() => pick(x.block)} />
        ))}
      </div>
      <button className={`btn ${p.block == null ? "btn-dark" : "btn-gh"}`} onClick={() => pick(null)}>
        <Lightbulb aria-hidden="true" />
        Sin día (Ideas)
      </button>
    </Sheet>
  );
}

function DayButton({ x, on, target, onClick }: { x: TripDay; on?: boolean; target?: boolean; onClick: () => void }) {
  return (
    <button
      className="tab"
      aria-pressed={on || target}
      onClick={onClick}
      style={{
        width: "100%",
        height: 74,
        ...(on ? { background: "var(--ink)", color: "#fff" } : {}),
        ...(target ? { outline: "2.5px dashed var(--acc)", outlineOffset: 2 } : {}),
      }}
    >
      <span>{dow(x.day)}</span>
      <b style={on ? { color: "#fff" } : undefined}>{dayNum(x.day)}</b>
      <span style={{ fontSize: 10 }}>Día {x.block}</span>
    </button>
  );
}

function SwapSheet({ days, block, onClose }: { days: TripDay[]; block: number; onClose: () => void }) {
  const swap = useSwapDays();
  const [target, setTarget] = useState<number | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const byDay = [...days].sort((a, b) => a.day.localeCompare(b.day));
  const mine = days.find((x) => x.block === block);
  const other = days.find((x) => x.block === target);
  const run = async () => {
    if (!target) return;
    setErr(null);
    try {
      await swap.mutateAsync({ a: block, b: target });
      onClose();
    } catch (e) {
      setErr(errorText(e));
    }
  };
  return (
    <Sheet label={`Fecha del Día ${block}`} onClose={onClose}>
      <div className="hd" style={{ fontSize: 21 }}>¿Qué fecha es el Día {block}?</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4,minmax(0,1fr))", gap: 10 }}>
        {byDay.map((x) => (
          <DayButton key={x.block} x={x} on={x.block === block} target={x.block === target} onClick={() => x.block !== block && setTarget(x.block)} />
        ))}
      </div>
      {mine && other && (
        <div className="row mut" style={{ fontSize: 14, gap: 8 }}>
          <ArrowLeftRight size={16} aria-hidden="true" />
          El Día {block} pasa al {short(other.day)} y el Día {other.block} al {short(mine.day)}
        </div>
      )}
      {err && (
        <div className="err" role="alert">
          <WifiOff aria-hidden="true" />
          {err}
        </div>
      )}
      <button className="btn" disabled={!target || swap.isPending} onClick={run}>
        Cambiar
      </button>
    </Sheet>
  );
}

const strip = (p: PlanT): PlanInput => {
  const { created_at: _c, deleted_at: _d, ...rest } = p;
  void _c;
  void _d;
  return rest;
};

export function PlanForm({ plan, days, defaultBlock, onClose }: { plan?: PlanT; days: TripDay[]; defaultBlock: number | null; onClose: () => void }) {
  const { me, showToast } = useApp();
  const vivo = useVivo();
  const save = useSavePlan();
  const guardarFotos = useGuardarPlanFotos();
  const [id] = useState(() => plan?.id ?? uid());
  const [f, setF] = useState({
    title: plan?.title ?? "",
    kind: (plan?.kind ?? "playa") as Kind,
    block: plan ? plan.block : defaultBlock,
    period: (plan?.period ?? "dia") as Period,
    duration: plan?.duration_min ? String(plan.duration_min) : "",
    cost: plan?.cost_brl_cents != null ? centsToInput(plan.cost_brl_cents) : "",
    difficulty: (plan?.difficulty ?? null) as Difficulty | null,
    place: plan?.place ?? "",
    how: plan?.how_to_get ?? "",
    bring: plan?.bring ?? "",
    notes: plan?.notes ?? "",
    url: plan?.source_url ?? "",
    confirmed: plan?.confirmed ?? false,
  });
  const fotos = useFotosPlan(id);
  const [more, setMore] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));

  const submit = async () => {
    setErr(null);
    const title = f.title.trim();
    if (!title) return setErr("Falta el título.");
    const dur = f.duration ? parseInt(f.duration, 10) : null;
    if (f.duration && (!dur || dur <= 0)) return setErr("Duración en minutos.");
    const cost = f.cost ? parseAmount(f.cost) : null;
    if (f.cost && cost == null) return setErr("Costo inválido.");
    let url = f.url.trim() || null;
    if (url && !/^https?:\/\//.test(url)) url = `https://${url}`;
    if (url) url = url.replace(/^http:\/\//, "https://");
    if (url && !hostOf(url)) return setErr("Link inválido.");
    let guardado = false;
    try {
      await save.mutateAsync({
        id,
        title: title.slice(0, 80),
        kind: f.kind,
        block: f.block,
        period: f.period,
        duration_min: dur,
        duration_max: plan && dur === plan.duration_min ? plan.duration_max : null,
        cost_brl_cents: cost,
        difficulty: f.difficulty,
        place: f.place.trim() || null,
        how_to_get: f.how.trim() || null,
        bring: f.bring.trim() || null,
        notes: f.notes.trim() || null,
        source_url: url,
        confirmed: f.confirmed,
        created_by: plan?.created_by ?? me,
      });
      guardado = true;
      // El plan ya quedó: si una foto falla, reintentar completa solo lo que falta.
      if (fotos.cambios) await guardarFotos.mutateAsync({ planId: id, member: me, nuevas: fotos.nuevas, sacadas: fotos.sacadas });
      // Si lo cerraron mientras subía, puede haber otro formulario abierto: ese no se toca.
      if (vivo.current) onClose();
    } catch (e) {
      if (vivo.current) setErr(errorText(e));
      else showToast(guardado ? `«${title}» quedó, pero faltaron fotos. Editalo para subirlas.` : `No se guardó «${title}». Probá de nuevo.`);
    }
  };

  return (
    <Sheet as="form" label={plan ? "Editar plan" : "Nuevo plan"} onClose={onClose} onSubmit={submit}>
      <div className="hd" style={{ fontSize: 21 }}>{plan ? "Editar plan" : "Nuevo plan"}</div>
      {err && (
        <div className="err" role="alert">
          <TriangleAlert aria-hidden="true" />
          {err}
        </div>
      )}
      <input className="field" value={f.title} onChange={(e) => set("title", e.target.value)} placeholder="Título" aria-label="Título" maxLength={80} autoFocus={!plan} />
      <div className="row" style={{ gap: 6 }} role="radiogroup" aria-label="Tipo">
        {(Object.keys(KIND) as Kind[]).map((k) => {
          const I = KIND[k].icon;
          return (
            <button key={k} type="button" role="radio" aria-checked={f.kind === k} aria-pressed={f.kind === k} className="pill" onClick={() => set("kind", k)} style={{ height: 48, flexDirection: "column", gap: 2, padding: "6px 0", flex: 1, justifyContent: "center", fontSize: 11 }}>
              <I aria-hidden="true" />
              {KIND[k].label}
            </button>
          );
        })}
      </div>
      <div className="row" style={{ gap: 8 }}>
        <label className="pill" style={{ height: 48, padding: "0 10px", position: "relative", flex: "none" }}>
          <Calendar aria-hidden="true" />
          <span>{f.block ? `Día ${f.block}` : "Idea"}</span>
          <ChevronDown aria-hidden="true" />
          <select
            aria-label="Día"
            value={f.block ?? ""}
            onChange={(e) => set("block", e.target.value ? Number(e.target.value) : null)}
            style={{ position: "absolute", inset: 0, opacity: 0, width: "100%" }}
          >
            <option value="">Sin día (Ideas)</option>
            {days.map((x) => (
              <option key={x.block} value={x.block}>
                Día {x.block} · {cap(short(x.day))}
              </option>
            ))}
          </select>
        </label>
        <div className="seg" style={{ flex: 1, padding: 3 }} role="radiogroup" aria-label="Momento">
          {(["dia", "manana", "tarde", "noche"] as Period[]).map((k) => (
            <button key={k} type="button" role="radio" aria-checked={f.period === k} className={f.period === k ? "on" : ""} style={{ height: 38, fontSize: 12 }} onClick={() => set("period", k)}>
              {k === "manana" ? "Mañ." : PERIOD[k]}
            </button>
          ))}
        </div>
      </div>
      <div className="row" style={{ gap: 8 }}>
        <label style={{ flex: 1, position: "relative" }}>
          <Clock size={18} className="mut" style={{ position: "absolute", left: 14, top: 17 }} aria-hidden="true" />
          <input className="field" inputMode="numeric" value={f.duration} onChange={(e) => set("duration", e.target.value.replace(/\D/g, ""))} placeholder="min" aria-label="Duración en minutos" style={{ paddingLeft: 42 }} />
        </label>
        <label style={{ flex: 1, position: "relative" }}>
          <span className="mut" style={{ position: "absolute", left: 14, top: 15, fontWeight: 700 }} aria-hidden="true">R$</span>
          <input className="field" inputMode="decimal" value={f.cost} onChange={(e) => set("cost", e.target.value)} placeholder="c/u" aria-label="Costo por persona en reales" style={{ paddingLeft: 44 }} />
        </label>
      </div>
      <FotosInput f={fotos} />
      <button type="button" className="row between mut" style={{ minHeight: 44, background: "none", border: 0, padding: 0, font: "inherit", color: "var(--mut)", cursor: "pointer" }} aria-expanded={more} onClick={() => setMore(!more)}>
        <span>Lugar, cómo llegar, qué llevar, notas, link</span>
        <ChevronDown size={20} style={{ transform: more ? "rotate(180deg)" : undefined, transition: "transform .25s" }} aria-hidden="true" />
      </button>
      {more && (
        <div className="col stg" style={{ gap: 10 }}>
          <div className="seg" style={{ padding: 3 }} role="radiogroup" aria-label="Dificultad">
            {(["facil", "media", "dificil"] as Difficulty[]).map((k) => (
              <button key={k} type="button" role="radio" aria-checked={f.difficulty === k} className={f.difficulty === k ? "on" : ""} style={{ height: 38, fontSize: 13 }} onClick={() => set("difficulty", f.difficulty === k ? null : k)}>
                {DIFF[k]}
              </button>
            ))}
          </div>
          <input className="field" value={f.place} onChange={(e) => set("place", e.target.value)} placeholder="Lugar (para el mapa)" aria-label="Lugar" />
          <textarea className="field" value={f.how} onChange={(e) => set("how", e.target.value)} placeholder="Cómo llegar" aria-label="Cómo llegar" />
          <input className="field" value={f.bring} onChange={(e) => set("bring", e.target.value)} placeholder="Qué llevar" aria-label="Qué llevar" />
          <textarea className="field" value={f.notes} onChange={(e) => set("notes", e.target.value)} placeholder="Notas" aria-label="Notas" />
          <input className="field" inputMode="url" value={f.url} onChange={(e) => set("url", e.target.value)} placeholder="Link" aria-label="Link de la fuente" />
          <label className="row" style={{ minHeight: 44, fontWeight: 700, cursor: "pointer" }}>
            <button type="button" className={`check ${f.confirmed ? "on" : ""}`} role="checkbox" aria-checked={f.confirmed} onClick={() => set("confirmed", !f.confirmed)}>
              {f.confirmed && <Check strokeWidth={3} aria-hidden="true" />}
            </button>
            Confirmado
          </label>
        </div>
      )}
      <button className="btn" type="submit" disabled={save.isPending || guardarFotos.isPending || fotos.busy}>
        {err && !/Falta|inválido|minutos/.test(err) ? <RefreshCw aria-hidden="true" /> : null}
        {err && !/Falta|inválido|minutos/.test(err) ? "Reintentar" : guardarFotos.isPending ? "Subiendo fotos…" : "Guardar"}
      </button>
    </Sheet>
  );
}
