import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { ArrowUpFromLine, Camera, Download, Eye, MessageCircle, Plus, Reply, Send, Trash2, X } from "lucide-react";
import { anotarVista, errorText, useBorrarHistoria, useComentarios, useHistoriaOriginal, useHistorias, useImagen, usePrecarga, useSubirHistoria, useVistasDe } from "../data/hooks";
import { nameOf } from "../data/roster";
import type { Historia } from "../data/types";
import { useAtras } from "../lib/atras";
import { useVivo } from "../lib/vivo";
import { bajar } from "../lib/bajar";
import { anotarFalla } from "../lib/fallas";
import { hace } from "../lib/days";
import { estiloDe, arranque, grupos, guardarVistas, leerVistas, mover, type Grupo, type Estilo, type Pos, type Tam } from "../lib/historias";
import { haptic } from "../lib/motion";
import { compress } from "../lib/photo";
import { useApp } from "../state";
import { Escribir, TextoFijo, TextoMovible, type TextoRef } from "./TextoFoto";
import { Face, MemberChip, uid } from "./ui";
import ChatHistoria from "./ChatHistoria";
import CamaraDoble, { hayCamara } from "./CamaraDoble";
import { Capa } from "./Visor";

const DURA = 6000;

/** Historia por publicar; `de` es la que se responde. */
type Nueva = { de?: Historia };

