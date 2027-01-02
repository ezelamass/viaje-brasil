// Unánimo y Tutti Frutti. Se escribe en el celular y se juega en la mesa: se lee en voz alta, se levantan manos y cada
// uno se anota sus puntos. Un solo recorrido para los dos: armar, previa, escribir, puesta en común, tabla y podio.
// Las reglas viven en db/viaje-rondas.sql.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { BookOpen, Check, Crown, Dices, Flag, HelpCircle, ListChecks, Minus, PenLine, Play, Plus, RotateCcw, Swords, Timer, TimerOff, Trophy, Undo2, X } from "lucide-react";
import Dibujo from "../components/Dibujo";
import { Cara, Esperando, SinSenal, Tope, useAtrasado, useDespierta } from "../components/Mesa";
import Escribir, { limpiarBorradores, type Jugar } from "../components/RondaEscribir";
import { Falta, BotonNotas, HojaNotas, PuestaTutti, PuestaUnanimo } from "../components/RondaPuesta";
import { Capa } from "../components/Visor";
import { Num, Sheet, uid } from "../components/ui";
import { useJugarRonda, useRonda } from "../data/hooks";
import { MEMBER_IDS, nameOf } from "../data/roster";
import { CATEGORIAS, CATEGORIAS_EXTRA } from "../data/tutti";
import { useAtras } from "../lib/atras";
import { celu } from "../lib/codigo";
import { celebrate } from "../lib/confetti";
import { haptic, reduced } from "../lib/motion";
import { pendientes, anotarVista, errorRonda, llana, MINIMO, NOMBRE, otraConsigna, punta, tabla, type Juego, type Ronda } from "../lib/rondas";
import { useSobreTeclado } from "../lib/teclado";
import { useApp } from "../state";

export default function Rondas({ juego, back }: { juego: Juego; back: () => void }) {
  useAtras(back);
  useDespierta();
  const { me, online } = useApp();
  const q = useRonda(juego, true);
  const p = q.data;
  const atrasado = useAtrasado(q.dataUpdatedAt);
  const VISTO = `viaje.rd.visto.${juego}`;
  // La terminada se sigue viendo hasta que cada uno la cierra.
  const [visto, setVisto] = useState(() => sessionStorage.getItem(VISTO));
  const [revancha, setRevancha] = useState<Ronda | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  useSobreTeclado(ref);
  const activa = p && p.estado !== "cancelada" && !(p.estado === "fin" && p.id === visto) ? p : null;
  // Alguien ya armó otra: la revancha a medio armar en este celular no va más.
  useEffect(() => {
    if (revancha && p && p.id !== revancha.id && p.estado !== "fin") setRevancha(null);
  }, [p, revancha]);

  let que: ReactNode;
  if (q.data === undefined)
    que = (
      <>
        <Tope k="Cada uno con su celu" t={NOMBRE[juego]} back={back} />
        <Esperando sinSenal={!online || q.fetchStatus === "paused"} error={q.isError} retry={() => void q.refetch()} porque="Este juego necesita conexión: es lo que junta las hojas de todos. Mientras, Bomba, Adiviná y Trivia andan igual." />
      </>
    );
  else if (!activa || revancha) que = <Armar juego={juego} me={me!} previa={revancha} back={revancha ? () => setRevancha(null) : back} creada={() => setRevancha(null)} />;
  else que = <Mesa key={activa.id} p={activa} me={me!} back={back} salir={() => { sessionStorage.setItem(VISTO, activa.id); setVisto(activa.id); back(); }} revancha={() => setRevancha(activa)} sinSenal={!online || atrasado} />;
  return (
    <Capa>
      <div ref={ref} className={`cs rd ${juego}`} data-ocupada role="dialog" aria-modal="true" aria-label={NOMBRE[juego]}>{que}</div>
    </Capa>
  );
}

// ---------- Armar ----------

