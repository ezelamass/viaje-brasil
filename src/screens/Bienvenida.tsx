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

/** Primera vez que se abre la app: tres pantallas y a jugar. Se desliza con el dedo. */
export default function Bienvenida({ done }: { done: () => void }) {
  const [i, setI] = useState(0);
  const [dir, setDir] = useState(1);
  const start = useRef<number | null>(null);
  const last = SLIDES.length - 1;
  const s = SLIDES[i];

  const go = (n: number) => {
    if (n < 0 || n > last) return;
    setDir(n > i ? 1 : -1);
    setI(n);
    haptic();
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

  return (
    <div
      className={`bv t-${s.tone}`}
      onPointerDown={(e) => (start.current = e.clientX)}
      onPointerUp={(e) => {
        if (start.current == null) return;
        const dx = e.clientX - start.current;
        start.current = null;
        if (Math.abs(dx) > 50) go(i + (dx < 0 ? 1 : -1));
      }}
    >
      <div className="bv-top">
        {i < last ? (
          <button className="bv-skip" onClick={finish}>
            Saltar
          </button>
        ) : (
          <span />
        )}
      </div>
      <div className={`bv-slide ${dir > 0 ? "fwd" : "back"}`} key={i} aria-live="polite">
        <div className="bv-art">{s.art}</div>
        <div className="bv-k">{s.kicker}</div>
        <h1 className="bv-h hd">{s.title}</h1>
        <p className="bv-p">{s.body}</p>
      </div>
      <div className="bv-foot">
        <div className="bv-dots" role="tablist" aria-label="Pantallas">
          {SLIDES.map((x, j) => (
            <button key={x.title} role="tab" aria-selected={j === i} aria-label={`Pantalla ${j + 1}`} className={j === i ? "on" : ""} onClick={() => go(j)} />
          ))}
        </div>
        <button className="btn bv-cta" onClick={() => (i === last ? finish() : go(i + 1))}>
          {i === last ? "Empezar" : "Siguiente"}
        </button>
      </div>
    </div>
  );
}
