// La puesta en común. Se lee y se discute en la mesa; cada uno levanta la mano y anota su número.
// La app muestra quién levantó y avisa si un número no cierra. Nunca suma ni marca por nadie.
import { useEffect, useState, type ReactNode } from "react";
import { ArrowRight, Ban, Check, ChevronLeft, ChevronRight, Hand, Megaphone, NotebookPen, Pencil, SkipForward, Trophy, TriangleAlert, Undo2, X } from "lucide-react";
import { nameOf } from "../data/roster";
import { haptic } from "../lib/motion";
import { arranca, avisoTutti, faltanAnotar, notas, proximo, sinDecir, tuyaParecida, vale, type Ronda } from "../lib/rondas";
import { Cara } from "./Mesa";
import type { Jugar } from "./RondaEscribir";
import { Sheet } from "./ui";

type Props = { p: Ronda; me: string; busy: boolean; jugar: Jugar; menu: () => void; back: () => void };

/** Los números para anotarse. Con uno puesto, se achica; tocarlo deja cambiarlo. */
function Nota({ p, item, pts, aviso, jugar, titulo }: { p: Ronda; item: number; pts: number | undefined; aviso: string | null; jugar: Jugar; titulo: ReactNode }) {
  const [cambia, setCambia] = useState(false);
  // Se pinta al toque: la base tarda, y si falla vuelve solo.
  const [puesto, setPuesto] = useState<number | null>(null);
  const v = puesto ?? pts;
  const ops = p.juego === "tutti" ? [0, 5, 10, 20] : [0, ...p.jugadores.map((_, i) => i + 1).slice(1)];
  const poner = async (x: number) => {
    haptic(14);
    setPuesto(x);
    setCambia(false);
    await jugar("anotar", { p_item: item, p_pts: x });
    setPuesto(null);
  };
  return (
    <div className="rd-nota">
      {v === undefined || cambia ? (
        <>
          <span className="label">{titulo}</span>
          <div className={`rd-pad ${p.juego}`} role="group" aria-label="Cuánto te anotás">
            {ops.map((x) => <button key={x} type="button" className="hd" aria-pressed={v === x} onClick={() => void poner(x)}>{x}</button>)}
          </div>
        </>
      ) : (
        <button type="button" className={`rd-puesto ${aviso && puesto == null ? "ojo" : ""}`} onClick={() => setCambia(true)} aria-label={`Te anotaste ${v}. Tocá para cambiarlo`}>
          <b className="hd" key={v}>{v}</b>
          <span>{aviso && puesto == null ? <><TriangleAlert size={16} aria-hidden="true" />{aviso}</> : "Anotado"}</span>
          <Pencil size={17} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

const Encabezado = ({ k, t, menu, back }: { k: string; t: string; menu: () => void; back: () => void }) => (
  <header className="rd-top">
    <button type="button" onClick={back} aria-label="Salir"><ChevronLeft size={20} aria-hidden="true" /></button>
    <span className="rd-cons"><small>{k}</small>{t}</span>
    <button type="button" onClick={menu} aria-label="Opciones de la partida"><X size={18} aria-hidden="true" /></button>
  </header>
);

/** Botón a las notas propias, con cuántas hay para mirar. */
export function BotonNotas({ p, me, abrir, sin }: { p: Ronda; me: string; abrir: () => void; sin?: number }) {
  const n = notas(p, me, nameOf).filter((x) => x.item !== sin && (x.aviso || (x.pts === undefined && (p.juego === "unanimo" || x.palabra)))).length;
  return (
    <button type="button" className="btn btn-gh rd-mis" onClick={abrir}>
      <NotebookPen aria-hidden="true" />Mis notas{n > 0 && <i aria-label={`${n} para revisar`}>{n}</i>}
    </button>
  );
}

// ---------- Unánimo ----------

/** Las palabras propias que todavía no se dijeron, para tocar una. */
function Mias({ p, me, busy, tocar, marca }: { p: Ronda; me: string; busy: boolean; tocar: (i: number) => void; marca?: number | null }) {
  return (
    <div className="rd-mias">
      {sinDecir(p, me).map((i) => <button key={i} type="button" className={`rd-pal ${marca === i ? "capaz" : ""}`} disabled={busy} onClick={() => { haptic(14); tocar(i); }}>{p.hojas[me][i]}</button>)}
    </div>
  );
}
function Manos({ p, n }: { p: Ronda; n: number }) {
  const c = p.cantadas[n];
  const q = Object.keys(c.manos).sort((a, b) => Number(b === c.de) - Number(a === c.de) || p.jugadores.indexOf(a) - p.jugadores.indexOf(b));
  return (
    <div className="rd-manos" role="group" aria-label={`Levantaron la mano: ${q.map(nameOf).join(", ")}`}>
      {q.map((m) => (
        <span key={m} className="cs-m">
          <i className="rd-mano" aria-hidden="true"><Hand size={18} strokeWidth={2.6} /></i>
          <Cara id={m} size={42} />
          {p.puntos[m]?.[n] !== undefined && <i className="cs-ok" aria-label="Ya anotó"><Check size={11} strokeWidth={4} aria-hidden="true" /></i>}
          <span>{nameOf(m)}</span>
        </span>
      ))}
    </div>
  );
}

export function PuestaUnanimo({ p, me, busy, jugar, menu, back }: Props) {
  const juega = p.jugadores.includes(me);
  const leo = p.turno === me;
  const n = p.cantadas.length - 1;
  const c = p.cantadas[n];
  const abierta = p.turno && c?.de === p.turno && !c.anulada ? c : null;
  const [mias, setMias] = useState(false);
  const [salta, setSalta] = useState(false);
  const nota = notas(p, me, nameOf);
  const quedan = sinDecir(p, me);
  const sigue = proximo(p, p.turno);
  const levante = !!abierta && me in abierta.manos;
  const capaz = abierta && !levante && juega ? tuyaParecida(p, me, abierta.palabra) : null;
  const atrasadas = nota.filter((x) => x.pts === undefined && !(abierta && x.item === n));
  useEffect(() => setSalta(false), [p.turno]);

  if (!p.turno) {
    const falta = faltanAnotar(p);
    const conPalabras = p.jugadores.filter((m) => sinDecir(p, m).length);
    return (
      <>
        <Encabezado k={`Ronda ${p.ronda} de ${p.rondas}`} t={p.consigna ?? ""} menu={menu} back={back} />
        <main className="cs-b">
          <h1 className="hd cs-gigante rd-fin-t">{p.cantadas.length ? "Ya se leyó todo" : "Nadie escribió nada"}</h1>
          {falta.length > 0 && <Falta quienes={falta} />}
          {nota.length > 0 && <ListaNotas p={p} me={me} jugar={jugar} />}
          {juega && !nota.length && p.cantadas.length > 0 && <p className="mut rd-chico">Esta ronda no levantaste la mano.</p>}
          {juega && conPalabras.length > 0 && (
            <div className="rd-quedo"><span className="mut rd-chico">Quedaron sin leer:</span>{conPalabras.map((m) => <button key={m} type="button" className="pill" disabled={busy} onClick={() => void jugar("turno", { p_de: null, p_a: m })}>{nameOf(m)} · {sinDecir(p, m).length}</button>)}</div>
          )}
        </main>
        {juega && <footer className="rd-pie"><button type="button" className="btn" disabled={busy} onClick={() => void jugar("tabla")}><Trophy aria-hidden="true" />Ver la tabla</button></footer>}
      </>
    );
  }

  return (
    <>
      <Encabezado k={`Ronda ${p.ronda} de ${p.rondas}`} t={p.consigna ?? ""} menu={menu} back={back} />
      <main className="cs-b rd-puesta">
        {atrasadas.length > 0 && (
          <button type="button" className="rd-debe" onClick={() => setMias(true)}><NotebookPen size={18} aria-hidden="true" /><span>Te faltó anotar {atrasadas.length === 1 ? `«${p.cantadas[atrasadas[0].item].palabra}»` : `${atrasadas.length} palabras`}</span><ChevronRight size={18} aria-hidden="true" /></button>
        )}
        {abierta ? (
          <section className="card rd-dicha" key={n} aria-live="polite">
            <span className="rd-dice"><Cara id={abierta.de} size={30} />{leo ? "Leíste" : `${nameOf(abierta.de)} leyó`}
              {leo && <button type="button" className="pill" disabled={busy} onClick={() => void jugar("leer", { p_i: null })}><Undo2 aria-hidden="true" />Era otra</button>}
              {levante && !leo && <button type="button" className="pill" disabled={busy} onClick={() => void jugar("mano", { p_n: n, p_i: null })}><Hand aria-hidden="true" />Bajar la mano</button>}
            </span>
            <h1 className="hd rd-palabra">{abierta.palabra}</h1>
            <Manos p={p} n={n} />
            {levante && <Nota key={`n${n}`} p={p} item={n} pts={p.puntos[me]?.[n]} aviso={nota.find((x) => x.item === n)?.aviso ?? null} jugar={jugar} titulo="Contá las manos y anotate" />}
          </section>
        ) : (
          <section className="rd-turno" key={p.turno}>
            <span className="cs-rebota"><Cara id={p.turno} size={96} /></span>
            <h1 className="hd cs-gigante">{leo ? "Te toca leer" : `Lee ${nameOf(p.turno)}`}</h1>
            {!leo && <span className="mut">{juega ? "Si la tenés, levantá la mano" : "Estás mirando"}</span>}
          </section>
        )}
        {leo && quedan.length > 0 && (
          <section className="rd-bloque">
            <span className="label">{abierta ? "Seguí con otra tuya" : "Tocá una y decila en voz alta"}</span>
            <Mias p={p} me={me} busy={busy} tocar={(i) => void jugar("leer", { p_i: i })} />
          </section>
        )}
        {juega && !leo && abierta && !levante && (
          <section className="rd-bloque">
            <span className="label">{quedan.length ? "¿La tenés? Tocá la tuya" : "Ya se dijeron todas las tuyas"}</span>
            {capaz != null && <span className="rd-capaz">¿«{p.hojas[me][capaz]}» no es la misma?</span>}
            <Mias p={p} me={me} busy={busy} marca={capaz} tocar={(i) => void jugar("mano", { p_n: n, p_i: i })} />
          </section>
        )}
        {juega && !leo && !abierta && quedan.length > 0 && (
          <section className="rd-bloque"><span className="label">Lo tuyo</span><div className="rd-mias quieto">{quedan.map((i) => <span key={i} className="rd-pal">{p.hojas[me][i]}</span>)}</div></section>
        )}
      </main>
      {juega && (
        <footer className="rd-pie dos">
          <BotonNotas p={p} me={me} abrir={() => setMias(true)} sin={abierta ? n : undefined} />
          {leo ? <button type="button" className={`btn ${quedan.length ? "btn-gh" : ""}`} disabled={busy} onClick={() => void jugar("turno", { p_de: me })}>{sigue ? <>Sigue {nameOf(sigue)}<ArrowRight aria-hidden="true" /></> : <><Check aria-hidden="true" />Listo</>}</button>
          : <button type="button" className="btn btn-gh" disabled={busy} onClick={() => setSalta(true)}><SkipForward aria-hidden="true" />Saltear</button>}
        </footer>
      )}
      {mias && <HojaNotas p={p} me={me} busy={busy} jugar={jugar} close={() => setMias(false)} />}
      {salta && (
        <Sheet label="Saltear" onClose={() => setSalta(false)}>
          <h2 className="hd cs-h">¿Salteamos a {nameOf(p.turno)}?</h2>
          <span className="mut">{sigue ? `Sigue ${nameOf(sigue)}.` : "Es la última persona que lee."} Lo que no leyó se puede retomar al final.</span>
          <button type="button" className="btn" disabled={busy} onClick={() => void jugar("turno", { p_de: p.turno }).then(() => setSalta(false))}><SkipForward aria-hidden="true" />Saltear</button>
          <button type="button" className="btn btn-gh" onClick={() => setSalta(false)}>Esperar</button>
        </Sheet>
      )}
    </>
  );
}

export const Falta = ({ quienes }: { quienes: string[] }) => (
  <div className="rd-falta" role="status">{quienes.slice(0, 5).map((m) => <Cara key={m} id={m} size={28} />)}<span>{quienes.length === 1 ? `Falta que anote ${nameOf(quienes[0])}` : `Faltan anotar ${quienes.length}`}</span></div>
);

function ListaNotas({ p, me, jugar }: { p: Ronda; me: string; jugar: Jugar }) {
  return (
    <ul className="rd-lista">
      {notas(p, me, nameOf).map((x) => (
        <li key={x.item}>
          <span>{p.juego === "tutti" && <small>{p.categorias[x.item]}</small>}<b>{x.palabra || "—"}</b></span>
          <Nota p={p} item={x.item} pts={x.pts} aviso={x.aviso} jugar={jugar} titulo="Anotate" />
        </li>
      ))}
    </ul>
  );
}

/** Para corregirse: los números propios y, en Unánimo, levantar tarde la mano en una que ya pasó. */
export function HojaNotas({ p, me, busy, jugar, close }: { p: Ronda; me: string; busy: boolean; jugar: Jugar; close: () => void }) {
  const [cual, setCual] = useState<number | null>(null);
  const ajenas = p.juego === "unanimo" ? p.cantadas.map((c, n) => ({ c, n })).filter((x) => !x.c.anulada && !(me in x.c.manos)) : [];
  const quedan = p.juego === "unanimo" && sinDecir(p, me).length > 0;
  return (
    <Sheet label="Mis notas" onClose={close}>
      <h2 className="hd cs-h">Mis notas</h2>
      {notas(p, me, nameOf).length ? <ListaNotas p={p} me={me} jugar={jugar} /> : <span className="mut">Todavía no levantaste la mano.</span>}
      {ajenas.length > 0 && quedan && (
        <>
          <span className="label">Las que no tenías</span>
          <span className="mut rd-chico">¿Te diste cuenta tarde? Tocala y elegí la tuya.</span>
          <div className="rd-mias">{ajenas.map(({ c, n }) => <button key={n} type="button" className="pill rd-vieja" aria-pressed={cual === n} onClick={() => setCual(cual === n ? null : n)}>{c.palabra}</button>)}</div>
          {cual != null && <Mias p={p} me={me} busy={busy} tocar={(i) => void jugar("mano", { p_n: cual, p_i: i }).then(() => setCual(null))} />}
        </>
      )}
      <button type="button" className="btn" onClick={close}><Check aria-hidden="true" />Listo</button>
    </Sheet>
  );
}

// ---------- Tutti Frutti ----------

export function PuestaTutti({ p, me, busy, jugar, menu, back }: Props) {
  const juega = p.jugadores.includes(me);
  const cat = p.cat;
  const [cual, setCual] = useState<string | null>(null);
  useEffect(() => setCual(null), [cat]);
  const mia = p.hojas[me]?.[cat] ?? "";
  const pts = p.puntos[me]?.[cat];
  const falta = faltanAnotar(p);
  const ultima = cat === p.categorias.length - 1;
  const ir = (a: number) => void jugar("categoria", { p_de: cat, p_a: a });
  const t = cual ? (p.hojas[cual]?.[cat] ?? "") : "";
  const no = !!cual && !!p.tachadas[`${cat}:${cual}`];
  return (
    <>
      <Encabezado k={`Ronda ${p.ronda} de ${p.rondas} · ${cat + 1} de ${p.categorias.length}`} t={`${p.categorias[cat]} con ${p.consigna}`} menu={menu} back={back} />
      <main className="cs-b rd-puesta" key={cat}>
        <span className="rd-voz"><Megaphone size={18} aria-hidden="true" />Léanlas en voz alta, de a una</span>
        <div className="rd-rejas">
          {p.jugadores.map((m, i) => {
            const w = p.hojas[m]?.[cat] ?? "";
            const tach = !!p.tachadas[`${cat}:${m}`];
            const n = p.puntos[m]?.[cat];
            return (
              <button key={m} type="button" className={`rd-reja ${m === me ? "yo" : ""} ${w ? "" : "vacia"} ${tach ? "tach" : ""}`} style={{ animationDelay: `${i * 35}ms` }} disabled={!w || !juega} onClick={() => setCual(m)} aria-label={`${nameOf(m)}: ${w || "nada"}${tach ? ", no vale" : ""}${n !== undefined ? `, se anotó ${n}` : ""}`}>
                <Cara id={m} size={36} />
                <span><small>{nameOf(m)}</small><b>{w || "—"}</b></span>
                {n !== undefined && <i className="hd" key={n}>{n}</i>}
              </button>
            );
          })}
        </div>
        {falta.length > 0 && <Falta quienes={falta} />}
        {juega && (
          <section className="card rd-mio">
            <span className="rd-dice"><Cara id={me} size={30} /><b className="rd-corta">{mia || "No pusiste nada"}</b></span>
            <Nota key={cat} p={p} item={cat} pts={pts} aviso={avisoTutti(p, me, cat, pts, nameOf)} jugar={jugar} titulo={mia ? "20 único · 10 distinta · 5 repetida · 0 no vale" : "Te toca 0"} />
          </section>
        )}
      </main>
      {juega && (
        <footer className={`rd-pie ${cat ? "dos" : ""}`}>
          {cat > 0 && <button type="button" className="btn btn-gh rd-ant" disabled={busy} onClick={() => ir(cat - 1)}><ChevronLeft aria-hidden="true" />Volver</button>}
          {ultima ? <button type="button" className="btn" disabled={busy} onClick={() => void jugar("tabla")}><Trophy aria-hidden="true" />Ver la tabla</button> : <button type="button" className="btn" disabled={busy} onClick={() => ir(cat + 1)}><span className="rd-corta">{p.categorias[cat + 1]}</span><ChevronRight aria-hidden="true" /></button>}
        </footer>
      )}
      {cual && (
        <Sheet label="¿Vale?" onClose={() => setCual(null)}>
          <h2 className="hd cs-h" style={{ overflowWrap: "anywhere" }}>{no ? `«${t}» está tachada` : `¿Vale «${t}»?`}</h2>
          <span className="mut">La puso {nameOf(cual)}.{p.consigna && !arranca(t, p.consigna) ? ` No arranca con ${p.consigna}.` : ""} Lo decide la mesa.</span>
          <button type="button" className={`btn ${no ? "" : "cs-rojo"}`} disabled={busy} onClick={() => void jugar("tachar", { p_cat: cat, p_de: cual, p_si: vale(p, cual, cat) }).then((ok) => ok && setCual(null))}>{no ? <Check aria-hidden="true" /> : <Ban aria-hidden="true" />}{no ? "Vuelve a valer" : "No vale"}</button>
          <button type="button" className="btn btn-gh" onClick={() => setCual(null)}>{no ? "Dejarla tachada" : "Vale"}</button>
        </Sheet>
      )}
    </>
  );
}