const REGLAS: Record<Juego, string[]> = {
  unanimo: [
    "Alguien lee la consigna en voz alta. Cada uno escribe hasta 5 palabras o frases en su celu.",
    "De a uno, leen lo que pusieron. Si vos también lo tenés, tocás la tuya y levantás la mano.",
    "Cuentan las manos y cada uno se anota ese número: 4 manos, 4 puntos. Si nadie más la tiene, 0.",
    "Los sinónimos valen. Algo más general, no: «tigre» no es «animal salvaje». Ante la duda, decide la mesa.",
    "La app no suma por nadie: solo avisa si un número no cierra.",
  ],
  tutti: [
    "Sale una letra y todos completan una palabra por categoría.",
    "El primero que llena todo toca ¡Basta!, lo grita, y se corta para todos.",
    "Se lee categoría por categoría. Si una no vale, la tocan y la tachan.",
    "Cada uno se anota: 20 si es el único que puso algo, 10 si nadie puso lo mismo, 5 si está repetida, 0 si no vale.",
    "La app no suma por nadie: solo avisa si un número no cierra.",
  ],
};

function Armar({ juego, me, previa, back, creada }: { juego: Juego; me: string; previa: Ronda | null; back: () => void; creada: () => void }) {
  const { showToast } = useApp();
  const m = useJugarRonda(juego);
  const [jugadores, setJugadores] = useState<string[]>(previa?.jugadores ?? [...MEMBER_IDS]);
  const [rondas, setRondas] = useState(5);
  const [segundos, setSegundos] = useState<number | null>(previa?.segundos ?? null);
  const [cats, setCats] = useState<string[]>(previa?.categorias.length ? previa.categorias : CATEGORIAS);
  const [hoja, setHoja] = useState<"reglas" | "cats" | null>(null);
  // Fijo hasta que salga bien: reintentar con mala señal no arma dos partidas.
  const id = useRef(uid());
  const consigna = useRef(juego === "unanimo" ? otraConsigna(previa?.usadas ?? []) : null);
  const crear = async () => {
    try {
      await m.mutateAsync({ f: "crear", p_id: id.current, p_member: me, p_juego: juego, p_jugadores: jugadores, p_rondas: rondas, p_segundos: segundos, p_categorias: juego === "tutti" ? cats : [], p_consigna: consigna.current, p_avisar: !previa });
      creada();
    } catch (e) {
      showToast(errorRonda(e) ?? "Probá de nuevo.");
      if (String(e).includes("en_curso")) creada();
    }
  };
  const min = MINIMO[juego];
  return (
    <>
      <Tope k={previa ? "Revancha" : `Ya la armamos · ${jugadores.length} juegan`} t={NOMBRE[juego]} back={back}><button type="button" className="cs-x" onClick={() => setHoja("reglas")} aria-label="Cómo se juega"><HelpCircle aria-hidden="true" /></button></Tope>
      <main className="cs-b">
        <span className="mut rd-chico rd-c">Si alguien no juega, tocalo.</span>
        <div className="cs-sala rd-quienes">
          {MEMBER_IDS.map((x) => {
            const si = jugadores.includes(x);
            return (
              <button key={x} type="button" className={`cs-m ${si ? "" : "falta"}`} aria-pressed={si} onClick={() => { haptic(); if (si && jugadores.length <= min) return showToast(`Hacen falta al menos ${min}.`); setJugadores(si ? jugadores.filter((y) => y !== x) : MEMBER_IDS.filter((y) => y === x || jugadores.includes(y))); }}>
                <Cara id={x} size={58} />
                {si && <i className="cs-ok" aria-hidden="true"><Check size={14} strokeWidth={3.5} /></i>}
                {nameOf(x)}
              </button>
            );
          })}
        </div>
        <div className="rd-opciones">
          <div className="card rd-op">
            <span className="label">Rondas</span>
            <div className="cs-paso" role="group" aria-label="Cuántas rondas">
              <button type="button" onClick={() => setRondas(Math.max(1, rondas - 1))} aria-label="Menos"><Minus size={20} aria-hidden="true" /></button>
              <b className="hd" aria-live="polite">{rondas}</b>
              <button type="button" onClick={() => setRondas(Math.min(10, rondas + 1))} aria-label="Más"><Plus size={20} aria-hidden="true" /></button>
            </div>
          </div>
          {juego === "unanimo" ? (
            <button type="button" className="card rd-op" onClick={() => { haptic(); setSegundos(segundos ? null : 60); }} aria-label={`Tiempo: ${segundos ? "1 minuto" : "sin límite"}. Tocá para cambiar`}>
              <span className="label">Tiempo</span>
              <b>{segundos ? <Timer aria-hidden="true" /> : <TimerOff aria-hidden="true" />}{segundos ? "1 minuto" : "Sin límite"}</b>
            </button>
          ) : (
            <button type="button" className="card rd-op" onClick={() => setHoja("cats")}><span className="label">Categorías</span><b><ListChecks aria-hidden="true" />{cats.length}</b></button>
          )}
        </div>
      </main>
      <footer className="rd-pie"><button type="button" className="btn" disabled={m.isPending} onClick={() => void crear()}><Play aria-hidden="true" />{m.isPending ? "Armando…" : "Jugar"}</button></footer>
      {hoja === "reglas" && (
        <Sheet label="Cómo se juega" onClose={() => setHoja(null)}>
          <h2 className="hd cs-h">Cómo se juega</h2>
          <ol className="rd-reglas">{REGLAS[juego].map((r, i) => <li key={i}><b className="hd">{i + 1}</b><span>{r}</span></li>)}</ol>
          <button type="button" className="btn" onClick={() => setHoja(null)}><Check aria-hidden="true" />Entendido</button>
        </Sheet>
      )}
      {hoja === "cats" && <HojaCategorias cats={cats} onCats={setCats} close={() => setHoja(null)} />}
    </>
  );
}

