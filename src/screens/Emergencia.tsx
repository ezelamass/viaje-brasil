import { useEffect, useRef, useState, type ReactNode } from "react";
import { Ambulance, ChevronDown, Flame, Hospital, Landmark, MapPin, MessageCircle, Phone, ShieldCheck, Siren, type LucideIcon } from "lucide-react";
import MisDatos from "../components/MisDatos";
import { Face, Header } from "../components/ui";
import { MEMBERS, nameOf } from "../data/roster";
import { claveMal, leer, pedir, queFalta, soloDigitos, telLindo, type Ficha } from "../lib/emergencia";
import { useAtras } from "../lib/atras";
import { useApp } from "../state";

// Consulado: ficha oficial de Cancillería, mirada el 28/12/2026.
const LLAMAR: { icon: LucideIcon; tel: string; nombre: string; que: string }[] = [
  { icon: Ambulance, tel: "192", nombre: "Ambulancia (SAMU)", que: "Gratis, las 24 horas" },
  { icon: Flame, tel: "193", nombre: "Bomberos", que: "Accidentes y rescate, también en el mar" },
  { icon: Siren, tel: "190", nombre: "Policía", que: "Robos y peligro" },
];

/** Qué hacer si le pasa algo a alguien, y los datos de cada uno. */
export default function Emergencia({ back }: { back: () => void }) {
  useAtras(back);
  const { me } = useApp();
  const [editar, setEditar] = useState(false);
  const guardado = useRef(false);
  const [fichas, setFichas] = useState<Ficha[] | null>(() => leer()?.fichas ?? null);
  useEffect(() => {
    // Lo guardado se ve al instante; con señal se actualiza por detrás.
    const g = leer();
    // Si mientras tanto guardó sus datos, esta respuesta ya es vieja.
    if (g) pedir(g.clave).then((f) => !guardado.current && setFichas(f), (e) => claveMal(e) && setFichas(null));
  }, []);
  const mia = fichas?.find((f) => f.member === me);
  const mefalta = queFalta(mia);
  const lista = new Intl.ListFormat("es");
  const faltan = fichas ? MEMBERS.filter((m) => !fichas.some((f) => f.member === m.id)) : [];
  return (
    <>
      <Header kicker="Si pasa algo" title="Emergencia" back={back} />
      <main className="body stg">
        <section className="col" style={{ gap: 10 }} aria-label="A quién llamar en Brasil">
          {LLAMAR.map(({ icon: I, tel, nombre, que }) => (
            <a key={tel} className="card em-ll" href={`tel:${tel}`} aria-label={`Llamar a ${nombre}, ${tel}`}>
              <span className="kic" aria-hidden="true"><I size={22} /></span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <b>{nombre}</b>
                <span className="mut">{que}</span>
              </span>
              <span className="hd em-n">{tel}</span>
            </a>
          ))}
        </section>

        <section className="card" style={{ gap: 14 }}>
          <h2 className="hd" style={{ margin: 0, fontSize: 18 }}>Después de llamar</h2>
          <Paso icon={Hospital} t="Guardia pública: UPA Norte" d="Si puede moverse, vayan directo. La urgencia pública de Brasil es gratis, también para extranjeros. Lleven el DNI.">
            <a className="pill em-b" href="https://www.google.com/maps/search/?api=1&query=UPA+Norte+Florian%C3%B3polis" target="_blank" rel="noreferrer"><MapPin aria-hidden="true" />Cómo llegar</a>
          </Paso>
          <Paso icon={ShieldCheck} t="Obra social" d="Los teléfonos de urgencias argentinos (0800, 0810) no sirven acá. OSDE atiende en Brasil con Universal Assistance: se pide desde su app y hay que registrar el viaje antes de salir." />
          <Paso icon={Landmark} t="Consulado argentino en Floripa" d="DNI perdido o un problema grave. Este es el celular de guardia.">
            <a className="pill em-b" href="tel:+5548988084171"><Phone aria-hidden="true" />+55 48 98808-4171</a>
          </Paso>
          <Paso icon={Phone} t="La familia" d="Los contactos están en la ficha de cada uno, acá abajo." />
        </section>

        <h2 className="hd sec">Datos de cada uno</h2>
        {!fichas ? (
          <Clave abrir={setFichas} />
        ) : (
          <>
            {me && (
              <div className="card" style={mefalta.length ? { background: "var(--amar)" } : undefined}>
                <b>{mefalta.length ? `Te falta cargar: ${lista.format(mefalta)}` : "Tus datos están completos"}</b>
                <button type="button" className={`btn ${mefalta.length ? "btn-dark" : "btn-gh"}`} onClick={() => setEditar(true)}>{mefalta.length ? "Completar mis datos" : "Revisar mis datos"}</button>
              </div>
            )}
            {MEMBERS.flatMap((m) => fichas.filter((f) => f.member === m.id)).map((f) => <Persona key={f.member} f={f} />)}
            {faltan.length > 0 && (
              <div className="card">
                <b>Faltan los datos de {lista.format(faltan.map((m) => m.name))}</b>
                <span className="mut" style={{ fontSize: 14 }}>Cada uno los carga desde acá, con su cara elegida en la app.</span>
              </div>
            )}
          </>
        )}
      </main>
      {editar && me && (
        <MisDatos
          me={me}
          f={mia}
          onClose={() => setEditar(false)}
          onSaved={(f) => {
            guardado.current = true;
            setFichas(f);
          }}
          onClave={() => setFichas(null)}
        />
      )}
    </>
  );
}

