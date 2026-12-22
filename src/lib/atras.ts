// El botón «atrás» del celular cierra lo que está abierto encima, en vez de salir de la app.
import { useEffect, useRef } from "react";

// Pasos del historial que sobran porque su capa se cerró con un botón de la app. Se sacan todos
// juntos: si dos capas se cierran a la vez, dos back() seguidos se pisan.
// Si la página se recargó con algo abierto, ese paso quedó en el historial: la próxima capa lo reusa.
let sobran = typeof history !== "undefined" && history.state?.viaje ? 1 : 0;

// Capas abiertas, de abajo hacia arriba.
const pila: number[] = [];

export function useAtras(close: () => void) {
  const ref = useRef(close);
  ref.current = close;
  useEffect(() => {
    const id = Math.random(); // único también después de recargar: history.state sobrevive
    let popped = false;
    // Una capa reemplaza a otra en el mismo render: hereda su paso.
    if (sobran > 0) {
      sobran--;
      history.replaceState({ viaje: id }, "");
    } else history.pushState({ viaje: id }, "");
    pila.push(id);
    const on = () => {
      // Se volvió a mi capa o a una de más arriba: lo que se cerró estaba encima mío.
      if (pila.indexOf(history.state?.viaje) >= pila.indexOf(id)) return;
      popped = true;
      ref.current();
    };
    window.addEventListener("popstate", on);
    return () => {
      window.removeEventListener("popstate", on);
      pila.splice(pila.indexOf(id), 1);
      if (popped) return;
      if (++sobran === 1)
        queueMicrotask(() => {
          const k = sobran;
          sobran = 0;
          if (k > 0) history.go(-k);
        });
    };
  }, []);
}
