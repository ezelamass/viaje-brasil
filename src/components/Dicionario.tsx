import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, BookOpen, MessagesSquare, Search, Volume2, X } from "lucide-react";
import { decir, enPortugues, puedeHablar } from "../lib/voz";
import { norm, search, type Dict, type Dir } from "../lib/dicionario";
import { falsoDe } from "../data/falsos";
import Frases from "./Frases";

// Se carga recién al usarlo (≈400 KB). Queda en caché con la app: anda sin señal.
let cache: Promise<Dict> | null = null;
// Si falla (sin señal y todavía sin caché), se olvida la promesa para poder reintentar.
const load = () =>
  (cache ??= import("../data/dicionario.json").then(
    (m) => m.default as unknown as Dict,
    (e) => {
      cache = null;
      throw e;
    },
  ));

const RAPIDAS: Record<Dir, string[]> = {
  es: ["gracias", "cuenta", "cerveza", "hielo", "playa", "vaso"],
  pt: ["obrigado", "conta", "gelo", "jantar", "praia", "gorjeta"],
};
const SENTIDOS: { id: Dir; label: string; voz: string }[] = [
  { id: "es", label: "Español → Portugués", voz: "Traducir de español a portugués" },
  { id: "pt", label: "Portugués → Español", voz: "Traducir de portugués a español" },
];

/** Diccionario español ↔ portugués, debajo del cotizador. */
export default function Dicionario() {
  const [q, setQ] = useState("");
  const [dir, setDir] = useState<Dir>("es");
  const [frases, setFrases] = useState(false);
  const [dict, setDict] = useState<Dict | null>(null);
  const [err, setErr] = useState(false);

  const [busy, setBusy] = useState(false);
  const want = () => {
    if (dict || busy) return;
    setBusy(true);
    setErr(false);
    load().then(setDict, () => setErr(true)).finally(() => setBusy(false));
  };
  // Al escribir (o al volver la señal) se intenta de nuevo.
  useEffect(() => {
    if (q && !dict && !busy) want();
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const on = () => q && want();
    window.addEventListener("online", on);
    return () => window.removeEventListener("online", on);
  });

  const hits = useMemo(() => (dict ? search(dict, q, 6, dir) : []), [dict, q, dir]);
  const falso = q.trim().length > 2 ? falsoDe(norm(q), norm) : undefined;
  const typed = norm(q).length >= 2;
  const voz = puedeHablar();

  return (
    <section className="card dic" aria-label="Diccionario español portugués">
      <div className="row">
        <span className="row" style={{ gap: 8 }}>
          <span className="ic" aria-hidden="true">
            <BookOpen />
          </span>
          <span>
            <span className="hd" style={{ fontSize: 17, display: "block" }}>Dicionário</span>
            <span className="mut" style={{ fontSize: 12.5 }}>Anda sin señal</span>
          </span>
        </span>
      </div>
      <div className="seg dic-seg" role="group" aria-label="Sentido de la traducción">
        {SENTIDOS.map((s) => (
          <button key={s.id} type="button" className={dir === s.id ? "on" : ""} aria-pressed={dir === s.id} aria-label={s.voz} onClick={() => setDir(s.id)}>
            {s.label}
          </button>
        ))}
      </div>
      <label className="dic-in">
        <Search aria-hidden="true" />
        <input
          type="search"
          value={q}
          placeholder={dir === "es" ? "Palabra en español" : "Palabra en portugués"}
          onChange={(e) => setQ(e.target.value)}
          onFocus={want}
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          aria-label="Palabra a traducir"
        />
        {q && (
          <button type="button" onClick={() => setQ("")} aria-label="Borrar">
            <X />
          </button>
        )}
      </label>

      {!typed && (
        <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
          {RAPIDAS[dir].map((w) => (
            <button key={w} type="button" className="pill" onClick={() => setQ(w)}>
              {w}
            </button>
          ))}
        </div>
      )}

      {falso && (
        <div className="dic-falso" role="note">
          <AlertTriangle aria-hidden="true" />
          <div>
            <b>Falso amigo:</b> <i>{falso.pt}</i> = {falso.es}. {falso.ojo}
          </div>
        </div>
      )}

      {typed && err && <div className="err">No se pudo abrir el diccionario. Probá de nuevo con señal.</div>}
      {typed && !dict && !err && busy && <div className="mut" style={{ fontSize: 13 }}>Abriendo el diccionario…</div>}
      {typed && dict && hits.length === 0 && !falso && <div className="mut" style={{ fontSize: 13.5 }}>No está. Probá con la palabra sin conjugar (ir, no vamos).</div>}
      {hits.length > 0 && (
        <ul className="dic-list" aria-live="polite">
          {hits.map((h) => (
            <li key={h.dir + h.word} className={h.exact ? "ex" : ""}>
              <span className={`dic-tag ${h.dir}`}>{h.dir === "es" ? "ES → PT" : "PT → ES"}</span>
              <span className="dic-w">{h.word}</span>
              <span className="dic-t">{h.trans}</span>
              {voz && (
                <button type="button" className="dic-voz" onClick={() => decir(enPortugues(h.dir, h.word, h.trans))} aria-label={`Escuchar «${enPortugues(h.dir, h.word, h.trans)}» en portugués`}>
                  <Volume2 />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {typed && dict && <div className="mut" style={{ fontSize: 11 }}>Fuente: Wiktionary vía WikDict (CC BY-SA 3.0).</div>}
      <button type="button" className="btn" style={{ height: 50, fontSize: 15.5 }} onClick={() => setFrases(true)}>
        <MessagesSquare aria-hidden="true" />
        Ver frases comunes
      </button>
      {frases && <Frases onClose={() => setFrases(false)} />}
    </section>
  );
}
