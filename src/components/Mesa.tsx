// Lo que comparten los juegos de a muchos celulares: caras, encabezado, pantalla despierta y falta de señal.
import { useEffect, useState, type ReactNode } from "react";
import { ChevronLeft, RotateCcw, WifiOff } from "lucide-react";
import Dibujo from "./Dibujo";
import { ErrorState, Face } from "./ui";

export function Cara({ id, size, corona, className = "" }: { id: string; size: number; corona?: boolean; className?: string }) {
  return (
    <span className={`cs-cara ${className}`} style={{ width: size, height: size }}>
      {corona && <Dibujo n="crown" size={Math.max(20, size * 0.44)} className="cs-corona" />}
      <span className="cs-cara-i"><Face id={id} /></span>
    </span>
  );
}

/** La pantalla no se apaga mientras se discute. */
export function useDespierta() {
  useEffect(() => {
    let l: WakeLockSentinel | null = null;
    let vivo = true;
    const pedir = () => {
      if (!document.hidden) navigator.wakeLock?.request("screen").then((x) => (vivo ? (l = x) : void x.release()), () => {});
    };
    pedir();
    document.addEventListener("visibilitychange", pedir);
    return () => {
      vivo = false;
      document.removeEventListener("visibilitychange", pedir);
      void l?.release().catch(() => {});
    };
  }, []);
}

/** Hace rato que no llega nada: los reintentos tardan en rendirse, y mientras tanto se jugaría con un tablero viejo. */
export function useAtrasado(ultimo: number) {
  const [si, setSi] = useState(false);
  useEffect(() => {
    const mirar = () => setSi(!document.hidden && Date.now() - ultimo > 7000);
    mirar();
    const t = window.setInterval(mirar, 1000);
    return () => window.clearInterval(t);
  }, [ultimo]);
  return si;
}

export function Tope({ k, t, back, children }: { k: string; t: string; back: () => void; children?: ReactNode }) {
  return (
    <header className="hdr">
      <div className="row" style={{ gap: 12, minWidth: 0 }}>
        <button className="back" type="button" onClick={back} aria-label="Volver"><ChevronLeft /></button>
        <div style={{ minWidth: 0 }}>
          <div className="kick">{k}</div>
          <h1 className="hd ttl">{t}</h1>
        </div>
      </div>
      {children}
    </header>
  );
}

/** Todavía no se sabe si hay una partida. */
export function Esperando({ sinSenal, error, retry, porque }: { sinSenal: boolean; error: boolean; retry: () => void; porque: string }) {
  if (sinSenal)
    return (
      <div className="cs-b cs-centro">
        <WifiOff size={56} aria-hidden="true" />
        <h2 className="hd cs-gigante">Sin señal</h2>
        <p style={{ margin: 0 }}>{porque}</p>
        <button type="button" className="btn" onClick={retry}><RotateCcw aria-hidden="true" />Reintentar</button>
      </div>
    );
  if (error) return <div className="cs-b"><ErrorState retry={retry} /></div>;
  return <div className="cs-b cs-centro"><span className="hv-carga" role="status" aria-label="Cargando" /></div>;
}

export const SinSenal = ({ children }: { children: ReactNode }) => <div className="cs-sin" role="status"><WifiOff size={18} aria-hidden="true" />{children}</div>;
