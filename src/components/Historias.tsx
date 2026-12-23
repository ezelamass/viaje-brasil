import { useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { ArrowUpFromLine, Camera, Download, Plus, Reply, Send, Trash2, X } from "lucide-react";
import { errorText, useBorrarHistoria, useHistoriaOriginal, useHistorias, useImagen, usePrecarga, useSubirHistoria, useTrip } from "../data/hooks";
import { nameOf } from "../data/roster";
import type { Historia } from "../data/types";
import { useAtras } from "../lib/atras";
import { useVivo } from "../lib/vivo";
import { bajar } from "../lib/bajar";
import { fechaHora, hace, todayISO } from "../lib/days";
import { historiasDesde, isPrevia, startMs } from "../lib/previa";
import { estiloDe, arranque, grupos, guardarVistas, leerVistas, mover, type Grupo, type Estilo, type Pos, type Tam } from "../lib/historias";
import { haptic } from "../lib/motion";
import { compress } from "../lib/photo";
import { useApp } from "../state";
import { Escribir, TextoFijo, TextoMovible, type TextoRef } from "./TextoFoto";
import { Face, MemberChip, uid } from "./ui";
import { Capa } from "./Visor";

const DURA = 6000;
/** ¿Ya pasó ese momento? Cambia solo, sin recargar. */
function useYa(ms: number | null) {
  const [, tic] = useState(0);
  useEffect(() => {
    const falta = ms == null ? 0 : ms - Date.now();
    if (falta <= 0) return;
    // De a una hora como mucho: el celular dormido atrasa los relojes largos.
    const t = setInterval(() => tic((n) => n + 1), Math.min(falta + 50, 3_600_000));
    const v = () => !document.hidden && tic((n) => n + 1);
    document.addEventListener("visibilitychange", v);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", v);
    };
  });
  return ms != null && Date.now() >= ms;
}

/** Las historias aparecen solas 24 h antes del vuelo (la base rechaza las de antes) y quedan. */
export function useHistoriasAbiertas() {
  const t = useTrip().data;
  const ya = useYa(t ? historiasDesde(t.departs_at ? Date.parse(t.departs_at) : startMs(t.start_date)) : null);
  return ya || !isPrevia(todayISO(), t?.start_date);
}

/** Historia por publicar; `de` es la que se responde. */
type Nueva = { de?: Historia };

/** Tira de historias (24 h). En la previa todavía no se sabe quién sos: `pedir` lo pregunta antes de subir. */
export default function Historias({ inicio = null, pedir, listo }: { inicio?: Nueva | null; pedir?: (de?: Historia) => void; listo?: () => void }) {
  const { me, showToast } = useApp();
  const abiertas = useHistoriasAbiertas();
  const viaje = useTrip().data;
  // La tira está siempre; antes de tiempo dice cuándo abre (la base rechaza las historias de antes).
  const abre = viaje && fechaHora(new Date(historiasDesde(viaje.departs_at ? Date.parse(viaje.departs_at) : startMs(viaje.start_date))).toISOString()).toLowerCase().replace(", ", " a las ");
  const rows = useHistorias().data;
  const [vistas, setVistas] = useState(leerVistas);
  const [ver, setVer] = useState<{ gs: Grupo[]; g: number } | null>(null);
  const [nueva, setNueva] = useState<Nueva | null>(inicio);
  const all = useMemo(() => grupos(rows ?? [], vistas), [rows, vistas]);
  const mia = all.find((g) => g.member === me);
  const otros = all.filter((g) => g !== mia);
  // La primera de cada uno ya bajada: abrir es instantáneo.
  usePrecarga("historias", otros.filter((g) => g.nuevas).slice(0, 4).map((g) => g.items[arranque(g.items, vistas)]).filter((h) => h.con_foto).map((h) => h.id));

  const crear = () => (!abiertas ? showToast(abre ? `Las historias abren el ${abre}` : "Las historias todavía no abrieron") : me ? setNueva({}) : pedir?.());
  const marcar = (id: string) =>
    setVistas((s) => {
      if (s.has(id)) return s;
      const n = new Set(s).add(id);
      guardarVistas(n);
      return n;
    });

  return (
    <section className="hist" aria-label="Historias">
      <div className="hist-i">
        <button type="button" className={`hist-r ${mia ? (mia.nuevas ? "nueva" : "vista") : "vacia"}`} onClick={() => (mia ? setVer({ gs: [mia], g: 0 }) : crear())} aria-label={mia ? "Ver tu historia" : "Subir una historia"}>
          <span className="hist-f">{me ? <Face id={me} /> : <Camera size={26} aria-hidden="true" />}</span>
        </button>
        <button type="button" className="hist-mas" onClick={crear} aria-label="Sumar una historia">
          <Plus size={16} strokeWidth={3.5} aria-hidden="true" />
        </button>
        <span className="hist-n">Tu historia</span>
      </div>
      {otros.map((g, i) => (
        <div className="hist-i" key={g.member}>
          <button type="button" className={`hist-r ${g.nuevas ? "nueva" : "vista"}`} onClick={() => setVer({ gs: otros, g: i })} aria-label={`Historia de ${nameOf(g.member)}${g.nuevas ? ", sin ver" : ""}`}>
            <span className="hist-f"><Face id={g.member} /></span>
          </button>
          <span className="hist-n">{nameOf(g.member)}</span>
        </div>
      ))}
      {!abiertas ? abre && <span className="hist-0">Acá van a aparecer las historias de todos. Abren el {abre}.</span> : rows && !rows.length && <span className="hist-0">Sacá una foto y aparece acá por 24 horas.</span>}
      {ver && <Ver gs={ver.gs} g0={ver.g} vistas={vistas} marcar={marcar} pedir={pedir} close={() => setVer(null)} />}
      {nueva && me && (
        <Componer
          me={me}
          de={nueva.de}
          close={() => {
            setNueva(null);
            listo?.();
          }}
        />
      )}
    </section>
  );
}