function Paso({ icon: I, t, d, children }: { icon: LucideIcon; t: string; d: string; children?: ReactNode }) {
  return (
    <div className="row" style={{ alignItems: "flex-start", gap: 12 }}>
      <span className="kic" aria-hidden="true"><I size={20} /></span>
      <div style={{ flex: 1, minWidth: 0, fontSize: 14, lineHeight: 1.4 }}>
        <b style={{ fontSize: 15 }}>{t}</b>
        <div className="mut">{d}</div>
        {children}
      </div>
    </div>
  );
}

function Persona({ f }: { f: Ficha }) {
  const cobertura = [f.cobertura, f.plan && `plan ${f.plan}`].filter(Boolean).join(", ");
  const datos: [string, string | null][] = [
    ["Salud", f.salud],
    ["DNI", f.dni],
    ["Obra social", cobertura || null],
    ["N.º de socio", f.socio],
    ["Urgencias (solo desde Argentina)", f.tel_ar],
  ];
  const de = new Intl.DateTimeFormat("es-AR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(f.dato_de));
  return (
    <details className="card em-p">
      <summary>
        <span className="em-f"><Face id={f.member} /></span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <b className="hd" style={{ fontSize: 17 }}>{nameOf(f.member)}</b>
          <span className="mut">{cobertura}</span>
        </span>
        <ChevronDown size={22} aria-hidden="true" />
      </summary>
      <dl>
        {f.nombre && f.nombre !== nameOf(f.member) && <div><dt>Nombre</dt><dd>{f.nombre}</dd></div>}
        {datos.map(([k, v]) => v && <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
      </dl>
      {f.contactos.map((c) => (
        <div key={c.tel} className="em-c">
          <span style={{ flex: 1, minWidth: 0 }}>
            <b>{c.nombre}</b>
            <span className="mut">{telLindo(c.tel)}</span>
          </span>
          {/* +54 sin el 9 es un fijo: no tiene WhatsApp */}
          {!/^\+54[^9]/.test(c.tel) && <a className="em-i" href={`https://wa.me/${soloDigitos(c.tel)}`} target="_blank" rel="noreferrer" aria-label={`WhatsApp a ${c.nombre}`}><MessageCircle aria-hidden="true" /></a>}
          <a className="em-i" href={`tel:${c.tel}`} aria-label={`Llamar a ${c.nombre}`}><Phone aria-hidden="true" /></a>
        </div>
      ))}
      {!f.contactos.length && <div className="em-falta">Falta el teléfono de un familiar</div>}
      <span className="mut" style={{ fontSize: 12.5 }}>Dato de {de}. Confirmá que siga igual.</span>
    </details>
  );
}

function Clave({ abrir }: { abrir: (f: Ficha[]) => void }) {
  const [v, setV] = useState("");
  const [va, setVa] = useState(false);
  const [err, setErr] = useState("");
  return (
    <form
      className="card"
      onSubmit={(e) => {
        e.preventDefault();
        if (!v.trim() || va) return;
        setVa(true);
        setErr("");
        pedir(v.trim()).then(abrir, (x) => {
          setErr(claveMal(x) ? "Esa clave no es. Fijate en el grupo de WhatsApp." : "No se pudo abrir. Revisá la señal y probá de nuevo.");
          setVa(false);
        });
      }}
    >
      <label htmlFor="em-clave" style={{ fontWeight: 700 }}>Clave del grupo</label>
      <span className="mut" style={{ fontSize: 14 }}>Hay DNI y teléfonos de familiares. Se pone una sola vez y después se ve también sin señal.</span>
      <input data-borrador id="em-clave" className="field" value={v} onChange={(e) => setV(e.target.value)} autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} aria-invalid={!!err} aria-describedby="em-err" />
      <span id="em-err" role="alert" style={{ fontSize: 14, fontWeight: 700, color: "var(--acc)" }}>{err}</span>
      <button className="btn" disabled={va || !v.trim()}>{va ? "Abriendo…" : "Ver los datos"}</button>
    </form>
  );
}
