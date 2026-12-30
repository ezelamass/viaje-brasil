// Código secreto. Se juega en la mesa: la pista se dice en voz alta y el equipo discute. El celular pone el
// tablero (igual para todos) y, solo en el del líder, el mapa. Las reglas y el mapa viven en db/viaje-codigo.sql.
import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, Bomb, Check, ChevronLeft, Dices, EyeOff, Hand, LockOpen, Map as MapIcon, Megaphone, Minus, Palette, Play, Plus, RotateCcw, Shuffle, Sun, TreePalm, Type, User, Users, Waves, WifiOff, X, type LucideIcon } from "lucide-react";
import Tutorial from "../components/Tutorial";
import Dibujo from "../components/Dibujo";
import { Capa } from "../components/Visor";
import { Atras, ErrorState, Face, Sheet, uid } from "../components/ui";
import { pedirMapa, useCodigo, useJugar } from "../data/hooks";
import { TEMAS, type Tema } from "../data/codigo";
import { DIBUJOS } from "../data/dibujos";
import { MEMBER_IDS, nameOf, team, teamCls, teamOf } from "../data/roster";
import type { TeamId } from "../data/types";
import { useAtras } from "../lib/atras";
import { ajustar, celu, deTema, elegirCartas, errorCodigo, ladoDe, masSenalada, mezclar, MIN_JUGADORES, otro, partir, pasar, pistaMala, rotar, sortearLideres, type Color, type Equipos, type Lado, type Modo, type Partida } from "../lib/codigo";
import { celebrate } from "../lib/confetti";
import { haptic } from "../lib/motion";
import { useApp } from "../state";

const SIMBOLO: Record<TeamId, LucideIcon> = { azul: Waves, verde: TreePalm, amarillo: Sun };
const cls = (p: Pick<Partida, "colores">, c: Color) => (c === "n" ? "c-n" : c === "x" ? "c-x" : teamCls(p.colores[c]));
const icono = (p: Pick<Partida, "colores">, c: Color): LucideIcon => (c === "n" ? User : c === "x" ? Bomb : SIMBOLO[p.colores[c]]);
const nombreDe = (p: Pick<Partida, "colores">, l: Lado) => team(p.colores[l])!.name;
const largo = (t: string) => (t.length > 7 ? "larga" : "");

function Cara({ id, size, corona, className = "" }: { id: string; size: number; corona?: boolean; className?: string }) {
  return (
    <span className={`cs-cara ${className}`} style={{ width: size, height: size }}>
      {corona && <Dibujo n="crown" size={Math.max(20, size * 0.44)} className="cs-corona" />}
      <span className="cs-cara-i"><Face id={id} /></span>
    </span>
  );
}

/** La pantalla no se apaga mientras se discute. */
function useDespierta() {
  useEffect(() => {
    let l: WakeLockSentinel | null = null;
    let vivo = true;
    const pedir = () => {
      if (!document.hidden) navigator.wakeLock?.request("screen").then((x) => (vivo ? (l = x) : void x.release()), () => {});
    };
    pedir();
    document.addEventListener("visibilitychange", pedir);
    return () => {
      vivo = false;
      document.removeEventListener("visibilitychange", pedir);
      void l?.release().catch(() => {});
    };
  }, []);
}

/** Hace rato que no llega nada: los reintentos tardan en rendirse, y mientras tanto se jugaría con un tablero viejo. */
function useAtrasado(ultimo: number) {
  const [si, setSi] = useState(false);
  useEffect(() => {
    const mirar = () => setSi(!document.hidden && Date.now() - ultimo > 7000);
    mirar();
    const t = window.setInterval(mirar, 1000);
    return () => window.clearInterval(t);
  }, [ultimo]);
  return si;
}

const VISTO = "viaje.cs.visto";

export default function Codigo({ back }: { back: () => void }) {
  useAtras(back);
  useDespierta();
  const { me, online } = useApp();
  const q = useCodigo(2000);
  const p = q.data;
  const atrasado = useAtrasado(q.dataUpdatedAt);
  // La terminada se sigue viendo hasta que cada uno la cierra.
  const [visto, setVisto] = useState(() => sessionStorage.getItem(VISTO));
  const [revancha, setRevancha] = useState<Partida | null>(null);
  const cerrar = (x: Partida) => {
    sessionStorage.setItem(VISTO, x.id);
    setVisto(x.id);
  };
  const activa = p && p.estado !== "cancelada" && !(p.estado === "fin" && p.id === visto) ? p : null;
  // Alguien ya armó otra: la revancha a medio armar en este celular no va más.
  useEffect(() => {
    if (revancha && p && p.id !== revancha.id && p.estado !== "fin") setRevancha(null);
  }, [p, revancha]);

  let que: ReactNode;
  if (q.data === undefined)
    que = (
      <>
        <Tope k="Cada uno con su celu" t="Código secreto" back={back} />
        {!online || q.fetchStatus === "paused" ? (
          <div className="cs-b cs-centro"><WifiOff size={56} aria-hidden="true" /><h2 className="hd cs-gigante">Sin señal</h2><p style={{ margin: 0 }}>Este juego necesita conexión: es lo que mantiene el mapa en secreto. Mientras, Bomba, Adiviná y Trivia andan igual.</p><button type="button" className="btn" onClick={() => void q.refetch()}><RotateCcw aria-hidden="true" />Reintentar</button></div>
        ) : q.isError ? <div className="cs-b"><ErrorState retry={() => void q.refetch()} /></div> : <div className="cs-b cs-centro"><span className="hv-carga" role="status" aria-label="Cargando" /></div>}
      </>
    );
  else if (!activa || revancha) que = <Armar me={me!} previa={revancha} back={revancha ? () => setRevancha(null) : back} creada={() => setRevancha(null)} />;
  else que = <Mesa key={activa.id} p={activa} me={me!} back={back} salir={() => { cerrar(activa); back(); }} revancha={() => setRevancha(activa)} sinSenal={!online || atrasado} />;

  return (
    <Capa>
      <div className="cs" data-tema={activa && !revancha ? activa.tema : undefined} data-ocupada role="dialog" aria-modal="true" aria-label="Código secreto">
        {que}
      </div>
    </Capa>
  );
}

