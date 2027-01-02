// Escribir en Unánimo y Tutti Frutti. La hoja vive en el celular y se manda sola a la base, que no se la muestra a
// nadie hasta que cierra la ronda.
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Check, ChevronLeft, CloudOff, Hand, PencilLine, Timer, X } from "lucide-react";
import { useGuardarHoja } from "../data/hooks";
import { nameOf } from "../data/roster";
import { haptic, reduced } from "../lib/motion";
import { mmss } from "../lib/games";
import { arranca, horaBase, letraQueGira, PALABRAS, type Ronda } from "../lib/rondas";
import { Cara } from "./Mesa";

export type Jugar = (f: "presente" | "consigna" | "escribir" | "cortar" | "leer" | "mano" | "turno" | "categoria" | "tachar" | "anotar" | "tabla" | "seguir" | "final" | "terminar", a?: Record<string, unknown>) => Promise<boolean>;

const PRE = "viaje.rd.hoja.";
type Borrador = { palabras: string[]; seq: number };
const clave = (p: Pick<Ronda, "juego" | "id" | "ronda">, me: string) => `${PRE}${p.juego}.${p.id}.${p.ronda}.${me}`;
function leerBorrador(k: string, n: number): Borrador {
  try {
    const v = JSON.parse(localStorage.getItem(k) ?? "") as Borrador;
    if (Array.isArray(v.palabras) && v.palabras.length === n) return v;
  } catch {
    /* no hay borrador */
  }
  return { palabras: Array.from({ length: n }, () => ""), seq: 0 };
}
/** Las hojas de partidas viejas de este juego no sirven más. Las del otro no se tocan: puede estar en curso. */
export function limpiarBorradores(p: Pick<Ronda, "juego" | "id">) {
  for (const k of Object.keys(localStorage)) if (k.startsWith(`${PRE}${p.juego}.`) && !k.startsWith(`${PRE}${p.juego}.${p.id}`)) localStorage.removeItem(k);
}

/** Cada tecla queda en el celular; a la base va al frenar un momento, de a un envío por vez y reintentando sin señal. */
function useHoja(p: Ronda, me: string) {
  const n = p.juego === "unanimo" ? PALABRAS : p.categorias.length;
  const k = clave(p, me);
  const guardar = useGuardarHoja(p.juego);
  const [palabras, setPalabras] = useState(() => leerBorrador(k, n).palabras);
  const hoja = useRef(leerBorrador(k, n));
  const listo = useRef(p.listos.includes(me));
  const mandado = useRef(hoja.current.palabras.some(Boolean) ? 0 : hoja.current.seq); // lo que había en el celular se manda de nuevo
  const yendo = useRef(false);
  const reloj = useRef(0);
  const ronda = useRef(p);
  ronda.current = p;
  const [estado, setEstado] = useState<"ok" | "pendiente" | "otro">("ok");

  // `ya`: la ronda se cierra y no se espera a un envío colgado. Si llegan desordenados, la base se queda con el último.
  const mandar = useCallback(async (ya = false): Promise<unknown> => {
    window.clearTimeout(reloj.current);
    if (yendo.current && !ya) return;
    yendo.current = true;
    const { seq, palabras: w } = hoja.current;
    let error: unknown;
    try {
      await guardar(ronda.current, me, seq, w, listo.current);
      mandado.current = Math.max(mandado.current, seq);
      setEstado("ok");
    } catch (e) {
      error = e;
      const m = String(e);
      if (m.includes("otro_celu")) setEstado("otro");
      else if (/cerrada|terminada|no_juega/.test(m)) mandado.current = seq;
      else setEstado("pendiente");
    }
    yendo.current = false;
    if (hoja.current.seq > seq) reloj.current = window.setTimeout(() => void mandar(), error ? 1500 : 250);
    return error;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me]);

  const escribir = (i: number, t: string) => {
    const w = hoja.current.palabras.map((x, j) => (j === i ? t : x));
    hoja.current = { palabras: w, seq: Math.max(hoja.current.seq + 1, Date.now()) };
    try {
      localStorage.setItem(k, JSON.stringify(hoja.current));
    } catch {
      /* celular lleno: queda en pantalla y en la base */
    }
    setPalabras(w);
    window.clearTimeout(reloj.current);
    reloj.current = window.setTimeout(() => void mandar(), 500);
  };
  const decirListo = async (si: boolean) => {
    // Si hay un envío en camino, se espera: lleva lo de antes.
    for (let i = 0; yendo.current && i < 60; i++) await new Promise((r) => window.setTimeout(r, 100));
    listo.current = si;
    hoja.current = { ...hoja.current, seq: Math.max(hoja.current.seq + 1, Date.now()) };
    const e = await mandar();
    if (e) listo.current = !si;
    return e;
  };
  useEffect(() => {
    const falta = () => hoja.current.seq > mandado.current;
    const t = window.setInterval(() => falta() && void mandar(), 2500);
    const ya = () => falta() && void mandar();
    if (falta()) void mandar();
    document.addEventListener("visibilitychange", ya);
    return () => {
      window.clearInterval(t);
      window.clearTimeout(reloj.current);
      document.removeEventListener("visibilitychange", ya);
      ya();
    };
  }, [mandar]);
  const falta = () => hoja.current.seq > mandado.current;
  return { palabras, escribir, mandar, falta, decirListo, estado, tomar: () => ({ p_seq: (hoja.current = { ...hoja.current, seq: hoja.current.seq + 1 }).seq, p_palabras: hoja.current.palabras }) };
}

