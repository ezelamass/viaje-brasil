// Orden y estado de las historias. Puro, para testearlo.
import type { Historia } from "../data/types";

export type Grupo = { member: string; items: Historia[]; nuevas: boolean };

/** Una entrada por persona: primero quien tiene algo sin ver, y dentro de eso lo más reciente. Las mías van aparte. */
export function grupos(rows: Historia[], vistas: ReadonlySet<string>): Grupo[] {
  const m = new Map<string, Historia[]>();
  for (const r of rows) m.set(r.member, [...(m.get(r.member) ?? []), r]);
  const ult = (g: Grupo) => g.items[g.items.length - 1].created_at;
  return [...m]
    .map(([member, items]) => ({ member, items, nuevas: items.some((x) => !vistas.has(x.id)) }))
    .sort((a, b) => Number(b.nuevas) - Number(a.nuevas) || ult(b).localeCompare(ult(a)));
}

/** Por dónde arranca una persona: la primera que no viste; si las viste todas, la primera. */
export const arranque = (items: Historia[], vistas: ReadonlySet<string>) => Math.max(0, items.findIndex((x) => !vistas.has(x.id)));

/** Siguiente posición (persona, historia), o null si se terminó. `d` = -1 vuelve; al principio de todo se queda. */
export function mover(gs: { items: unknown[] }[], g: number, i: number, d: 1 | -1): { g: number; i: number } | null {
  if (d === 1) {
    if (i + 1 < gs[g].items.length) return { g, i: i + 1 };
    return g + 1 < gs.length ? { g: g + 1, i: 0 } : null;
  }
  if (i > 0) return { g, i: i - 1 };
  return g > 0 ? { g: g - 1, i: gs[g - 1].items.length - 1 } : { g, i };
}

const KEY = "viaje.historias.vistas";
export function leerVistas(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(KEY) || "[]") as string[]);
  } catch {
    return new Set();
  }
}
/** Guarda las últimas 300: alcanza para las 24 h y no crece sin fin. */
export function guardarVistas(s: Set<string>) {
  try {
    localStorage.setItem(KEY, JSON.stringify([...s].slice(-300)));
  } catch {
    /* sin lugar: solo se vuelve a ver el borde de color */
  }
}

// ---------- Dónde va el texto ----------
// Se guarda en fracciones de la FOTO (0,0 arriba a la izquierda), no de la pantalla: así queda sobre lo
// mismo en cualquier celular. Puede pasarse de 0 a 1: es el fondo que sobra alrededor de una foto apaisada.

/** Las 5 letras del texto. El número es lo que se guarda: no cambiar el orden. El estilo está en social.css (`.letra-N`). */
export const LETRAS = ["Clásica", "Fuerte", "Elegante", "Máquina", "A mano"];
export type Estilo = { letra: number; fondo: boolean };
export const estiloDe = (h: { caption_font?: number | null; caption_bg?: boolean | null }): Estilo => ({ letra: h.caption_font != null && LETRAS[h.caption_font] ? h.caption_font : 0, fondo: !!h.caption_bg });

export type Pos = { x: number; y: number };
export type Tam = { w: number; h: number };
export type Margen = { arriba: number; abajo: number; lado: number };

/** Rectángulo que ocupa la foto entera dentro de la pantalla (object-fit: contain). Sin foto, la pantalla. */
export function marco(caja: Tam, foto: Tam | null) {
  if (!foto) return { x: 0, y: 0, ...caja };
  const k = Math.min(caja.w / foto.w, caja.h / foto.h);
  const w = foto.w * k;
  const h = foto.h * k;
  return { x: (caja.w - w) / 2, y: (caja.h - h) / 2, w, h };
}
export function aPantalla(p: Pos, caja: Tam, foto: Tam | null): Pos {
  const m = marco(caja, foto);
  return { x: m.x + p.x * m.w, y: m.y + p.y * m.h };
}
export function aFoto(px: Pos, caja: Tam, foto: Tam | null): Pos {
  const m = marco(caja, foto);
  const r = (n: number) => Math.round(Math.max(-5, Math.min(6, n)) * 1e4) / 1e4;
  return { x: r((px.x - m.x) / m.w), y: r((px.y - m.y) / m.h) };
}
/** Centro del texto corrido lo mínimo para que se lea entero, sin quedar abajo de los botones. */
export function acotar(px: Pos, caja: Tam, texto: Tam, m: Margen): Pos {
  const c = (n: number, min: number, max: number) => (min > max ? (min + max) / 2 : Math.max(min, Math.min(max, n)));
  return {
    x: c(px.x, m.lado + texto.w / 2, caja.w - m.lado - texto.w / 2),
    y: c(px.y, m.arriba + texto.h / 2, caja.h - m.abajo - texto.h / 2),
  };
}
