// Ayudas de movimiento compartidas. Todo respeta prefers-reduced-motion: sin movimiento, estado final.
import { useEffect, useRef, useState } from "react";

export const reduced = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Curva de entrada del sistema (.22,1,.36,1) aproximada para JS: frena al llegar. */
export const easeOut = (t: number) => 1 - Math.pow(1 - t, 4);

/** Valor intermedio de una cifra que cuenta. Puro, para testearlo. */
export const tween = (from: number, to: number, t: number) => from + (to - from) * easeOut(Math.min(1, Math.max(0, t)));

/**
 * La cifra cuenta hasta su valor: al montar desde `from` y, después, desde lo que mostraba.
 * Sirve para que un número que cambió se note (puntos, saldo, cotización).
 */
export function useCountUp(value: number, ms = 600, from = 0) {
  const [shown, setShown] = useState(() => (reduced() ? value : from));
  const cur = useRef(shown);
  useEffect(() => {
    if (reduced() || !Number.isFinite(value)) {
      cur.current = value;
      setShown(value);
      return;
    }
    const start = cur.current;
    if (start === value) return;
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const v = tween(start, value, (now - t0) / ms);
      cur.current = v;
      setShown(v);
      if (now - t0 < ms) raf = requestAnimationFrame(step);
      else {
        cur.current = value;
        setShown(value);
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);
  return shown;
}

/**
 * Salida animada de algo que React ya desmontó: deja una copia inerte del nodo con la clase
 * `sale`, que corre su animación de salida y se borra sola. Así cualquier forma de cerrar
 * (el fondo, Escape, guardar) tiene salida, sin tocar a quien abre la hoja.
 */
export function ghostExit(node: Element | null, ms: number) {
  if (!node || reduced()) return;
  const host = document.querySelector(".app") ?? document.body;
  const copy = node.cloneNode(true) as HTMLElement;
  // cloneNode no copia lo tipeado: sin esto la hoja sale con los campos vacíos.
  const src = node.querySelectorAll("input,textarea,select");
  copy.querySelectorAll("input,textarea,select").forEach((el, i) => {
    (el as HTMLInputElement).value = (src[i] as HTMLInputElement)?.value ?? "";
  });
  copy.classList.add("sale");
  copy.setAttribute("aria-hidden", "true");
  copy.setAttribute("inert", "");
  copy.removeAttribute("id");
  host.appendChild(copy);
  window.setTimeout(() => copy.remove(), ms + 40);
}

/** Vibración corta de confirmación (Android; en iPhone no hace nada). */
export function haptic(ms: number | number[] = 12) {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* sin vibración */
  }
}
