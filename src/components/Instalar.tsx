import { useState, type ReactNode } from "react";
import { Bell, BellOff, BellRing, Check, Copy, Download, Ellipsis, EllipsisVertical, Menu, Share, SquarePlus, ToggleRight } from "lucide-react";
import { errorText } from "../data/hooks";
import { apagarAvisos, prenderAvisos, useAvisos } from "../lib/avisos";
import { instalada, instalar, navegador, useInstalar, type Navegador } from "../lib/instalar";
import { haptic } from "../lib/motion";
import { os } from "../lib/plataforma";
import { useApp } from "../state";
import { Sheet } from "./ui";

/** Previa y Hoy: instalar la app en el celular y prender los avisos. `pedir` pregunta quién sos. */
export default function Instalar({ pedir }: { pedir?: () => void }) {
  const { directo, recien } = useInstalar();
  const avisos = useAvisos();
  const [pasos, setPasos] = useState(false);
  const o = os();
  const falta = o !== "otro" && !instalada();
  if (!falta && avisos === "no") return null;
  return (
    <section className="card inst" aria-label="La app en tu celular">
      {falta && (
        <>
          <div className="row" style={{ gap: 12 }}>
            <img src="/icon-192.png" alt="" width={48} height={48} className="inst-ic" />
            <span style={{ flex: 1, minWidth: 0 }}>
              <span className="hd" style={{ fontSize: 17, display: "block" }}>{recien ? "¡Instalada!" : "Llevala en el celu"}</span>
              <span className="mut" style={{ fontSize: 13.5, lineHeight: 1.4 }}>
                {recien ? "Buscá «Floripa» entre tus apps y abrila desde ahí." : `Con ícono propio y sin señal también abre.${o === "ios" ? " En iPhone, además, es la única forma de recibir avisos." : ""}`}
              </span>
            </span>
          </div>
          {!recien && (
            <button className="btn btn-y" type="button" onClick={() => void instalar().then((ok) => !ok && setPasos(true))}>
              <Download aria-hidden="true" />
              Instalar la app
            </button>
          )}
        </>
      )}
      {avisos !== "no" && <Avisos pedir={pedir} />}
      {pasos && <Pasos directo={directo} close={() => setPasos(false)} />}
    </section>
  );
}

/** Prender o apagar los avisos de este celular. */
export function Avisos({ pedir }: { pedir?: () => void }) {
  const { me, showToast } = useApp();
  const estado = useAvisos();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  if (estado === "no") return null;
  const hacer = async (f: () => Promise<unknown>) => {
    setBusy(true);
    setErr(null);
    try {
      await f();
    } catch (e) {
      setErr(/modo_prueba/.test(String(e)) ? errorText(e) : "No se pudo. Probá de nuevo con mejor señal.");
    }
    setBusy(false);
  };
  const prender = () => {
    if (!me) return pedir?.();
    void hacer(async () => {
      if (!(await prenderAvisos(me))) return setErr("Falta el permiso. Tocá de nuevo y elegí «Permitir».");
      haptic([15, 40, 25]);
      showToast("Avisos prendidos");
    });
  };
  if (estado === "prendido")
    return (
      <div className="avi">
        <BellRing size={20} aria-hidden="true" />
        <span><b>Avisos prendidos</b>{err && <small className="avi-err" role="alert">{err}</small>}</span>
        <button className="pill" type="button" disabled={busy} onClick={() => void hacer(apagarAvisos)}>Apagar</button>
      </div>
    );
  if (estado === "bloqueado")
    return (
      <div className="avi">
        <BellOff size={20} aria-hidden="true" />
        <span><b>Avisos bloqueados</b><small>{os() === "android" ? "Ajustes del celular → Aplicaciones → " + (instalada() ? "Floripa" : "tu navegador") + " → Notificaciones → Permitir." : `Se habilitan en los ajustes del celular, en las notificaciones de ${os() === "ios" || instalada() ? "Floripa" : "tu navegador"}.`}</small></span>
      </div>
    );
  return (
    <div className="avi avi-off">
      <Bell size={20} aria-hidden="true" />
      <span><b>Enterate al toque</b><small>Planes nuevos, gastos que te tocan e historias.</small>{err && <small className="avi-err" role="alert">{err}</small>}</span>
      <button className="pill avi-on" type="button" disabled={busy} onClick={prender}>{busy ? "Un segundo…" : "Avisarme"}</button>
    </div>
  );
}

