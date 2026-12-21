// Saldos y cómo saldarlos. Todo en centavos de real, enteros.
// Es la única cuenta de la app que, si sale mal, no se nota en el momento
// sino al final del viaje, cuando alguien transfiere de más.

export type ExpenseLike = {
  payer: string;
  split: string[];
  amount_brl_cents: number;
  deleted_at?: string | null;
};

export function balances(expenses: ExpenseLike[], memberIds: string[]): Record<string, number> {
  const b: Record<string, number> = Object.fromEntries(memberIds.map((id) => [id, 0]));
  for (const e of expenses) {
    if (e.deleted_at) continue;
    const people = [...new Set(e.split)].sort();
    if (!people.length) continue;
    const amount = Number(e.amount_brl_cents);
    const base = Math.floor(amount / people.length);
    const rest = amount - base * people.length;
    b[e.payer] = (b[e.payer] ?? 0) + amount;
    // El centavo que sobra va a los primeros en orden alfabético, siempre los
    // mismos: así dos celulares calculan exactamente el mismo saldo.
    people.forEach((id, i) => {
      b[id] = (b[id] ?? 0) - (base + (i < rest ? 1 : 0));
    });
  }
  return b;
}

export type Transfer = { from: string; to: string; amount: number };

export function settle(b: Record<string, number>): Transfer[] {
  const debt = Object.entries(b).filter(([, v]) => v < 0).map(([id, v]) => [id, -v] as [string, number]);
  const cred = Object.entries(b).filter(([, v]) => v > 0).map(([id, v]) => [id, v] as [string, number]);
  const out: Transfer[] = [];
  while (debt.length && cred.length) {
    debt.sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]));
    cred.sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]));
    const amount = Math.min(debt[0][1], cred[0][1]);
    out.push({ from: debt[0][0], to: cred[0][0], amount });
    debt[0][1] -= amount;
    cred[0][1] -= amount;
    if (!debt[0][1]) debt.shift();
    if (!cred[0][1]) cred.shift();
  }
  return out;
}

/** Monto en reales de un gasto en pesos, con la cotización que tenía al crearse. Igual que la columna generada en la base. */
export function toBrlCents(amountCents: number, currency: "BRL" | "ARS", arsPerBrl: number | null): number {
  if (currency === "BRL") return amountCents;
  if (!arsPerBrl || arsPerBrl <= 0) throw new Error("Falta la cotización");
  return Math.round(amountCents / arsPerBrl);
}
