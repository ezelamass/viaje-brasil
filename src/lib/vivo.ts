import { useEffect, useRef } from "react";

/** ¿Sigue en pantalla? Para lo que termina después de que lo cerraron (una foto subiendo con mala señal). */
export function useVivo() {
  const vivo = useRef(true);
  useEffect(() => {
    vivo.current = true;
    return () => {
      vivo.current = false;
    };
  }, []);
  return vivo;
}
