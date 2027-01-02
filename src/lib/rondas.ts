// Unánimo y Tutti Frutti: lo que no es secreto. Leer la partida, avisar si un número no cierra y ordenar la tabla.
// Nada de acá suma ni marca por nadie. Las reglas viven en db/viaje-rondas.sql.
import { CONSIGNAS } from "../data/consignas";
import { LETRAS } from "../data/tutti";
import { pick } from "./games";

export type Juego = "unanimo" | "tutti";
export const NOMBRE: Record<Juego, string> = { unanimo: "Unánimo", tutti: "Tutti Frutti" };
export const MINIMO: Record<Juego, number> = { unanimo: 3, tutti: 2 };
export const PALABRAS = 5;
export type Fase = "previa" | "escribiendo" | "revision" | "tabla";
/** `manos`: quién la levantó y con cuál de sus palabras. `anulada`: se leyó por error. */
export type Cantada = { de: string; palabra: string; manos: Record<string, number>; anulada?: true };
export type Ronda = {
  id: string;
  juego: Juego;
  estado: "jugando" | "fin" | "cancelada";
  fase: Fase;
  jugadores: string[];
  rondas: number;
  ronda: number;
  segundos: number | null;
  categorias: string[];
  consigna: string | null;
  usadas: string[];
  lector: string;
  empieza_at: string | null;
  corta_at: string | null;
  corto: string | null;
  turno: string | null;
  cantadas: Cantada[];
  cat: number;
  tachadas: Record<string, true>;
  ganadores: string[] | null;
  movs: number;
  ahora: string;
  creada_por: string;
  created_at: string;
  presentes: string[];
  listos: string[];
  hojas: Record<string, string[]>;
  puntos: Record<string, Record<string, number>>;
  sumas: Record<string, Record<string, number>>;
};

/** De dos respuestas de la base, la que sabe más. El cierre de la ronda no es una jugada: ahí decide la hora. */
export function masNuevaRonda(n: Ronda | null, v: Ronda | null | undefined): Ronda | null {
  if (!n || !v) return n;
  if (n.id !== v.id) return v.estado === "jugando" && v.created_at > n.created_at ? v : n;
  return v.movs > n.movs || (v.movs === n.movs && v.ahora > n.ahora) ? v : n;
}

// ---------- Palabras ----------

export const llana = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
const VACIAS = new Set("el la los las lo un una unos unas de del en a al y o con sin por para que se me te mi mis tu tus su sus le les es muy mas no".split(" "));
// Verbos que van con cualquier cosa: compartirlos no dice nada («comer vitel toné» y «comer sandía»).
const COMUNES = new Set("hacer comer tomar armar ir estar tener dar poner sacar ver mirar comprar llevar usar cosa algo todo mucho buscar decir".split(" "));
const partes = (t: string) => {
  const p = llana(t).split(" ").filter((x) => x && !VACIAS.has(x));
  return p.length ? p : llana(t).split(" ").filter(Boolean);
};
// Sin lookbehind: en iPhones con iOS viejo una expresión así rompe toda la app.
const singular = (x: string) => (x.length > 4 ? x.replace(/([^aeiou])es$/, "$1").replace(/s$/, "") : x.length > 3 ? x.replace(/s$/, "") : x);
/** Sin plural, diminutivo ni género, y como suena: «sombriya» es «sombrilla». */
const raiz = (x: string) => {
  const s = singular(x);
  const r = s.replace(/c?it[oa]$/, "");
  return (r.length >= 3 ? r : s).replace(/^(.{3,})[oae]$/, "$1").replace(/ll/g, "y").replace(/v/g, "b").replace(/z/g, "s").replace(/h/g, "");
};
/** La misma palabra, escrita igual salvo tildes, mayúsculas, artículos o plural. */
export const misma = (a: string, b: string) => !!llana(a) && partes(a).map(singular).join(" ") === partes(b).map(singular).join(" ");