function Tope({ k, t, back, children }: { k: string; t: string; back: () => void; children?: ReactNode }) {
  return (
    <header className="hdr">
      <div className="row" style={{ gap: 12, minWidth: 0 }}>
        <button className="back" type="button" onClick={back} aria-label="Volver"><ChevronLeft /></button>
        <div style={{ minWidth: 0 }}>
          <div className="kick">{k}</div>
          <h1 className="hd ttl">{t}</h1>
        </div>
      </div>
      {children}
    </header>
  );
}

// ---------- Armar ----------

type Reparto = "mezcla" | "partir" | "mano";
type Plan = { equipos: Equipos; lideres: Record<Lado, string>; colores: Record<Lado, TeamId> };
const MEZCLA: Record<Lado, TeamId> = { a: "azul", b: "amarillo" };

function repartir(r: Reparto, jugadores: string[], cual: TeamId): Plan {
  const x = r === "partir" ? partir(jugadores, cual, teamOf) : { equipos: mezclar(jugadores), colores: MEZCLA };
  return { ...x, lideres: sortearLideres(x.equipos) };
}
/** Partir uno necesita que los otros dos equipos tengan con qué. */
const sirve = (x: Pick<Plan, "equipos">) => x.equipos.a.length >= 2 && x.equipos.b.length >= 2;

function Armar({ me, previa, back, creada }: { me: string; previa: Partida | null; back: () => void; creada: () => void }) {
  const { showToast } = useApp();
  const jugar = useJugar();
  const [modo, setModo] = useState<Modo>(previa?.modo ?? "palabras");
  const [tema, setTema] = useState<Tema>(previa?.tema ?? "clasica");
  const [reparto, setReparto] = useState<Reparto>(previa ? "mano" : "mezcla");
  const [cual, setCual] = useState<TeamId>("verde");
  const [jugadores, setJugadores] = useState<string[]>(previa ? [...previa.equipos.a, ...previa.equipos.b] : [...MEMBER_IDS]);
  const [plan, setPlan] = useState<Plan>(() => (previa ? { equipos: previa.equipos, colores: previa.colores, lideres: rotar(previa.equipos, previa.lideres) } : repartir("mezcla", MEMBER_IDS, "verde")));
  const [paso, setPaso] = useState<"armar" | "equipos">(previa ? "equipos" : "armar");
  const [hoja, setHoja] = useState<"modo" | "tema" | "equipos" | null>(null);
  const [vez, setVez] = useState(0);
  // Fijos hasta que salga bien: reintentar con mala señal no arma dos partidas.
  const intento = useRef<{ id: string; cartas: string[]; para: string } | null>(null);

  const mezclarDeNuevo = (r = reparto, j = jugadores, c = cual) => {
    haptic([8, 30, 8]);
    setVez((n) => n + 1);
    setPlan(r === "mano" ? { ...repartir("mezcla", j, c) } : repartir(r, j, c));
  };
  const crear = async (forzar = false) => {
    const para = `${modo}/${tema}`;
    if (intento.current?.para !== para) intento.current = { id: uid(), cartas: elegirCartas(modo, tema), para };
    try {
      await jugar.mutateAsync({ f: "crear", p_id: intento.current.id, p_member: me, p_modo: modo, p_tema: tema, p_cartas: intento.current.cartas, p_equipos: plan.equipos, p_lideres: plan.lideres, p_colores: plan.colores, p_forzar: forzar });
      creada();
    } catch (e) {
      showToast(errorCodigo(e));
      if (String(e).includes("en_curso")) creada();
    }
  };
  const mt = TEMAS.find((t) => t.id === tema)!;

  if (paso === "equipos")
    return (
      <Frente plan={plan} vez={vez} back={previa ? back : () => setPaso("armar")}>
        <Atras close={previa ? back : () => setPaso("armar")} />
        <button type="button" className="btn btn-gh cs-medio" onClick={() => mezclarDeNuevo()}><Dices aria-hidden="true" />Mezclar de nuevo</button>
        <div className="cs-pie">
          <button type="button" className="btn" disabled={jugar.isPending} onClick={() => void crear()}><Check aria-hidden="true" />{jugar.isPending ? "Repartiendo…" : "Están bien"}</button>
        </div>
      </Frente>
    );

  return (
    <>
      <Tope k={`Ya la armamos · ${jugadores.length} juegan`} t="Código secreto" back={back} />
      <main className="cs-b">
        <div className="cs-duo">
          {(["a", "b"] as Lado[]).map((l) => (
            <section key={l} className={`cs-eq ${teamCls(plan.colores[l])}`} aria-label={`Equipo ${team(plan.colores[l])!.name}`}>
              {plan.equipos[l].map((m, i) => (
                <span key={`${m}${vez}`} className="cs-m" style={{ animationDelay: `${i * 35 + (l === "b" ? 90 : 0)}ms` }}>
                  <Cara id={m} size={54} corona={plan.lideres[l] === m} />
                  {nameOf(m)}
                </span>
              ))}
            </section>
          ))}
          <button type="button" className="btn btn-y cs-mezcla" onClick={() => mezclarDeNuevo()}><Shuffle aria-hidden="true" />Mezclar</button>
        </div>
        <div className="cs-tres">
          <button type="button" className="card" onClick={() => setHoja("modo")}><Type aria-hidden="true" />{modo === "palabras" ? "Palabras" : "Dibujos"}</button>
          <button type="button" className="card" onClick={() => setHoja("tema")}><Palette aria-hidden="true" />{mt.name}</button>
          <button type="button" className="card" onClick={() => setHoja("equipos")}><Users aria-hidden="true" />{{ mezcla: "Mezclados", partir: "Parten uno", mano: "A mano" }[reparto]}</button>
        </div>
        <Tutorial className="cs-abajo" />
        <button type="button" className="btn" onClick={() => setPaso("equipos")}><Play aria-hidden="true" />Arrancar</button>
      </main>
      {hoja === "modo" && (
        <Sheet label="Con qué se juega" onClose={() => setHoja(null)}>
          <h2 className="hd cs-h">¿Palabras o dibujos?</h2>
          <div className="cs-dos">
            {(["palabras", "dibujos"] as Modo[]).map((x) => (
              <button key={x} type="button" className="card cs-op" aria-pressed={modo === x} onClick={() => { setModo(x); setHoja(null); }}>
                <span className="cs-muestra" aria-hidden="true">{x === "palabras" ? ["Mar", "Rey", "Sol"].map((w) => <i key={w}>{w}</i>) : ["octopus", "crown", "rocket"].map((w) => <i key={w}><Dibujo n={w} size={28} /></i>)}</span>
                <b>{x === "palabras" ? "Palabras" : "Dibujos"}</b>
                <span className="mut">{x === "palabras" ? "25 cartas" : "20 cartas"}</span>
              </button>
            ))}
          </div>
        </Sheet>
      )}
      {hoja === "tema" && (
        <Sheet label="Temática" onClose={() => setHoja(null)}>
          <h2 className="hd cs-h">Temática</h2>
          <div className="cs-dos">
            {TEMAS.map((t) => (
              <button key={t.id} type="button" className={`card cs-op tm-${t.id}`} aria-pressed={tema === t.id} onClick={() => { setTema(t.id); setHoja(null); }}>
                <Dibujo n={t.dibujo} size={48} />
                <b>{t.name}</b>
              </button>
            ))}
          </div>
          <span className="mut" style={{ fontSize: 13.5 }}>Cambia el aspecto y unas pocas cartas. Se puede jugar sin conocer la película.</span>
        </Sheet>
      )}
      {hoja === "equipos" && (
        <HojaEquipos
          {...{ reparto, cual, jugadores, plan }}
          onReparto={(r, c = cual) => { setReparto(r); setCual(c); if (r !== "mano") mezclarDeNuevo(r, jugadores, c); }}
          onJugadores={(j) => { setJugadores(j); if (reparto === "mano") setPlan({ ...plan, ...ajustar(plan.equipos, plan.lideres, j) }); else mezclarDeNuevo(reparto, j); }}
          onPlan={setPlan}
          onClose={() => { if (!sirve(plan)) { setReparto("mezcla"); mezclarDeNuevo("mezcla", jugadores.length >= MIN_JUGADORES ? jugadores : [...MEMBER_IDS]); if (jugadores.length < MIN_JUGADORES) setJugadores([...MEMBER_IDS]); showToast("Quedaban equipos de menos de 2: los mezclamos"); } setHoja(null); }}
        />
      )}
    </>
  );
}

