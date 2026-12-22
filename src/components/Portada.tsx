import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { Marca } from "./Marca";
import { Yo } from "./ui";
import { countdown, lectura } from "../lib/previa";
import { useApp } from "../state";
import cel from "../assets/floripa-cel.webp";
import pc from "../assets/floripa-pc.webp";

/** Portada de la previa: la foto de Floripa a sangre y, encima, cuánto falta. */
export default function Portada({ target, flight }: { target: number; flight: boolean }) {
  const { entrar } = useApp();
  return (
    <header className="hero">
      <picture>
        <source media="(min-width:900px)" srcSet={pc} />
        <img className="hero-f" src={cel} alt="" draggable={false} fetchPriority="high" />
      </picture>
      <div className="hero-top">
        <Marca size={40} animated />
        <h1 className="hd">Floripa</h1>
        <span className="hero-fecha">3 al 10 de enero</span>
        <Yo />
      </div>
      <Cuenta target={target} />
      <div className="hero-pie">
        {flight && <p>Despegamos el domingo 3 a las 5:29</p>}
        <button className="btn ver-app" onClick={entrar} type="button">
          Entrar a la app
          <ArrowRight aria-hidden="true" />
        </button>
      </div>
      <svg className="hero-ola" viewBox="0 0 1440 64" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 40C240 4 420 4 720 34s520 26 720-10v40H0z" />
      </svg>
    </header>
  );
}

function Cuenta({ target }: { target: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const c = countdown(target, now);
  if (c.done)
    return (
      <div className="cd">
        <span className="cd-fin">¡Buen viaje!</span>
      </div>
    );
  const { falta, grande, resto } = lectura(c);
  return (
    <div className="cd" role="timer" aria-label={`${falta} ${grande.n} ${grande.u}${resto[0] ? ` y ${resto[0].n} ${resto[0].u}` : ""}`}>
      <div aria-hidden="true">
        <span className="cd-k">{falta}</span>
        <div className={`cd-g ${grande.u.startsWith("día") ? "" : "chico"}`}>
          <b>{grande.n}</b>
          <span>{grande.u}</span>
        </div>
        <div className="cd-r">
          {resto.map((x, i) => (
            <span key={i}>
              <b key={i === resto.length - 1 ? x.n : undefined}>{String(x.n).padStart(2, "0")}</b>
              {x.u}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
