import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal, flushSync } from "react-dom";
import { ChevronLeft, ChevronRight, HeartPulse, Users, RefreshCw, TriangleAlert, WifiOff, Waves, Mountain, Ship, Music, Dices, type LucideIcon } from "lucide-react";
import { usePhotos } from "../data/hooks";
import { initials, teamCls, teamOf, nameOf, team } from "../data/roster";
import type { Kind, TeamId } from "../data/types";
import { ghostExit, useCountUp } from "../lib/motion";
import { BRANDS, type Brand } from "../data/brands";
import { useApp } from "../state";
import { useAtras } from "../lib/atras";

/** Tu cara: abre el menú con la información de emergencia y el cambio de persona. */
export function Yo() {
  const { me, setMe, sos, setSos } = useApp();
  const [menu, setMenu] = useState(false);
  if (!me) return null;
  const ir = (f: () => void) => () => {
    setMenu(false);
    f();
  };
  return (
    <>
      <button className={`av ${teamCls(teamOf(me))}`} onClick={() => setMenu(true)} aria-haspopup="dialog" aria-label={`Sos ${nameOf(me)}, equipo ${team(teamOf(me))?.name}. Abrir menú`}>
        <Face id={me} />
      </button>
      {menu && (
        <Sheet label="Menú" onClose={() => setMenu(false)}>
          <h2 className="hd" style={{ margin: 0, fontSize: 22 }}>{nameOf(me)}</h2>
          <button type="button" className="card em-ll" onClick={ir(() => setSos(true))}>
            <span className="kic em-rojo" aria-hidden="true"><HeartPulse size={22} /></span>
            <span style={{ flex: 1 }}>
              <b>Información de emergencia</b>
              <span className="mut">A quién llamar y los datos de todos</span>
            </span>
            <ChevronRight size={20} aria-hidden="true" />
          </button>
          <button type="button" className="card em-ll" onClick={ir(() => {
              // Primero vuelve la pantalla de abajo: es la que pregunta quién sos al quedar sin nadie.
              if (sos) flushSync(() => setSos(false));
              setMe(null);
            })}>
            <span className="kic" aria-hidden="true"><Users size={22} /></span>
            <b style={{ flex: 1 }}>Cambiar de persona</b>
            <ChevronRight size={20} aria-hidden="true" />
          </button>
        </Sheet>
      )}
    </>
  );
}

export function Header({ kicker, title, back }: { kicker: string; title: string; back?: () => void }) {
  return (
    <>
      <header className="hdr">
        <div className="row" style={{ gap: 12, minWidth: 0 }}>
          {back && (
            <button className="back" onClick={back} aria-label="Volver">
              <ChevronLeft />
            </button>
          )}
          <div style={{ minWidth: 0 }}>
            <div className="kick">{kicker}</div>
            <h1 className="hd ttl">{title}</h1>
          </div>
        </div>
        <Yo />
      </header>
    </>
  );
}

/** Cara de un integrante: la foto si hay, si no las iniciales. El color del equipo queda en el borde. */
export function Face({ id }: { id: string }) {
  const src = usePhotos().data?.[id];
  return src ? <img src={src} alt="" draggable={false} /> : <>{initials(id)}</>;
}

export function MemberChip({ id, size = "s", off, className = "" }: { id: string; size?: "" | "s" | "xs"; off?: boolean; className?: string }) {
  return (
    <span className={`chip ${size} ${teamCls(teamOf(id))} ${off ? "off" : ""} ${className}`} title={nameOf(id)} aria-label={nameOf(id)}>
      <Face id={id} />
    </span>
  );
}

export function TeamChip({ id, size = "s" }: { id: TeamId; size?: "" | "s" | "xs" }) {
  const t = team(id);
  return (
    <span className={`chip ${size} ${t?.cls}`} aria-label={`Equipo ${t?.name}`}>
      {t?.short}
    </span>
  );
}

export const KIND: Record<Kind, { icon: LucideIcon; label: string }> = {
  playa: { icon: Waves, label: "Playa" },
  trilha: { icon: Mountain, label: "Trilha" },
  barco: { icon: Ship, label: "Barco" },
  salida: { icon: Music, label: "Salida" },
  otro: { icon: Dices, label: "Otro" },
};

export function KindIcon({ kind }: { kind: Kind }) {
  const I = KIND[kind].icon;
  return (
    <div className="ic" aria-label={KIND[kind].label} role="img">
      <I aria-hidden="true" />
    </div>
  );
}

/** Hoja inferior. Cierra con el fondo, con Escape o con el botón de volver del celular no (a propósito: no se pierde un formulario por error). */
/** Capa que se cierra con el «atrás» del celular, para lo que se muestra según una condición. */
export function Atras({ close }: { close: () => void }) {
  useAtras(close);
  return null;
}

