import { useEffect, useRef, useState } from "react";
import { AudioLines, Volume2 } from "lucide-react";
import { FRASES, type Frase } from "../data/frases";
import { escuchar, parar, preparar } from "../lib/frases";
import { Sheet } from "./ui";

/** Frases para el día a día: se toca una y se escucha. */
export default function Frases({ onClose }: { onClose: () => void }) {
  const [lento, setLento] = useState(false);
  const [suena, setSuena] = useState<string | null>(null);
  const temas = useRef<(HTMLElement | null)[]>([]);
  useEffect(() => {
    preparar();
    return parar;
  }, []);
  const tocar = (f: Frase) => {
    setSuena(f.id);
    void escuchar(f.id, f.pt, lento, () => setSuena(null));
  };
  return (
    <Sheet label="Frases comunes" onClose={onClose}>
      <div className="fr-top">
        <div className="row between">
          <span className="hd" style={{ fontSize: 21 }}>Frases comunes</span>
          <button type="button" className="pill" style={{ height: 44 }} aria-pressed={lento} onClick={() => setLento(!lento)}>
            Más lento
          </button>
        </div>
        <div className="fr-temas">
          {FRASES.map((t, i) => (
            <button key={t.tema} type="button" className="pill" onClick={() => temas.current[i]?.scrollIntoView({ behavior: "smooth", block: "start" })}>
              {t.tema}
            </button>
          ))}
        </div>
      </div>
      <div className="mut" style={{ fontSize: 13.5 }}>Tocá una frase, escuchala y repetila en voz alta.</div>
      {FRASES.map((t, i) => (
        <section key={t.tema} className="fr-tema" aria-label={t.tema} ref={(e) => { temas.current[i] = e; }}>
          <h2 className="hd" style={{ fontSize: 18, margin: "6px 0 0" }}>{t.tema}</h2>
          {t.frases.map((f) => (
            <button key={f.id} type="button" className={`fr ${suena === f.id ? "on" : ""}`} onClick={() => tocar(f)} aria-label={`Escuchar: ${f.es}`}>
              <span className="fr-play" aria-hidden="true">{suena === f.id ? <AudioLines /> : <Volume2 />}</span>
              <span className="fr-tx">
                <span className="fr-es">{f.es}</span>
                <span className="fr-pt" lang="pt-BR">{f.pt}</span>
                <span className="fr-su">Suena: {f.suena}</span>
                {f.nota && <span className="fr-es">{f.nota}</span>}
              </span>
            </button>
          ))}
        </section>
      ))}
      <div className="mut" style={{ fontSize: 11 }}>Voz generada con inteligencia artificial.</div>
    </Sheet>
  );
}
