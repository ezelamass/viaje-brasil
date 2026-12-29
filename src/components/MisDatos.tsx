import { useState } from "react";
import { Plus, TriangleAlert, X } from "lucide-react";
import { Sheet } from "./ui";
import { errorText } from "../data/hooks";
import { claveMal, guardar, normalTel, telLindo, type Datos, type Ficha } from "../lib/emergencia";
import { useApp } from "../state";

type Campo = Exclude<keyof Datos, "contactos">;
const CAMPOS: { k: Campo; l: string; max: number; num?: boolean; ej?: string }[] = [
  { k: "nombre", l: "Nombre completo", max: 80, ej: "Como figura en el DNI" },
  { k: "dni", l: "DNI", max: 20, num: true },
  { k: "cobertura", l: "Obra social o prepaga", max: 60 },
  { k: "plan", l: "Plan", max: 40 },
  { k: "socio", l: "Número de socio", max: 40 },
];
const vacio = { nombre: "", tel: "" };

/** Formulario de la persona elegida en este celular: completa lo que falta o corrige lo viejo. */
export default function MisDatos({ me, f, onClose, onSaved, onClave }: { me: string; f?: Ficha; onClose: () => void; onSaved: (f: Ficha[]) => void; onClave: () => void }) {
  const { showToast } = useApp();
  // Foto de cómo estaba al abrir: contra esto se ve qué cambió, aunque llegue una actualización por detrás.
  const [antes] = useState(f);
  const [v, setV] = useState(() => Object.fromEntries([...CAMPOS.map((c) => c.k), "salud" as const].map((k) => [k, f?.[k] ?? ""])) as Record<Campo, string>);
  const [cs, setCs] = useState(() => (f?.contactos.length ? f.contactos.map((c) => ({ nombre: c.nombre, tel: telLindo(c.tel) })) : [vacio]));
  const [va, setVa] = useState(false);
  const [err, setErr] = useState("");
  const [malos, setMalos] = useState(false);
  const con = (i: number, x: Partial<typeof vacio>) => setCs(cs.map((c, j) => (j === i ? { ...c, ...x } : c)));

  const submit = () => {
    if (va) return;
    const llenos = cs.filter((c) => c.nombre.trim() || c.tel.trim());
    const contactos = llenos.map((c) => ({ nombre: c.nombre.trim(), tel: normalTel(c.tel) ?? "" }));
    if (contactos.some((c) => !c.nombre || !c.tel)) {
      setMalos(true);
      setErr("Revisá los familiares: hace falta el nombre y el celular con código de área.");
      return;
    }
    const cambios: Partial<Datos> = {};
    for (const k of Object.keys(v) as Campo[]) if (v[k].trim() !== (antes?.[k] ?? "")) cambios[k] = v[k].trim();
    if (JSON.stringify(contactos) !== JSON.stringify((antes?.contactos ?? []).map(({ nombre, tel }) => ({ nombre, tel })))) cambios.contactos = contactos;
    if (!antes && !Object.keys(cambios).length) return setErr("Completá al menos un dato.");
    setVa(true);
    setErr("");
    guardar(me, cambios).then(
      (fs) => {
        onSaved(fs);
        showToast("Tus datos de emergencia quedaron guardados");
        onClose();
      },
      (e) => {
        if (claveMal(e)) {
          showToast("La clave del grupo cambió. Ponela de nuevo.");
          onClose();
          return onClave();
        }
        setErr(errorText(e));
        setVa(false);
      },
    );
  };

  return (
    <Sheet as="form" label="Mis datos de emergencia" onClose={onClose} onSubmit={submit}>
      <div className="hd" style={{ fontSize: 21 }}>Mis datos de emergencia</div>
      <span className="mut" style={{ fontSize: 14 }}>Los ve el grupo, con la clave. Si no sabés algo, dejalo vacío y volvé después.</span>
      {CAMPOS.map((c) => (
        <label key={c.k} className="em-campo">
          <span>{c.l}</span>
          <input className="field" value={v[c.k]} maxLength={c.max} placeholder={c.ej} inputMode={c.num ? "numeric" : undefined} autoComplete="off" onChange={(e) => setV({ ...v, [c.k]: e.target.value })} />
        </label>
      ))}
      <label className="em-campo">
        <span>Salud (opcional)</span>
        <textarea className="field" value={v.salud} maxLength={300} rows={2} placeholder="Alergias, medicación, grupo sanguíneo" onChange={(e) => setV({ ...v, salud: e.target.value })} />
      </label>
      <span style={{ fontWeight: 700 }}>A quién avisar</span>
      <span className="mut" style={{ fontSize: 13.5, marginTop: -8 }}>Mejor un celular. Si es un fijo, escribilo con +54 adelante.</span>
      {cs.map((c, i) => {
        const tel = normalTel(c.tel);
        const mal = malos && !!(c.nombre.trim() || c.tel.trim());
        return (
          <div key={i} className="em-fam" role="group" aria-label={`Familiar ${i + 1}`}>
            <input className="field" value={c.nombre} maxLength={60} placeholder="Nombre y quién es" aria-label="Nombre y quién es" aria-invalid={mal && !c.nombre.trim()} autoComplete="off" onChange={(e) => con(i, { nombre: e.target.value })} />
            {(cs.length > 1 || c.nombre || c.tel) && (
              <button type="button" className="em-i" onClick={() => setCs(cs.length > 1 ? cs.filter((_, j) => j !== i) : [vacio])} aria-label={`Sacar a ${c.nombre || "este familiar"}`}><X aria-hidden="true" /></button>
            )}
            <input className="field" style={{ gridColumn: "1/-1" }} type="tel" value={c.tel} maxLength={30} placeholder="Celular: 11 1234-5678" aria-label="Celular" aria-invalid={mal && !tel} autoComplete="off" onChange={(e) => con(i, { tel: e.target.value })} />
            {tel && tel !== c.tel.trim() && <span className="mut" style={{ gridColumn: "1/-1", fontSize: 13 }}>Se va a llamar al {telLindo(tel)}</span>}
          </div>
        );
      })}
      {cs.length < 4 && (
        <button type="button" className="btn btn-gh" onClick={() => setCs([...cs, vacio])}><Plus aria-hidden="true" />Sumar otro familiar</button>
      )}
      {err && <div className="err" role="alert"><TriangleAlert aria-hidden="true" />{err}</div>}
      <button className="btn" disabled={va}>{va ? "Guardando…" : "Guardar mis datos"}</button>
    </Sheet>
  );
}
