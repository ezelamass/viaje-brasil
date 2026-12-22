import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeftRight, Bomb, Check, ChevronLeft, ChevronRight, CloudSun, Dices, Drama, Heart, Languages, Music, Ship, Star, Sun, Trophy, Volume2, Waves } from "lucide-react";
import { MEMBER_IDS } from "../data/roster";
import { Face } from "./ui";

// Lo que se va a poder hacer en el viaje. Cada escena se mueve solo cuando está a la vista
// (.on) y con transform/opacity: no gasta batería ni traba el scroll.
const C = ({ id }: { id: string }) => <span className="fn-cara"><Face id={id} /></span>;
const [A, B, D, E] = [MEMBER_IDS[7], MEMBER_IDS[1], MEMBER_IDS[9], MEMBER_IDS[2]];

const CUADROS = [<Face id={A} />, <Waves />, <Face id={B} />, <Sun />, <Face id={D} />, <Music />];

const ITEMS: { t: string; d: string; c: "verde" | "amar" | "azul"; e: ReactNode }[] = [
  {
    t: "Desafío misterioso", d: "Cada día desbloqueás con quién te toca la foto y qué cosa rara tiene que salir.", c: "amar",
    e: <div className="fn-ret"><span className="fn-carta"><i>?</i><i><Face id={B} /></i></span><b>+</b><span className="fn-carta dos"><i>?</i><i><em>🍍</em></i></span></div>,
  },
  {
    t: "Historias", d: "Subí fotos que duran 24 horas, mirá las del resto, respondé y bajalas.", c: "azul",
    e: <div className="fn-his">{[A, D, E].map((m) => <span key={m} className="fn-aro"><C id={m} /></span>)}<Heart className="fn-cor" /></div>,
  },
  {
    t: "Gastos sin vueltas", d: "Cargás lo que pagaste y la app dice quién le debe a quién.", c: "verde",
    e: <div className="fn-gas"><C id={A} /><span className="fn-via"><i>R$</i><i>R$</i><i>R$</i></span><C id={B} /><span className="fn-ok"><Check strokeWidth={4} /></span></div>,
  },
  {
    t: "Equipos y puntos", d: "Tres equipos, juegos toda la semana y una tabla que se mueve en vivo.", c: "azul",
    e: <div className="fn-eq"><span className="t-azul" /><span className="t-amar"><Trophy /></span><span className="t-verde" /></div>,
  },
  {
    t: "Juegos para la noche", d: "Impostor, bomba, adiviná y trivia. Con un solo celu alcanza.", c: "amar",
    e: <div className="fn-ju"><Drama /><Bomb /><Dices /></div>,
  },
  {
    t: "Plan del día y mar", d: "Qué hacemos hoy, cómo está el clima y si el agua da para meterse.", c: "azul",
    e: <div className="fn-mar"><Sun className="sol" /><CloudSun className="nube" /><Ship className="barco" /><Waves className="ola" /><Waves className="ola dos" /></div>,
  },
  {
    t: "Cocina y súper", d: "Qué equipo cocina, la lista del súper entre todos y votación del plato.", c: "verde",
    e: <div className="fn-coc">{["Picanha", "Pão de queijo", "Guaraná"].map((x) => <span key={x}><i><Check strokeWidth={4} /></i>{x}</span>)}<em>{[0, 1, 2].map((k) => <Star key={k} />)}</em></div>,
  },
  {
    t: "Diccionario con voz", d: "Buscá una palabra o escuchá 50 frases para hablar con la gente.", c: "amar",
    e: <div className="fn-dic"><span>¿Cuánto sale?</span><span>Quanto custa? <Volume2 /></span><Languages className="fn-len" /></div>,
  },
  {
    t: "Reales a pesos", d: "Poné un precio y mirá al toque cuánto es en pesos.", c: "verde",
    e: <div className="fn-cot"><span>R$ 50</span><ArrowLeftRight /><span>AR$</span></div>,
  },
  {
    t: "La peli del viaje", d: "Un corto de 10 minutos con las fotos y los videos de todos. Nos juntamos y lo vemos.", c: "azul",
    e: (
      <div className="fn-peli">
        <div className="tira">{[0, 1].flatMap((v) => CUADROS.map((x, i) => <span key={`${v}${i}`}>{x}</span>))}</div>
        <div className="claqueta"><i className="brazo" /><i className="fijo" /><b>FLORIPA</b><small>TOMA 1</small></div>
      </div>
    ),
  },
];

export default function Funciones() {
  const tira = useRef<HTMLDivElement>(null);
  const [vis, setVis] = useState<number[]>([]);
  useEffect(() => {
    const el = tira.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (es) =>
        setVis((v) => {
          const s = new Set(v);
          for (const e of es) {
            const i = Number((e.target as HTMLElement).dataset.i);
            if (e.isIntersecting) s.add(i);
            else s.delete(i);
          }
          return [...s].sort((a, b) => a - b);
        }),
      { threshold: 0.65 },
    );
    [...el.children].forEach((c) => io.observe(c));
    return () => io.disconnect();
  }, []);
  const act = vis[0] ?? 0;
  const ir = (i: number) => {
    const el = tira.current;
    const c = el?.children[i] as HTMLElement | undefined;
    if (el && c) el.scrollTo({ left: c.offsetLeft - (el.children[0] as HTMLElement).offsetLeft, behavior: "smooth" });
  };
  return (
    <section className="fn" aria-label="Qué vas a poder hacer en el viaje">
      <div className="row between">
        <h2 className="hd sec" style={{ margin: "0 2px" }}>En el viaje vas a poder</h2>
        <span className="row fn-fl" style={{ gap: 8 }}>
          <button className="pill" type="button" onClick={() => ir(Math.max(0, act - 1))} disabled={vis.includes(0)} aria-label="Anterior"><ChevronLeft aria-hidden="true" /></button>
          <button className="pill" type="button" onClick={() => ir(Math.min(ITEMS.length - 1, act + 1))} disabled={vis.includes(ITEMS.length - 1)} aria-label="Siguiente"><ChevronRight aria-hidden="true" /></button>
        </span>
      </div>
      <div className="fn-tira" ref={tira} tabIndex={0} role="group" aria-label="Funciones, deslizá para ver más">
        {ITEMS.map((x, i) => (
          <article key={x.t} data-i={i} className={`fn-card ${vis.includes(i) ? "on" : ""}`}>
            <div className={`fn-esc e-${x.c}`} aria-hidden="true">{x.e}</div>
            <div className="fn-tx">
              <h3 className="hd">{x.t}</h3>
              <p>{x.d}</p>
            </div>
          </article>
        ))}
      </div>
      <div className="fn-pts" aria-hidden="true">{ITEMS.map((x, i) => <i key={x.t} className={i === act ? "on" : ""} />)}</div>
    </section>
  );
}