function HojaEquipos({ reparto, cual, jugadores, plan, onReparto, onJugadores, onPlan, onClose }: { reparto: Reparto; cual: TeamId; jugadores: string[]; plan: Plan; onReparto: (r: Reparto, c?: TeamId) => void; onJugadores: (j: string[]) => void; onPlan: (p: Plan) => void; onClose: () => void }) {
  return (
    <Sheet label="Equipos" onClose={onClose}>
      <h2 className="hd cs-h">Equipos</h2>
      <div className="cs-seg" role="group" aria-label="Cómo se arman">
        {(["mezcla", "partir", "mano"] as Reparto[]).map((r) => (
          <button key={r} type="button" aria-pressed={reparto === r} onClick={() => onReparto(r)}>{{ mezcla: "Mezclar todos", partir: "Partir uno", mano: "A mano" }[r]}</button>
        ))}
      </div>
      {reparto === "partir" && (
        <>
          <span className="label">¿Cuál se parte?</span>
          <div className="cs-tres">
            {(["azul", "verde", "amarillo"] as TeamId[]).map((t) => (
              <button key={t} type="button" className={`cs-cual ${teamCls(t)}`} aria-pressed={cual === t} onClick={() => onReparto("partir", t)}>{team(t)!.name}</button>
            ))}
          </div>
        </>
      )}
      {reparto === "mano" && (
        <>
          <span className="mut" style={{ fontSize: 13.5 }}>Tocá a alguien para cambiarlo de lado, o la corona para que lidere.</span>
          <div className="cs-dos" style={{ alignItems: "start" }}>
            {(["a", "b"] as Lado[]).map((l) => (
              <div key={l} className={`cs-lista ${teamCls(plan.colores[l])}`}>
                <b className="hd">{team(plan.colores[l])!.name}</b>
                {plan.equipos[l].map((m) => (
                  <span key={m} className="cs-fila">
                    <button type="button" onClick={() => { haptic(); onPlan({ ...plan, ...pasar(plan.equipos, plan.lideres, m) }); }} aria-label={`Pasar a ${nameOf(m)} al ${team(plan.colores[otro(l)])!.name}`}><Cara id={m} size={36} />{nameOf(m)}</button>
                    <button type="button" className={plan.lideres[l] === m ? "" : "no"} aria-pressed={plan.lideres[l] === m} aria-label={`${nameOf(m)} lidera`} onClick={() => onPlan({ ...plan, lideres: { ...plan.lideres, [l]: m } })}><Dibujo n="crown" size={22} /></button>
                  </span>
                ))}
              </div>
            ))}
          </div>
        </>
      )}
      <span className="label">Juegan {jugadores.length}</span>
      <div className="who">
        {MEMBER_IDS.map((m) => {
          const si = jugadores.includes(m);
          return (
            <button key={m} type="button" aria-pressed={si} disabled={si && jugadores.length <= MIN_JUGADORES} onClick={() => onJugadores(si ? jugadores.filter((x) => x !== m) : [...jugadores, m])}>
              <span className={`chip s ${teamCls(teamOf(m))} ${si ? "" : "off"}`}><Face id={m} /></span>
              <span>{nameOf(m)}</span>
            </button>
          );
        })}
      </div>
      <button type="button" className="btn" onClick={onClose}><Check aria-hidden="true" />Listo</button>
    </Sheet>
  );
}