function HojaCategorias({ cats, onCats, close }: { cats: string[]; onCats: (c: string[]) => void; close: () => void }) {
  const { showToast } = useApp();
  const [t, setT] = useState("");
  const todas = [...CATEGORIAS, ...CATEGORIAS_EXTRA, ...cats.filter((c) => !CATEGORIAS.includes(c) && !CATEGORIAS_EXTRA.includes(c))];
  const poner = (c: string) => {
    haptic();
    if (cats.includes(c)) return cats.length > 2 ? onCats(cats.filter((x) => x !== c)) : showToast("Dejá al menos 2.");
    if (cats.length >= 10) return showToast("Hasta 10 categorías.");
    onCats([...cats, c]);
  };
  const sumar = () => {
    const c = t.trim().replace(/\s+/g, " ");
    if (!c) return;
    const ya = todas.find((x) => llana(x) === llana(c));
    if (!ya || !cats.includes(ya)) poner(ya ?? c[0].toUpperCase() + c.slice(1));
    setT("");
  };
  return (
    <Sheet as="form" label="Categorías" onClose={close} onSubmit={sumar}>
      <h2 className="hd cs-h">Categorías · {cats.length}</h2>
      <div className="rd-cats">{todas.map((c) => <button key={c} type="button" className="pill" aria-pressed={cats.includes(c)} onClick={() => poner(c)}>{cats.includes(c) ? <Check aria-hidden="true" /> : <Plus aria-hidden="true" />}{c}</button>)}</div>
      <div className="row"><input className="field" value={t} onChange={(e) => setT(e.target.value)} maxLength={30} placeholder="Inventá una" aria-label="Categoría propia" enterKeyHint="done" /><button type="submit" className="btn rd-mas" disabled={!t.trim()} aria-label="Sumar categoría"><Plus aria-hidden="true" /></button></div>
      <button type="button" className="btn" onClick={() => { sumar(); close(); }}><Check aria-hidden="true" />Listo</button>
    </Sheet>
  );
}