/** Hora de la base, para contar igual en todos los celulares. */
function useHora(cada: number) {
  const [h, setH] = useState(horaBase);
  useEffect(() => {
    const t = window.setInterval(() => setH(horaBase()), cada);
    return () => window.clearInterval(t);
  }, [cada]);
  return h;
}

export default function Escribir({ p, me, token, busy, jugar, avisar, menu, back }: { p: Ronda; me: string; token: string; busy: boolean; jugar: Jugar; avisar: (e: unknown) => void; menu: () => void; back: () => void }) {
  const juega = p.jugadores.includes(me);
  const tutti = p.juego === "tutti";
  const hora = useHora(p.corta_at || (p.empieza_at && Date.parse(p.empieza_at) > horaBase()) ? 100 : 500);
  const gira = tutti && p.empieza_at ? Date.parse(p.empieza_at) - hora : 0;
  const queda = p.corta_at ? Date.parse(p.corta_at) - hora : null;
  const cerro = queda != null && queda <= 0;
  const apura = queda != null && queda <= 4000;
  const h = useHoja(p, me);
  const listo = p.listos.includes(me);
  const llenas = h.palabras.filter((x) => x.trim()).length;
  const faltan = h.palabras.length - llenas;
  const form = useRef<HTMLFormElement>(null);
  const [mandando, setMandando] = useState(false);
  const sinLimite = !tutti && !p.segundos;

  // Se acabó: la base espera 2 segundos a las hojas que faltan.
  useEffect(() => {
    if (!cerro || !juega) return;
    (document.activeElement as HTMLElement | null)?.blur?.();
    haptic([60, 40, 60]);
    void h.mandar(true);
    const t = window.setTimeout(() => h.falta() && void h.mandar(true), 900);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cerro, juega]);
  useEffect(() => {
    if (!apura) return;
    haptic([120, 60, 120]);
    if (juega && h.falta()) void h.mandar(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apura]);

  if (gira > 0 && p.consigna)
    return (
      <div className="cs-b cs-centro rd-ruleta" role="status" aria-label={gira <= 700 ? `Salió la ${p.consigna}` : "Girando la letra"}>
        <span className="hd rd-preletra">{gira <= 700 ? "¡Con la…" : "Sale la letra"}</span>
        <b className={`hd rd-letrota ${gira <= 700 ? "fija" : ""}`}>{reduced() ? p.consigna : letraQueGira(gira, p.consigna)}</b>
      </div>
    );

  const sigue = (e: KeyboardEvent<HTMLInputElement>, i: number) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const c = [...(form.current?.querySelectorAll<HTMLInputElement>("input") ?? [])];
    const prox = c.slice(i + 1).find((x) => !x.value.trim()) ?? c[i + 1];
    if (prox) prox.focus();
    else e.currentTarget.blur();
  };
  const cortar = () => void jugar("cortar", { p_token: token, p_completa: true, ...h.tomar() });
  const marcar = async (si: boolean) => {
    setMandando(true);
    const e = await h.decirListo(si);
    if (e) avisar(e);
    setMandando(false);
  };
  const cerrarIgual = () => void jugar("cortar", { p_token: token, p_completa: false, p_seq: 0, p_palabras: null });

  return (
    <>
      <header className={`rd-top ${apura && !cerro ? "apura" : ""}`}>
        <button type="button" onClick={back} aria-label="Salir"><ChevronLeft size={20} aria-hidden="true" /></button>
        {tutti ? <span className="rd-con"><small>Con la</small><b className="hd">{p.consigna}</b></span> : <span className="rd-cons">{p.consigna}</span>}
        {queda != null && <b className="hd rd-reloj" role="timer" aria-label="Tiempo que queda"><Timer size={17} aria-hidden="true" />{mmss(Math.max(0, Math.ceil(queda / 1000)))}</b>}
        <button type="button" onClick={menu} aria-label="Opciones de la partida"><X size={18} aria-hidden="true" /></button>
      </header>
      {apura && !cerro && (
        <div className="rd-stop" role="alert">
          <span className="hd">{p.corto ? (tutti ? "¡BASTA!" : "¡STOP!") : "¡Se cierra!"}</span>
          {p.corto && <><Cara id={p.corto} size={34} /><b>{p.corto === me ? "Lo cantaste vos" : nameOf(p.corto)}</b></>}
        </div>
      )}
      {cerro ? (
        <div className="cs-b cs-centro">
          <span className="cs-rebota rd-lapiz"><PencilLine size={64} aria-hidden="true" /></span>
          <h1 className="hd cs-gigante">¡Lápices arriba!</h1>
          <p className="mut" style={{ margin: 0, fontWeight: 700 }} role="status">Juntando las hojas…</p>
        </div>
      ) : !juega ? (
        <div className="cs-b cs-centro"><span className="cs-puntos" aria-hidden="true"><i /><i /><i /></span><h1 className="hd cs-gigante">Están escribiendo</h1><Caras p={p} /></div>
      ) : listo && sinLimite ? (
        <div className="cs-b cs-centro">
          <h1 className="hd cs-gigante">Hoja entregada</h1>
          <Caras p={p} />
          <p className="mut rd-chico">Cuando entreguen todos, se cierra sola.</p>
          <button type="button" className="btn btn-gh" disabled={mandando} onClick={() => void marcar(false)}><PencilLine aria-hidden="true" />Seguir escribiendo</button>
        </div>
      ) : (
        <form ref={form} className="cs-b rd-hoja" onSubmit={(e) => e.preventDefault()} autoComplete="off">
          {h.estado === "otro" && <div className="err" role="alert">Esta ronda la estás escribiendo en otro celu. Seguí en ese: lo de acá no cuenta.</div>}
          {h.palabras.map((t, i) => {
            const mal = tutti && t.trim() && p.consigna && !arranca(t, p.consigna);
            return (
              <label key={i} className={`rd-campo ${t.trim() ? "si" : ""}`}>
                <span className={tutti ? "cat" : "hd"}>{tutti ? p.categorias[i] : i + 1}</span>
                <input className="field" value={t} onChange={(e) => h.escribir(i, e.target.value)} onKeyDown={(e) => sigue(e, i)} placeholder={tutti ? `${p.consigna}…` : i ? "" : "Palabra o frase"} aria-label={tutti ? p.categorias[i] : `Palabra ${i + 1}`} maxLength={tutti ? 40 : 60} autoCapitalize={tutti ? "words" : "sentences"} autoCorrect="on" enterKeyHint={i === h.palabras.length - 1 ? "done" : "next"} />
                {mal && <small role="status">No arranca con {p.consigna}</small>}
              </label>
            );
          })}
        </form>
      )}
      {juega && !cerro && (
        <footer className="rd-pie">
          {h.estado === "pendiente" && <span className="rd-nube" role="status"><CloudOff size={16} aria-hidden="true" />Sin señal: queda en tu celu y se manda sola</span>}
          {sinLimite ? (
            listo ? <button type="button" className="btn btn-gh" disabled={busy} onClick={cerrarIgual}>Cerrar sin esperar</button>
            : <button type="button" className="btn" disabled={mandando || h.estado === "otro" || !llenas} onClick={() => void marcar(true)}><Check aria-hidden="true" />{mandando ? "Entregando…" : llenas === PALABRAS ? "Entregar" : llenas ? `Entregar con ${llenas}` : "Escribí al menos una"}</button>
          ) : (
            <button type="button" className="btn rd-basta" disabled={busy || faltan > 0 || apura || h.estado === "otro"} onClick={cortar}><Hand aria-hidden="true" />{faltan ? `Te ${faltan === 1 ? "falta 1" : `faltan ${faltan}`}` : tutti ? "¡Basta!" : "¡STOP!"}</button>
          )}
        </footer>
      )}
    </>
  );
}

/** Quién ya entregó y a quién se espera. */
function Caras({ p }: { p: Ronda }) {
  return (
    <div className="cs-sala rd-caras">
      {p.jugadores.map((m) => {
        const si = p.listos.includes(m);
        return (
          <span key={m} className={`cs-m ${si || p.juego === "tutti" || p.segundos ? "" : "falta"}`}>
            <Cara id={m} size={48} />
            {si && <i className="cs-ok" aria-label="Entregó"><Check size={14} strokeWidth={3.5} aria-hidden="true" /></i>}
            {nameOf(m)}
          </span>
        );
      })}
    </div>
  );
}
