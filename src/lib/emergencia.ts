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
export async function pedir(clave: string): Promise<Ficha[]> {
  try {
    const fichas = await unwrap<Ficha[]>(db.rpc("emergencias", { p_clave: clave }));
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