// ---------- La partida ----------

function Mesa({ p, me, back, salir, revancha, sinSenal }: { p: Ronda; me: string; back: () => void; salir: () => void; revancha: () => void; sinSenal: boolean }) {
  const { showToast } = useApp();
  const m = useJugarRonda(p.juego);
  const [menu, setMenu] = useState(false);
  const juega = p.jugadores.includes(me);
  const avisar = (e: unknown, f?: string) => {
    const t = errorRonda(e, f);
    if (t) showToast(t);
  };
  const jugar: Jugar = async (f, a = {}) => {
    try {
      await m.mutateAsync({ f, p_id: p.id, p_member: me, ...(f === "presente" || f === "terminar" ? {} : { p_ronda: p.ronda }), ...a });
      return true;
    } catch (e) {
      avisar(e, f);
      return false;
    }
  };
  // Entrar es estar: así el resto ve quién falta.
  const estoy = p.presentes.includes(me);
  useEffect(() => {
    if (!juega || estoy || p.estado === "fin") return;
    const entrar = () => void m.mutateAsync({ f: "presente", p_id: p.id, p_member: me }).catch(() => {});
    entrar();
    const t = window.setInterval(entrar, 5000); // con mala señal, hasta que el resto lo vea
    return () => window.clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.id, estoy, juega]);
  useEffect(() => limpiarBorradores(p), [p.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (p.juego === "unanimo" && p.consigna && p.fase !== "previa") anotarVista(p.consigna);
  }, [p.juego, p.consigna, p.fase]);
  useEffect(() => setMenu(false), [p.fase, p.ronda, p.estado]);

  const props = { p, me, jugar, busy: m.isPending, menu: () => setMenu(true), back };
  let que: ReactNode;
  if (p.estado === "fin") que = <Final p={p} salir={salir} revancha={revancha} />;
  else if (p.fase === "previa") que = <Previa key={p.ronda} {...props} />;
  else if (p.fase === "escribiendo") que = <Escribir key={p.ronda} {...props} token={celu()} avisar={avisar} />;
  else if (p.fase === "tabla") que = <Tabla key={p.ronda} {...props} />;
  else que = p.juego === "unanimo" ? <PuestaUnanimo key={p.ronda} {...props} /> : <PuestaTutti key={p.ronda} {...props} />;

  return (
    <>
      {sinSenal && <SinSenal>{p.fase === "escribiendo" ? "Sin señal. Seguí escribiendo: queda en tu celu." : "Sin señal. Sigan en voz alta y al volver te ponés al día."}</SinSenal>}
      {que}
      {menu && (
        <Sheet label="Partida" onClose={() => setMenu(false)}>
          <h2 className="hd cs-h">Ronda {p.ronda} de {p.rondas}</h2>
          {juega && p.fase === "escribiendo" && <button type="button" className="btn" disabled={m.isPending} onClick={() => void jugar("cortar", { p_token: celu(), p_completa: false, p_seq: 0, p_palabras: null }).then((ok) => ok && setMenu(false))}><Flag aria-hidden="true" />Cerrar esta ronda ya</button>}
          {juega && p.fase === "tabla" && p.ronda < p.rondas && <button type="button" className="btn" disabled={m.isPending} onClick={() => void jugar("final")}><Trophy aria-hidden="true" />Cortar acá y ver el podio</button>}
          {juega && p.fase === "tabla" && p.ronda < p.rondas && pendientes(p).length > 0 && <Falta quienes={pendientes(p)} />}
          {(juega || p.creada_por === me) && <>
            <button type="button" className="btn cs-rojo" disabled={m.isPending} onClick={() => void jugar("terminar").then((ok) => ok && setMenu(false))}><X aria-hidden="true" />Terminar sin puntos</button>
            <span className="mut rd-chico">Se cierra para los {p.jugadores.length} y nadie suma a la tabla del viaje.</span>
          </>}
          <button type="button" className="btn btn-gh" onClick={() => setMenu(false)}>Seguir jugando</button>
        </Sheet>
      )}
    </>
  );
}

