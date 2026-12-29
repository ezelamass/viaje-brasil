import { useMemo, useRef, useState } from "react";
import { Check, Plus, ShoppingCart, WifiOff, X } from "lucide-react";
import { Empty, ErrorState, Header, OfflineBadge, Sheet, Skeleton, TeamChip, uid } from "../components/ui";
import { errorText, useDeleteShop, useMeals, useSaveMeal, useSaveShop, useShopping, useTrip } from "../data/hooks";
import { TEAMS, membersOf } from "../data/roster";
import type { Meal, ShopCategory, ShopItem, TeamId } from "../data/types";
import { cap, long, range, short, todayISO } from "../lib/days";
import { useApp } from "../state";

const CATS: { id: ShopCategory; label: string }[] = [
  { id: "comidas", label: "Comidas" },
  { id: "desayuno", label: "Desayuno" },
  { id: "higiene", label: "Higiene" },
];

export default function Comida() {
  const { online } = useApp();
  const [tab, setTab] = useState<"menu" | "compras">("menu");
  const shop = useShopping();
  const meals = useMeals();
  const left = (shop.data ?? []).filter((x) => !x.checked_by).length;
  return (
    <>
      <Header kicker={long(todayISO())} title="Comida" />
      <main className="body">
        {!online && <OfflineBadge at={(tab === "menu" ? meals : shop).dataUpdatedAt} />}
        <div className="seg" role="tablist" aria-label="Comida">
          <button role="tab" aria-selected={tab === "menu"} className={tab === "menu" ? "on" : ""} onClick={() => setTab("menu")}>
            Menú
          </button>
          <button role="tab" aria-selected={tab === "compras"} className={tab === "compras" ? "on" : ""} onClick={() => setTab("compras")}>
            Compras{shop.data ? ` · ${left}` : ""}
          </button>
        </div>
        {tab === "menu" ? <Menu /> : <Compras />}
      </main>
    </>
  );
}

function Menu() {
  const trip = useTrip();
  const meals = useMeals();
  const [edit, setEdit] = useState<{ day: string; slot: Meal["slot"] } | null>(null);
  const today = todayISO();
  const start = trip.data?.start_date ?? "2027-01-03";
  const end = trip.data?.end_date ?? "2027-01-10";
  const days = range(start, end);
  const find = (day: string, slot: Meal["slot"]) => (meals.data ?? []).find((m) => m.day === day && m.slot === slot);

  if (!meals.data && meals.isPending) return <Skeleton blocks={[130, 130, 130]} />;
  if (!meals.data && meals.isError) return <ErrorState retry={() => meals.refetch()} />;
  return (
    <div className="col stg" style={{ gap: 12 }}>
      {days.map((day) => (
        <section key={day} className="card" aria-label={long(day)} style={day === today ? { outline: "2.5px solid var(--acc)", outlineOffset: 2 } : undefined}>
          <div className="row between">
            <span className="hd" style={{ fontSize: 17 }}>{cap(short(day))}</span>
            {day === today && <span className="pill" style={{ background: "var(--accs)" }}>Hoy</span>}
          </div>
          {(["almuerzo", "cena"] as const).map((slot) => {
            const m = find(day, slot);
            return (
              <button key={slot} className="row" onClick={() => setEdit({ day, slot })} style={{ minHeight: 44, background: "none", border: 0, padding: 0, font: "inherit", color: "inherit", textAlign: "left", cursor: "pointer", width: "100%" }} aria-label={`${slot === "almuerzo" ? "Almuerzo" : "Cena"} del ${short(day)}: ${m?.dish || "sin plato"}`}>
                <span className="label" style={{ width: 82 }}>{slot === "almuerzo" ? "Almuerzo" : "Cena"}</span>
                {m?.team_id ? <TeamChip id={m.team_id} /> : <span className="chip s" style={{ border: "1.5px dashed var(--mut)", background: "none", color: "var(--mut)" }} aria-hidden="true">+</span>}
                {m?.dish ? <span style={{ fontWeight: 600, flex: 1 }}>{m.dish}</span> : <span className="mut" style={{ flex: 1 }}>Sin plato</span>}
              </button>
            );
          })}
        </section>
      ))}
      {edit && <MealSheet day={edit.day} slot={edit.slot} meal={find(edit.day, edit.slot)} onClose={() => setEdit(null)} />}
    </div>
  );
}

