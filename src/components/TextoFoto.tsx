// El texto de una historia, como en Instagram: blanco, con fondo negro si se quiere y 5 letras.
// Se ubica sobre la foto, se arrastra y se escribe con la pantalla quieta.
import { forwardRef, useImperativeHandle, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { aFoto, acotar, aPantalla, LETRAS, type Estilo, type Pos, type Tam } from "../lib/historias";
import { usePantallaQuieta } from "../lib/teclado";

/** Todo lo que hace falta medir. La foto es el padre posicionado; los botones de arriba y abajo, sus hermanos. */
function medir(el: HTMLElement) {
  const foto = el.offsetParent as HTMLElement;
  const alto = (q: string) => (foto.parentElement?.querySelector(q) as HTMLElement | null)?.offsetHeight ?? 0;
  return {
    caja: { w: foto.clientWidth, h: foto.clientHeight },
    texto: { w: el.offsetWidth, h: el.offsetHeight },
    // Los degradados terminan en aire: se puede pisar un poco.
    margen: { arriba: Math.max(12, alto(".hv-top") - 26), abajo: Math.max(12, alto(".hv-pie,.hc-pie") - 14), lado: 12 },
  };
}

/** Sin `pos` queda abajo, como siempre. `foto` son las medidas de la imagen; null si la historia no tiene. */
function useLugar(ref: RefObject<HTMLElement>, pos: Pos | null, foto: Tam | null, texto: string) {
  const [px, setPx] = useState<Pos | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !pos) return setPx(null);
    const ubicar = () => {
      const m = medir(el);
      setPx(acotar(aPantalla(pos, m.caja, foto), m.caja, m.texto, m.margen));
    };
    ubicar();
    const ro = new ResizeObserver(ubicar);
    ro.observe(el.offsetParent as HTMLElement);
    ro.observe(el);
    // El pie crece cuando llegan los comentarios.
    const pie = el.offsetParent?.parentElement?.querySelector(".hv-pie,.hc-pie");
    if (pie) ro.observe(pie);
    return () => ro.disconnect();
  }, [ref, pos, foto, texto]);
  return px ? { left: px.x, top: px.y } : undefined;
}

/** El fondo va en una capa aparte, atrás: pegado al texto, el de un renglón taparía las colas del de arriba. */
const Fondo = ({ texto }: { texto: string }) => (
  <span className="tx-f" aria-hidden="true">
    <span>{texto}</span>
  </span>
);
const Tx = ({ texto, fondo }: { texto: string; fondo: boolean }) => (
  <span className="tx">
    {fondo && <Fondo texto={texto} />}
    <span>{texto}</span>
  </span>
);

export function TextoFijo({ texto, estilo, pos, foto }: { texto: string; estilo: Estilo; pos: Pos | null; foto: Tam | null }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const lugar = useLugar(ref, pos, foto, texto);
  return <p ref={ref} className={`hv-t letra-${estilo.letra} ${lugar ? "libre" : ""}`} style={lugar}><Tx texto={texto} fondo={estilo.fondo} /></p>;
}

export type TextoRef = { pos: () => Pos | null; arrastro: () => boolean; otroToque: () => void };

