import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useAtras } from "../lib/atras";

/** Monta sobre toda la app, no dentro de la lista que scrollea. */
export const Capa = ({ children }: { children: ReactNode }) => createPortal(children, document.querySelector(".app") ?? document.body);

/** Fotos a pantalla completa: deslizar, flechas, teclado y «atrás». Lo usan la casa y los planes. */
export function Visor({ src, borrosa, ratio, label, i, n, go, close }: { src?: string | null; borrosa?: boolean; ratio?: string; label: string; i: number; n: number; go: (i: number) => void; close: () => void }) {
  useAtras(close);
  const mover = (d: number) => {
    if (i + d >= 0 && i + d < n) go(i + d);
  };
  const x0 = useRef<number | null>(null);
  const cerrar = useRef<HTMLButtonElement>(null);
  useEffect(() => cerrar.current?.focus(), []);
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") mover(1);
      if (e.key === "ArrowLeft") mover(-1);
      if (e.key === "Escape") {
        // Si hay una hoja abajo, que Escape cierre solo la foto.
        e.stopImmediatePropagation();
        close();
      }
    };
    window.addEventListener("keydown", on, true);
    return () => window.removeEventListener("keydown", on, true);
  });
  return (
    <Capa>
      <div
        className="viewer casa-visor"
        role="dialog"
        aria-modal="true"
        aria-label={`${label}, foto ${i + 1} de ${n}`}
        onPointerDown={(e) => (x0.current = e.clientX)}
        onPointerCancel={() => (x0.current = null)}
        onPointerUp={(e) => {
          const dx = x0.current == null ? 0 : e.clientX - x0.current;
          x0.current = null;
          if (Math.abs(dx) > 40) mover(dx < 0 ? 1 : -1);
        }}
      >
        <button ref={cerrar} className="pill viewer-x" aria-label="Cerrar" onClick={close} type="button"><X aria-hidden="true" /></button>
        {src && <img key={i} src={src} alt={label} draggable={false} className={borrosa ? "blur" : ""} style={ratio ? { aspectRatio: ratio } : undefined} />}
        <div className="row casa-nav">
          <button className="pill" onClick={() => mover(-1)} disabled={i === 0} aria-label="Anterior" type="button"><ChevronLeft aria-hidden="true" /></button>
          <div className="viewer-cap" style={{ gap: 0 }}><b>{label}</b><span style={{ fontSize: 13, opacity: 0.8 }}>{i + 1} de {n}</span></div>
          <button className="pill" onClick={() => mover(1)} disabled={i === n - 1} aria-label="Siguiente" type="button"><ChevronRight aria-hidden="true" /></button>
        </div>
      </div>
    </Capa>
  );
}