/** Los dos equipos cara a cara, con el líder al frente. */
function Frente({ plan, vez, back, children }: { plan: Plan; vez: number; back: () => void; children: ReactNode }) {
  const lado = (l: Lado) => {
    const resto = plan.equipos[l].filter((m) => m !== plan.lideres[l]);
    const lider = (
      <div className="cs-lider" key={`l${vez}`}>
        <Cara id={plan.lideres[l]} size={92} corona />
        <span><b className="hd">{nameOf(plan.lideres[l])}</b><small>Líder</small></span>
      </div>
    );
    const fila = (
      <div className="cs-resto" key={`r${vez}`}>
        {resto.map((m, i) => <span key={m} className="cs-m" style={{ animationDelay: `${120 + i * 45}ms` }}><Cara id={m} size={resto.length > 5 ? 46 : 56} />{nameOf(m)}</span>)}
      </div>
    );
    return <section className={`cs-medialuna ${l} ${teamCls(plan.colores[l])}`} aria-label={`Equipo ${team(plan.colores[l])!.name}`}>{l === "a" ? <>{lider}{fila}</> : <>{fila}{lider}</>}</section>;
  };
  return (
    <div className="cs-frente">
      <button className="back cs-volver" type="button" onClick={back} aria-label="Volver"><ChevronLeft /></button>
      {lado("a")}
      {lado("b")}
      {children}
    </div>
  );
}

// ---------- La partida ----------

function Mesa({ p, me, back, salir, revancha, sinSenal }: { p: Partida; me: string; back: () => void; salir: () => void; revancha: () => void; sinSenal: boolean }) {
  const { showToast } = useApp();
  const jugar = useJugar();
  const mio = ladoDe(p, me);
  const lidero: Lado | null = p.lideres.a === me ? "a" : p.lideres.b === me ? "b" : null;
  // undefined: no se pidió. null: está en otro celular.
  const [mapa, setMapa] = useState<Color[] | null | undefined>(undefined);
  const [pidiendo, setPidiendo] = useState(false);
  const [menu, setMenu] = useState(false);
  const hacer = async (f: Parameters<typeof jugar.mutateAsync>[0]["f"], a: Record<string, unknown> = {}) => {
    try {
      await jugar.mutateAsync({ f, p_id: p.id, p_member: me, ...a });
      return true;
    } catch (e) {
      showToast(errorCodigo(e));
      return false;
    }
  };
  const abrirMapa = async () => {
    setPidiendo(true);
    try {
      const r = await pedirMapa(p.id, me);
      setMapa(r.ok && r.mapa ? r.mapa : null);
    } catch (e) {
      showToast(errorCodigo(e));
    }
    setPidiendo(false);
  };
  // Entrar es estar: así el resto ve quién falta.
  const estoy = p.presentes.includes(me);
  useEffect(() => {
    if (!mio || estoy || p.estado === "fin") return;
    const entrar = () => void jugar.mutateAsync({ f: "presente", p_id: p.id, p_member: me }).catch(() => {});
    entrar();
    const t = window.setInterval(entrar, 5000); // con mala señal, hasta que el resto lo vea
    return () => window.clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.id, estoy, mio]);
  // Este celular ya lo había abierto y se recargó: lo recupera solo.
  const suyo = lidero && p.mapas[lidero];
  useEffect(() => {
    if (suyo && mapa === undefined && p.estado !== "fin" && localStorage.getItem(`viaje.cs.${p.id}`)) void abrirMapa();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [suyo, p.id]);
  useEffect(() => {
    if (mapa) localStorage.setItem(`viaje.cs.${p.id}`, "1");
  }, [mapa, p.id]);

  // La carta que se acaba de dar vuelta, a pantalla completa, en todos los celulares a la vez.
  const [vuelta, setVuelta] = useState<Partida["ultima"]>(null);
  const vista = useRef(p.ultima?.v ?? 0);
  useEffect(() => {
    const u = p.ultima;
    if (!u || u.v <= vista.current) return;
    vista.current = u.v;
    setVuelta(u);
    if (u.color === u.lado) celebrate(undefined, 24);
    else haptic(u.color === "x" ? [60, 40, 120] : 40);
    const t = window.setTimeout(() => setVuelta(null), 2600);
    return () => window.clearTimeout(t);
  }, [p.ultima]);

  let que: ReactNode;
  if (vuelta) que = <Vuelta p={p} u={vuelta} mio={mio} cerrar={() => setVuelta(null)} />;
  else if (p.estado === "fin") que = <Final p={p} salir={salir} revancha={revancha} />;
  else if (lidero && mapa === null) que = <Ajeno me={me} back={() => setMapa(undefined)} />;
  else if (lidero && !mapa) que = <SosLider p={p} lado={lidero} me={me} abierto={!!p.mapas[lidero]} busy={pidiendo} abrir={() => void abrirMapa()} back={back} />;
  else if (p.estado === "sala") que = <Sala p={p} juega={!!mio} creo={p.creada_por === me} busy={jugar.isPending} empezar={() => void hacer("empezar")} menu={() => setMenu(true)} back={back} />;
  else que = <Tablero p={p} me={me} mio={mio} mapa={lidero && mapa ? mapa : null} busy={jugar.isPending} hacer={hacer} menu={() => setMenu(true)} back={back} />;

  return (
    <>
      {sinSenal && <div className="cs-sin" role="status"><WifiOff size={18} aria-hidden="true" />Sin señal. Sigan con el celu de otro y al volver te ponés al día.</div>}
      {que}
      {menu && (
        <Sheet label="Partida" onClose={() => setMenu(false)}>
          <h2 className="hd cs-h">¿Terminar la partida?</h2>
          <span className="mut">Se cierra para los {p.equipos.a.length + p.equipos.b.length} y nadie suma puntos.</span>
          <button type="button" className="btn cs-rojo" disabled={jugar.isPending} onClick={() => void hacer("terminar").then((ok) => ok && setMenu(false))}><X aria-hidden="true" />Terminar para todos</button>
          <button type="button" className="btn btn-gh" onClick={() => setMenu(false)}>Seguir jugando</button>
        </Sheet>
      )}
    </>
  );
}

function SosLider({ p, lado, me, abierto, busy, abrir, back }: { p: Partida; lado: Lado; me: string; abierto: boolean; busy: boolean; abrir: () => void; back: () => void }) {
  return (
    <div className={`cs-b cs-centro cs-lleno ${teamCls(p.colores[lado])}`}>
      <button className="back cs-volver" type="button" onClick={back} aria-label="Volver"><ChevronLeft /></button>
      <span className="cs-rebota"><Cara id={me} size={128} corona /></span>
      <h1 className="hd cs-gigante">Sos líder del {nombreDe(p, lado)}</h1>
      <span className="cs-borroso" aria-hidden="true"><Mapita /></span>
      <p className="cs-abajo">{abierto ? "Este mapa ya se abrió. Si fue en este celu, tocá para verlo." : "Se abre solo en este celu, y el grupo ve quién lo abrió."}</p>
      <button type="button" className="btn btn-y" disabled={busy} onClick={abrir}><LockOpen aria-hidden="true" />{busy ? "Abriendo…" : "Abrir mi mapa"}</button>
    </div>
  );
}

function Ajeno({ me, back }: { me: string; back: () => void }) {
  return (
    <div className="cs-b cs-centro">
      <span className="cs-rebota"><Dibujo n="eyes" size={118} /></span>
      <h1 className="hd cs-gigante">Ese mapa ya tiene dueño</h1>
      <div className="card row" style={{ gap: 12 }}>
        <Cara id={me} size={48} />
        <span style={{ flex: 1, textAlign: "left" }}><b>Se abrió en otro celu de {nameOf(me)}</b><br /><span className="mut">Le mandamos un aviso. Si algo no cierra, terminen y armen otra.</span></span>
      </div>
      <button type="button" className="btn btn-gh" onClick={back}><ArrowLeft aria-hidden="true" />Volver</button>
    </div>
  );
}

const hora = (iso: string) => new Intl.DateTimeFormat("es-AR", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso));

