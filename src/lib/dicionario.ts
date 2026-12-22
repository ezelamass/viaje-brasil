// Búsqueda en el diccionario español ↔ portugués. Pura, para testearla.
// Las listas vienen ordenadas por uso (la más común primero).

export type Dir = "es" | "pt";
export type Entry = [word: string, trans: string];
export type Dict = Record<Dir, Entry[]>;
export type Hit = { dir: Dir; word: string; trans: string; exact: boolean };

/** Sin tildes, sin mayúsculas, sin espacios de más: "Café " = "cafe". */
export const norm = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().replace(/\s+/g, " ");

// Las palabras normalizadas se calculan una vez por diccionario, no en cada tecla.
const keys = new WeakMap<Dict, Record<Dir, string[]>>();
const keysOf = (d: Dict) => {
  let k = keys.get(d);
  if (!k) keys.set(d, (k = { es: d.es.map(([w]) => norm(w)), pt: d.pt.map(([w]) => norm(w)) }));
  return k;
};

/**
 * Exactas primero, después las que empiezan igual, por uso. Busca en el sentido elegido; si ahí la
 * palabra no está y en el otro sí («obrigado» con español → portugués), muestra el otro.
 */
export function search(dict: Dict, q: string, max = 8, dir: Dir = "es"): Hit[] {
  const a = buscar(dict, q, max, dir);
  if (a[0]?.exact) return a;
  const b = buscar(dict, q, max, dir === "es" ? "pt" : "es");
  return b[0]?.exact || !a.length ? b : a;
}

function buscar(dict: Dict, q: string, max: number, dir: Dir): Hit[] {
  const n = norm(q);
  if (n.length < 2) return [];
  const exact: Hit[] = [];
  const prefix: Hit[] = [];
  const k = keysOf(dict);
  const list = dict[dir];
  for (let i = 0; i < list.length; i++) {
    const w = k[dir][i];
    const [word, trans] = list[i];
    if (w === n) exact.push({ dir, word, trans, exact: true });
    else if (prefix.length < max * 2 && w.startsWith(n)) prefix.push({ dir, word, trans, exact: false });
  }
  prefix.sort((a, b) => a.word.length - b.word.length);
  return [...exact, ...prefix].slice(0, max);
}