type Props = { p: Ronda; me: string; jugar: Jugar; busy: boolean; menu: () => void; back: () => void };

function Previa({ p, me, jugar, busy, menu, back }: Props) {
  const juega = p.jugadores.includes(me);
  const [leo, setLeo] = useState(false);
  const [propia, setPropia] = useState(false);
  const [t, setT] = useState("");
  const lee = p.lector === me || leo;
  return (
    <>
      <Tope k={`Ronda ${p.ronda} de ${p.rondas} · ${p.presentes.length} de ${p.jugadores.length} entraron`} t={NOMBRE[p.juego]} back={back}><button type="button" className="cs-x" onClick={menu} aria-label="Opciones de la partida"><X aria-hidden="true" /></button></Tope>
      <main className="cs-b cs-centro rd-previa">
        {p.juego === "tutti" ? (
          <>
            <span className="cs-rebota"><b className="hd rd-letrota tapada" aria-hidden="true">?</b></span>
            <h1 className="hd cs-gigante">¿Listos?</h1>
            <div className="rd-cats">{p.categorias.map((c) => <span key={c} className="pill">{c}</span>)}</div>
          </>
        ) : lee ? (
          <>
            <span className="label">Leela en voz alta</span>
            <h1 className="hd rd-consigna" key={p.consigna}>{p.consigna}</h1>
            {juega && <div className="row rd-cambia">
              <button type="button" className="btn btn-gh" disabled={busy} onClick={() => { haptic([8, 30, 8]); if (p.consigna) anotarVista(p.consigna); void jugar("consigna", { p_texto: otraConsigna(p.usadas) }); }}><Dices aria-hidden="true" />Otra</button>
              <button type="button" className="btn btn-gh" disabled={busy} onClick={() => setPropia(true)}><PenLine aria-hidden="true" />Escribir una</button>
            </div>}
          </>
        ) : (
          <>
            <span className="cs-rebota"><Cara id={p.lector} size={120} /></span>
            <h1 className="hd cs-gigante">{nameOf(p.lector)} lee la consigna</h1>
            <span className="mut">Escuchá y prepará el celu</span>
            {juega && <button type="button" className="pill rd-leo" onClick={() => setLeo(true)}><BookOpen aria-hidden="true" />La leo yo</button>}
          </>
        )}
        <div className="rd-estan" role="group" aria-label={`Entraron ${p.presentes.map(nameOf).join(", ") || "nadie todavía"}`}>{p.jugadores.map((m) => <span key={m} className={p.presentes.includes(m) ? "" : "falta"}><Cara id={m} size={32} /></span>)}</div>
      </main>
      {juega && (p.juego === "tutti" || lee) && <footer className="rd-pie"><button type="button" className="btn" disabled={busy} onClick={() => void jugar("escribir")}>{p.juego === "tutti" ? <Dices aria-hidden="true" /> : <Play aria-hidden="true" />}{p.juego === "tutti" ? "Sacar la letra" : "Ya la leí: ¡a escribir!"}</button></footer>}
      {propia && (
        <Sheet as="form" label="Consigna propia" onClose={() => setPropia(false)} onSubmit={() => void jugar("consigna", { p_texto: t.trim() }).then((ok) => ok && setPropia(false))}>
          <h2 className="hd cs-h">Tu consigna</h2>
          <input className="field" value={t} onChange={(e) => setT(e.target.value)} maxLength={120} placeholder="Cosas que hace Eze cuando…" aria-label="Tu consigna" autoCapitalize="sentences" enterKeyHint="done" />
          <button type="submit" className="btn" disabled={busy || t.trim().length < 3}><Check aria-hidden="true" />Usar esta</button>
        </Sheet>
      )}
    </>
  );
}