type Paso = [icono: typeof Share, texto: ReactNode];
const COMPARTIR = <b>Compartir</b>;
const INICIO: Paso = [SquarePlus, <>Bajá y tocá <b>Agregar a Inicio</b>. Si no está, al final tocá <b>Editar acciones</b> y sumalo.</>];
const APP_WEB: Paso = [ToggleRight, <>Dejá prendido <b>Abrir como app web</b> (si aparece) y tocá <b>Agregar</b>.</>];
// Los nombres de los botones salen de la ayuda de Apple y de Google (docs/SPEC.md §22).
const PASOS: Record<Exclude<Navegador, "dentro">, Paso[]> = {
  safari: [[Share, <>Tocá {COMPARTIR}. Si no lo ves, abrí primero el menú de la barra de direcciones (<Ellipsis size={16} aria-label="tres puntitos" />).</>], INICIO, APP_WEB],
  "chrome-ios": [[Share, <>Tocá {COMPARTIR}, a la derecha de la barra de direcciones.</>], [SquarePlus, <>Bajá y tocá <b>Agregar a Inicio</b> o <b>Agregar a la pantalla principal</b>.</>], APP_WEB],
  "otro-ios": [[Share, <>Abrí el menú de tu navegador y tocá {COMPARTIR}.</>], INICIO, APP_WEB],
  chrome: [[EllipsisVertical, <>Tocá los <b>tres puntitos</b>, a la derecha de la barra de direcciones.</>], [SquarePlus, <>Tocá <b>Instalar y crear acceso directo</b> o <b>Agregar a la pantalla principal</b>.</>], [Download, <>Confirmá con <b>Instalar</b>.</>]],
  samsung: [[Menu, <>Tocá el <b>menú</b> de abajo a la derecha.</>], [SquarePlus, <>Tocá <b>Agregar página a</b> y elegí <b>Pantalla de inicio</b>.</>], [Download, <>Confirmá con <b>Agregar</b>.</>]],
  firefox: [[EllipsisVertical, <>Tocá los <b>tres puntitos</b>.</>], [SquarePlus, <>Tocá <b>Instalar</b> o <b>Agregar a pantalla de inicio</b>.</>], [Download, <>Confirmá con <b>Agregar</b>.</>]],
};
const NOMBRE: Record<Navegador, string> = { safari: "Safari", "chrome-ios": "Chrome", "otro-ios": "tu navegador", chrome: "Chrome", samsung: "Samsung Internet", firefox: "Firefox", dentro: "" };

function Pasos({ directo, close }: { directo: boolean; close: () => void }) {
  const nav = navegador(navigator.userAgent);
  const ios = os() === "ios";
  const bueno = ios ? "Safari" : "Chrome";
  return (
    <Sheet label="Instalar la app" onClose={close}>
      <div className="hd" style={{ fontSize: 21 }}>{nav === "dentro" ? `Abrila en ${bueno}` : ios ? "En iPhone son 3 toques" : "Instalar la app"}</div>
      {/* Chrome habilita la instalación directa recién a los 30 segundos de estar en la página. */}
      {directo ? (
        <button className="btn btn-y" type="button" onClick={() => void instalar().then((ok) => ok && close())}>
          <Download aria-hidden="true" />
          Instalar ahora
        </button>
      ) : nav === "dentro" ? (
        <p style={{ margin: 0, lineHeight: 1.45 }}>Estás dentro de otra app y desde acá no se puede instalar. Copiá el link, pegalo en {bueno} y tocá de nuevo «Instalar la app».</p>
      ) : (
        <>
          <span className="mut" style={{ fontSize: 14 }}>{ios ? `Apple no deja hacerlo con un botón. En ${NOMBRE[nav]}:` : `En ${NOMBRE[nav]}:`}</span>
          <ol className="pasos stg">
            {PASOS[nav].map(([I, t], i) => (
              <li key={i}>
                <span className="paso-i"><I size={24} aria-hidden="true" /><i aria-hidden="true">{i + 1}</i></span>
                <span>{t}</span>
              </li>
            ))}
          </ol>
          <p className="mut" style={{ margin: 0, fontSize: 13.5, lineHeight: 1.45 }}>
            {ios ? "Después abrila desde el ícono, elegí quién sos y tocá «Avisarme»." : "O esperá unos segundos acá: si tu navegador deja, aparece el botón para instalarla directo. Si ya la tenés, buscá «Floripa» entre tus apps."}
            {ios && nav !== "safari" && " ¿No te aparece la opción? Copiá el link y abrilo en Safari."}
          </p>
        </>
      )}
      {(nav === "dentro" || (ios && nav !== "safari")) && <Copiar />}
    </Sheet>
  );
}

function Copiar() {
  const [ok, setOk] = useState(false);
  const link = window.location.origin;
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setOk(true);
      haptic(15);
    } catch {
      window.prompt("Copiá el link:", link);
    }
  };
  return (
    <button className="btn btn-gh" type="button" onClick={() => void copiar()}>
      {ok ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
      {ok ? "Link copiado" : "Copiar el link"}
    </button>
  );
}
