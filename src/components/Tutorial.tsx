import { useState } from "react";
import { CirclePlay, Play, WifiOff, X } from "lucide-react";
import { useAtras } from "../lib/atras";
import { Capa } from "./Visor";

/** «Ver cómo se juega»: abre el video a pantalla completa. No se guarda para usar sin señal: pesa más que toda la app. */
export default function Tutorial({ className = "" }: { className?: string }) {
  const [ver, setVer] = useState(false);
  return (
    <>
      <button type="button" className={`tuto-b ${className}`} onClick={() => setVer(true)}>
        <CirclePlay aria-hidden="true" />
        Ver cómo se juega
        <span>1 min</span>
      </button>
      {ver && <Pantalla close={() => setVer(false)} />}
    </>
  );
}

function Pantalla({ close }: { close: () => void }) {
  useAtras(close);
  const [fallo, setFallo] = useState(false);
  const [fin, setFin] = useState(false);
  return (
    <Capa>
      <div className="tuto" role="dialog" aria-modal="true" aria-label="Cómo se juega Código secreto" data-ocupada>
        {fallo ? (
          <div className="tuto-no" role="alert">
            <WifiOff size={44} aria-hidden="true" />
            <b>El video no cargó. Fijate la señal.</b>
            <button type="button" className="btn btn-y" onClick={() => setFallo(false)}>Reintentar</button>
          </div>
        ) : (
          <video src="/tutorial/codigo-secreto.mp4" poster="/tutorial/codigo-secreto.jpg" controls autoPlay playsInline controlsList="nodownload" onError={() => setFallo(true)} onEnded={() => setFin(true)} onPlay={() => setFin(false)} />
        )}
        {fin && !fallo && <button type="button" className="btn btn-y tuto-fin" onClick={close}><Play aria-hidden="true" />Listo, a jugar</button>}
        <button type="button" className="cs-x tuto-x" onClick={close} aria-label="Cerrar" autoFocus><X aria-hidden="true" /></button>
      </div>
    </Capa>
  );
}
