// Cuántos pesos cuesta un real AHORA. Sale de ARQ, que es con lo que paga el grupo (pesos → Pix en reales):
//   1. ARQ directo, real → peso (CriptoYa lo publica como «dolarapp», su nombre anterior).
//   2. Si ese dato falta o está viejo: real → dólar a la cotización oficial, y dólar → peso a dólar cripto venta.
// Las dos API son públicas, sin clave y con CORS: lo pide cada celular directo.
export const PIX_URL = "https://criptoya.com/api/pix";
export const DOLARES_URL = "https://dolarapi.com/v1/dolares";
export const REAL_URL = "https://dolarapi.com/v1/cotizaciones/brl";
const VIEJA_MS = 3 * 60 * 60_000;

export type Rate = { arsPerBrl: number; updatedAt: string; fuente: "ARQ" } | { arsPerBrl: number; updatedAt: string; fuente: "cripto"; usdArs: number; brlPerUsd: number };

/** Fuera de este rango no es una cotización: es una respuesta rota, y multiplicaría las deudas de todos. */
const valida = (n: number) => {
  if (!Number.isFinite(n) || n < 50 || n > 3000) throw new Error("Cotización inválida");
  return Math.round(n * 1000) / 1000;
};

/** `ask` es lo que se paga en pesos por cada real; `bid`, lo que dan al vender reales. */
export function rateDeArq(body: unknown, ahora: number): Rate {
  const x = (body as { dolarapp?: { "BRL-ARS"?: { ask?: unknown; time?: unknown } } } | null)?.dolarapp?.["BRL-ARS"];
  const t = Number(x?.time) * 1000;
  if (!(ahora - t < VIEJA_MS)) throw new Error("ARQ sin cotización reciente");
  return { arsPerBrl: valida(Number(x?.ask)), updatedAt: new Date(t).toISOString(), fuente: "ARQ" };
}

/** El real oficial está en pesos: dividido por el dólar mayorista da los reales por dólar. */
export function rateDeCripto(dolares: unknown, real: unknown): Rate {
  const venta = (casa: string) => (Array.isArray(dolares) ? dolares : []).find((d: { casa?: string }) => d?.casa === casa) as { venta?: unknown; fechaActualizacion?: string } | undefined;
  const cripto = venta("cripto");
  const usdArs = Number(cripto?.venta);
  const brlPerUsd = Number(venta("mayorista")?.venta) / Number((real as { venta?: unknown } | null)?.venta);
  return { arsPerBrl: valida(usdArs / brlPerUsd), updatedAt: String(cripto?.fechaActualizacion ?? new Date().toISOString()), fuente: "cripto", usdArs, brlPerUsd };
}

async function json(url: string): Promise<unknown> {
  const r = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout?.(8000) });
  if (!r.ok) throw new Error(`Cotización: ${r.status}`);
  return r.json();
}

export async function fetchRate(): Promise<Rate> {
  try {
    return rateDeArq(await json(PIX_URL), Date.now());
  } catch {
    const [dolares, real] = await Promise.all([json(DOLARES_URL), json(REAL_URL)]);
    return rateDeCripto(dolares, real);
  }
}
