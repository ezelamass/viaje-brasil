import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, BookOpen, Search, X } from "lucide-react";
import { norm, search, type Dict } from "../lib/dicionario";
import { falsoDe } from "../data/falsos";

// Se carga recién al usarlo (≈400 KB). Queda en caché con la app: anda sin señal.
let cache: Promise<Dict> | null = null;
const load = () => (cache ??= import("../data/dicionario.json").then((m) => m.default as unknown as Dict));

const RAPIDAS = ["obrigado", "conta", "cerveza", "quanto", "praia", "propina"];

/** Diccionario español ↔ portugués, debajo del cotizador. Escribís en cualquiera de los dos. */
export default function Dicionario() {
  const [q, setQ] = useState("");
  const [dict, setDict] = useState<Dict | null>(null);
  const [err, setErr] = useState(false);

  const want = () => {
    if (!dict) load().then(setDict, () => setErr(true));
  };
  useEffect(() => {
    if (q && !dict) want();
  });

  const hits = useMemo(() => (dict ? search(dict, q, 6) : []), [dict, q]);
  const falso = q.trim().length > 2 ? falsoDe(norm(q), norm) : undefined;
  const typed = norm(q).length >= 2;

  return (
    <section className="card dic" aria-label="Diccionario español portugués">
      <div className="row between">
        <span className="row" style={{ gap: 8 }}>
          <span className="ic" aria-hidden="true">
            <BookOpen />
          </span>
          <span>
            <span className="hd" style={{ fontSize: 17, display: "block" }}>Dicionário</span>
            <span className="mut" style={{ fontSize: 12.5 }}>Español ⇄ português, sin señal</span>
          </span>
        </span>
        <span className="pill warn">ES ⇄ PT</span>
      </div>
      <label className="dic-in">
        <Search aria-hidden="true" />
        <input
          type="search"
          value={q}
          placeholder="Palabra en español o português"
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
          {RAPIDAS.map((w) => (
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
      {typed && !dict && !err && <div className="mut" style={{ fontSize: 13 }}>Abriendo el diccionario…</div>}
      {typed && dict && hits.length === 0 && !falso && <div className="mut" style={{ fontSize: 13.5 }}>No está. Probá con la palabra sin conjugar (ir, no vamos).</div>}
      {hits.length > 0 && (
        <ul className="dic-list" aria-live="polite">
          {hits.map((h) => (
            <li key={h.dir + h.word} className={h.exact ? "ex" : ""}>
              <span className={`dic-tag ${h.dir}`}>{h.dir === "es" ? "ES → PT" : "PT → ES"}</span>
              <span className="dic-w">{h.word}</span>
              <span className="dic-t">{h.trans}</span>
            </li>
          ))}
        </ul>
      )}
      {typed && dict && <div className="mut" style={{ fontSize: 11 }}>Fuente: Wiktionary vía WikDict (CC BY-SA 3.0).</div>}
    </section>
  );
}
