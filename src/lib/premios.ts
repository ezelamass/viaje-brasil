// Premios que se pagan con los gastos. Valen plata y se descuentan al cerrar las cuentas,
// no en cada gasto: la cuenta está en balances.ts.
import type { Expense } from "../data/types";

export type Premio = {
  id: string;
  member: string;
  title: string;
  /** Cuánto vale. Falta en los que se dieron con la versión anterior: hasta que se le ponga, no descuenta. */
  amount_brl_cents?: number | null;
  /** Cotización del momento en que se dio. */
  ars_per_brl?: number | null;
  created_by: string;
  created_at: string;
  deleted_at: string | null;
};
type Gasto = Pick<Expense, "id" | "kind" | "title" | "amount_brl_cents" | "split" | "spent_on" | "deleted_at">;

/** La parte de cada uno en los gastos compartidos en los que entra el ganador: lo que se le puede regalar. */
export const partesDe = <G extends Gasto>(gastos: readonly G[], member: string): { gasto: G; vale: number }[] =>
  gastos
    .filter((g) => !g.deleted_at && g.kind === "expense" && g.split.includes(member) && new Set(g.split).size > 1)
    .map((gasto) => ({ gasto, vale: Math.round(gasto.amount_brl_cents / new Set(gasto.split).size) }))
    .filter((x) => x.vale > 0);

const IDEAS: { t: string; final: string; re: RegExp }[] = [
  { t: "Caipi gratis", final: "Caipis gratis la última noche", re: /caip|trago|birra|cerve|chopp|\bbar\b|drink/ },
  { t: "Uber gratis", final: "Uber gratis al aeropuerto", re: /uber|taxi|remis|cabify|\b99\b/ },
  { t: "Cena gratis", final: "Última cena gratis", re: /cena|restaur|pizza|sushi|rodizio|hambur|parrilla/ },
  { t: "Açaí gratis", final: "Açaí gratis todo el último día", re: /a[cç]a[ií]|helado|sorvete|postre/ },
  { t: "Entrada gratis", final: "Entrada gratis a la última salida", re: /entrada|boliche|fiesta|barco|paseo|excurs/ },
];

/** Ideas de premio. `vale` es lo que viene costando la parte de uno, según lo que ya se cargó. */
export function ideas(gastos: readonly Gasto[], final = false): { title: string; vale: number | null }[] {
  const reales = gastos.filter((g) => !g.deleted_at && g.kind === "expense" && g.split.length);
  const out = IDEAS.map((i) => {
    const partes = reales.filter((g) => i.re.test(g.title.toLowerCase())).map((g) => g.amount_brl_cents / new Set(g.split).size);
    return { title: final ? i.final : i.t, vale: partes.length ? Math.round(partes.reduce((a, b) => a + b, 0) / partes.length) : null };
  });
  // Para el primero del viaje, además, su parte del gasto grupal más grande.
  const top = final ? [...reales].filter((g) => new Set(g.split).size > 1).sort((a, b) => b.amount_brl_cents - a.amount_brl_cents)[0] : undefined;
  if (top) out.unshift({ title: `Su parte de «${top.title.slice(0, 40)}»`, vale: Math.round(top.amount_brl_cents / new Set(top.split).size) });
  return out;
}