function Sala({ p, juega, creo, busy, empezar, menu, back }: { p: Partida; juega: boolean; creo: boolean; busy: boolean; empezar: () => void; menu: () => void; back: () => void }) {
  const falta = (["a", "b"] as Lado[]).filter((l) => !p.mapas[l]);
  const todos = [...p.equipos.a, ...p.equipos.b];
  return (
    <>
      <Tope k={`${p.presentes.length} de ${todos.length} entraron`} t="Listos para jugar" back={back}>{(juega || creo) && <button type="button" className="cs-x" onClick={menu} aria-label="Terminar la partida"><X aria-hidden="true" /></button>}</Tope>
      <main className="cs-b">
        <div className="cs-sala">
          {todos.map((m) => {
            const si = p.presentes.includes(m);
            const l = ladoDe(p, m)!;
            return (
              <span key={m} className={`cs-m ${si ? "" : "falta"}`}>
                <Cara id={m} size={62} corona={p.lideres[l] === m} />
                {si && <i className="cs-ok" aria-label="Entró"><Check size={14} strokeWidth={3.5} aria-hidden="true" /></i>}
                <span className={`cs-nom ${teamCls(p.colores[l])}`}>{nameOf(m)}</span>
              </span>
            );
          })}
        </div>
        {(["a", "b"] as Lado[]).map((l) => (
          <div key={l} className="card row cs-abrio" style={p.mapas[l] ? undefined : { opacity: 0.6 }}>
            <Cara id={p.lideres[l]} size={40} />
            <b style={{ flex: 1 }}>{p.mapas[l] ? `${nameOf(p.lideres[l])} abrió el mapa` : `Falta que ${nameOf(p.lideres[l])} abra el mapa`}</b>
            {p.mapas[l] && <span className="mut">{hora(p.mapas[l]!)}</span>}
          </div>
        ))}
        {juega && <button type="button" className="btn cs-abajo" disabled={busy || falta.length > 0} onClick={empezar}><Play aria-hidden="true" />{falta.length ? "Faltan los mapas" : p.presentes.length < todos.length ? `Empezar con ${p.presentes.length}` : "Empezar"}</button>}
      </main>
    </>
  );
}

function Marcador({ p }: { p: Partida }) {
  return (
    <div className="cs-marca">
      {(["a", "b"] as Lado[]).map((l) => (
        <div key={l} className={`${teamCls(p.colores[l])} ${p.turno === l ? "turno" : ""}`} aria-label={`${nombreDe(p, l)}: le faltan ${p.faltan[l]}${p.turno === l ? ", es su turno" : ""}`}>
          <Cara id={p.lideres[l]} size={34} />
          <span>{nombreDe(p, l)}</span>
          <b className="hd" key={p.faltan[l]}>{p.faltan[l]}</b>
        </div>
      ))}
    </div>
  );
}

