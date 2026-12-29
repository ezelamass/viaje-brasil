import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, SwitchCamera, X } from "lucide-react";
import { armar, captura, type Foto } from "../lib/dosfotos";
import { useAtras } from "../lib/atras";
import { anotarFalla } from "../lib/fallas";
import { haptic } from "../lib/motion";
import { Capa } from "./Visor";

type Lado = "environment" | "user";
const otra = (l: Lado): Lado => (l === "user" ? "environment" : "user");
const espera = (ms: number) => new Promise<void>((ok) => window.setTimeout(ok, ms));
const apagar = (s: MediaStream | null) => s?.getTracks().forEach((t) => t.stop());

/** ¿Este navegador deja usar la cámara dentro de la app? Si no, queda la cámara del celular. */
export const hayCamara = () => !!navigator.mediaDevices?.getUserMedia;

/**
 * Cámara con las dos fotos, como BeReal. iPhone y muchos Android no dejan prender las dos cámaras a la vez
 * desde la web: un toque saca la principal, cambia sola a la otra y la saca a la cuenta de 3.
 */
export default function CamaraDoble({ onFoto, onNativa, close }: { onFoto: (f: Foto, aviso?: string) => void; onNativa: () => void; close: () => void }) {
  useAtras(close);
  const [lado, setLado] = useState<Lado>("environment");
  const [doble, setDoble] = useState(true);
  const [hayDos, setHayDos] = useState(true);
  const [paso, setPaso] = useState<"abriendo" | "lista" | "segunda" | "error">("abriendo");
  const [vuelta, setVuelta] = useState(0);
  const [fija, setFija] = useState<string | null>(null);
  const [cuenta, setCuenta] = useState(0);
  const [sinPermiso, setSinPermiso] = useState(false);
  const [sinMemoria, setSinMemoria] = useState(false);
  const grande = useRef<HTMLVideoElement>(null);
  const chico = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  // Cada vez que se cierra, se da vuelta o se va a otra app, lo que estaba en camino deja de valer.
  const turno = useRef(0);

  const soltar = useCallback(() => {
    apagar(stream.current);
    stream.current = null;
  }, []);

  const conectar = useCallback(
    async (l: Lado, video: HTMLVideoElement, t: number) => {
      soltar(); // iPhone no abre la segunda si la primera sigue prendida
      const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: l }, width: { ideal: 1920 }, height: { ideal: 1440 } } });
      if (t !== turno.current) {
        apagar(s);
        throw new Error("cancelado");
      }
      stream.current = s;
      video.srcObject = s;
      await video.play();
      for (let i = 0; !video.videoWidth && i < 40; i++) await espera(50);
      if (!video.videoWidth) throw new Error("sin_imagen");
      return s.getVideoTracks()[0]?.getSettings().deviceId;
    },
    [soltar],
  );

  useEffect(() => {
    const t = ++turno.current;
    setPaso("abriendo");
    setFija(null);
    setCuenta(0);
    conectar(lado, grande.current!, t).then(
      async () => {
        if (t !== turno.current) return;
        setPaso("lista");
        const n = await navigator.mediaDevices.enumerateDevices?.().then((d) => d.filter((x) => x.kind === "videoinput").length, () => 2);
        if (t === turno.current) setHayDos(n !== 1);
      },
      (e) => {
        if (t !== turno.current) return;
        soltar();
        anotarFalla("camara abrir", e);
        setSinPermiso(e instanceof Error && e.name === "NotAllowedError");
        setPaso("error");
      },
    );
    return () => {
      turno.current++;
      soltar();
    };
  }, [lado, vuelta, conectar, soltar]);

  // Al ir a otra app el celular corta la cámara: se suelta y, al volver, arranca de nuevo.
  useEffect(() => {
    const v = () => {
      if (document.hidden) {
        turno.current++;
        soltar();
      } else setVuelta((n) => n + 1);
    };
    document.addEventListener("visibilitychange", v);
    return () => document.removeEventListener("visibilitychange", v);
  }, [soltar]);

  const dos = doble && hayDos;
  const entregar = (una: HTMLCanvasElement, otraFoto: HTMLCanvasElement | null, aviso?: string) => {
    let f: Foto;
    try {
      f = armar(una, otraFoto);
    } catch (e) {
      anotarFalla("camara armar", e);
      turno.current++;
      soltar();
      setFija(null);
      setSinMemoria(true);
      return setPaso("error");
    }
    onFoto(f, aviso);
  };
  const sacar = async () => {
    if (paso !== "lista" || !grande.current || !chico.current) return;
    const t = turno.current;
    const una = captura(grande.current, lado === "user");
    const id = stream.current?.getVideoTracks()[0]?.getSettings().deviceId;
    haptic();
    if (!dos) return entregar(una, null);
    setFija(una.toDataURL("image/jpeg", 0.7));
    setPaso("segunda");
    let selfie: HTMLCanvasElement | null = null;
    try {
      const abierta = conectar(otra(lado), chico.current, t);
      const id2 = await Promise.race([abierta, espera(7000).then(() => { throw new Error("tarde"); })]);
      if (id && id === id2) throw new Error("misma_camara");
      for (const n of [3, 2, 1]) {
        if (t !== turno.current) return;
        setCuenta(n);
        await espera(700); // de paso la cámara ajusta la luz
      }
      if (t !== turno.current) return;
      selfie = captura(chico.current, lado !== "user");
      haptic();
    } catch (e) {
      if (t !== turno.current) return;
      anotarFalla("camara segunda", e);
    }
    turno.current++; // si la segunda llega tarde, se apaga sola
    soltar();
    entregar(una, selfie, selfie ? undefined : "No se pudo usar la otra cámara: quedó una sola foto.");
  };

  return (
    <Capa>
      <div className="hv cam" role="dialog" aria-modal="true" aria-label="Cámara">
        <div className="hv-caja cam-caja">
          <div className="row">
            <span className="hd" style={{ flex: 1, fontSize: 16 }} aria-live="polite">
              {paso === "segunda" ? (lado === "user" ? "Ahora la de atrás" : "Ahora vos: mirá a la cámara") : dos ? "Dos fotos en una" : "Una foto"}
            </span>
            <button className="hv-ic" type="button" onClick={close} aria-label="Cerrar la cámara"><X aria-hidden="true" /></button>
          </div>
          <div className="cam-foto">
            <video ref={grande} className={lado === "user" ? "espejo" : ""} playsInline muted aria-hidden="true" />
            {fija && <img src={fija} alt="" />}
            <div className={`cam-chica ${paso === "segunda" ? "on" : ""}`}>
              <video ref={chico} className={lado === "user" ? "" : "espejo"} playsInline muted aria-hidden="true" />
            </div>
            {paso === "lista" && dos && <div className="cam-hueco" aria-hidden="true">{lado === "user" ? "Atrás" : "Vos"}</div>}
            {paso === "segunda" && cuenta > 0 && <b key={cuenta} className="hd cam-n" aria-hidden="true">{cuenta}</b>}
            {paso === "abriendo" && <span className="hv-carga" role="status" aria-label="Abriendo la cámara" />}
            {paso === "error" && (
              <div className="cam-err" role="alert">
                <b>{sinMemoria ? "No se pudo guardar la foto" : sinPermiso ? "Falta el permiso de la cámara" : "No se pudo abrir la cámara"}</b>
                <span>{sinMemoria ? "El celular se quedó sin memoria. Cerrá otras apps y probá de nuevo." : sinPermiso ? "Habilitalo en los ajustes del navegador para sacar las dos fotos." : "Fijate que no la esté usando otra app."}</span>
                <button type="button" className="btn hv-re" onClick={onNativa}><Camera aria-hidden="true" />Usar la cámara del celular</button>
              </div>
            )}
          </div>
          <div className="cam-pie">
            {hayDos ? (
              <button type="button" className="cam-op" aria-pressed={doble} disabled={paso !== "lista"} onClick={() => setDoble(!doble)}>{doble ? "2 fotos" : "1 foto"}</button>
            ) : <span />}
            <button type="button" className="cam-tiro" disabled={paso !== "lista"} onClick={() => void sacar()} aria-label={dos ? "Sacar las dos fotos" : "Sacar la foto"} />
            {hayDos ? (
              <button type="button" className="cam-op" disabled={paso !== "lista"} onClick={() => setLado(otra(lado))} aria-label="Dar vuelta la cámara"><SwitchCamera aria-hidden="true" /></button>
            ) : <span />}
          </div>
        </div>
      </div>
    </Capa>
  );
}
