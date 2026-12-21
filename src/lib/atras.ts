// El botón «atrás» del celular cierra lo que está abierto encima, en vez de salir de la app.
import { useEffect, useRef } from "react";

let n = 0;

export function useAtras(close: () => void) {
  const ref = useRef(close);
  ref.current = close;
  useEffect(() => {
    const id = ++n;
    let popped = false;
    history.pushState({ viaje: id }, "");
    const on = () => {
      // Si quedé arriba de todo, lo que se cerró fue algo que estaba encima mío.
      if (history.state?.viaje === id) return;
      popped = true;
      ref.current();
    };
    window.addEventListener("popstate", on);
    return () => {
      window.removeEventListener("popstate", on);
      // Se cerró con un botón de la app: saca su paso del historial.
      if (!popped && history.state?.viaje === id) history.back();
    };
  }, []);
}
