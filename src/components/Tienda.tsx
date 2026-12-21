import { ARQ, os } from "../lib/plataforma";

const Apple = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
    <path fill="currentColor" d="M16.37 12.62c-.02-2.4 1.96-3.56 2.05-3.62-1.12-1.63-2.86-1.86-3.48-1.88-1.48-.15-2.89.87-3.64.87-.76 0-1.91-.85-3.14-.83-1.61.02-3.1.94-3.93 2.38-1.68 2.9-.43 7.2 1.2 9.56.8 1.15 1.75 2.44 2.99 2.4 1.2-.05 1.65-.78 3.1-.78 1.44 0 1.85.78 3.12.75 1.29-.02 2.1-1.17 2.89-2.33.91-1.33 1.29-2.63 1.3-2.7-.03-.01-2.49-.96-2.52-3.8zM13.98 5.57c.66-.8 1.11-1.92.99-3.03-.95.04-2.11.64-2.8 1.44-.61.71-1.15 1.85-1.01 2.94 1.07.08 2.16-.54 2.82-1.35z" />
  </svg>
);

const Play = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
    <path fill="#00D7FE" d="M3.6 2.3c-.2.2-.3.6-.3 1v17.4c0 .4.1.8.3 1l9.7-9.7z" />
    <path fill="#FFCE00" d="m16.6 15.3-3.3-3.3 3.3-3.3 3.9 2.2c1.1.6 1.1 1.6 0 2.2z" />
    <path fill="#FF3A44" d="m16.6 15.3-3.3-3.3-9.7 9.7c.4.4 1 .4 1.7 0z" />
    <path fill="#00F076" d="M16.6 8.7 5.3 2.3c-.7-.4-1.3-.4-1.7 0l9.7 9.7z" />
  </svg>
);

/**
 * Botón de descarga de ARQ que lleva directo a la tienda del celular: App Store en iPhone/iPad,
 * Play Store en Android (el link de Play abre la app de la tienda). En la compu, los dos.
 */
export function DescargarArq() {
  const o = os();
  const show = o === "otro" ? (["ios", "android"] as const) : ([o] as const);
  return (
    <div className="row" style={{ gap: 8, flexWrap: "wrap", marginTop: 8 }}>
      {show.map((s) => (
        <a key={s} className="tienda" href={ARQ[s]} target="_blank" rel="noreferrer">
          {s === "ios" ? <Apple /> : <Play />}
          <span>
            <small>{s === "ios" ? "Descargar en" : "Disponible en"}</small>
            {s === "ios" ? "App Store" : "Google Play"}
          </span>
        </a>
      ))}
    </div>
  );
}