function Pista({ p }: { p: Partida }) {
  const quien = nameOf(p.lideres[p.turno]);
  if (!p.pista) return <div className="card cs-pista vacia"><span className="hd">{quien} piensa la pista</span><span className="cs-puntos" aria-hidden="true"><i /><i /><i /></span></div>;
  return (
    <div className="card cs-pista" key={p.pista} role="status">
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="label">Pista de {quien}</div>
        <div className="hd cs-pal">{p.pista}</div>
      </div>
      <b className="hd cs-num">{p.pista_n}</b>
      <div className="cs-tiros">
        <span aria-hidden="true">{Array.from({ length: p.tiros + p.quedan_tiros }, (_, i) => <i key={i} className={i < p.tiros ? "si" : ""} />)}</span>
        <small>{p.quedan_tiros === 1 ? "Queda 1" : `Quedan ${p.quedan_tiros}`}</small>
      </div>
    </div>
  );
}

function Tablero({ p, me, mio, mapa, busy, hacer, menu, back }: { p: Partida; me: string; mio: Lado | null; mapa: Color[] | null; busy: boolean; hacer: (f: "pista" | "senalar" | "abrir" | "pasar", a?: Record<string, unknown>) => Promise<boolean>; menu: () => void; back: () => void }) {
  const lidera = !!mapa;
  const [fijo, setFijo] = useState(false);
  const [apretado, setApretado] = useState(false);
  const ve = lidera && (fijo || apretado);
  const miTurno = mio === p.turno;
  const puede = miTurno && !lidera && p.lideres[p.turno] !== me && !!p.pista;

  // El mapa abierto se tapa solo: al dejar el celular, al cambiar el turno o al rato de no tocarlo.
  const toque = useRef(Date.now());
  const tocar = () => (toque.current = Date.now());
  // Vive acá y no en el formulario: taparse el mapa no puede borrar la pista a medio escribir.
  const [borrador, setBorrador] = useState({ t: "", n: 1 });
  useEffect(() => {
    if (!fijo) return;
    toque.current = Date.now();
    const tapar = () => document.hidden && setFijo(false);
    const t = window.setInterval(() => Date.now() - toque.current > 45_000 && setFijo(false), 2000);
    document.addEventListener("visibilitychange", tapar);
    return () => {
      window.clearInterval(t);
      document.removeEventListener("visibilitychange", tapar);
    };
  }, [fijo]);
  useEffect(() => {
    setFijo(false);
    setBorrador({ t: "", n: 1 });
  }, [p.turno]);

  const senal = masSenalada(p.senas);
  const mia = p.senas[me];
  const elegida = mia ?? null;
  const porCarta = useMemo(() => {
    const m = new Map<number, string[]>();
    for (const [q, c] of Object.entries(p.senas)) m.set(c, [...(m.get(c) ?? []), q]);
    return m;
  }, [p.senas]);

  return (
    <div className="cs-juego" onPointerDown={tocar} onKeyDown={tocar} onInput={tocar}>
      {lidera ? (
        <div className="cs-solo">
          <EyeOff size={19} aria-hidden="true" />
          <span>{ve ? "Sos líder: nadie más ve esto" : "Mapa tapado"}</span>
          {fijo && <button type="button" onClick={() => setFijo(false)} aria-label="Tapar el mapa"><Hand size={18} aria-hidden="true" /></button>}
          <button type="button" onClick={menu} aria-label="Terminar la partida"><X size={18} aria-hidden="true" /></button>
        </div>
      ) : (
        <div className="cs-solo">
          <button type="button" onClick={back} aria-label="Salir del tablero"><ChevronLeft size={20} aria-hidden="true" /></button>
          <span>{mio ? `Jugás en el ${nombreDe(p, mio)}` : "Estás mirando"}</span>
          {mio && <button type="button" onClick={menu} aria-label="Terminar la partida"><X size={18} aria-hidden="true" /></button>}
        </div>
      )}
      <Marcador p={p} />
      {(!lidera || p.pista || !miTurno) && <Pista p={p} />}
      <Grilla p={p} mapa={ve ? mapa : null} senas={porCarta} mas={senal?.carta} mia={mia} tocar={puede ? (i) => void hacer("senalar", { p_carta: mia === i ? null : i }) : undefined} />
      <div className="cs-panel">
        {lidera ? (
          ve && fijo && miTurno && !p.pista ? (
            <DarPista p={p} busy={busy} v={borrador} onV={setBorrador} dar={(t, n) => hacer("pista", { p_token: celu(), p_pista: t, p_n: n }).then((ok) => { if (ok) setFijo(false); return ok; })} />
          ) : (
            <div className="row" style={{ gap: 10 }}>
              <button
                type="button"
                className="btn btn-dark cs-ver"
                aria-pressed={apretado}
                onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setApretado(true); }}
                onPointerUp={() => setApretado(false)}
                onPointerCancel={() => setApretado(false)}
                onContextMenu={(e) => e.preventDefault()}
                onKeyDown={(e) => (e.key === " " || e.key === "Enter") && setApretado(true)}
                onKeyUp={() => setApretado(false)}
                onBlur={() => setApretado(false)}
              >
                <Hand aria-hidden="true" />
                Mantené apretado para ver el mapa
              </button>
              <button type="button" className={`btn cs-fijar ${miTurno && !p.pista ? "" : "btn-gh"}`} onClick={() => setFijo(!fijo)}>{fijo ? <EyeOff aria-hidden="true" /> : miTurno && !p.pista ? <Megaphone aria-hidden="true" /> : <MapIcon aria-hidden="true" />}{fijo ? "Tapar" : miTurno && !p.pista ? "Dar pista" : "Abrir"}</button>
            </div>
          )
        ) : !miTurno ? (
          <div className={`cs-espera ${teamCls(p.colores[p.turno])}`}><Cara id={p.lideres[p.turno]} size={40} /><b>{mio ? `Juega el ${nombreDe(p, p.turno)}` : `Turno del ${nombreDe(p, p.turno)}`}</b></div>
        ) : !p.pista ? (
          <div className="cs-espera"><Cara id={p.lideres[p.turno]} size={40} /><b>Escuchen la pista de {nameOf(p.lideres[p.turno])}</b></div>
        ) : (
          <Confirmar p={p} carta={elegida} senal={senal} busy={busy} abrir={(i, v) => hacer("abrir", { p_carta: i, p_version: v })} pasarTurno={() => void hacer("pasar", { p_version: p.version })} />
        )}
      </div>
    </div>
  );
}

