// El botón «atrás» del celular cierra lo que está abierto encima, en vez de salir de la app.
import { useEffect, useRef } from "react";

// Capas abiertas, de abajo hacia arriba. Cada una tiene un paso en el historial, y el paso guarda
// solo su altura (1, 2, 3…): no importa qué capa lo creó, así una puede reemplazar a otra.
const pila: { current: () => void }[] = [];

// Altura del paso donde está parado el historial. Si la página se recargó con algo abierto, arranca
// arriba de 0 y las próximas capas reusan esos pasos. (Antes se guardaba un número al azar entre 0 y 1.)
const altura = () => Math.ceil(Number(history.state?.viaje) || 0);
let paso = typeof history !== "undefined" ? altura() : 0;

let yendo = false; // hay un go() nuestro en camino: su popstate no es un «atrás» de la persona
let pendiente = false;

/** Deja tantos pasos como capas abiertas. */
function igualar() {
  pendiente = false;
  if (yendo) return;
  while (paso < pila.length) history.pushState({ viaje: ++paso }, "");
  if (paso > pila.length) {
    yendo = true;
    history.go(pila.length - paso);
  }
}

// Una sola vez por tanda: en un mismo render pueden cerrarse dos capas y abrirse otra.
function avisar() {
  if (pendiente) return;
  pendiente = true;
  queueMicrotask(igualar);
}

if (typeof window !== "undefined")
  window.addEventListener("popstate", () => {
    paso = altura();
    if (yendo) yendo = false;
    else for (const capa of pila.splice(paso).reverse()) capa.current();
    igualar();
  });

export function useAtras(close: () => void) {
  const ref = useRef(close);
  ref.current = close;
  useEffect(() => {
    pila.push(ref);
    avisar();
    return () => {
      const i = pila.indexOf(ref);
      if (i < 0) return; // la cerró «atrás»: su paso ya no está
      pila.splice(i, 1);
      avisar();
    };
  }, []);
}