export function Sheet({ label, onClose, children, as = "div", onSubmit }: { label: string; onClose: () => void; children: ReactNode; as?: "div" | "form"; onSubmit?: () => void }) {
  useAtras(onClose);
  const ref = useRef<HTMLElement>(null);
  const dim = useRef<HTMLButtonElement>(null);
  // Cualquier forma de cerrar (fondo, Escape, guardar) deja una salida de 240 ms que baja acelerando.
  useLayoutEffect(() => {
    const panel = ref.current;
    const bg = dim.current;
    return () => {
      ghostExit(bg, 240);
      ghostExit(panel, 240);
    };
  }, []);
  // onClose llega como flecha nueva en cada render del padre. Si el efecto dependiera de ella,
  // cada refresco de 15 s le sacaría el foco al campo que estás tipeando y cerraría el teclado.
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close.current();
    window.addEventListener("keydown", onKey);
    ref.current?.focus({ preventScroll: true });
    return () => {
      window.removeEventListener("keydown", onKey);
      prev?.focus?.({ preventScroll: true });
    };
  }, []);
  const props = {
    className: "sheet",
    role: "dialog",
    "aria-modal": true,
    "aria-label": label,
    tabIndex: -1,
    ref: ref as never,
  };
  // Se monta sobre toda la app, no dentro de la lista que scrollea.
  const host = document.querySelector(".app") ?? document.body;
  return createPortal(
    <>
      <button ref={dim} className="dim" aria-label="Cerrar" onClick={onClose} type="button" />
      {as === "form" ? (
        <form
          {...props}
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit?.();
          }}
        >
          <div className="grab" aria-hidden="true" />
          {children}
        </form>
      ) : (
        <div {...props}>
          <div className="grab" aria-hidden="true" />
          {children}
        </div>
      )}
    </>,
    host,
  );
}

export function Skeleton({ blocks = [150, 140, 92, 72, 72] }: { blocks?: number[] }) {
  return (
    <div className="col" style={{ gap: 12 }} aria-busy="true" aria-label="Cargando">
      {blocks.map((h, i) => (
        <div key={i} className="skel" style={{ height: h }} />
      ))}
    </div>
  );
}

export function ErrorState({ retry }: { retry: () => void }) {
  return (
    <div className="col" style={{ alignItems: "center", textAlign: "center", gap: 14, padding: "40px 0" }}>
      <div className="ic" style={{ width: 72, height: 72, borderRadius: 22 }}>
        <TriangleAlert aria-hidden="true" />
      </div>
      <div className="hd" style={{ fontSize: 20 }}>No cargó</div>
      <button className="btn" onClick={retry}>
        <RefreshCw aria-hidden="true" />
        Reintentar
      </button>
    </div>
  );
}

export function OfflineBadge({ at }: { at: number }) {
  const time = at ? new Date(at).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", hour12: false }) : null;
  return (
    <div className="offline" role="status">
      <span className="dot" aria-hidden="true" />
      <WifiOff aria-hidden="true" />
      Sin señal{time ? ` · datos de las ${time}` : ""}
    </div>
  );
}

export function Empty({ icon: I, title, action }: { icon: LucideIcon; title: string; action?: ReactNode }) {
  return (
    <div className="col" style={{ alignItems: "center", textAlign: "center", gap: 12, padding: "28px 0" }}>
      <div style={{ width: 96, height: 96, borderRadius: 48, background: "var(--sand2)", border: "2px solid var(--ink)", display: "flex", alignItems: "center", justifyContent: "center" }} className="pop">
        <I size={42} strokeWidth={1.6} aria-hidden="true" />
      </div>
      <div className="mut" style={{ fontWeight: 600 }}>{title}</div>
      {action}
    </div>
  );
}

export const uid = () => crypto.randomUUID();

/** Cifra que cuenta hasta su valor. `format` decide cómo se escribe (moneda, puntos). */
export function Num({ value, format = (n) => String(Math.round(n)), ms, from }: { value: number; format?: (n: number) => string; ms?: number; from?: number }) {
  const shown = useCountUp(value, ms, from);
  return <span className="num">{format(shown)}</span>;
}

/** Logo oficial de una app, en su color. Decorativo: el texto de al lado dice qué app es. */
export function BrandGlyph({ brand, size = 20, color }: { brand: Brand; size?: number; color?: string }) {
  const b = BRANDS[brand];
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill={color ?? b.hex} aria-hidden="true" focusable="false" style={{ flex: "none" }}>
      <path d={b.path} />
    </svg>
  );
}

/** Logo en su baldosa: para la cabeza de una tarjeta que abre esa app. */
export function BrandTile({ brand, size = 42 }: { brand: Brand; size?: number }) {
  return (
    <span className="brand" style={{ width: size, height: size }} aria-hidden="true">
      <BrandGlyph brand={brand} size={Math.round(size * 0.55)} />
    </span>
  );
}
