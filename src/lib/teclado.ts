// Escribir encima de una foto sin que el teclado mueva la pantalla.
import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";

let suelta = 0;

/**
 * Mientras se escribe, el alto de la app queda congelado (main.tsx mira `data-quieto`) y, si el navegador
 * corre la página para mostrar el campo, `ref` se corre lo mismo al revés: a la vista no se movió nada.
 * Deja en `--vis` cuánto se ve arriba del teclado, y avisa cuando el teclado se cierra (atrás de Android, «OK» de iPhone).
 */
export function usePantallaQuieta(ref: RefObject<HTMLElement>, alCerrar: () => void) {
  const cerrar = useRef(alCerrar);
  cerrar.current = alCerrar;
  useLayoutEffect(() => {
    const el = ref.current;
    const vv = window.visualViewport;
    if (!el) return;
    window.clearTimeout(suelta);
    const root = document.documentElement;
    root.dataset.quieto = "";
    const alto = el.clientHeight;
    let abierto = false;
    const on = () => {
      if (!vv) return;
      const vis = Math.min(alto, vv.height * vv.scale);
      el.style.setProperty("--vis", `${vis}px`);
      el.style.transform = vv.scale === 1 && vv.pageTop > 0 ? `translateY(${vv.pageTop}px)` : "";
      const ahora = alto - vis > 120;
      if (abierto && !ahora) cerrar.current();
      abierto = ahora;
    };
    on();
    vv?.addEventListener("resize", on);
    vv?.addEventListener("scroll", on);
    window.addEventListener("scroll", on);
    return () => {
      vv?.removeEventListener("resize", on);
      vv?.removeEventListener("scroll", on);
      window.removeEventListener("scroll", on);
      el.style.transform = "";
      // El teclado tarda en bajar: recién después se vuelve a medir el alto.
      suelta = window.setTimeout(() => {
        delete root.dataset.quieto;
        window.dispatchEvent(new Event("resize"));
      }, 400);
    };
  }, [ref]);
}

/**
 * Con el teclado abierto, `ref` ocupa solo lo que queda a la vista: el encabezado no se va para arriba y el botón
 * de abajo no queda tapado. Si el navegador ya achicó la ventana, no hay nada que hacer. Pone la clase `tecla`.
 */
export function useSobreTeclado(ref: RefObject<HTMLElement>) {
  useEffect(() => {
    const el = ref.current;
    const vv = window.visualViewport;
    if (!el || !vv) return;
    const on = () => {
      const alto = el.parentElement?.clientHeight ?? window.innerHeight;
      const tapa = vv.scale === 1 && alto - vv.height > 120;
      el.classList.toggle("tecla", tapa || (window.innerHeight < 420 && !!el.querySelector("input:focus")));
      el.style.bottom = tapa ? "auto" : "";
      el.style.height = tapa ? `${vv.height}px` : "";
      el.style.transform = tapa && vv.pageTop > 0 ? `translateY(${vv.pageTop}px)` : "";
      if (el.classList.contains("tecla")) el.querySelector("input:focus")?.scrollIntoView({ block: "nearest" });
    };
    on();
    vv.addEventListener("resize", on);
    vv.addEventListener("scroll", on);
    window.addEventListener("scroll", on); // iPhone a veces corre la página y no avisa al visualViewport
    el.addEventListener("focusin", on);
    return () => {
      vv.removeEventListener("resize", on);
      vv.removeEventListener("scroll", on);
      window.removeEventListener("scroll", on);
      el.removeEventListener("focusin", on);
      el.classList.remove("tecla");
      el.style.bottom = el.style.height = el.style.transform = "";
    };
  }, [ref]);
}
