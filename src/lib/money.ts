// Montos: se guardan en centavos enteros y se muestran en formato argentino.

/** "84,50" · "1.234,5" · "60.000" · "12.5" → centavos. null si no es un monto válido. */
export function parseAmount(raw: string): number | null {
  let s = raw.trim().replace(/\s/g, "").replace(/^(R\$|\$)/, "");
  if (!s) return null;
  const lastComma = s.lastIndexOf(",");
  const lastDot = s.lastIndexOf(".");
  if (lastComma >= 0) {
    // La coma es decimal; los puntos son miles.
    s = s.replace(/\./g, "").replace(",", ".");
  } else if (lastDot >= 0) {
    // Solo puntos: si hay uno con 1 o 2 decimales es decimal ("12.5"); si no, miles ("60.000").
    const decimals = s.length - lastDot - 1;
    const dots = (s.match(/\./g) || []).length;
    if (!(dots === 1 && decimals > 0 && decimals <= 2)) s = s.replace(/\./g, "");
  }
  if (!/^\d+(\.\d{0,2})?$/.test(s)) return null;
  const cents = Math.round(parseFloat(s) * 100);
  return cents > 0 ? cents : null;
}

const fmt2 = new Intl.NumberFormat("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmt0 = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });

export const brl = (cents: number) => `R$ ${fmt2.format(cents / 100)}`;
export const ars = (cents: number) => `$ ${fmt0.format(Math.round(cents / 100))}`;
/** Pesos enteros, como salen del cierre. */
export const pesos = (n: number) => `$ ${fmt0.format(n)}`;
export const rateLabel = (r: number) => new Intl.NumberFormat("es-AR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(r);
export const brlToArsCents = (brlCents: number, rate: number) => Math.round(brlCents * rate);

/** Lo que se muestra en el campo al editar: 8450 → "84,50"; 6000000 → "60.000". */
export function centsToInput(cents: number): string {
  const whole = cents % 100 === 0;
  return whole ? fmt0.format(cents / 100) : fmt2.format(cents / 100);
}
