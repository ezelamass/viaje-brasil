// Cotización del real en pesos. Pedido de Eze: dólar cripto (venta) y
// 1 USD = 5,7 BRL. Por lo tanto 1 BRL = cripto ÷ 5,7.
export const BRL_PER_USD = 5.7;
export const RATE_URL = "https://dolarapi.com/v1/dolares/cripto";

export type Rate = { arsPerBrl: number; usdArs: number; updatedAt: string };

export function rateFromApi(body: unknown): Rate {
  const b = body as { venta?: unknown; fechaActualizacion?: unknown };
  const venta = Number(b?.venta);
  if (!Number.isFinite(venta) || venta <= 0) throw new Error("Cotización inválida");
  return { arsPerBrl: Math.round((venta / BRL_PER_USD) * 100) / 100, usdArs: venta, updatedAt: String(b.fechaActualizacion ?? new Date().toISOString()) };
}

export async function fetchRate(): Promise<Rate> {
  const r = await fetch(RATE_URL, { cache: "no-store" });
  if (!r.ok) throw new Error(`Cotización: ${r.status}`);
  return rateFromApi(await r.json());
}