function Ver({ gs, g0, vistas, marcar, pedir, close }: { gs: Grupo[]; g0: number; vistas: ReadonlySet<string>; marcar: (id: string) => void; pedir?: (de?: Historia) => void; close: () => void }) {
  const { me, showToast } = useApp();
  // La lista queda quieta mientras se mira: si se reordenara al marcar vistas, saltaría de persona.
  const [quieto] = useState(gs);
  const [pos, setPos] = useState(() => ({ g: g0, i: arranque(gs[g0].items, vistas) }));
  const [quieta, setQuieta] = useState(false);
  const [responder, setResponder] = useState(false);
  const del = useBorrarHistoria();
  useAtras(close);
  const grupo = quieto[pos.g];
  const h = grupo.items[pos.i];
  const img = useImagen("historias", "photo", h.con_foto ? h.id : null);
  const orig = useHistoriaOriginal(h.reply_to);
  const q = h.con_foto ? img : orig;
  const cargo = q.data !== undefined;
  const lista = cargo || q.isError;
  const bar = useRef<HTMLElement>(null);
  const anim = useRef<Animation | null>(null);
  const caja = useRef<HTMLDivElement>(null);
  const toque = useRef<{ x: number; y: number; t: number } | null>(null);
  const [tam, setTam] = useState<{ id: string; t: Tam } | null>(null);
  const lugar = h.caption_x == null || h.caption_y == null ? null : { x: h.caption_x, y: h.caption_y };
  const medida = tam?.id === h.id ? tam.t : null;

  const ir = (d: 1 | -1) => {
    const p = mover(quieto, pos.g, pos.i, d);
    if (p) setPos(p);
    else close();
  };
  const persona = (d: 1 | -1) => {
    const g = pos.g + d;
    if (g < 0) return;
    if (g >= quieto.length) return close();
    setPos({ g, i: 0 });
  };
  const irRef = useRef(ir);
  irRef.current = ir;

  // Las dos que siguen, y la primera de la próxima persona.
  usePrecarga("historias", [grupo.items[pos.i + 1], grupo.items[pos.i + 2], quieto[pos.g + 1]?.items[0]].filter((x): x is Historia => !!x?.con_foto).map((x) => x.id));

  useEffect(() => caja.current?.focus({ preventScroll: true }), []);
  // Vista es que se vio: si no cargó, sigue figurando como nueva.
  useEffect(() => {
    if (cargo) marcar(h.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [h.id, cargo]);
  // El reloj arranca cuando la foto está en pantalla, no mientras baja.
  useEffect(() => {
    if (!lista || !bar.current) return;
    const a = bar.current.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: DURA, fill: "both" });
    a.onfinish = () => irRef.current(1);
    anim.current = a;
    return () => {
      a.onfinish = null;
      a.cancel();
      anim.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [h.id, lista]);
  const parada = quieta || responder;
  useEffect(() => {
    const on = () => (parada || document.hidden ? anim.current?.pause() : anim.current?.play());
    on();
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
  }, [parada, h.id, lista]);
  useEffect(() => {
    if (responder) return;
    const on = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") irRef.current(1);
      if (e.key === "ArrowLeft") irRef.current(-1);
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, [responder, close]);

  const foto = h.con_foto ? img.data : orig.data?.photo;
  const guardar = async () => {
    if (!foto) return;
    setQuieta(true);
    if (await bajar(foto, `floripa-${nameOf(h.member).toLowerCase()}-${h.id.slice(0, 6)}.jpg`)) haptic(20);
    setQuieta(false);
  };
  const borrar = async () => {
    close();
    try {
      await del.mutateAsync({ id: h.id });
      showToast("Borraste tu historia", () => del.mutate({ id: h.id, restore: true }));
    } catch (e) {
      showToast(errorText(e));
    }
  };

  return (
    <Capa>
      <div className="hv" role="dialog" aria-modal="true" aria-label={`Historia de ${nameOf(h.member)}, ${pos.i + 1} de ${grupo.items.length}`} tabIndex={-1} ref={caja}>
        <div className="hv-caja">
          <div
            className="hv-foto"
            key={h.id}
            onPointerDown={(e) => {
              toque.current = { x: e.clientX, y: e.clientY, t: e.timeStamp };
              setQuieta(true);
            }}
            onPointerCancel={() => {
              toque.current = null;
              setQuieta(false);
            }}
            onPointerLeave={() => {
              if (toque.current) setQuieta(false);
              toque.current = null;
            }}
            onPointerUp={(e) => {
              const p = toque.current;
              toque.current = null;
              setQuieta(false);
              if (!p) return;
              const dx = e.clientX - p.x;
              const dy = e.clientY - p.y;
              if (dy > 80 && dy > Math.abs(dx)) return close();
              if (Math.abs(dx) > 50) return persona(dx < 0 ? 1 : -1);
              if (e.timeStamp - p.t > 300) return; // estaba apretada para frenarla
              const r = e.currentTarget.getBoundingClientRect();
              ir(e.clientX - r.left < r.width * 0.33 ? -1 : 1);
            }}
          >
            {!lista && <span className="hv-carga" aria-label="Cargando" />}
            {lista && h.con_foto && (img.data ? <img src={img.data} alt={`Foto de ${nameOf(h.member)}`} draggable={false} onLoad={(e) => setTam({ id: h.id, t: tamDe(e.currentTarget) })} /> : <p className="hv-no">No cargó. Probá con mejor señal.</p>)}
            {lista && h.reply_to && <Original de={orig.data} fallo={orig.isError} chica={h.con_foto} />}
            {h.caption && (medida || !lugar || !h.con_foto || (lista && !img.data)) && <TextoFijo texto={h.caption} estilo={estiloDe(h)} pos={lugar} foto={medida} />}
          </div>
          <div className="hv-top">
            <div className="hv-bars" aria-hidden="true">
              {grupo.items.map((x, k) => (
                <span key={x.id}>{k === pos.i ? <i ref={bar} key={x.id} style={{ transform: "scaleX(0)" }} /> : <i style={{ transform: `scaleX(${k < pos.i ? 1 : 0})` }} />}</span>
              ))}
            </div>
            <div className="row" style={{ gap: 10 }}>
              <MemberChip id={h.member} />
              <span style={{ flex: 1, minWidth: 0, lineHeight: 1.2 }}>
                <b>{nameOf(h.member)}</b>
                <br />
                <small>{hace(h.created_at)}</small>
              </span>
              <button className="hv-ic" type="button" onClick={close} aria-label="Cerrar"><X aria-hidden="true" /></button>
            </div>
          </div>
          <div className="hv-pie">
            <button className="btn hv-re" type="button" onClick={() => (me ? setResponder(true) : pedir?.(h))}>
              <Reply aria-hidden="true" />
              Resubir
            </button>
            {foto && <button className="btn btn-gh hv-b" type="button" onClick={() => void guardar()} aria-label="Bajar la foto"><Download aria-hidden="true" /></button>}
            {h.member === me && <button className="btn btn-gh hv-b" type="button" onClick={() => void borrar()} aria-label="Borrar tu historia"><Trash2 aria-hidden="true" /></button>}
          </div>
        </div>
      </div>
      {responder && me && <Componer me={me} de={h} close={() => setResponder(false)} publicada={close} />}
    </Capa>
  );
}

const tamDe = (i: HTMLImageElement): Tam => ({ w: i.naturalWidth, h: i.naturalHeight });

/** La historia que se responde: chica en una esquina si hay foto nueva, protagonista si no. */
function Original({ de, fallo, chica }: { de: { member: string; caption: string | null; photo: string | null } | null | undefined; fallo?: boolean; chica: boolean }) {
  // undefined es «todavía no llegó»; null, que la borraron.
  const falta = de === undefined ? (fallo ? "No cargó la original" : "Cargando…") : de ? (de.caption ?? "Compartió una historia") : "Esta historia ya no está";
  return (
    <figure className={`hv-o ${chica ? "chica" : ""}`}>
      {de?.photo ? <img src={de.photo} alt={`Historia de ${nameOf(de.member)}`} draggable={false} /> : <span className="hv-o0">{falta}</span>}
      {de && <figcaption><MemberChip id={de.member} size="xs" />{nameOf(de.member)}</figcaption>}
    </figure>
  );
}

function Componer({ me, de, close, publicada }: { me: string; de?: Historia; close: () => void; publicada?: () => void }) {
  useAtras(close);
  const { showToast } = useApp();
  const vivo = useVivo();
  // Reintentar lo mismo reusa el id y no publica dos veces. Si cambió la foto o el texto va con otro,
  // y se da de baja el intento anterior, que pudo haber llegado aunque el celu haya visto un error.
  const intentos = useRef<{ id: string; photo: string | null; caption: string | null; pos: Pos | null; estilo: Estilo }[]>([]);
  const [photo, setPhoto] = useState<string | null>(null);
  const [tam, setTam] = useState<Tam | null>(null);
  const [text, setText] = useState("");
  const [pos, setPos] = useState<Pos | null>(null);
  const [letra, setLetra] = useState(0);
  const [conFondo, setConFondo] = useState<boolean | null>(null);
  // Sin foto propia el texto cae sobre la tarjeta blanca de la que se responde: ahí arranca con fondo.
  const fondo = conFondo ?? (!!de && !photo);
  const estilo: Estilo = { letra, fondo };
  const [escribe, setEscribe] = useState(false);
  const pantalla = useRef<HTMLDivElement>(null);
  const campo = useRef<HTMLTextAreaElement>(null);
  const textoRef = useRef<TextoRef>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const subir = useSubirHistoria();
  const del = useBorrarHistoria();
  // La foto que se responde ya está en el celular: no se baja otra vez.
  const suya = useImagen("historias", "photo", de?.con_foto ? de.id : null);
  const orig = !de || (de.con_foto && suya.data === undefined) ? undefined : { member: de.member, caption: de.caption, photo: suya.data ?? null };

  const elegir = async (input: HTMLInputElement) => {
    const f = input.files?.[0];
    if (!f) return;
    setBusy(true);
    setErr(null);
    try {
      const nueva = (await compress(f, 1440)).photo;
      if (nueva !== photo) setTam(null); // la misma foto no vuelve a disparar onLoad
      setPhoto(nueva);
    } catch {
      setErr("No se pudo leer la foto. Probá con otra.");
    }
    setBusy(false);
    input.value = "";
  };
  const publicar = async () => {
    setErr(null);
    const caption = text.trim().slice(0, 140) || null;
    // Sin mover, se publica donde se está viendo.
    const donde = caption ? (textoRef.current?.pos() ?? null) : null;
    let esta = intentos.current.find((x) => x.photo === photo && x.caption === caption && x.estilo.letra === letra && x.estilo.fondo === fondo && x.pos?.x === donde?.x && x.pos?.y === donde?.y);
    if (!esta) intentos.current.push((esta = { id: uid(), photo, caption, pos: donde, estilo }));
    const { id } = esta;
    try {
      await subir.mutateAsync({ id, member: me, photo, caption, caption_x: donde?.x ?? null, caption_y: donde?.y ?? null, caption_font: caption ? letra : null, caption_bg: !!caption && fondo, reply_to: de?.id ?? null });
      for (const x of intentos.current) if (x.id !== id) del.mutate({ id: x.id });
      haptic([15, 40, 25]);
      showToast(de ? "Respuesta publicada" : "Historia publicada", () => del.mutate({ id }));
      if (!vivo.current) return; // la cerraron mientras subía
      close();
      publicada?.();
    } catch (e) {
      if (vivo.current) setErr(errorText(e));
      else showToast("No se publicó tu historia. Probá de nuevo.");
    }
  };
  const puede = (photo || de) && !busy && !subir.isPending;
  // El foco va en el mismo toque: si no, iPhone no abre el teclado.
  const escribir = () => {
    if (!(photo || de) || escribe || subir.isPending || textoRef.current?.arrastro()) return;
    flushSync(() => setEscribe(true));
    const c = campo.current;
    c?.focus({ preventScroll: true });
    c?.setSelectionRange(c.value.length, c.value.length);
  };
  return (
    <Capa>
      <div ref={pantalla} className={`hv hc ${escribe ? "escribe" : ""}`} role="dialog" aria-modal="true" aria-label={de ? `Responder a ${nameOf(de.member)}` : "Nueva historia"}>
        <div className="hv-caja">
          <div className="hv-foto" key={photo ? "foto" : "vacia"} onPointerDownCapture={() => textoRef.current?.otroToque()} onClick={escribir}>
            {photo && <img src={photo} alt="Tu foto" draggable={false} onLoad={(e) => setTam(tamDe(e.currentTarget))} />}
            {de && <Original de={orig} fallo={suya.isError} chica={!!photo} />}
            {!photo && !de && (
              <div className="hc-0">
                <span className="hc-cam"><Camera size={44} aria-hidden="true" /></span>
                <b className="hd">Tu historia</b>
                <span>La ve todo el grupo por 24 horas.</span>
              </div>
            )}
            {(photo || de) && <TextoMovible ref={textoRef} texto={text.trim()} estilo={estilo} pos={pos} foto={photo ? tam : null} onPos={setPos} />}
          </div>
          <div className="hv-top">
            <div className="row">
              <span className="hd" style={{ flex: 1, fontSize: 16 }}>{de ? `Respondé a ${nameOf(de.member)}` : "Nueva historia"}</span>
              <button className="hv-ic" type="button" onClick={close} aria-label="Cerrar"><X aria-hidden="true" /></button>
            </div>
          </div>
          <form
            className="hc-pie"
            onSubmit={(e) => {
              e.preventDefault();
              if (puede) void publicar();
            }}
          >
            {err && <div className="err" role="alert">{err}</div>}
            <div className={photo || de ? "hc-cambia" : "row"} style={{ gap: 8 }} role="group" aria-label={photo ? "Cambiar la foto" : "Elegir la foto"}>
              {photo && <span className="hc-cl">Cambiar la foto</span>}
              <label className={`btn ${photo || de ? "btn-gh" : "hv-re"} ${busy ? "is-busy" : ""}`}>
                <Camera aria-hidden="true" />
                {busy && !photo && !de ? "Preparando…" : photo ? "Sacar otra" : "Sacar foto"}
                <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => void elegir(e.currentTarget)} />
              </label>
              <label className={`btn btn-gh ${busy ? "is-busy" : ""}`} style={photo || de ? undefined : { flex: 1 }}>
                <ArrowUpFromLine aria-hidden="true" />
                {photo ? "Subir otra" : de ? "Subir foto" : "Subir"}
                <input type="file" accept="image/*" hidden onChange={(e) => void elegir(e.currentTarget)} />
              </label>
            </div>
            {(photo || de) && (
              <button className="btn hv-re" style={{ flex: "none" }} type="submit" disabled={!puede}>
                <Send aria-hidden="true" />
                {subir.isPending ? "Subiendo…" : busy ? "Preparando…" : "Publicar"}
              </button>
            )}
          </form>
          {escribe && <Escribir ref={campo} texto={text} onTexto={setText} estilo={estilo} onEstilo={(e) => { setLetra(e.letra); if (e.fondo !== fondo) setConFondo(e.fondo); }} pantalla={pantalla} listo={() => setEscribe(false)} />}
        </div>
      </div>
    </Capa>
  );
}
