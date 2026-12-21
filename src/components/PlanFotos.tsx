import { useMemo, useState } from "react";
import { ImagePlus, X } from "lucide-react";
import { useImagen, usePlanFotos, usePrecarga, type FotoNueva } from "../data/hooks";
import { compress } from "../lib/photo";
import { uid } from "./ui";
import { Visor } from "./Visor";

export const MAX_FOTOS = 4;
const useDe = (planId: string | undefined) => {
  const all = usePlanFotos().data;
  return useMemo(() => (all ?? []).filter((f) => f.plan_id === planId).map((f) => f.id), [all, planId]);
};

const Mini = ({ id }: { id: string }) => {
  const src = useImagen("plan_fotos", "thumb", id).data;
  return src ? <img src={src} alt="" /> : null;
};

/** Miniatura de la primera foto, para las listas. */
export function PlanMini({ planId }: { planId: string }) {
  const ids = useDe(planId);
  return ids.length ? <span className="pf-mini" aria-hidden="true"><Mini id={ids[0]} /></span> : null;
}

/** Las fotos del plan: la primera grande, las otras al lado. Un toque la abre entera. */
export function PlanGaleria({ planId, titulo }: { planId: string; titulo: string }) {
  const ids = useDe(planId);
  const [i, setI] = useState<number | null>(null);
  const tapa = useImagen("plan_fotos", "photo", ids[0]).data;
  if (!ids.length) return null;
  return (
    <div className={`pf-gal n${Math.min(ids.length, MAX_FOTOS)}`}>
      {ids.slice(0, MAX_FOTOS).map((id, k) => (
        <button key={id} type="button" onClick={() => setI(k)} aria-label={`Ver foto ${k + 1} de ${titulo}`}>
          {k === 0 && tapa ? <img src={tapa} alt="" /> : <Mini id={id} />}
        </button>
      ))}
      {i != null && ids[i] && <VisorPlan ids={ids} i={i} titulo={titulo} go={setI} close={() => setI(null)} />}
    </div>
  );
}

function VisorPlan({ ids, i, titulo, go, close }: { ids: string[]; i: number; titulo: string; go: (i: number) => void; close: () => void }) {
  const big = useImagen("plan_fotos", "photo", ids[i]).data;
  usePrecarga("plan_fotos", [ids[i + 1], ids[i - 1]].filter(Boolean));
  return <Visor src={big} label={titulo} i={i} n={ids.length} go={go} close={close} />;
}

/** Fotos en el formulario: las que ya tenía, las nuevas (todavía en el celular) y las que se sacan al guardar. */
export function useFotosPlan(planId: string | undefined) {
  const guardadas = useDe(planId);
  const [nuevas, setNuevas] = useState<FotoNueva[]>([]);
  const [sacadas, setSacadas] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  const quedan = guardadas.filter((id) => !sacadas.includes(id) && !nuevas.some((n) => n.id === id));
  const lugar = MAX_FOTOS - quedan.length - nuevas.length;
  const sumar = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    setErr(false);
    // De a una: comprimir varias de 12 MP a la vez deja sin memoria a un celu viejo.
    for (const f of [...files].slice(0, lugar)) {
      try {
        const c = await compress(f);
        setNuevas((l) => [...l, { id: uid(), ...c }]);
      } catch {
        setErr(true);
      }
    }
    setBusy(false);
  };
  const sacar = (id: string) => {
    if (nuevas.some((n) => n.id === id)) setNuevas((l) => l.filter((n) => n.id !== id));
    // Si un intento anterior ya la había subido, también hay que darla de baja.
    if (guardadas.includes(id)) setSacadas((l) => [...l, id]);
  };
  return { quedan, nuevas, sacadas, lugar, busy, err, sumar, sacar, cambios: nuevas.length + sacadas.length > 0 };
}

export function FotosInput({ f }: { f: ReturnType<typeof useFotosPlan> }) {
  return (
    <div className="col" style={{ gap: 6 }}>
      <div className="pf-in">
        {f.quedan.map((id) => (
          <span key={id} className="pf-t">
            <Mini id={id} />
            <button type="button" onClick={() => f.sacar(id)} aria-label="Sacar foto"><X size={14} strokeWidth={3} aria-hidden="true" /></button>
          </span>
        ))}
        {f.nuevas.map((n) => (
          <span key={n.id} className="pf-t">
            <img src={n.thumb} alt="" />
            <button type="button" onClick={() => f.sacar(n.id)} aria-label="Sacar foto"><X size={14} strokeWidth={3} aria-hidden="true" /></button>
          </span>
        ))}
        {f.lugar > 0 && (
          <label className={`pf-add ${f.busy ? "is-busy" : ""}`}>
            <ImagePlus size={22} aria-hidden="true" />
            <span>{f.busy ? "Preparando…" : f.quedan.length + f.nuevas.length ? "Otra" : "Fotos del lugar"}</span>
            <input type="file" accept="image/*" multiple hidden disabled={f.busy} onChange={(e) => { void f.sumar(e.target.files).finally(() => (e.target.value = "")); }} />
          </label>
        )}
      </div>
      {f.err && <div className="err">No se pudo leer una foto. Probá con otra.</div>}
    </div>
  );
}
