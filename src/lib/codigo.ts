// Lógica de Código secreto que no es secreta: armar equipos, elegir cartas y leer el estado.
// El mapa lo sortea y lo guarda la base (db/viaje-codigo.sql): ningún celular lo conoce salvo el del líder.
import { DE_TEMA, DIBUJOS_TEMA, PALABRAS, TEMATICAS, type Tema } from "../data/codigo";
import { DIBUJOS } from "../data/dibujos";
import type { TeamId } from "../data/types";
import { pick, shuffle } from "./games";

export type Lado = "a" | "b";
/** a y b son los equipos, n es del pueblo y x la prohibida. */
export type Color = Lado | "n" | "x";
export type Modo = "palabras" | "dibujos";
export type Equipos = Record<Lado, string[]>;
export type Partida = {
  id: string;
  estado: "sala" | "jugando" | "fin" | "cancelada";
  modo: Modo;
  tema: Tema;
  cartas: string[];
  equipos: Equipos;
  lideres: Record<Lado, string>;
  colores: Record<Lado, TeamId>;
  arranca: Lado;
  turno: Lado;
  pista: string | null;
  pista_n: number | null;
  quedan_tiros: number;
  tiros: number;
  abiertas: Record<string, Color>;
  faltan: Record<Lado, number>;
  ultima: { carta: number; color: Color; lado: Lado; member: string; sigue: boolean; v: number } | null;
  mapas: Partial<Record<Lado, string>>;
  espia: { lado: Lado; at: string } | null;
  ganador: Lado | null;
  motivo: "completo" | "prohibida" | null;
  mapa_final: Color[] | null;
  version: number;
  movs: number;
  creada_por: string;
  senas: Record<string, number>;
  presentes: string[];
};

export const otro = (l: Lado): Lado => (l === "a" ? "b" : "a");
export const ladoDe = (p: Pick<Partida, "equipos">, m: string | null): Lado | null => (!m ? null : p.equipos.a.includes(m) ? "a" : p.equipos.b.includes(m) ? "b" : null);
export const MIN_JUGADORES = 4;

/** Todos mezclados en dos mitades. Con número impar, el azar decide cuál queda con uno más. */
export function mezclar(jugadores: readonly string[], rand?: () => number): Equipos {
  const s = shuffle(jugadores, rand);
  const n = pick([Math.floor(s.length / 2), Math.ceil(s.length / 2)], rand);
  return { a: s.slice(0, n), b: s.slice(n) };
}

/** Dos equipos de la app quedan enteros y el tercero se reparte para que los lados queden parejos. */
export function partir(jugadores: readonly string[], cual: TeamId, equipoDe: (m: string) => TeamId | undefined, rand?: () => number): { equipos: Equipos; colores: Record<Lado, TeamId> } {
  const [ca, cb] = (["azul", "verde", "amarillo"] as TeamId[]).filter((t) => t !== cual);
  const e: Equipos = { a: jugadores.filter((m) => equipoDe(m) === ca), b: jugadores.filter((m) => equipoDe(m) === cb) };
  for (const m of shuffle(jugadores.filter((x) => equipoDe(x) === cual), rand)) {
    const l: Lado = e.a.length === e.b.length ? pick(["a", "b"] as Lado[], rand) : e.a.length < e.b.length ? "a" : "b";
    e[l] = [...e[l], m];
  }
  return { equipos: e, colores: { a: ca, b: cb } };
}

export const sortearLideres = (e: Equipos, rand?: () => number): Record<Lado, string> => ({ a: pick(e.a, rand), b: pick(e.b, rand) });

/** En la revancha lidera el siguiente de cada equipo: con 6 partidas, todos pasan. */
export const rotar = (e: Equipos, l: Record<Lado, string>): Record<Lado, string> => {
  const sig = (xs: string[], x: string) => xs[(xs.indexOf(x) + 1) % xs.length];
  return { a: sig(e.a, l.a), b: sig(e.b, l.b) };
};

export function pasar(e: Equipos, lideres: Record<Lado, string>, m: string): { equipos: Equipos; lideres: Record<Lado, string> } {
  const de: Lado = e.a.includes(m) ? "a" : "b";
  if (e[de].length <= 2) return { equipos: e, lideres }; // hacen falta un líder y alguien que adivine
  const equipos = { ...e, [de]: e[de].filter((x) => x !== m), [otro(de)]: [...e[otro(de)], m] } as Equipos;
  return { equipos, lideres: lideres[de] === m ? { ...lideres, [de]: equipos[de][0] } : lideres };
}

