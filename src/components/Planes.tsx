import { useState } from "react";
import { ChevronDown, MapPinPlus, Pencil, Trash2 } from "lucide-react";
import { errorText, useDays, useDeletePlan, usePlans } from "../data/hooks";
import { nameOf } from "../data/roster";
import type { Plan } from "../data/types";
import { hace, short } from "../lib/days";
import { dayOfBlock } from "../lib/derive";
import { PlanForm, PlanInfo } from "../screens/Plan";
import { useApp } from "../state";
import { PlanMini } from "./PlanFotos";
import { MemberChip } from "./ui";

const CORTO = 4;

/** Previa: cargar planes y ver quién cargó qué. `pedir` pregunta quién sos la primera vez. */
export default function Planes({ inicio, pedir, listo }: { inicio: { plan?: string } | null; pedir: (plan?: string) => void; listo: () => void }) {
  const { me } = useApp();
  const days = useDays().data ?? [];
  const plans = usePlans().data ?? [];
  const [form, setForm] = useState<{ plan?: Plan } | null>(() => {
    if (!inicio?.plan) return inicio ? {} : null;
    const plan = plans.find((p) => p.id === inicio.plan);
    return plan ? { plan } : null;
  });
  const [open, setOpen] = useState<string | null>(null);
  const [todos, setTodos] = useState(false);
  // Los del itinerario original no tienen autor: el historial es lo que cargó el grupo desde la app.
  const list = plans.filter((p) => p.created_by).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const ver = todos ? list : list.slice(0, CORTO);
  return (
    <section className="card planes" aria-label="Planes del grupo">
      <div>
        <div className="hd" style={{ fontSize: 17 }}>¿Qué hacemos allá?</div>
        <div className="mut" style={{ fontSize: 13.5, lineHeight: 1.4 }}>Sumá playas, salidas o lugares, con fotos. Los ve todo el grupo.</div>
      </div>
      <button className="btn" type="button" onClick={() => (me ? setForm({}) : pedir())}>
        <MapPinPlus aria-hidden="true" />
        Agregar plan
      </button>
      {list.length ? (
        <>
          <span className="label">Quién cargó qué</span>
          <ul className="ph">
            {ver.map((p) => (
              <li key={p.id}>
                <button type="button" className="ph-b" aria-expanded={open === p.id} onClick={() => setOpen(open === p.id ? null : p.id)}>
                  <MemberChip id={p.created_by!} />
                  <span className="ph-t">
                    <b>{p.title}</b>
                    <small>{nameOf(p.created_by!)} · {hace(p.created_at)}</small>
                  </span>
                  <PlanMini planId={p.id} />
                  <ChevronDown size={20} className="ph-c" aria-hidden="true" />
                </button>
                {open === p.id && <Detalle p={p} dia={p.block ? `Día ${p.block} · ${short(dayOfBlock(days, p.block) ?? "2027-01-03")}` : "Sin día todavía"} editar={() => (me ? setForm({ plan: p }) : pedir(p.id))} />}
              </li>
            ))}
          </ul>
          {list.length > CORTO && (
            <button className="pill" style={{ height: 40, alignSelf: "center" }} type="button" onClick={() => setTodos(!todos)}>
              {todos ? "Ver menos" : `Ver los ${list.length}`}
            </button>
          )}
        </>
      ) : (
        <p className="ph-0">Nadie cargó nada todavía. Arrancá vos.</p>
      )}
      {form && (
        <PlanForm
          plan={form.plan}
          days={days}
          defaultBlock={null}
          onClose={() => {
            setForm(null);
            listo();
          }}
        />
      )}
    </section>
  );
}

function Detalle({ p, dia, editar }: { p: Plan; dia: string; editar: () => void }) {
  const del = useDeletePlan();
  const { showToast } = useApp();
  const borrar = async () => {
    try {
      await del.mutateAsync({ id: p.id });
      showToast(`Borraste «${p.title}»`, () => del.mutate({ id: p.id, restore: true }));
    } catch (e) {
      showToast(errorText(e));
    }
  };
  return (
    <div className="ph-d stg">
      <span className="pill" style={{ alignSelf: "flex-start" }}>{dia}</span>
      <PlanInfo p={p} />
      <div className="row" style={{ gap: 8 }}>
        <button className="btn btn-gh" style={{ flex: 1, height: 46 }} type="button" onClick={editar}>
          <Pencil aria-hidden="true" />
          Editar
        </button>
        <button className="btn btn-gh" style={{ width: 46, height: 46, padding: 0 }} type="button" aria-label="Borrar" onClick={() => void borrar()}>
          <Trash2 aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