// ---------- Tabla y podio ----------

const ALTO = 50;
function Tabla({ p, me, jugar, busy, menu, back }: Props) {
  const filas = tabla(p);
  const juega = p.jugadores.includes(me);
  const primeros = punta(filas);
  const ultima = p.ronda >= p.rondas;
  const empate = ultima && primeros.length > 1;
  const [mias, setMias] = useState(false);
  // Pasar de ronda o ir al podio no tiene vuelta: si a alguien le falta anotar, se pregunta antes.
  const faltan = pendientes(p);
  const [igual, setIgual] = useState<(() => void) | null>(null);
  const antes = (f: () => void) => (faltan.length ? setIgual(() => f) : f());
  // Arranca como estaba antes de la ronda y cada uno corre a su lugar.
  const [movio, setMovio] = useState(reduced);
  useEffect(() => {
    const t = window.setTimeout(() => setMovio(true), 900);
    return () => window.clearTimeout(t);
  }, []);
  const consigna = useRef(p.juego === "unanimo" ? otraConsigna(p.usadas) : null);
  const max = Math.max(1, ...filas.map((f) => f.total));
  const seguir = () => void jugar("seguir", { p_consigna: consigna.current });
  return (
    <>
      <Tope k={`Ronda ${p.ronda} de ${p.rondas}`} t={empate ? "¡Empate arriba!" : ultima ? "Así terminó" : "Así van"} back={back}><button type="button" className="cs-x" onClick={menu} aria-label="Opciones de la partida"><X aria-hidden="true" /></button></Tope>
      <main className="cs-b rd-tabla">
        <ol style={{ height: filas.length * ALTO }}>
          {filas.map((f, i) => (
            <li key={f.member} className={`${f.member === me ? "yo" : ""} ${movio && f.puesto === 1 && f.total ? "lider" : ""}`} style={{ transform: `translateY(${(movio ? i : f.antes) * ALTO}px)` }}>
              <span className="hd rd-pos">{movio ? f.puesto : ""}</span>
              <Cara id={f.member} size={36} />
              <span className="rd-barra"><i style={{ transform: `scaleX(${(movio ? f.total : f.total - f.suma) / max})` }} /><b>{nameOf(f.member)}</b></span>
              <em className={f.suma ? "" : "nada"}>+{f.suma}</em>
              <b className="hd rd-tot"><Num value={movio ? f.total : f.total - f.suma} from={f.total - f.suma} /></b>
            </li>
          ))}
        </ol>
        {faltan.length > 0 && <Falta quienes={faltan} />}
        {juega && <button type="button" className="pill rd-vuelve" disabled={busy} onClick={() => void jugar("tabla", { p_si: false })}><Undo2 aria-hidden="true" />Faltaba revisar algo</button>}
      </main>
      {juega && (
        <footer className="rd-pie">
          {empate && <button type="button" className="btn btn-y" disabled={busy} onClick={() => antes(seguir)}><Swords aria-hidden="true" />Ronda extra</button>}
          <div className="rd-dos">
            <BotonNotas p={p} me={me} abrir={() => setMias(true)} />
            {ultima ? <button type="button" className={`btn ${empate ? "btn-gh" : ""}`} disabled={busy} onClick={() => antes(() => void jugar("final"))}><Trophy aria-hidden="true" />{empate ? `Ganan los ${primeros.length}` : "Ver el podio"}</button> : <button type="button" className="btn" disabled={busy} onClick={() => antes(seguir)}><Play aria-hidden="true" />Ronda {p.ronda + 1}</button>}
          </div>
        </footer>
      )}
      {igual && (
        <Sheet label="Falta anotar" onClose={() => setIgual(null)}>
          <h2 className="hd cs-h">{faltan.length ? (faltan.length > 3 ? `Faltan anotar ${faltan.length}` : `Falta que ${faltan.length > 1 ? "anoten" : "anote"} ${lista(faltan)}`) : "Ya anotaron todos"}</h2>
          <span className="mut">{faltan.length ? "Si siguen, esos puntos no se pueden sumar después." : "Pueden seguir."}</span>
          {faltan.length > 0 && <button type="button" className="btn" onClick={() => setIgual(null)}>Esperar</button>}
          <button type="button" className={`btn ${faltan.length ? "btn-gh" : ""}`} disabled={busy} onClick={() => { igual(); setIgual(null); }}>{faltan.length ? "Seguir igual" : "Seguir"}</button>
        </Sheet>
      )}
      {mias && <HojaNotas p={p} me={me} busy={busy} jugar={jugar} close={() => setMias(false)} />}
    </>
  );
}

