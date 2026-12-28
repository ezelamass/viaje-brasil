// Información de emergencia. Se guarda en el celular apenas se abre una vez: si pasa algo sin señal, tiene que estar.
import { db, unwrap } from "../data/supabase";

export type Ficha = {
  member: string;
  nombre: string | null;
  dni: string | null;
  cobertura: string | null;
  plan: string | null;
  socio: string | null;
  tel_ar: string | null;
  salud: string | null;
  contactos: { nombre: string; tel: string }[];
  dato_de: string;
};
type Guardado = { clave: string; fichas: Ficha[] };
const KEY = "viaje.emergencia";

export function leer(): Guardado | null {
  try {
    const g = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return g && typeof g.clave === "string" && Array.isArray(g.fichas) ? g : null;
  } catch {
    return null;
  }
}

/** Pide las fichas a la base. Si la clave ya no es válida, borra lo guardado en este celular. */
export const pedir = (clave: string) => traer(clave, () => unwrap<Ficha[]>(db.rpc("emergencias", { p_clave: clave })));

/** Lo que cada uno puede cargar de sí mismo. */
export type Datos = Pick<Ficha, "nombre" | "dni" | "cobertura" | "plan" | "socio" | "salud" | "contactos">;

/** Guarda solo lo que cambió y devuelve las fichas de todos ya actualizadas. */
export function guardar(member: string, cambios: Partial<Datos>): Promise<Ficha[]> {
  const clave = leer()?.clave ?? "";
  return traer(clave, () => unwrap<Ficha[]>(db.rpc("guardar_emergencia", { p_clave: clave, p_member: member, p_datos: cambios })));
}

async function traer(clave: string, pedido: () => Promise<Ficha[]>): Promise<Ficha[]> {
  try {
    const fichas = await pedido();
    try {
      localStorage.setItem(KEY, JSON.stringify({ clave, fichas }));
    } catch {
      /* sin espacio: se ve igual, solo que no queda para cuando no haya señal */
    }
    return fichas;
  } catch (e) {
    if (claveMal(e)) localStorage.removeItem(KEY);
    throw e;
  }
}

export const claveMal = (e: unknown) => e instanceof Error && e.message.includes("clave_incorrecta");

/** "+5491100001111" → "+54 9 11 0000-1111". Otro formato queda como está. */
export const telLindo = (t: string) => t.replace(/^\+54911(\d{4})(\d{4})$/, "+54 9 11 $1-$2");
export const soloDigitos = (t: string) => t.replace(/\D/g, "");

/** Lo que le falta a una ficha para servir en una emergencia. */
export function queFalta(f: Ficha | undefined): string[] {
  return [!f?.dni && "DNI", !f?.cobertura && "obra social", !f?.socio && "número de socio", !f?.contactos.length && "un familiar"].filter((x): x is string => !!x);
}

/**
 * Pasa un teléfono escrito como sea al formato que se puede marcar desde Brasil. null si no alcanza para llamar.
 * Sin código de país se toma como celular argentino: "11 5024-8041", "011 15 5024 8041", "15 5024 8041".
 */
export function normalTel(t: string): string | null {
  const s = t.trim().replace(/^00/, "+");
  let d = soloDigitos(s);
  const conPais = s.startsWith("+") || (d.startsWith("54") && d.length >= 12);
  if (conPais) return d.length >= 8 && d.length <= 15 ? `+${d}` : null;
  d = d.replace(/^0/, "");
  if (d.length === 10 && d.startsWith("15")) d = `11${d.slice(2)}`;
  if (d.length === 12) for (const n of [2, 3, 4]) if (d.slice(n, n + 2) === "15") { d = d.slice(0, n) + d.slice(n + 2); break; }
  return d.length === 10 ? `+549${d}` : null;
}