function Grilla({ p, mapa, senas, mas, mia, tocar, todo }: { todo?: boolean; p: Partida; mapa: Color[] | null; senas?: Map<number, string[]>; mas?: number; mia?: number; tocar?: (i: number) => void }) {
  const dib = p.modo === "dibujos";
  return (
    <div className={`cs-tb ${dib ? "dib" : ""} ${todo ? "todo" : ""}`} role="group" aria-label="Tablero">
      {p.cartas.map((c, i) => {
        const ab = p.abiertas[i];
        const col = ab ?? mapa?.[i];
        const I = col && icono(p, col);
        const q = senas?.get(i);
        const t = dib ? undefined : deTema(p.tema, c);
        const nombre = dib ? DIBUJOS[c] : c;
        const que = col ? (col === "n" ? "del pueblo" : col === "x" ? "la prohibida" : `del ${nombreDe(p, col)}`) : "";
        return (
          <button
            key={i}
            type="button"
            className={`cs-c ${col ? cls(p, col) : ""} ${ab ? (mapa ? "ida" : "ab") : ""} ${!col && t !== undefined ? "tem" : ""} ${mas === i ? "mas" : ""}`}
            disabled={!!ab || !tocar}
            aria-pressed={tocar ? mia === i : undefined}
            aria-label={`${nombre}${ab ? `, abierta, ${que}` : que ? `, ${que}` : ""}${q ? `, la ${q.length === 1 ? "señala" : "señalan"} ${q.map(nameOf).join(", ")}` : ""}`}
            onClick={() => tocar?.(i)}
          >
            {I ? (ab && mapa ? <Check strokeWidth={2.6} aria-hidden="true" /> : <I strokeWidth={2.4} aria-hidden="true" />) : t && <Dibujo n={t} size={28} />}
            {dib ? (!ab || todo) && <Dibujo n={c} size="64%" className="cs-dib" /> : <span className={largo(c)}>{c}</span>}
            {q && <span className="cs-dedos">{q.slice(0, 4).map((m) => <span key={m}><Face id={m} /></span>)}</span>}
          </button>
        );
      })}
    </div>
  );
}

function DarPista({ p, busy, v, onV, dar }: { p: Partida; busy: boolean; v: { t: string; n: number }; onV: (v: { t: string; n: number }) => void; dar: (t: string, n: number) => Promise<boolean> }) {
  const { t, n } = v;
  const setT = (x: string) => onV({ t: x, n });
  const setN = (x: number) => onV({ t, n: x });
  const [err, setErr] = useState("");
  return (
    <form
      className="card cs-dar"
      onSubmit={(e) => {
        e.preventDefault();
        const m = pistaMala(p, t);
        setErr(m ?? "");
        if (!m && !busy) void dar(t.trim(), n);
      }}
    >
      {err && <span className="cs-err" role="alert">{err}</span>}
      <div className="row" style={{ gap: 8 }}>
        <input className="field" value={t} onChange={(e) => { setT(e.target.value); setErr(""); }} placeholder="Una palabra" aria-label="Tu pista" maxLength={24} autoComplete="off" autoCapitalize="sentences" enterKeyHint="done" />
        <div className="cs-paso" role="group" aria-label="Cuántas cartas">
          <button type="button" onClick={() => setN(Math.max(1, n - 1))} aria-label="Menos"><Minus size={20} aria-hidden="true" /></button>
          <b className="hd" aria-live="polite">{n}</b>
          <button type="button" onClick={() => setN(Math.min(9, n + 1))} aria-label="Más"><Plus size={20} aria-hidden="true" /></button>
        </div>
      </div>
      <button className="btn" disabled={busy}><Megaphone aria-hidden="true" />{busy ? "Un segundo…" : "Decila en voz alta y mandala"}</button>
    </form>
  );
}

const MANTENER = 850;
/** Señalar es gratis; dar vuelta pide mantener apretado, para que no salga sin querer. */
function Confirmar({ p, carta, senal, busy, abrir, pasarTurno }: { p: Partida; carta: number | null; senal: ReturnType<typeof masSenalada>; busy: boolean; abrir: (i: number, v: number) => Promise<boolean>; pasarTurno: () => void }) {
  const reloj = useRef(0);
  const [va, setVa] = useState(false);
  const soltar = () => {
    window.clearTimeout(reloj.current);
    setVa(false);
  };
  useEffect(() => soltar, [carta, p.version]);
  const equipo = p.equipos[p.turno].length - 1;
  const n = carta == null ? 0 : Object.values(p.senas).filter((x) => x === carta).length;
  const nombre = (i: number) => (p.modo === "dibujos" ? DIBUJOS[p.cartas[i]] : p.cartas[i]);
  const ya = () => {
    soltar();
    if (carta != null) void abrir(carta, p.version);
  };
  return (
    <div className="card cs-conf">
      <div className="row">
        <span style={{ flex: 1, minWidth: 0 }}>
          <b className="hd cs-cual-es">{carta == null ? (senal ? `Señalan ${nombre(senal.carta)}` : "Señalá una carta") : nombre(carta)}</b>
          <span className="mut">{carta == null ? "Discutan y toquen la que creen" : `${n} de ${equipo} la ${n === 1 ? "señala" : "señalan"}`}</span>
        </span>
        {p.tiros > 0 && <button type="button" className="pill" onClick={pasarTurno} disabled={busy}>Pasar el turno</button>}
      </div>
      <button
        type="button"
        className={`btn cs-hold ${va ? "va" : ""}`}
        style={{ ["--ms" as string]: `${MANTENER}ms` }}
        disabled={carta == null || busy}
        onPointerDown={(e) => {
          if (e.button) return;
          haptic(10);
          setVa(true);
          reloj.current = window.setTimeout(ya, MANTENER);
        }}
        onPointerUp={soltar}
        onPointerLeave={soltar}
        onPointerCancel={soltar}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => {
          if (e.repeat || (e.key !== "Enter" && e.key !== " ")) return;
          setVa(true);
          reloj.current = window.setTimeout(ya, MANTENER);
        }}
        onKeyUp={soltar}
      >
        <Hand aria-hidden="true" />
        {busy ? "Dando vuelta…" : "Mantené para darla vuelta"}
      </button>
    </div>
  );
}