const lista = (q: string[]) => (q.length > 1 ? `${q.slice(0, -1).map(nameOf).join(", ")} y ${nameOf(q[q.length - 1])}` : nameOf(q[0]));
function Final({ p, salir, revancha }: { p: Ronda; salir: () => void; revancha: () => void }) {
  const filas = tabla(p);
  const g = p.ganadores ?? [];
  useEffect(() => {
    if (g.length) celebrate(undefined, 48);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.id]);
  const resto = filas.filter((f) => !g.includes(f.member));
  // Con ganador único y sin empates atrás, podio de tres escalones. Si no, los que ganaron juntos y la lista, que dice la verdad.
  const tres = g.length === 1 && filas.length > 2 && filas[1].puesto === 2 && filas[2].puesto === 3 && filas[3]?.puesto !== 3 && filas[2].total > 0 ? filas.slice(0, 3) : null;
  const abajo = tres ? filas.slice(3) : resto;
  return (
    <>
      <main className="cs-b cs-centro cs-lleno cs-fin rd-final">
        <span className="cs-rebota"><Dibujo n={g.length ? "trophy" : "sloth"} size={tres ? 64 : 84} /></span>
        <h1 className="hd cs-gigante">{!g.length ? "Nadie sumó puntos" : g.length === 1 ? `Ganó ${nameOf(g[0])}` : g.length > 4 ? `Ganaron ${g.length}` : `Ganaron ${lista(g)}`}</h1>
        {tres ? (
          <ol className="rd-podio">
            {[tres[1], tres[0], tres[2]].map((f) => (
              <li key={f.member} className={`p${f.puesto}`}>
                {f.puesto === 1 && <Crown size={26} strokeWidth={2.4} aria-hidden="true" />}
                <span className="cs-m"><Cara id={f.member} size={f.puesto === 1 ? 84 : 64} />{f.puesto === 1 && <i className="hd cs-mas3">+3</i>}</span>
                <span className="rd-escalon"><b className="hd">{f.total}</b>{nameOf(f.member)}</span>
              </li>
            ))}
          </ol>
        ) : (
          <div className="cs-podio">{g.map((m, i) => <span key={m} className="cs-m" style={{ animationDelay: `${150 + i * 70}ms` }}><Cara id={m} size={82} /><i className="hd cs-mas3">+3</i>{nameOf(m)} · {filas.find((f) => f.member === m)?.total}</span>)}</div>
        )}
        {abajo.length > 0 && <ol className="rd-resto">{abajo.map((f) => <li key={f.member}><b>{f.puesto}</b><Cara id={f.member} size={28} /><span>{nameOf(f.member)}</span><b className="hd">{f.total}</b></li>)}</ol>}
      </main>
      <footer className="rd-pie"><div className="rd-dos">
        <button type="button" className="btn btn-gh" onClick={salir}>Salir</button>
        <button type="button" className="btn btn-y" onClick={revancha}><RotateCcw aria-hidden="true" />Revancha</button>
      </div></footer>
    </>
  );
}