/** Entra o sale gente sin desarmar lo que se acomodó a mano: el que entra va al lado con menos. */
export function ajustar(e: Equipos, lideres: Record<Lado, string>, jugadores: readonly string[]): { equipos: Equipos; lideres: Record<Lado, string> } {
  const r: Equipos = { a: e.a.filter((m) => jugadores.includes(m)), b: e.b.filter((m) => jugadores.includes(m)) };
  for (const m of jugadores) if (!r.a.includes(m) && !r.b.includes(m)) r[r.a.length <= r.b.length ? "a" : "b"].push(m);
  return { equipos: r, lideres: { a: r.a.includes(lideres.a) ? lideres.a : (r.a[0] ?? ""), b: r.b.includes(lideres.b) ? lideres.b : (r.b[0] ?? "") } };
}

/** De dos respuestas de la base, la que sabe más. Una que salió antes de la última jugada no puede deshacerla. */
export const masNueva = (n: Partida | null, v: Partida | null | undefined): Partida | null => (n && v && n.id === v.id && (n.version < v.version || (n.version === v.version && n.movs < v.movs)) ? v : n);

export function elegirCartas(modo: Modo, tema: Tema, rand?: () => number): string[] {
  const n = modo === "palabras" ? 25 : 20;
  const base = modo === "palabras" ? PALABRAS : Object.keys(DIBUJOS);
  const propias = tema === "clasica" ? [] : shuffle(modo === "palabras" ? Object.keys(TEMATICAS[tema]) : DIBUJOS_TEMA[tema], rand).slice(0, DE_TEMA);
  return shuffle([...propias, ...shuffle(base.filter((x) => !propias.includes(x)), rand).slice(0, n - propias.length)], rand);
}

/** El dibujo que acompaña a una palabra de la temática; undefined si la carta no es de la temática. */
export const deTema = (tema: Tema, carta: string): string | null | undefined => (tema === "clasica" ? undefined : TEMATICAS[tema][carta]);

const llana = (t: string) => t.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/(es|s)$/, "");
/** Por qué esa pista no vale, o null. La base repite el control. */
export function pistaMala(p: Pick<Partida, "modo" | "cartas" | "abiertas">, t: string): string | null {
  const s = t.trim();
  if (!s) return "Escribí la pista.";
  if (/\s/.test(s)) return "Tiene que ser una sola palabra.";
  if (s.length > 20) return "Es muy larga.";
  if (p.modo === "palabras" && p.cartas.some((c, i) => !(String(i) in p.abiertas) && llana(c) === llana(s))) return "Esa palabra está en la mesa.";
  return null;
}

/** La carta más señalada, con quiénes. Empate: la que tenga menor número, para que todos vean la misma. */
export function masSenalada(senas: Record<string, number>): { carta: number; quienes: string[] } | null {
  const m = new Map<number, string[]>();
  for (const [q, c] of Object.entries(senas)) m.set(c, [...(m.get(c) ?? []), q]);
  const l = [...m].sort((x, y) => y[1].length - x[1].length || x[0] - y[0]);
  return l.length ? { carta: l[0][0], quienes: l[0][1] } : null;
}

const ERR: Record<string, string> = {
  en_curso: "Ya hay una partida en curso.",
  falta_mapa: "Falta que los dos líderes abran su mapa.",
  no_es_tu_turno: "No es tu turno.",
  ya_abierta: "Esa carta ya está dada vuelta.",
  cambio: "Alguien se te adelantó. Fijate cómo quedó.",
  falta_un_tiro: "Antes de pasar hay que arriesgar una carta.",
  pista_en_mesa: "Esa palabra está en la mesa.",
  una_palabra: "Tiene que ser una sola palabra.",
  terminada: "La partida ya terminó.",
  mapa_ajeno: "El mapa está en otro celu.",
  falta_pista: "Falta la pista.",
  ya_hay_pista: "Ya diste la pista.",
  no_juega: "Solo puede alguien que juega.",
  modo_prueba: "Modo prueba: se ve todo, no se guarda nada.",
};
export function errorCodigo(e: unknown): string {
  const m = e instanceof Error ? e.message : String(e);
  for (const k in ERR) if (m.includes(k)) return ERR[k];
  return "No salió. Fijate la señal y probá de nuevo.";
}

const T = "viaje.cs.celu";
/** Clave de este celular: ata el mapa a él. No sale en ningún lado visible. */
let enMemoria = "";
export function celu(): string {
  if (enMemoria) return enMemoria;
  try {
    enMemoria = localStorage.getItem(T) ?? "";
  } catch {
    /* sin acceso a lo guardado */
  }
  if (enMemoria) return enMemoria;
  enMemoria = `${crypto.randomUUID()}${crypto.randomUUID()}`;
  try {
    localStorage.setItem(T, enMemoria);
  } catch {
    /* celular lleno: sirve hasta que se cierre la app, y eso alcanza para jugar */
  }
  return enMemoria;
}