function Vuelta({ p, u, mio, cerrar }: { p: Partida; u: NonNullable<Partida["ultima"]>; mio: Lado | null; cerrar: () => void }) {
  const I = icono(p, u.color);
  const bien = u.color === u.lado;
  const c = p.cartas[u.carta];
  const sig = otro(u.lado);
  const de = u.color === "a" || u.color === "b" ? nombreDe(p, u.color) : "";
  const titulo = u.color === "x" ? "¡La prohibida!" : u.color === "n" ? "No es de nadie" : bien ? (mio === u.lado ? "¡Es de ustedes!" : `¡Es del ${de}!`) : `Era del ${de}`;
  const abajo = p.estado === "fin" ? `Gana el ${nombreDe(p, p.ganador!)}` : u.sigue ? `Sigue el ${nombreDe(p, u.lado)}` : bien ? `Sin más tiros. Juega el ${nombreDe(p, sig)}` : `Ahora juega el ${nombreDe(p, sig)}`;
  return (
    <button type="button" className={`cs-vuelta ${u.color === "x" ? "mal" : bien ? "bien" : u.color === "n" ? "nada" : "otro"}`} onClick={cerrar} aria-label={`${p.modo === "dibujos" ? DIBUJOS[c] : c}. ${titulo}. ${abajo}. Tocá para seguir`}>
      <span className={`cs-carta ${cls(p, u.color)}`}>
        {u.color === "x" ? <Dibujo n="bomb" size={104} /> : <I size={92} strokeWidth={2} aria-hidden="true" />}
        {p.modo === "dibujos" ? <Dibujo n={c} size={64} /> : <b>{c}</b>}
      </span>
      <span className="hd cs-gigante" role="status">{titulo}</span>
      <span className="cs-luego">{abajo}</span>
    </button>
  );
}

function Final({ p, salir, revancha }: { p: Partida; salir: () => void; revancha: () => void }) {
  const [mapa, setMapa] = useState(false);
  const g = p.ganador!;
  const mal = p.motivo === "prohibida";
  useEffect(() => celebrate(undefined, 40), []);
  if (mapa)
    return (
      <>
        <Tope k={mal ? "Salió la prohibida" : "Se cayó la última carta"} t={`Ganó el ${nombreDe(p, g)}`} back={() => setMapa(false)} />
        <main className="cs-b"><Grilla p={{ ...p, abiertas: Object.fromEntries((p.mapa_final ?? []).map((c, i) => [i, c])) }} mapa={null} todo /></main>
        <Atras close={() => setMapa(false)} />
      </>
    );
  const negra = p.cartas[p.ultima?.carta ?? 0];
  return (
    <div className={`cs-b cs-centro cs-lleno cs-fin ${teamCls(p.colores[g])}`}>
      {mal ? <span className="cs-carta c-x chica"><Dibujo n="bomb" size={52} />{p.modo === "dibujos" ? <Dibujo n={negra} size={34} /> : <b>{negra}</b>}</span> : <span className="cs-rebota"><Dibujo n="trophy" size={88} /></span>}
      <h1 className="hd cs-gigante">Ganó el {nombreDe(p, g)}</h1>
      {mal && <p>El {nombreDe(p, otro(g))} tocó la prohibida</p>}
      <div className="cs-podio">
        {p.equipos[g].map((m, i) => (
          <span key={m} className="cs-m" style={{ animationDelay: `${150 + i * 70}ms` }}><Cara id={m} size={82} corona={p.lideres[g] === m} /><i className="hd cs-mas3">+3</i>{nameOf(m)}</span>
        ))}
      </div>
      <div className="cs-abajo col" style={{ gap: 12, width: "100%" }}>
        <button type="button" className="btn btn-y" onClick={revancha}><RotateCcw aria-hidden="true" />Revancha</button>
        <div className="row" style={{ gap: 12 }}>
          <button type="button" className="btn btn-gh" onClick={() => setMapa(true)}><MapIcon aria-hidden="true" />Ver el mapa</button>
          <button type="button" className="btn btn-gh" onClick={salir}>Salir</button>
        </div>
      </div>
    </div>
  );
}

const MUESTRA = "a.b.a.x.n.b..a..na.b..a.n".split("");
/** El mapa en chiquito, de adorno: en la tarjeta del juego y en la espera. No es el de ninguna partida. */
export function Mapita({ vivo }: { vivo?: boolean }) {
  return (
    <span className={`cs-mapita ${vivo ? "vivo" : ""}`} aria-hidden="true">
      {MUESTRA.map((c, i) => <Fragment key={i}><i className={{ a: "t-azul", b: "t-amar", n: "c-n", x: "c-x" }[c] ?? ""} style={{ animationDelay: `${((i * 7) % 25) * 0.28}s` }} /></Fragment>)}
    </span>
  );
}