function MealSheet({ day, slot, meal, onClose }: { day: string; slot: Meal["slot"]; meal?: Meal; onClose: () => void }) {
  const save = useSaveMeal();
  const [team, setTeam] = useState<TeamId | null>(meal?.team_id ?? null);
  const [dish, setDish] = useState(meal?.dish ?? "");
  const [err, setErr] = useState<string | null>(null);
  const submit = async () => {
    setErr(null);
    try {
      await save.mutateAsync({ id: meal?.id ?? uid(), day, slot, team_id: team, dish: dish.trim().slice(0, 60) || null });
      onClose();
    } catch (e) {
      setErr(errorText(e));
    }
  };
  return (
    <Sheet as="form" label={`${cap(short(day))} · ${slot}`} onClose={onClose} onSubmit={submit}>
      <div className="hd" style={{ fontSize: 21 }}>
        {cap(short(day))} · {slot === "almuerzo" ? "Almuerzo" : "Cena"}
      </div>
      {err && (
        <div className="err" role="alert">
          <WifiOff aria-hidden="true" />
          {err}
        </div>
      )}
      <span className="label">Cocina</span>
      <div className="row" style={{ gap: 8 }} role="radiogroup" aria-label="Equipo que cocina">
        {TEAMS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="radio"
            aria-checked={team === t.id}
            className={`chip ${t.cls}`}
            onClick={() => setTeam(team === t.id ? null : t.id)}
            style={{ flex: 1, height: 84, borderRadius: 20, flexDirection: "column", gap: 2, ...(team === t.id ? { outline: "3px solid var(--ink)", outlineOffset: 2 } : { opacity: 0.55 }) }}
          >
            <span className="hd" style={{ fontSize: 16 }}>{t.name}</span>
            <span style={{ fontSize: 11, fontWeight: 600 }}>{membersOf(t.id).map((m) => m.name).join(" · ")}</span>
          </button>
        ))}
      </div>
      <input className="field" value={dish} onChange={(e) => setDish(e.target.value)} placeholder="Plato" aria-label="Plato" maxLength={60} />
      <button className="btn" type="submit" disabled={save.isPending}>
        Guardar
      </button>
    </Sheet>
  );
}

/** "Arroz, 2 kg" → nombre "Arroz", cantidad "2 kg". La cantidad es opcional. */
export function parseItem(raw: string): { name: string; qty: string | null } | null {
  const [n, ...q] = raw.split(",");
  const name = n.trim().slice(0, 60);
  if (!name) return null;
  const qty = q.join(",").trim().slice(0, 20);
  return { name, qty: qty || null };
}

function Compras() {
  const { me, showToast } = useApp();
  const shop = useShopping();
  const save = useSaveShop();
  const del = useDeleteShop();
  const [cat, setCat] = useState<ShopCategory>("comidas");
  const [raw, setRaw] = useState("");
  const items = useMemo(() => {
    const l = (shop.data ?? []).filter((x) => x.category === cat);
    // Lo tildado baja al final (brief §6.4).
    return [...l.filter((x) => !x.checked_by), ...l.filter((x) => x.checked_by)];
  }, [shop.data, cat]);

  // Si falla, el texto vuelve al campo con el mismo id: reintentar no duplica algo que sí llegó a guardarse.
  const pending = useRef<{ raw: string; id: string } | null>(null);
  const add = async () => {
    const p = parseItem(raw);
    if (!p) return;
    const id = pending.current?.raw === raw ? pending.current.id : uid();
    pending.current = { raw, id };
    setRaw("");
    try {
      await save.mutateAsync({ id, name: p.name, qty: p.qty, category: cat, checked_by: null });
      pending.current = null;
    } catch (e) {
      setRaw(raw);
      showToast(errorText(e));
    }
  };
  const toggle = (it: ShopItem) =>
    save.mutateAsync({ id: it.id, name: it.name, qty: it.qty, category: it.category, checked_by: it.checked_by ? null : me }).catch((e) => showToast(errorText(e)));
  const remove = async (it: ShopItem) => {
    try {
      await del.mutateAsync({ id: it.id });
      showToast(`Borraste «${it.name}»`, () => del.mutate({ id: it.id, restore: true }));
    } catch (e) {
      showToast(errorText(e));
    }
  };

  return (
    <div className="col" style={{ gap: 12 }}>
      <form
        className="row"
        style={{ gap: 8 }}
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <input data-borrador className="field" value={raw} onChange={(e) => setRaw(e.target.value)} placeholder="Agregar… (Arroz, 2 kg)" aria-label="Agregar a la lista" style={{ flex: 1 }} enterKeyHint="done" />
        <button className="btn" type="submit" style={{ width: 52, height: 52, padding: 0 }} aria-label="Agregar">
          <Plus aria-hidden="true" />
        </button>
      </form>
      <div className="row" style={{ gap: 6 }} role="tablist" aria-label="Categoría">
        {CATS.map((c) => (
          <button key={c.id} role="tab" aria-selected={cat === c.id} className="pill" aria-pressed={cat === c.id} style={{ height: 40 }} onClick={() => setCat(c.id)}>
            {c.label}
          </button>
        ))}
      </div>
      {!shop.data && shop.isPending ? (
        <Skeleton blocks={[300]} />
      ) : !shop.data && shop.isError ? (
        <ErrorState retry={() => shop.refetch()} />
      ) : !items.length ? (
        <Empty icon={ShoppingCart} title="Lista vacía" />
      ) : (
        <div className="card" style={{ padding: "2px 6px 2px 14px", gap: 0 }}>
          {items.map((it) => {
            const on = !!it.checked_by;
            return (
              <div className="li" style={{ minHeight: 54, gap: 10 }} key={it.id}>
                <button className={`check ${on ? "on" : ""}`} role="checkbox" aria-checked={on} aria-label={it.name} onClick={() => toggle(it)}>
                  {on && <Check strokeWidth={3} aria-hidden="true" />}
                </button>
                <span style={on ? { flex: 1, textDecoration: "line-through", color: "var(--mut)" } : { flex: 1, fontWeight: 600 }}>{it.name}</span>
                {it.qty && <span className="mut" style={{ fontSize: 13 }}>{it.qty}</span>}
                <button onClick={() => remove(it)} aria-label={`Borrar ${it.name}`} style={{ width: 44, height: 44, display: "flex", alignItems: "center", justifyContent: "center", background: "none", border: 0, color: "var(--mut)", cursor: "pointer" }}>
                  <X size={18} aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
