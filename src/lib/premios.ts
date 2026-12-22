// Premios que se pagan con los gastos. El ganador participa pero queda afuera de la
// división: el saldo se calcula igual que siempre (balances.ts no sabe de premios).
import type { Expense } from "../data/types";

export type Premio = { id: string; member: string; title: string; created_by: string; created_at: string; deleted_at: string | null };
type Gasto = Pick<Expense, "id" | "kind" | "title" | "amount_brl_cents" | "split" | "spent_on" | "deleted_at"> & { premios?: string[] };

/** En qué gasto se usó. Si ese gasto se borra, el premio vuelve a estar disponible. */
export const usadoEn = <G extends Gasto>(id: string, gastos: readonly G[]): G | undefined => gastos.find((g) => !g.deleted_at && (g.premios ?? []).includes(id));

/** Los que se pueden usar en este gasto: sin usar, o ya puestos en él. */
export const disponibles = (premios: readonly Premio[], gastos: readonly Gasto[], gastoId: string) =>
  premios.filter((p) => !p.deleted_at && (usadoEn(p.id, gastos)?.id ?? gastoId) === gastoId);

/** Quiénes van gratis en un gasto. */
export const gratis = (ids: readonly string[] | undefined, premios: readonly Premio[]): string[] => [
  ...new Set((ids ?? []).flatMap((id) => premios.find((p) => p.id === id)?.member ?? [])),
];

/** Cuánto se ahorra uno que hoy paga su parte, y cuánto le suma a cada uno de los demás. */
export function descuento(g: Pick<Gasto, "amount_brl_cents" | "split">): { ahorra: number; suma: number } {
  const n = new Set(g.split).size;
  if (n < 2) return { ahorra: 0, suma: 0 };
  return { ahorra: Math.round(g.amount_brl_cents / n), suma: Math.round(g.amount_brl_cents / (n - 1) - g.amount_brl_cents / n) };
}

/** Gastos ya cargados de los que se lo puede sacar: los compartidos en los que pone. */
export const descontables = <G extends Gasto>(gastos: readonly G[], member: string): G[] =>
  gastos.filter((g) => !g.deleted_at && g.kind === "expense" && g.split.includes(member) && new Set(g.split).size > 1);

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
  if (top) out.unshift({ title: `Su parte de «${top.title.slice(0, 40)}»`, vale: descuento(top).ahorra });
  return out;
}