/** Tira de historias (24 h). En la previa todavía no se sabe quién sos: `pedir` lo pregunta antes de subir. */
export default function Historias({ inicio = null, chat = null, pedir, chatear, listo }: { inicio?: Nueva | null; chat?: string | null; pedir?: (de?: Historia) => void; chatear?: (id: string) => void; listo?: () => void }) {
  const { me, intent, clearIntent } = useApp();
  const lista = useHistorias();
  const rows = lista.data;
  const [vistas, setVistas] = useState(leerVistas);
  const [ver, setVer] = useState<{ gs: Grupo[]; g: number; chat?: string; vez?: number } | null>(null);
  const [nueva, setNueva] = useState<Nueva | null>(inicio);
  const all = useMemo(() => grupos(rows ?? [], vistas), [rows, vistas]);
  const mia = all.find((g) => g.member === me);
  const otros = all.filter((g) => g !== mia);
  // La primera de cada uno ya bajada: abrir es instantáneo.
  usePrecarga("historias", otros.filter((g) => g.nuevas).slice(0, 4).map((g) => g.items[arranque(g.items, vistas)]).filter((h) => h.con_foto).map((h) => h.id));

  // Llega desde el aviso «X comentó tu historia»: abre esa historia con el chat.
  // `chat`: quería comentar desde la portada y antes hubo que preguntarle quién es.
  const pide = intent?.startsWith("chat:") ? intent.slice(5) : chat;
  const [desde] = useState(Date.now);
  const alDia = lista.dataUpdatedAt > desde || lista.isError;
  useEffect(() => {
    if (!pide || !me) return;
    const g = all.find((x) => x.items.some((h) => h.id === pide));
    if (!g && !alDia) return; // la lista guardada puede ser vieja: esperar la nueva
    clearIntent();
    if (chat) listo?.();
    // `vez`: un segundo aviso de la misma historia la abre de nuevo.
    if (g) setVer({ gs: [g], g: 0, chat: pide, vez: Date.now() });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pide, me, all, alDia, clearIntent]);

  const crear = () => (me ? setNueva({}) : pedir?.());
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
      {rows && !rows.length && <span className="hist-0">Sacá una foto y aparece acá por 24 horas.</span>}
      {ver && <Ver key={ver.vez ?? 0} chatear={chatear} chat={ver.chat} gs={ver.gs} g0={ver.g} vistas={vistas} marcar={marcar} pedir={pedir} close={() => setVer(null)} />}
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

function Ver({ chat: pideChat, gs, g0, vistas, marcar, pedir, chatear, close }: { chatear?: (id: string) => void; chat?: string; gs: Grupo[]; g0: number; vistas: ReadonlySet<string>; marcar: (id: string) => void; pedir?: (de?: Historia) => void; close: () => void }) {
  const { me, showToast } = useApp();
  // La lista queda quieta mientras se mira: si se reordenara al marcar vistas, saltaría de persona.
  const [quieto] = useState(gs);
  const [pos, setPos] = useState(() => ({ g: g0, i: pideChat ? gs[g0].items.findIndex((x) => x.id === pideChat) : arranque(gs[g0].items, vistas) }));
  const [quieta, setQuieta] = useState(false);
  const [responder, setResponder] = useState(false);
  const [chat, setChat] = useState<false | "leer" | "escribir">(false);
  // Después de montar la historia, no junto: «atrás» cierra las capas en el orden en que se abrieron.
  useEffect(() => {
    if (pideChat) setChat("leer");
  }, [pideChat]);
  const del = useBorrarHistoria();
  useAtras(close);
  const grupo = quieto[pos.g];
  const h = grupo.items[pos.i];
  const img = useImagen("historias", "photo", h.con_foto ? h.id : null);
  const orig = useHistoriaOriginal(h.reply_to);
  const comentarios = useComentarios(h.id).data ?? [];
  const mia = h.member === me;
  const vieron = useVistasDe(mia ? h.id : null).data ?? [];
  const q = h.con_foto ? img : orig;
  const cargo = q.data !== undefined;
  const lista = cargo || q.isError;
  const bar = useRef<HTMLElement>(null);
  const anim = useRef<Animation | null>(null);
  const caja = useRef<HTMLDivElement>(null);
  // El pie crece con los comentarios: el texto de la foto se corre para arriba en vez de quedar tapado.
  const pie = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!pie.current) return;
    const medir = () => caja.current?.style.setProperty("--pie-h", `${pie.current?.offsetHeight ?? 0}px`);
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(pie.current);
    return () => ro.disconnect();
  }, []);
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
    if (cargo && me && !mia) anotarVista(h.id, me);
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
  const parada = quieta || responder || !!chat;
  useEffect(() => {
    const on = () => (parada || document.hidden ? anim.current?.pause() : anim.current?.play());
    on();
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
  }, [parada, h.id, lista]);
  useEffect(() => {
    if (responder || chat) return;
    const on = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") irRef.current(1);
      if (e.key === "ArrowLeft") irRef.current(-1);
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, [responder, chat, close]);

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
          <div className="hv-pie" ref={pie}>
            {(comentarios.length > 0 || (mia && vieron.length > 0)) && (
              <button type="button" className="hv-hay" onClick={() => (me ? setChat("leer") : chatear?.(h.id))} aria-label={`Ver ${comentarios.length} comentarios${mia ? ` y quién la vio (${vieron.length})` : ""}`}>
                {comentarios.slice(-2).map((c) => (
                  <span key={c.id} className="hv-c"><MemberChip id={c.member} size="xs" /><span><b>{nameOf(c.member)}</b> {c.texto}</span></span>
                ))}
                {mia && vieron.length > 0 && (
                  <span className="hv-vio"><Eye size={16} aria-hidden="true" /><span className="hv-caras">{vieron.slice(-6).map((v) => <MemberChip key={v.member} id={v.member} size="xs" />)}</span>{vieron.length === 1 ? "La vio 1" : `La vieron ${vieron.length}`}</span>
                )}
              </button>
            )}
            <button className="hv-com" type="button" onClick={() => (me ? flushSync(() => setChat("escribir")) : chatear?.(h.id))}>
              <MessageCircle size={20} aria-hidden="true" />
              Comentar
            </button>
            <button className="btn btn-gh hv-b" type="button" onClick={() => (me ? setResponder(true) : pedir?.(h))} aria-label="Resubir en tu historia"><Reply aria-hidden="true" /></button>
            {foto && <button className="btn btn-gh hv-b" type="button" onClick={() => void guardar()} aria-label="Bajar la foto"><Download aria-hidden="true" /></button>}
            {mia && <button className="btn btn-gh hv-b" type="button" onClick={() => void borrar()} aria-label="Borrar tu historia"><Trash2 aria-hidden="true" /></button>}
          </div>
          {chat && me && <ChatHistoria key={h.id} h={h} me={me} pantalla={caja} escribir={chat === "escribir"} close={() => setChat(false)} />}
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
  const [camara, setCamara] = useState(false);
  const nativa = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const subir = useSubirHistoria();
  const del = useBorrarHistoria();
  // La foto que se responde ya está en el celular: no se baja otra vez.
  const suya = useImagen("historias", "photo", de?.con_foto ? de.id : null);
  const orig = !de || (de.con_foto && suya.data === undefined) ? undefined : { member: de.member, caption: de.caption, photo: suya.data ?? null };

  const poner = (nueva: string) => {
    if (nueva !== photo) setTam(null); // la misma foto no vuelve a disparar onLoad
    setPhoto(nueva);
  };
  const elegir = async (input: HTMLInputElement) => {
    const f = input.files?.[0];
    if (!f) return;
    setBusy(true);
    setErr(null);
    try {
      poner((await compress(f, 1440)).photo);
      setCamara(false);
    } catch (e) {
      anotarFalla("historia leer foto", e, `${f.type} ${Math.round(f.size / 1024)}KB`);
      setCamara(false); // si no, el error queda tapado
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
      anotarFalla("historia subir", e, `${Math.round((photo?.length ?? 0) / 1024)}KB`);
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
              <button type="button" className={`btn ${photo || de ? "btn-gh" : "hv-re"} ${busy ? "is-busy" : ""}`} disabled={busy} onClick={() => (hayCamara() ? setCamara(true) : nativa.current?.click())}>
                <Camera aria-hidden="true" />
                {busy && !photo && !de ? "Preparando…" : photo ? "Sacar otra" : "Sacar foto"}
              </button>
              <input ref={nativa} type="file" accept="image/*" capture="environment" hidden onChange={(e) => void elegir(e.currentTarget)} />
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
          {camara && (
            <CamaraDoble
              close={() => setCamara(false)}
              onNativa={() => {
                nativa.current?.click(); // la cámara se cierra al llegar la foto: cerrarla ahora toca el historial y iPhone cancela
              }}
              onFoto={(f, aviso) => {
                poner(f.photo);
                setErr(aviso ?? null);
                setCamara(false);
              }}
            />
          )}
          {escribe && <Escribir ref={campo} texto={text} onTexto={setText} estilo={estilo} onEstilo={(e) => { setLetra(e.letra); if (e.fondo !== fondo) setConFondo(e.fondo); }} pantalla={pantalla} listo={() => setEscribe(false)} />}
        </div>
      </div>
    </Capa>
  );
}