/** En el armado: tocar escribe (lo resuelve el click de la foto) y arrastrar lo mueve. */
export const TextoMovible = forwardRef<TextoRef, { texto: string; estilo: Estilo; pos: Pos | null; foto: Tam | null; onPos: (p: Pos) => void }>(function TextoMovible({ texto, estilo, pos, foto, onPos }, out) {
  const ref = useRef<HTMLButtonElement>(null);
  const lugar = useLugar(ref, pos, foto, texto);
  const drag = useRef<{ x: number; y: number; c: Pos; en: Pos; movio: boolean } | null>(null);
  const movio = useRef(false);
  const centro = (): Pos => {
    const el = ref.current!;
    const a = el.getBoundingClientRect();
    const b = (el.offsetParent as HTMLElement).getBoundingClientRect();
    return { x: a.left - b.left + a.width / 2, y: a.top - b.top + a.height / 2 };
  };
  const dejar = (en: Pos) => {
    const m = medir(ref.current!);
    onPos(aFoto(acotar(en, m.caja, m.texto, m.margen), m.caja, foto));
  };
  useImperativeHandle(out, () => ({
    pos: () => (ref.current ? (pos ?? aFoto(centro(), medir(ref.current).caja, foto)) : null),
    arrastro: () => movio.current,
    // El arrastre solo anula el click que lo cierra, no el toque siguiente.
    otroToque: () => void (movio.current = false),
  }));
  return (
    <button
      ref={ref}
      type="button"
      className={`hv-t letra-${texto ? estilo.letra : 0} mueve ${lugar ? "libre" : ""} ${texto ? "" : "vacio"}`}
      style={lugar}
      aria-label={texto ? `Texto: ${texto}. Tocá para cambiarlo, o movelo con las flechas` : undefined}
      onPointerDown={(e) => {
        const c = centro();
        drag.current = { x: e.clientX, y: e.clientY, c, en: c, movio: false };
        movio.current = false;
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        const dx = e.clientX - d.x;
        const dy = e.clientY - d.y;
        if (!d.movio && Math.hypot(dx, dy) < 6) return;
        d.movio = movio.current = true;
        const el = e.currentTarget;
        const m = medir(el);
        d.en = acotar({ x: d.c.x + dx, y: d.c.y + dy }, m.caja, m.texto, m.margen);
        // Directo al DOM: sigue al dedo sin pasar por React en cada paso.
        el.classList.add("libre", "agarrado");
        el.style.left = `${d.en.x}px`;
        el.style.top = `${d.en.y}px`;
      }}
      onPointerUp={(e) => {
        const d = drag.current;
        drag.current = null;
        e.currentTarget.classList.remove("agarrado");
        if (d?.movio) dejar(d.en);
      }}
      onPointerCancel={(e) => {
        const d = drag.current;
        drag.current = null;
        e.currentTarget.classList.remove("agarrado");
        if (d?.movio) dejar(d.en);
      }}
      onKeyDown={(e) => {
        movio.current = false;
        const paso = { ArrowUp: [0, -16], ArrowDown: [0, 16], ArrowLeft: [-16, 0], ArrowRight: [16, 0] }[e.key];
        if (!paso) return;
        e.preventDefault();
        const c = centro();
        dejar({ x: c.x + paso[0], y: c.y + paso[1] });
      }}
    >
      <Tx texto={texto || "Tocá para escribir"} fondo={estilo.fondo} />
    </button>
  );
});

/** Pantalla de escribir. El campo nace arriba, donde el teclado no llega, así el navegador no corre nada. */
export const Escribir = forwardRef<HTMLTextAreaElement, { texto: string; onTexto: (t: string) => void; estilo: Estilo; onEstilo: (e: Estilo) => void; pantalla: RefObject<HTMLElement>; listo: () => void }>(function Escribir({ texto, onTexto, estilo, onEstilo, pantalla, listo }, ref) {
  usePantallaQuieta(pantalla, listo);
  return (
    <div className="hc-esc" onMouseDown={(e) => (e.target as HTMLElement).tagName !== "TEXTAREA" && e.preventDefault()} onClick={(e) => (e.target as HTMLElement).tagName !== "TEXTAREA" && listo()}>
      <button className="hc-listo" type="button">Listo</button>
      <button className="hc-fondo" type="button" aria-label="Fondo negro" aria-pressed={estilo.fondo} onClick={(e) => { e.stopPropagation(); onEstilo({ ...estilo, fondo: !estilo.fondo }); }}>
        <span aria-hidden="true">A</span>
      </button>
      <div className="hc-letras" role="group" aria-label="Letra" onClick={(e) => e.stopPropagation()}>
        {LETRAS.map((n, k) => (
          <button key={n} type="button" className={`letra-${k}`} aria-label={n} aria-pressed={estilo.letra === k} onClick={() => onEstilo({ ...estilo, letra: k })}>
            <span aria-hidden="true">Aa</span>
          </button>
        ))}
      </div>
      <div className="hc-campo">
        <div className={`hc-crece letra-${estilo.letra}`}>
          <span className="tx-m" aria-hidden="true">{texto || "Escribí algo"}</span>
          {estilo.fondo && texto && <Fondo texto={texto} />}
          <textarea
            ref={ref}
            rows={1}
            value={texto}
            maxLength={140}
            placeholder="Escribí algo"
            aria-label="Texto"
            enterKeyHint="done"
            spellCheck={false}
            onChange={(e) => {
              const t = e.target.value;
              onTexto(t.replace(/\s*\n\s*/g, " "));
              if (/\n$/.test(t)) listo(); // Enter: listo
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") listo();
              if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                e.preventDefault();
                listo();
              }
            }}
          />
        </div>
      </div>
    </div>
  );
});