function lejos(a: string, b: string): number {
  let f = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const g = [i];
    for (let j = 1; j <= b.length; j++) g[j] = Math.min(f[j] + 1, g[j - 1] + 1, f[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    f = g;
  }
  return f[b.length];
}
/** ¿Podrían ser la misma? Solo para preguntarle al dueño de la palabra: nunca decide nada. */
export function parecidas(a: string, b: string): boolean {
  if (!llana(a) || !llana(b)) return false;
  if (misma(a, b)) return true;
  const A = partes(a), B = partes(b);
  const fuertes = (xs: string[]) => (xs.length > 1 ? xs.filter((x) => !COMUNES.has(x)) : xs);
  return fuertes(A).some((x) => fuertes(B).some((y) => {
    const r = raiz(x), s = raiz(y);
    if (r === s) return r.length >= 3;
    const n = Math.min(r.length, s.length);
    return n >= 5 && lejos(r, s) <= (n >= 8 ? 2 : 1);
  }));
}

/** ¿Arranca con la letra? Se perdona el artículo: «El Salvador» vale con E y con S. */
export const arranca = (t: string, letra: string) => {
  const p = llana(t).split(" ");
  const l = llana(letra);
  return p[0].startsWith(l) || (VACIAS.has(p[0]) && !!p[1]?.startsWith(l));
};

// ---------- Unánimo ----------

/** Los índices de las palabras de `m` que todavía no se dijeron. */
export const sinDecir = (p: Pick<Ronda, "hojas" | "cantadas">, m: string): number[] => (p.hojas[m] ?? []).flatMap((t, i) => (t && !p.cantadas.some((c) => c.manos[m] === i) ? [i] : []));

/** A quién le toca después de `de`, dando una sola vuelta desde el lector. La base hace la misma cuenta. */
export function proximo(p: Pick<Ronda, "hojas" | "cantadas" | "jugadores" | "lector">, de: string | null): string | null {
  const i = p.jugadores.indexOf(p.lector);
  const orden = [...p.jugadores.slice(i), ...p.jugadores.slice(0, i)];
  return orden.slice(de == null ? 0 : orden.indexOf(de) + 1).find((m) => sinDecir(p, m).length > 0) ?? null;
}

const veces = (n: number) => (n === 1 ? "levantó la mano 1" : `levantaron la mano ${n}`);
/** Aviso si el número no cierra con las manos. La mesa puede ignorarlo. */
export function avisoManos(c: Cantada, pts: number | undefined): string | null {
  if (pts === undefined) return null;
  const n = Object.keys(c.manos).length;
  if (n === 1) return pts ? "Nadie más la tiene: serían 0." : null;
  return pts === n ? null : `${veces(n)[0].toUpperCase()}${veces(n).slice(1)} y anotaste ${pts}.`;
}
/** Una palabra tuya sin decir que se parece a la que están leyendo. */
export const tuyaParecida = (p: Pick<Ronda, "hojas" | "cantadas">, m: string, palabra: string): number | null => sinDecir(p, m).find((i) => parecidas(p.hojas[m][i], palabra)) ?? null;

// ---------- Tutti Frutti ----------

export const vale = (p: Pick<Ronda, "hojas" | "tachadas">, m: string, cat: number) => !!p.hojas[m]?.[cat] && !p.tachadas[`${cat}:${m}`];
/** Aviso si 20/10/5/0 no cierra con lo que escribieron los demás. */
export function avisoTutti(p: Pick<Ronda, "hojas" | "tachadas" | "jugadores" | "consigna">, m: string, cat: number, pts: number | undefined, nombre: (id: string) => string): string | null {
  if (pts === undefined) return null;
  const mia = p.hojas[m]?.[cat] ?? "";
  if (!mia) return pts ? "No escribiste nada: serían 0." : null;
  if (p.tachadas[`${cat}:${m}`]) return pts ? "La mesa no la aceptó: serían 0." : null;
  if (!pts) return null; // se bajó solo, o la mesa dijo que no
  if (p.consigna && !arranca(mia, p.consigna)) return `«${mia}» no arranca con ${p.consigna}.`;
  const otros = p.jugadores.filter((x) => x !== m && vale(p, x, cat));
  const igual = otros.find((x) => misma(p.hojas[x][cat], mia));
  if (igual) return pts === 5 ? null : `${nombre(igual)} puso lo mismo: serían 5.`;
  if (!otros.length) return pts === 20 ? null : "Sos el único que puso algo: serían 20.";
  const casi = otros.find((x) => parecidas(p.hojas[x][cat], mia));
  if (casi) return pts === 20 ? `${nombre(casi)} también puso algo.` : pts === 10 ? `¿No es la misma que la de ${nombre(casi)}?` : null;
  return pts === 10 ? null : pts === 20 ? "Otros también pusieron algo: serían 10." : "Nadie puso lo mismo: serían 10.";
}

/** Lo que `m` tiene para anotar en esta ronda: cada ítem con su número y su aviso. */
export function notas(p: Ronda, m: string, nombre: (id: string) => string): { item: number; palabra: string; pts: number | undefined; aviso: string | null }[] {
  const mias = p.puntos[m] ?? {};
  if (p.juego === "unanimo") return p.cantadas.flatMap((c, n) => (m in c.manos ? [{ item: n, palabra: p.hojas[m]?.[c.manos[m]] || c.palabra, pts: mias[n], aviso: avisoManos(c, mias[n]) }] : []));
  return p.categorias.map((_, i) => ({ item: i, palabra: p.hojas[m]?.[i] ?? "", pts: mias[i], aviso: avisoTutti(p, m, i, mias[i], nombre) }));
}
/** A quién le falta anotar. En Tutti Frutti, en la categoría que se mira; una casilla vacía no hace falta anotarla. */
export function faltanAnotar(p: Ronda): string[] {
  if (p.juego === "unanimo") return p.jugadores.filter((m) => p.cantadas.some((c, n) => m in c.manos && p.puntos[m]?.[n] === undefined));
  return p.jugadores.filter((m) => p.hojas[m]?.[p.cat] && p.puntos[m]?.[p.cat] === undefined);
}

/** A quién le falta anotar algo en toda la ronda: antes de pasar a la siguiente, que ya no se puede corregir. */
export const pendientes = (p: Ronda): string[] =>
  p.juego === "unanimo" ? faltanAnotar(p) : p.jugadores.filter((m) => p.categorias.some((_, i) => p.hojas[m]?.[i] && p.puntos[m]?.[i] === undefined));

// ---------- Tabla ----------

export type Fila = { member: string; total: number; suma: number; puesto: number; antes: number };
/** Tabla hasta ahora. `antes`: en qué lugar de la lista estaba al empezar la ronda, para animar el cambio. */
export function tabla(p: Pick<Ronda, "jugadores" | "sumas" | "ronda">): Fila[] {
  const de = (m: string, hasta: number) => Object.entries(p.sumas).reduce((s, [r, x]) => s + (Number(r) <= hasta ? Number(x[m] ?? 0) : 0), 0);
  const orden = (hasta: number) => [...p.jugadores].sort((a, b) => de(b, hasta) - de(a, hasta) || p.jugadores.indexOf(a) - p.jugadores.indexOf(b));
  const viejo = orden(p.ronda - 1);
  const hoy = orden(p.ronda);
  return hoy.map((m) => ({ member: m, total: de(m, p.ronda), suma: Number(p.sumas[p.ronda]?.[m] ?? 0), puesto: 1 + hoy.filter((x) => de(x, p.ronda) > de(m, p.ronda)).length, antes: viejo.indexOf(m) }));
}
export const punta = (f: readonly Fila[]) => f.filter((x) => x.puesto === 1 && x.total > 0).map((x) => x.member);

// ---------- Consignas y hora ----------

const VISTAS = "viaje.rd.vistas";
const leer = (): string[] => {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(VISTAS) ?? "[]");
    return Array.isArray(v) ? v.map(String) : [];
  } catch {
    return [];
  }
};
export const anotarVista = (c: string) => {
  const v = leer();
  if (v.includes(c)) return;
  try {
    localStorage.setItem(VISTAS, JSON.stringify([...v, c].slice(-120)));
  } catch {
    /* celular lleno: a lo sumo se repite una consigna */
  }
};
/** Una que no haya salido en esta partida ni, mientras alcance, en las anteriores. */
export function otraConsigna(usadas: readonly string[], vistas: readonly string[] = leer(), rand?: () => number): string {
  const libres = CONSIGNAS.filter((c) => !usadas.includes(c));
  const nuevas = libres.filter((c) => !vistas.includes(c));
  return pick(nuevas.length ? nuevas : libres.length ? libres : CONSIGNAS, rand);
}

