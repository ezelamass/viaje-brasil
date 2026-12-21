import { useEffect, useRef, useState, type ReactNode } from "react";
import { Calendar, Camera, CloudSun, Gamepad2, Trophy, Utensils, Wallet, type LucideIcon } from "lucide-react";
import { Marca } from "../components/Marca";
import { haptic } from "../lib/motion";

const KEY = "viaje.bienvenida";
export const seenWelcome = () => localStorage.getItem(KEY) === "1";

/** Pantalla de carga: la marca se arma (losango, círculo, banda) mientras la app carga detrás. */
export function Splash({ leaving }: { leaving: boolean }) {
  return (
    <div className={`splash ${leaving ? "out" : ""}`} role="status" aria-label="Cargando Floripa 2027">
      <div className="splash-mark">
        <Marca size={132} bg={false} animated />
      </div>
      <div className="splash-w hd">Floripa</div>
      <div className="splash-y">3 → 10 · ene · 2027</div>
      <div className="splash-dots" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
    </div>
  );
}

type Slide = { tone: "verde" | "azul" | "amar"; kicker: string; title: string; body: string; art: ReactNode };

const Feature = ({ icon: I, label }: { icon: LucideIcon; label: string }) => (
  <span className="feat">
    <span className="feat-ic">
      <I aria-hidden="true" />
    </span>
    {label}
  </span>
);

const SLIDES: Slide[] = [
  {
    tone: "verde",
    kicker: "Bem-vindos",
    title: "Floripa 2027",
    body: "Doce amigos, tres equipos y una casa. Del 3 al 10 de enero.",
    art: <Marca size={168} bg={false} animated />,
  },
  {
    tone: "azul",
    kicker: "Todo en un lugar",
    title: "El viaje, sin el grupo de WhatsApp",
    body: "Qué hacemos cada día, quién pagó qué, a quién le toca cocinar y si pinta playa.",
    art: (
      <div className="feats">
        <Feature icon={Calendar} label="Plan" />
        <Feature icon={Wallet} label="Gastos" />
        <Feature icon={Utensils} label="Comida" />
        <Feature icon={CloudSun} label="Clima" />
      </div>
    ),
  },
  {
    tone: "amar",
    kicker: "Se juega",
    title: "Sumá puntos todo el viaje",
    body: "Juegos en persona, un desafío de foto por día con tu dupla y un premio para el primero.",
    art: (
      <div className="feats">
        <Feature icon={Gamepad2} label="Juegos" />
        <Feature icon={Camera} label="Desafío" />
        <Feature icon={Trophy} label="Premio" />
      </div>
    ),
  },
];

/**
 * Primera vez que se abre la app: tres pantallas, sin saltear. Es un carril con las tres una al
 * lado de la otra que se corre entero (y sigue al dedo), en vez de montar y desmontar cada una:
 * así ir y volver no deja nada a mitad de animación.
 */
export default function Bienvenida({ done }: { done: () => void }) {
  const [i, setI] = useState(0);
  const [drag, setDrag] = useState(0);
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  const width = useRef(1);
  const last = SLIDES.length - 1;

  const go = (n: number) => {
    const to = Math.max(0, Math.min(last, n));
    if (to !== i) haptic();
    setI(to);
    setDrag(0);
  };
  const finish = () => {
    localStorage.setItem(KEY, "1");
    done();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(i + 1);
      if (e.key === "ArrowLeft") go(i - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const end = () => {
    if (!start.current) return;
    start.current = null;
    if (Math.abs(drag) > width.current * 0.18) go(i + (drag < 0 ? 1 : -1));
    else setDrag(0);
  };

  return (
    <div className={`bv t-${SLIDES[i].tone}`}>
      <div
        className="bv-vp"
        onPointerDown={(e) => {
          width.current = e.currentTarget.clientWidth || 1;
          start.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
        }}
        onPointerMove={(e) => {
          if (!start.current || start.current.id !== e.pointerId) return;
          let dx = e.clientX - start.current.x;
          // En los bordes cuesta más arrastrar: se nota que no hay más.
          if ((i === 0 && dx > 0) || (i === last && dx < 0)) dx /= 3;
          setDrag(dx);
        }}
        onPointerUp={end}
        onPointerCancel={end}
      >
        <div className={`bv-track ${start.current ? "drag" : ""}`} style={{ transform: `translateX(calc(${-i * 100}% + ${drag}px))` }}>
          {SLIDES.map((s, j) => (
            <section key={s.title} className={`bv-slide ${j === i ? "on" : ""}`} aria-hidden={j !== i} aria-roledescription="pantalla">
              <div className="bv-art">{s.art}</div>
              <div className="bv-k">{s.kicker}</div>
              <h1 className="bv-h hd">{s.title}</h1>
              <p className="bv-p">{s.body}</p>
            </section>
          ))}
        </div>
      </div>
      <div className="bv-foot">
        <div className="bv-dots" aria-label={`Pantalla ${i + 1} de ${SLIDES.length}`}>
          {SLIDES.map((x, j) => (
            <button key={x.title} type="button" aria-label={`Ir a la pantalla ${j + 1}`} className={j === i ? "on" : ""} onClick={() => go(j)} />
          ))}
        </div>
        <button className="btn bv-cta" onClick={() => (i === last ? finish() : go(i + 1))}>
          {i === last ? "Empezar" : "Siguiente"}
        </button>
      </div>
    </div>
  );
}
