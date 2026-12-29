import { useEffect, useRef, useState, type FormEvent, type RefObject } from "react";
import { Eye, RotateCcw, Send, X } from "lucide-react";
import { MemberChip, uid } from "./ui";
import { useBorrarComentario, useComentar, useComentarios, useVistasDe } from "../data/hooks";
import { nameOf } from "../data/roster";
import type { Historia } from "../data/types";
import { useAtras } from "../lib/atras";
import { hace } from "../lib/days";
import { poner, sacar as listoEnvio, useEnvios, type Envio } from "../lib/envios";
import { anotarFalla } from "../lib/fallas";
import { haptic } from "../lib/motion";
import { useVivo } from "../lib/vivo";
import { useApp } from "../state";
import { usePantallaQuieta } from "../lib/teclado";

/** Mini chat de una historia, encima de la foto. Si es tuya, arriba dice quién la vio. */
export default function ChatHistoria({ h, me, pantalla, escribir, close }: { h: Historia; me: string; pantalla: RefObject<HTMLElement>; escribir: boolean; close: () => void }) {
  useAtras(close);
  const campo = useRef<HTMLInputElement>(null);
  const fondo = useRef<HTMLDivElement>(null);
  usePantallaQuieta(pantalla, () => campo.current?.blur());
  const q = useComentarios(h.id, 4000);
  const vistas = useVistasDe(h.member === me ? h.id : null).data ?? [];
  const comentar = useComentar();
  const borrar = useBorrarComentario();
  const [texto, setTexto] = useState("");
  const envios = useEnvios();
  const { showToast } = useApp();
  const vivo = useVivo();
  const [borrado, setBorrado] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const rows = q.data ?? [];
  const enCamino = envios.filter((e) => e.historia === h.id && !rows.some((r) => r.id === e.id));
  const n = rows.length + enCamino.length;

  useEffect(() => {
    if (escribir) campo.current?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    fondo.current?.scrollTo({ top: fondo.current.scrollHeight });
  }, [n]);
  useEffect(() => {
    if (!borrado) return;
    const t = window.setTimeout(() => setBorrado(null), 5000);
    return () => window.clearTimeout(t);
  }, [borrado]);

  const mandar = (e: Envio) => {
    poner({ ...e, fallo: false });
    comentar.mutateAsync({ id: e.id, historia: h.id, member: me, texto: e.texto }).then(
      () => listoEnvio(e.id),
      (x) => {
        anotarFalla("comentario", x);
        poner({ ...e, fallo: true });
        if (!vivo.current) showToast(`No se mandó tu comentario a ${nameOf(h.member)}. Quedó en el chat para reintentar.`);
      },
    );
  };
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    const t = texto.trim().slice(0, 300);
    if (!t) return;
    setTexto("");
    haptic();
    mandar({ id: uid(), historia: h.id, texto: t, fallo: false });
  };
  const sacar = (id: string, restore?: boolean) => {
    setErr("");
    borrar.mutateAsync({ id, historia: h.id, restore }).then(
      () => setBorrado(restore ? null : id),
      () => setErr("No se pudo. Probá con mejor señal."),
    );
  };

  return (
    <>
      <button type="button" className="ch-dim" onClick={close} aria-label="Volver a la historia" />
      <section className="ch" role="dialog" aria-label={`Chat de la historia de ${nameOf(h.member)}`}>
        <div className="row ch-top">
          <span className="hd" style={{ flex: 1, fontSize: 17 }}>{n ? `${n} ${n === 1 ? "comentario" : "comentarios"}` : "Comentarios"}</span>
          <button type="button" className="hv-ic" style={{ color: "var(--ink)" }} onClick={close} aria-label="Cerrar el chat"><X aria-hidden="true" /></button>
        </div>
        <div className="ch-l" ref={fondo}>
          {h.member === me && (
            <div className="ch-v">
              <span className="row" style={{ gap: 6 }}><Eye size={16} aria-hidden="true" /><b>{vistas.length ? `La ${vistas.length === 1 ? "vio" : "vieron"} ${vistas.length}` : "Todavía no la vio nadie"}</b></span>
              {vistas.length > 0 && (
                <ul>
                  {vistas.map((v) => (
                    <li key={v.member}><MemberChip id={v.member} />{nameOf(v.member)}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {q.isPending && <span className="mut">Cargando…</span>}
          {q.isError && !rows.length && <span className="mut">No cargó el chat. Probá con mejor señal.</span>}
          {q.data && !n && <span className="mut ch-0">Nadie comentó todavía. Lo lee todo el grupo.</span>}
          {rows.map((c, i) => (
            <div key={c.id} className={`ch-m ${c.member === me ? "mio" : ""} ${rows[i - 1]?.member === c.member ? "sigue" : ""}`}>
              {c.member !== me && <MemberChip id={c.member} />}
              <div>
                {c.member !== me && <b className="ch-q">{nameOf(c.member)}</b>}
                <p>{c.texto}</p>
                <small>
                  {hace(c.created_at)}
                  {c.member === me && <button type="button" onClick={() => sacar(c.id)}>Borrar</button>}
                </small>
              </div>
            </div>
          ))}
          {enCamino.map((e) => (
            <div key={e.id} className="ch-m mio">
              <div style={e.fallo ? undefined : { opacity: 0.6 }}>
                <p>{e.texto}</p>
                <small role={e.fallo ? "alert" : undefined}>
                  {e.fallo ? <>No se mandó<button type="button" onClick={() => mandar(e)}><RotateCcw size={13} aria-hidden="true" />Reintentar</button></> : "Mandando…"}
                </small>
              </div>
            </div>
          ))}
        </div>
        {(borrado || err) && (
          <div className="ch-b" role="status">
            {err || "Comentario borrado"}
            {borrado && !err && <button type="button" onClick={() => sacar(borrado, true)}>Deshacer</button>}
          </div>
        )}
        <form className="ch-f" onSubmit={enviar}>
          <input ref={campo} className="field" value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={300} placeholder="Comentá algo…" aria-label="Tu comentario" enterKeyHint="send" autoComplete="off" />
          <button className="btn ch-e" type="submit" disabled={!texto.trim()} aria-label="Mandar" onPointerDown={(e) => e.preventDefault()}><Send aria-hidden="true" /></button>
        </form>
      </section>
    </>
  );
}
