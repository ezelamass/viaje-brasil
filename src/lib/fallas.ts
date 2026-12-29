// Fallas que el servidor no ve (la foto no se leyó, la subida se cortó). Sin señal, espera a la próxima vez que se abre.
import { db } from "../data/supabase";

const KEY = "viaje.fallas";
type Falla = { p_member: string | null; p_donde: string; p_detalle: string; p_celular: string };
const leer = (): Falla[] => {
  try {
    const l = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(l) ? l : [];
  } catch {
    return [];
  }
};
const poner = (l: Falla[]) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(l.slice(-10)));
  } catch {
    /* sin lugar: se pierde el registro, no la app */
  }
};

export function anotarFalla(donde: string, e: unknown, extra = "") {
  const detalle = `${e instanceof Error ? `${e.name}: ${e.message}` : String(e)} ${extra}`.trim();
  if (/modo_prueba/.test(detalle)) return;
  poner([...leer(), { p_member: localStorage.getItem("viaje.me"), p_donde: donde, p_detalle: detalle, p_celular: navigator.userAgent }]);
  void mandarFallas();
}

export async function mandarFallas() {
  const l = leer();
  if (!l.length) return;
  poner([]);
  for (const f of l) {
    const r = await db.rpc("anotar_falla", f).then((x) => x, () => ({ error: true }));
    if (r.error) poner([...leer(), f]);
  }
}