// El reloj del celular puede estar corrido: se usa la hora de la base. De varias respuestas vale la que menos tardó:
// una lenta correría la cuenta. Cada minuto se renueva, pero solo con una rápida.
let desfase: { ms: number; tardo: number; at: number } | null = null;
export function ponerEnHora(ahora: string, salio: number) {
  const hoy = Date.now();
  const tardo = hoy - salio;
  if (!desfase || tardo <= desfase.tardo || (hoy - desfase.at > 60_000 && tardo < 1000)) desfase = { ms: Date.parse(ahora) - salio - tardo / 2, tardo, at: hoy };
}
export const horaBase = () => Date.now() + (desfase?.ms ?? 0);

/** Qué letra muestra la ruleta cuando faltan `ms`; al final, la que salió. */
export const letraQueGira = (ms: number, final: string) => (ms <= 700 ? final : LETRAS[Math.floor(ms / 90) % LETRAS.length]);

const ERR: Record<string, string> = {
  en_curso: "Ya hay una partida en curso.",
  otro_celu: "Esta ronda la estás escribiendo en otro celu.",
  cerrada: "La ronda ya cerró.",
  falta_completar: "Te falta completar alguna.",
  falta_leer: "Falta que alguien lea lo suyo.",
  no_es_tu_turno: "No es tu turno de leer.",
  ya_dicha: "Esa ya se dijo.",
  falta_mano: "Primero levantá la mano.",
  consigna_invalida: "Escribí una consigna de 3 a 120 letras.",
  categorias_invalidas: "Van de 2 a 10 categorías, sin repetir.",
  terminada: "La partida ya terminó.",
  no_juega: "Solo puede alguien que juega.",
  sin_letras: "No quedan letras.",
  modo_prueba: "Modo prueba: se ve todo, no se guarda nada.",
};
/** null: otro se adelantó a hacer lo mismo y la pantalla ya se pone al día. Lo que era solo tuyo (`f`) sí se perdió: se dice. */
export function errorRonda(e: unknown, f?: string): string | null {
  const m = e instanceof Error ? e.message : String(e);
  if (/\bcambio\b/.test(m)) return f === "anotar" || f === "mano" ? "La ronda ya siguió: eso no se guardó." : null;
  for (const k in ERR) if (m.includes(k)) return ERR[k];
  return "No salió. Fijate la señal y probá de nuevo.";
}
