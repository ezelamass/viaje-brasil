// El botón «atrás» del celular cierra lo que está abierto encima, en vez de salir de la app.
import { useEffect, useRef } from "react";

let n = 0;
// Pasos del historial que sobran porque su capa se cerró con un botón de la app. Se sacan todos
// juntos: si dos capas se cierran a la vez, dos back() seguidos se pisan.
let sobran = 0;

export function useAtras(close: () => void) {
  const ref = useRef(close);
  ref.current = close;
  useEffect(() => {
    const id = ++n;
    let popped = false;
    // Una capa reemplaza a otra en el mismo render: hereda su paso.
    if (sobran > 0) {
      sobran--;
      history.replaceState({ viaje: id }, "");
    } else history.pushState({ viaje: id }, "");
    const on = () => {
      // Si quedé arriba de todo, lo que se cerró fue algo que estaba encima mío.
      if (history.state?.viaje === id) return;
      popped = true;
      ref.current();
    };
    window.addEventListener("popstate", on);
    return () => {
      window.removeEventListener("popstate", on);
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
